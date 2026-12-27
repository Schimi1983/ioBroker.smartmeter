/* jshint -W097 */
// jshint strict:true
/*jslint node: true */
/*jslint esversion: 6 */
'use strict';
/**
 *
 * Smartmeter adapter
 *
 * Adapter reading smartmeter data and pushing the values into ioBroker
 *
 */

const fs = require('node:fs');
const utils = require('@iobroker/adapter-core'); // Get common adapter utils
const SmartmeterObis = require('smartmeter-obis');
const { getRole, getName, getStateName } = require('./lib/states');
let smTransport;
let startTimer = null;
let recoveryTimer = null;
let hadError = false;
let messageTimeout = 120000; // default of smartmeter-obis for all transports
const stateTypes = {};
const stateCreations = {}; // running calls of createState
const OBJECT_VERSION = 2; // in native of the states, older versions of the adapter did not set it
const { SerialPort } = require('serialport');

const smValues = {};

// Entry of the port list to enter the path manually, also needed when the ports can not be listed (e.g. in Docker)
const CUSTOM_PORT = { value: '-', label: 'Custom / benutzerdefiniert' };

// Numeric settings, the configuration page stores "" (or null) when the field is empty
const NUMBER_SETTINGS = [
    'transportSerialBaudrate',
    'transportSerialDataBits',
    'transportSerialStopBits',
    'transportSerialMessageTimeout',
    'transportHttpRequestTimeout',
    'protocolD0WakeupCharacters',
    'protocolD0BaudrateChangeoverOverwrite',
    'obisFallbackMedium',
    'anotherQueryDelay',
];

let stopInProgress = false;
let connected = null;
let adapter;

function setConnected(isConnected) {
    if (connected !== isConnected) {
        connected = isConnected;
        adapter && adapter.setState('info.connection', connected, true, (err) => {
            // analyse if the state could be set (because of permissions)
            if (err && adapter && adapter.log) {
adapter.log.error(`Can not update connected state: ${  err}`);
} else if (adapter && adapter.log) {
adapter.log.debug(`connected set to ${  connected}`);
}
        });
    }
}

function startAdapter(options) {
    options = options || {};
    Object.assign(options, {
        name: 'smartmeter'
    });
    adapter = new utils.Adapter(options);

    adapter.on('ready', () => {
        setConnected(false);
        main();
    });

    adapter.on('message', msg => {
        processMessage(msg);
    });

    /*
    adapter.on('stateChange', (id, state) => {
        adapter.log.debug('stateChange ' + id + ' ' + JSON.stringify(state));
    });
    */

    adapter.on('unload', callback => {
        stopInProgress = true;
        if (startTimer) {
            adapter.clearTimeout(startTimer);
        }
        if (recoveryTimer) {
            adapter.clearTimeout(recoveryTimer);
            recoveryTimer = null;
        }
        setConnected(false);
        if (smTransport) {
            smTransport.stop(callback);
        } else {
            callback();
        }
    });

    return adapter;
}

process.on('SIGINT', () => {
    setConnected(false);
    if (smTransport) {
smTransport.stop();
}
});

process.on('uncaughtException', err => {
    setConnected(false);
    if (adapter && adapter.log) {
        adapter.log.warn(`Exception: ${  err}`);
    }
    if (smTransport) {
smTransport.stop();
}
});

function main() {
    const smOptions = {};
    if (adapter.common.loglevel === 'debug' || adapter.common.loglevel === 'silly') {
        smOptions.debug = 2;
        smOptions.logger = adapter.log.debug;
    } else if (adapter.common.loglevel === 'info') {
        smOptions.debug = 1;
        smOptions.logger = adapter.log.info;
    } else {
        smOptions.debug = 0;
        smOptions.logger = adapter.log.warn;
    }
    if (!adapter.config.protocol) {
        adapter.log.error('Smartmeter Protocol is undefined, check your configuration!');
        return;
    }
    smOptions.protocol = adapter.config.protocol;
    if (!adapter.config.transport) {
        adapter.log.error('Smartmeter Transfer is undefined, check your configuration!');
        return;
    }
    smOptions.transport = adapter.config.transport;
    // 0 is a valid value (continuous reading), only an empty field means the default
    const requestInterval = parseFloat(adapter.config.requestInterval);
    adapter.config.requestInterval = isNaN(requestInterval) ? 300 : requestInterval;
    // as string because smartmeter-obis 4.0.0 reads only the first D0 message via TCP with the number 0
    smOptions.requestInterval = String(adapter.config.requestInterval);
    for (const name of NUMBER_SETTINGS) {
        if (isNaN(parseInt(adapter.config[name], 10))) {
            adapter.config[name] = null; // not set, use the default of the library
        }
    }
    if (adapter.config.anotherQueryDelay !== null) {
        // as string because the library uses its default of 1000ms with the number 0
        smOptions.anotherQueryDelay = String(adapter.config.anotherQueryDelay);
}
    if (adapter.config.transport.indexOf('Serial') === 0) { // we have a Serial connection
        if (adapter.config.transportSerialPort === '-') {
adapter.config.transportSerialPort = adapter.config.customSerialPort;
}
        if (!adapter.config.transportSerialPort) {
            adapter.log.error('Serial port device is undefined, check your configuration!');
            return;
        }
        smOptions.transportSerialPort = adapter.config.transportSerialPort;
        if (adapter.config.transportSerialBaudrate !== null && adapter.config.transportSerialBaudrate !== undefined) {
            adapter.config.transportSerialBaudrate = parseInt(adapter.config.transportSerialBaudrate, 10);

            if (adapter.config.transportSerialBaudrate < 300) {
                adapter.log.error('Serial port baudrate invalid, check your configuration!');
                return;
            }
            smOptions.transportSerialBaudrate = adapter.config.transportSerialBaudrate;
        }
        if (adapter.config.transportSerialDataBits !== null && adapter.config.transportSerialDataBits !== undefined && adapter.config.transportSerialDataBits !== "") {
            adapter.config.transportSerialDataBits = parseInt(adapter.config.transportSerialDataBits, 10);

            if ((adapter.config.transportSerialDataBits < 5) || (adapter.config.transportSerialDataBits > 8)) {
                adapter.log.error(`Serial port data bits ${  adapter.config.transportSerialDataBits  } invalid, check your configuration!`);
                return;
            }
            smOptions.transportSerialDataBits = adapter.config.transportSerialDataBits;
        }
        if (adapter.config.transportSerialStopBits !== null && adapter.config.transportSerialStopBits !== undefined  && adapter.config.transportSerialStopBits !== "") {
            adapter.config.transportSerialStopBits = parseInt(adapter.config.transportSerialStopBits, 10);

            if ((adapter.config.transportSerialStopBits !== 1) && (adapter.config.transportSerialStopBits !== 2)) {
                adapter.log.error(`Serial port stopbits ${  adapter.config.transportSerialStopBits  } invalid, check your configuration!`);
                return;
            }
            smOptions.transportSerialStopBits = adapter.config.transportSerialStopBits;
        }
        if (adapter.config.transportSerialParity !== null && adapter.config.transportSerialParity !== undefined  && adapter.config.transportSerialParity !== "") {
            if ((adapter.config.transportSerialParity !== "none") && (adapter.config.transportSerialParity !== "even") &&
                (adapter.config.transportSerialParity !== "mark") && (adapter.config.transportSerialParity !== "odd") &&
                (adapter.config.transportSerialParity !== "space")) {

                adapter.log.error(`Serial port parity ${  adapter.config.transportSerialParity  } invalid, check your configuration!`);
                return;
            }
            smOptions.transportSerialParity = adapter.config.transportSerialParity;
        }
        if (adapter.config.transportSerialMessageTimeout !== null && adapter.config.transportSerialMessageTimeout !== undefined) {
            adapter.config.transportSerialMessageTimeout = parseInt(adapter.config.transportSerialMessageTimeout, 10)*1000;
            if (adapter.config.transportSerialMessageTimeout < 1000) {
                adapter.log.error(`Serial port message timeout ${  adapter.config.transportSerialMessageTimeout  } invalid, check your configuration!`);
                return;
            }
            smOptions.transportSerialMessageTimeout = messageTimeout = adapter.config.transportSerialMessageTimeout;
        }

        //adapter.config.transportSerialMaxBufferSize
    } else if (adapter.config.transport === 'HttpRequestTransport') { // we have a Serial connection
        if (!adapter.config.transportHttpRequestUrl) {
            adapter.log.error('HTTP Request URL is undefined, check your configuration!');
            return;
        }
        smOptions.transportHttpRequestUrl = adapter.config.transportHttpRequestUrl;
        if (adapter.config.transportHttpRequestTimeout !== null && adapter.config.transportHttpRequestTimeout !== undefined) {
            adapter.config.transportHttpRequestTimeout = parseInt(adapter.config.transportHttpRequestTimeout, 10);
            if (adapter.config.transportHttpRequestTimeout < 500) {
                adapter.log.error(`HTTP Request timeout ${  adapter.config.transportHttpRequestTimeout  } invalid, check your configuration!`);
                return;
            }
            smOptions.transportHttpRequestTimeout = adapter.config.transportHttpRequestTimeout;
        }
    } else if (adapter.config.transport === 'LocalFileTransport') { // we have a LocalFile connection
        if (!adapter.config.transportLocalFilePath) {
            adapter.log.error('Local file path is undefined, check your configuration!');
            return;
        }
        smOptions.transportLocalFilePath = adapter.config.transportLocalFilePath;
    } else if (adapter.config.transport === 'TCPTransport') { // we have a TCP connection
        if (!adapter.config.transportTcpHost) {
            adapter.log.error('TCP Host is undefined, check your configuration!');
            return;
        }
        if (!adapter.config.transportTcpPort) {
            adapter.log.error('TCP Port is undefined, check your configuration!');
            return;
        }
        smOptions.transportTcpHost = adapter.config.transportTcpHost;
        smOptions.transportTcpPort = adapter.config.transportTcpPort;
    }

    if (adapter.config.protocol === 'D0Protocol') { // we have a Serial connection
        if (adapter.config.protocolD0WakeupCharacters !== null && adapter.config.protocolD0WakeupCharacters !== undefined) {
            adapter.config.protocolD0WakeupCharacters = parseInt(adapter.config.protocolD0WakeupCharacters, 10);
            if (adapter.config.protocolD0WakeupCharacters < 0) {
                adapter.log.error(`D0 Number of Wakeup NULL characters ${  adapter.config.protocolD0WakeupCharacters  } invalid, check your configuration!`);
                return;
            }
            smOptions.protocolD0WakeupCharacters = adapter.config.protocolD0WakeupCharacters;
        }
        if (adapter.config.protocolD0DeviceAddress) {
smOptions.protocolD0DeviceAddress = adapter.config.protocolD0DeviceAddress;
}
        if (adapter.config.protocolD0SignOnMessage) {
smOptions.protocolD0SignOnMessage = adapter.config.protocolD0SignOnMessage;
}
        if (adapter.config.protocolD0ModeOverwrite) {
            smOptions.protocolD0ModeOverwrite = adapter.config.protocolD0ModeOverwrite;
}
        if (adapter.config.protocolD0BaudrateChangeoverOverwrite !== null && adapter.config.protocolD0BaudrateChangeoverOverwrite !== undefined  && adapter.config.protocolD0BaudrateChangeoverOverwrite !== "") {
            adapter.config.protocolD0BaudrateChangeoverOverwrite = parseInt(adapter.config.protocolD0BaudrateChangeoverOverwrite, 10);

            if (adapter.config.protocolD0BaudrateChangeoverOverwrite < 300) {
                adapter.log.error(`D0 baudrate changeover overwrite ${  adapter.config.protocolD0BaudrateChangeoverOverwrite  } invalid, check your configuration!`);
                return;
            }
            smOptions.protocolD0BaudrateChangeoverOverwrite = adapter.config.protocolD0BaudrateChangeoverOverwrite;
        }
    }
    if (adapter.config.protocol === 'SmlProtocol') { // we have a Serial connection
        smOptions.protocolSmlIgnoreInvalidCRC = adapter.config.protocolSmlIgnoreInvalidCRC = adapter.config.protocolSmlIgnoreInvalidCRC === 'true' || adapter.config.protocolSmlIgnoreInvalidCRC === true;
        if (adapter.config.protocolSmlInputEncoding) {
            smOptions.protocolSmlInputEncoding = adapter.config.protocolSmlInputEncoding;
        }
    }
    if (adapter.config.obisFallbackMedium !== null && adapter.config.obisFallbackMedium !== undefined) {
        adapter.config.obisFallbackMedium = parseInt(adapter.config.obisFallbackMedium, 10);
        if (adapter.config.obisFallbackMedium < 0 || adapter.config.obisFallbackMedium > 18 ) {
            adapter.log.error(`OBIS Fallback medium code ${  adapter.config.obisFallbackMedium  } invalid, check your configuration!`);
            return;
        }
        smOptions.obisFallbackMedium = adapter.config.obisFallbackMedium;
    }
    adapter.log.debug(`SmartmeterObis options: ${  JSON.stringify(smOptions)}`);

    // Optional delay (seconds): SmartmeterObis.init() already opens the connection, so delay it as a whole
    const startDelay = Math.max(parseInt(adapter.config.startDelay, 10) || 0, 0) * 1000;
    if (startDelay > 0) {
        adapter.log.info(`Waiting ${startDelay / 1000}s before opening the connection`);
    }
    startTimer = adapter.setTimeout(() => {
        startTimer = null;
        if (stopInProgress) {
            return;
        }
        smTransport = SmartmeterObis.init(smOptions, storeObisData);
        smTransport.process();
    }, startDelay);
}

function getLanguage() {
    return adapter.config.obisNameLanguage === 'en' ? 'en' : 'de';
}

// Creates the object of a state. Objects of older versions had the ID as name and always the role "value",
// they get the new name and role once. Everything the user has changed is kept.
async function createState(channelId, key, obis, value, unit) {
    const id = `${channelId}.${key}`;
    const name = getStateName(obis, key, getLanguage());
    let type = typeof value;
    try {
        const obj = await adapter.getObjectAsync(id);
        if (!obj) {
            adapter.log.debug(`Create State ${id}`);
            await adapter.setObjectNotExistsAsync(id, {
                type: 'state',
                common: { name, type, read: true, unit, role: getRole(obis, type, unit), write: false },
                native: { id, version: OBJECT_VERSION }
            });
            stateTypes[id] = type;
        } else {
            type = obj.common.type; // existing objects keep their type
            stateTypes[id] = type;
            if (!obj.native || !obj.native.version) {
                const common = {};
                if (obj.common.name === id) {
                    common.name = name;
                }
                if (obj.common.role === 'value') {
                    common.role = getRole(obis, type, obj.common.unit);
                }
                adapter.log.debug(`Update State ${id}: ${JSON.stringify(common)}`);
                await adapter.extendObjectAsync(id, { common, native: { version: OBJECT_VERSION } });
            }
        }
    } catch (err) {
        adapter.log.error(`Error creating State: ${err}`);
    }
}

// Existing objects keep the type from their first creation; convert new values to it
async function writeState(channelId, key, obis, val, unit) {
    const id = `${channelId}.${key}`;
    if (!(id in stateTypes)) {
        // calls of storeObisData can overlap, the object must be created only once
        if (!stateCreations[id]) {
            stateCreations[id] = createState(channelId, key, obis, val, unit).then(() => delete stateCreations[id]);
        }
        await stateCreations[id];
    }
    adapter.log.debug(`Set State ${id} = ${val}`);
    const type = stateTypes[id];
    if (val !== null && val !== undefined && type && typeof val !== type) {
        if (type === 'string') {
            val = String(val);
        } else if (type === 'number') {
            const num = Number(val);
            if (val === '' || Number.isNaN(num)) {
                adapter.log.warn(`Value "${val}" for ${id} is not a number, state is of type number`);
                return;
            }
            val = num;
        } else if (type === 'boolean') {
            val = val === true || val === 'true' || Number(val) === 1;
        }
    }
    await adapter.setStateAsync(id, {ack: true, val});
}

async function storeObisData(err, obisResult) {
    if (stopInProgress) {
return;
}
    if (err) {
        adapter.log.warn(err.message);
        adapter.log.debug(err);
        setConnected(false);
        hadError = true;
        // the transport sometimes does not recover after an error -> restart adapter if no valid data arrives again
        if (!recoveryTimer) {
            // give the transport the time for several attempts, one can take up to the message timeout
            const waitMs = Math.min(
                Math.max(3 * (Math.max(adapter.config.requestInterval, 0) * 1000 + messageTimeout), 60000),
                0x7fffffff, // maximum delay of a timer
            );
            recoveryTimer = adapter.setTimeout(() => {
                recoveryTimer = null;
                if (stopInProgress) {
                    return;
                }
                adapter.log.warn('No valid data received after error, restarting adapter');
                if (typeof adapter.restart === 'function') {
                    adapter.restart();
                } else {
                    adapter.terminate(156); // START_IMMEDIATELY_AFTER_STOP
                }
            }, waitMs);
        }
        return;
    }
    if (recoveryTimer) {
        adapter.clearTimeout(recoveryTimer);
        recoveryTimer = null;
    }
    if (hadError) {
        hadError = false;
        adapter.log.info('Connection recovered, valid data received again');
    }
    setConnected(true);
    let updateCount = 0;
    for (const obisId in obisResult) {
        if (stopInProgress) {
return;
}
        if (!obisResult.hasOwnProperty(obisId)) {
continue;
}

        const obis = obisResult[obisId];
        const name = getName(obis, getLanguage());
        adapter.log.debug(`${obis.idToString()}: ${name} = ${obis.valueToString()}`);
        const channelId = obis
            .idToString()
            .replace(/[\][*,;'"`<>\\?]/g, '__')
            .replace(/\./g, '_');
        if (!smValues[obisId]) {
            adapter.log.debug(`Create Channel ${channelId} with name ${name}`);
            try {
                await adapter.setObjectNotExistsAsync(channelId, { type: 'channel', common: { name }, native: {} });
            } catch (err) {
                adapter.log.error(`Error creating Channel: ${err}`);
            }
        }
        if (!smValues[obisId] || smValues[obisId].valueToString() !== obis.valueToString()) {
            if (obis.getRawValue() !== undefined) {
                await writeState(channelId, 'rawvalue', obis, obis.getRawValue());
            }
            for (let i = 0; i < obis.getValueLength(); i++) {
                if (stopInProgress) {
                    return;
                }
                const { value, unit } = obis.getValue(i);
                await writeState(channelId, i ? `value${i + 1}` : 'value', obis, value, unit);
            }
            smValues[obisId] = obis;
            updateCount++;
        } else {
            adapter.log.debug(`Data for ${channelId} unchanged`);
        }
    }
    adapter.log.debug(`Received ${  Object.keys(obisResult).length  } values, ${  updateCount  } updated`);
}

function processMessage(obj) {
    if (!obj) {
return;
}

    adapter.log.debug(`Message received = ${  JSON.stringify(obj)}`);

    switch (obj.command) {
        case 'listUart':
        case 'listUartOptions':
            if (obj.callback) {
                if (SerialPort) {
                    // read all found serial ports
                    SerialPort.list().then(ports => {
                        adapter.log.debug(`List of port: ${  JSON.stringify(ports)}`);
                        if (process.platform !== 'win32') {
                            ports.forEach(port => {
                                if (port.pnpId) {
                                    try {
                                        const pathById = `/dev/serial/by-id/${  port.pnpId}`;
                                        if (fs.existsSync(pathById)) {
                                            port.realPath = port.path;
                                            port.path = pathById;
                                        }
                                    } catch (err) {
                                        adapter.log.debug(`pnpId ${  port.pnpId  } not existing: ${  err}`);
                                    }
                                    return port;
                                }
                            });
                        }
                        adapter.sendTo(obj.from, obj.command, obj.command === 'listUartOptions' ? ports.map(port => ({value: port.path, label: port.realPath ? `${port.path  } (${  port.realPath  })` : port.path})).concat([CUSTOM_PORT]) : ports, obj.callback);
                    }).catch(err => {
                        adapter.log.warn(`Can not get Serial port list: ${  err}`);
                        adapter.sendTo(obj.from, obj.command, obj.command === 'listUartOptions' ? [CUSTOM_PORT] : [{path: 'Not available'}], obj.callback);
                    });
                } else {
                    adapter.log.warn('Module serialport is not available');
                    adapter.sendTo(obj.from, obj.command, obj.command === 'listUartOptions' ? [CUSTOM_PORT] : [{path: 'Not available'}], obj.callback);
                }
            }
            break;
        default:
            if (obj.callback) {
                adapter.sendTo(obj.from, obj.command, { error: `Unknown command ${obj.command}` }, obj.callback);
            }
    }
}

// If started as allInOne/compact mode => return function to create instance
if (module && module.parent) {
    module.exports = startAdapter;
} else {
    // or start the instance directly
    startAdapter();
}
