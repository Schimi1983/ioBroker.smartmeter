![Logo](admin/smartmeter.png)
# ioBroker.smartmeter

![Number of Installations](https://iobroker.live/badges/smartmeter-installed.svg)
![Number of Installations](https://iobroker.live/badges/smartmeter-stable.svg)
[![NPM version](https://img.shields.io/npm/v/iobroker.smartmeter.svg)](https://www.npmjs.com/package/iobroker.smartmeter)

![Test and Release](https://github.com/Apollon77/iobroker.smartmeter/workflows/Test%20and%20Release/badge.svg)
[![Translation status](https://weblate.iobroker.net/widgets/adapters/-/smartmeter/svg-badge.svg)](https://weblate.iobroker.net/engage/adapters/?utm_source=widget)
[![Downloads](https://img.shields.io/npm/dm/iobroker.smartmeter.svg)](https://www.npmjs.com/package/iobroker.smartmeter)

**This adapter uses Sentry libraries to automatically report exceptions and code errors to the developers.** For more details and for information how to disable the error reporting see [Sentry-Plugin Documentation](https://github.com/ioBroker/plugin-sentry#plugin-sentry)! Sentry reporting is used starting with js-controller 3.0.

This adapter reads electricity, heat, gas and other meters that send their values with OBIS numbers, for example `1.8.0` for the consumed energy. It only reads, nothing is ever changed in the meter.

German guide: [Deutsche Anleitung](doc/de/README.md)

## What is needed

- A meter with a data interface. For most electricity meters this is an infrared interface on the front.
- A cable or reading head that fits the interface, for example an infrared reading head with USB plug. It is connected to the computer ioBroker runs on.
- Node.js 22 or newer, js-controller 6.0.11 or newer and Admin 7.6.20 or newer.

The adapter is installed with ioBroker Admin.

### Preparing a German electricity meter

Modern German electricity meters ("moderne Messeinrichtung") send their data about once per second without being asked. By default many of them send only the meter reading in whole kWh and **no current power**. To get all values:

1. Ask the metering point operator ("Messstellenbetreiber", often the local grid operator) for the PIN of the meter. It is usually sent by post.
2. Enter the PIN at the meter. Depending on the model this is done with short flashes of a torch on the light sensor or with a button. The sensor is usually inside the infrared interface, so a reading head has to be removed first. The manual of the meter describes the steps.
3. Go to the menu item `InF`. If it shows `OFF`, shine the torch on the sensor or press the button for more than five seconds until `on` appears. Some meters do not have this menu item, there the PIN is enough.

Some meters go back to the reduced data after a power failure. If the current power is suddenly missing, enter the PIN again and set `InF` to `on` again.

## First steps

1. Put the reading head on the infrared interface of the meter, most reading heads are held by a magnet. Then plug the USB connector into the computer ioBroker runs on.
2. Open the instance settings and select **Data transfer** and **Data protocol** with this table:

   | Meter | Data transfer | Data protocol |
   |---|---|---|
   | Modern German electricity meter and other meters that send SML data | Serial device reading data only | Smart Message Language |
   | Meter that sends text without being asked, for example Dutch meters (DSMR) | Serial device reading data only | D0 |
   | Meter that only answers to a request, for example many heat meters and older electricity meters | Serial device with Bi-dir. comm. | D0 |
   | EFR Smart Grid Hub | Read data from an HTTP URL | JSON-Format for EFR SmartGridHub |
   | Meter connected with a serial-to-network converter that sends without being asked | TCP device reading data only | the protocol of the meter |

   Some meters also need other serial settings:

   - Some modern German meters send text instead of SML, for example some Logarex LK13BE and eBZ DD3. If no values arrive with SML, set **Data protocol** to D0, **Serial device DataBits** to `7` and **Serial device parity** to `even`.
   - Dutch meters with DSMR 4 or newer need a **Serial device baudrate** of `115200`. Older ones need `9600`, DataBits `7` and parity `even`.

3. Select the serial port in **Serial device name**. Prefer an entry that starts with `/dev/serial/by-id/`, it stays the same after a restart. Names like `/dev/ttyUSB0` can change when several USB devices are connected.
4. If the meter sends without being asked, set **Data request interval** to `0`. Otherwise the values are only updated every five minutes.
5. Save. Shortly afterwards `smartmeter.0.info.connection` becomes `true` in the tab **Objects** and the values appear below `smartmeter.0`. If nothing arrives at the serial port, the warning "No or too long answer from Serial Device after last request" appears in the log after two minutes.

### ioBroker in Docker

The container only sees devices that are specified when it is created, for example with `--device=/dev/serial/by-id/<name of the reading head>:/dev/ttyUSB0`. The name before the colon stays the same after a restart, inside the container the reading head is then called `/dev/ttyUSB0`. The official ioBroker image also needs the environment variable `USBDEVICES` with the path inside the container, here `/dev/ttyUSB0`, see the [documentation of the image](https://docs.buanet.de/iobroker-docker-image/docs/).

If the serial port is not in the list, select the entry "Custom / benutzerdefiniert" and enter the path as it is named inside the container.

## Settings

Empty fields use the default. Only the settings for the selected transfer and protocol are shown.

### General

| Setting | Meaning |
|---|---|
| Data request interval | Seconds between two readings, default 300. With `0` the adapter reads without a pause. This suits meters that send without being asked: the serial port stays open and the current power is always up to date. |
| Data transfer, Data protocol | See the table above. |
| Language for state names | Language of the names of the data points, default German. It is only used when a data point is created, a later change does not rename existing data points. |
| D0: Fallback OBIS-Medium | Kind of the meter, if a D0 meter does not send it. **It becomes part of the object IDs**, changing it later creates new objects. |

### Data transfer

| Setting | Meaning |
|---|---|
| Serial device name, Custom serial port path | The port of the reading head. |
| Serial device baudrate, DataBits, StopBits, parity | Default: 9600 baud, 8 data bits, no parity for "reading data only" and 300 baud, 7 data bits, even parity for "Bi-dir. comm.". 1 stop bit in both cases. With "Bi-dir. comm." the baudrate is only used for the first request, the meter then names the baudrate for the data. |
| Serial-Response timeout | Seconds to wait for a complete message, default 120. |
| HTTP-URL, HTTP-Request timeout | Address to read from and time to wait for the answer in ms, default 2000. |
| Absolute path to local datafile | File to read from. |
| TCP Host, TCP Port | Address and port of the network converter. |
| Start delay | Seconds to wait after the start of the adapter before the connection is opened, for example because a USB device needs some time after a restart. |

### Protocol D0

| Setting | Meaning |
|---|---|
| Number of WakeUp-Characters | Battery-powered meters often have to be woken up first. The manual of the meter names the number. |
| Device address | Only needed if several meters share one cable. |
| SignOn-Message command | Command to request the data, default `?`. Several commands are separated by commas and sent one after the other. The heat meter 2WR5, for example, sends many more values with `#`. |
| Mode overwrite | The meter tells the adapter how it wants to communicate. This setting is only for meters that send wrong information. **A**: fixed baudrate, **B**: baudrate changes without confirmation, **C**: baudrate changes with confirmation, **D**: meter that sends without being asked, normally with 2400 baud. For such a meter select "Serial device reading data only" instead and set the baudrate to `2400`, DataBits to `7` and parity to `even`. **E**: not supported. |
| Baudrate changeover overwrite | Baudrate for the data, if the meter names a wrong one. |
| Delay between multiple SignOn-Messages | Only for several commands: pause between two commands in ms, default 1000, at least 500. |

### Protocol SML

| Setting | Meaning |
|---|---|
| Ignore CRC checksum error | Also uses messages with a wrong checksum. The values can then be wrong, so better check the position of the reading head first. |
| SML Input data encoding | Only needed if the data does not arrive as binary data, for example from some network converters. |

## Data points

There is one channel for each value the meter sends. The ID is the OBIS number, with `_` instead of characters that are not allowed. Common values:

| OBIS number | Meaning | Example ID |
|---|---|---|
| 1.8.0 | Energy import, meter reading for the energy taken from the grid | `smartmeter.0.1-0:1_8_0__255.value` |
| 1.8.1, 1.8.2 | the same for tariff 1 and tariff 2 | `smartmeter.0.1-0:1_8_1__255.value` |
| 2.8.0 | Energy export, meter reading for the energy fed into the grid | `smartmeter.0.1-0:2_8_0__255.value` |
| 16.7.0 | Current power, negative while feeding into the grid | `smartmeter.0.1-0:16_7_0__255.value` |
| 36.7.0, 56.7.0, 76.7.0 | Current power of L1, L2 and L3 | `smartmeter.0.1-0:36_7_0__255.value` |
| 32.7.0, 52.7.0, 72.7.0 | Voltage of L1, L2 and L3 | `smartmeter.0.1-0:32_7_0__255.value` |
| 31.7.0, 51.7.0, 71.7.0 | Current of L1, L2 and L3 | `smartmeter.0.1-0:31_7_0__255.value` |

- `value` contains the value, `value2` and following contain further values with the same OBIS number.
- `rawvalue` contains the text the meter has sent, it only exists with the protocol D0.
- Many D0 meters send only the short number, the ID is then for example `smartmeter.0.1_8_0.value`.
- `smartmeter.0.info.connection` becomes `true` as soon as values arrive and `false` if the meter does not answer at the serial port.

## Troubleshooting

| Problem | Solution |
|---|---|
| No values, `info.connection` stays `false` | Check the position of the reading head, a few millimetres can matter. Then check the serial port, data transfer, data protocol and the serial settings from the [first steps](#first-steps). |
| Only meter readings in whole kWh, no current power | See [Preparing a German electricity meter](#preparing-a-german-electricity-meter). |
| The values are only updated every five minutes | Set the data request interval to `0` if the meter sends without being asked. |
| No values after a restart of the computer | The name of the serial port has changed. Select the entry with `/dev/serial/by-id/`, with Docker see [ioBroker in Docker](#iobroker-in-docker). |
| "CRC" messages in the log | The data arrives with errors. Check the position of the reading head and the serial settings. |
| Memory usage of the adapter grows slowly | For meters that send without being asked, set the data request interval to `0`. The serial port then stays open instead of being opened for every reading. |
| DZG DVS74 and DWS7412.1T: wrong or negative power | Error in the firmware of the meter. It can be corrected with a script, see [this comment](https://github.com/Apollon77/smartmeter-obis/issues/75#issuecomment-581650736). |

If the problem remains, open a [GitHub issue](https://github.com/Apollon77/ioBroker.smartmeter/issues). Please open the details of the instance in the tab **Instances** and set the log level to `debug`. In older versions of Admin it is only visible in expert mode. When the problem has occurred again, take the log file from the disk (directory `log` of ioBroker), because Admin shortens the lines. Set the log level back afterwards. If the log should not be public, it can be sent by email to iobroker@fischer-ka.de with a link to the issue. Please describe what happens at which time in the log.

More questions and answers: [ioBroker forum](https://forum.iobroker.net/viewtopic.php?f=23&t=5047&p=54973)

## Tested meters

- DZG DWS7412.1T
- Dutch smart meters (DSMR)
- EFR Smart Grid Hub
- Elster AS1440
- EMH energy meters
- Hager eHZ, for example eHZ-IW8E2A5L0EK2P and EHZ363W5
- Iskraemeco MT174 and MT175
- Itron EM214 type 720
- Landis & Gyr E220
- Siemens 2WR5 (heat meter)

Many others work as well. A short GitHub issue about a meter that is not listed helps to complete the list.

## What is Sentry and what is reported to the servers?
Sentry.io is a way for developers to get an overview about errors from their applications. And exactly this is implemented in this adapter.

When the adapter crashes or an other Code error happens, this error message that also appears in the ioBroker log is submitted to our own Sentry server hosted in germany. When you allowed iobroker GmbH to collect diagnostic data then also your installation ID (this is just a unique ID **without** any additional infos about you, email, name or such) is included. This allows Sentry to group errors and show how many unique users are affected by such an error. All of this helps me to provide error free adapters that basically never crashs.  

## Changelog
### **WORK IN PROGRESS**
* (arteck) add watchdog
* (arteck) switch to jsonConfig
* (arteck) Dependencies have been updated, at least Node.js 22, js-controller 6.0.11 and Admin 7.6.20 are required
* (arteck) New setting "Start delay": seconds to wait after the start of the adapter before the connection is opened
* (Schimi1983) "D0: Mode-Overwrite" is used again. If you once selected a mode there and reading works without it, please set it back to "Use mode defined by the device"
* (Schimi1983) Request interval 0 (continuous reading) and empty number fields are handled correctly
* (Schimi1983) The list of serial ports works again on the configuration page
* (Schimi1983) Errors are only reported by the Sentry plugin of js-controller, the adapter does not install own Sentry packages anymore
* (Schimi1983) Data points have matching roles and readable names now, for example "Energy import" or "Zählerstand Bezug". Existing data points are updated as well, unless they have been changed by the user. All IDs stay the same
* (Schimi1983) README rewritten, German guide added
* (Schimi1983) Help texts for the serial settings corrected, the defaults depend on the data transfer and not on the protocol
* (Schimi1983) Ukrainian translation added

### 3.4.0 (2023-11-25)
* IMPORTANT: This version requires at least Node.js 16+
* (Apollon77) Prevent some crash cases

### 3.3.4 (2022-03-11)
* (Apollon77) Restore functionality of Port list in Admin

### 3.3.3 (2022-02-21)
* IMPORTANT: This version requires at least Node.js 12.17+ (excluding non LTS like 13.x)
* (Apollon77) Prevent some crash cases

### 3.2.1 (2021-05-09)
* (Apollon77) Optimize for js-controller 3.3

### 3.2.0 (2021-01-24)
* (Apollon77) Add new protocolSmlInputEncoding option for SML protocol. With this also ascii or base64 based encodings (e.g. with TCP transports) are possible.

### 3.1.9 (2021-01-22)
* (Apollon77) optimize stop handling (Sentry IOBROKER-SMARTMETER-10)

### 3.1.8 (2021-01-14)
* (Apollon77) prevent last warnings with js-controller 3.2

Older changes: [CHANGELOG_OLD.md](CHANGELOG_OLD.md)

## License

The MIT License (MIT)

Copyright (c) 2017-2027 Apollon77 <ingo@fischer-ka.de>

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
