'use strict';

/**
 * Roles and names of the states for the OBIS values
 */

const { ObisNames } = require('smartmeter-obis');

// Active energy and power, third part of the OBIS ID: sum, L1, L2 and L3
const IMPORT = [1, 21, 41, 61];
const EXPORT = [2, 22, 42, 62];

const UNIT_ROLES = [
    [/^[kMG]?(Wh|J)$/, 'value.energy'],
    [/^[kMG]?W$/, 'value.power'],
    [/^[kM]?varh$/i, 'value.energy.reactive'],
    [/^[kM]?var$/i, 'value.power.reactive'],
    [/^[mk]?V$/, 'value.voltage'],
    [/^m?A$/, 'value.current'],
    [/^Hz$/, 'value.frequency'],
    [/^°?C$/, 'value.temperature'],
    [/^(m³\/h|m3\/h|m3ph)$/, 'value.flow'],
];

// Names of common electricity values, the names of smartmeter-obis are used for all others
const NAMES = {
    1.8: { en: 'Energy import', de: 'Zählerstand Bezug' },
    2.8: { en: 'Energy export', de: 'Zählerstand Einspeisung' },
    1.7: { en: 'Power import', de: 'Leistung Bezug' },
    2.7: { en: 'Power export', de: 'Leistung Einspeisung' },
    14.7: { en: 'Frequency', de: 'Frequenz' },
    15.7: { en: 'Power (absolute value)', de: 'Leistung (Betrag)' },
    16.7: { en: 'Power (import minus export)', de: 'Leistung (Bezug minus Einspeisung)' },
};
for (const phase of [1, 2, 3]) {
    const first = phase * 20;
    NAMES[`${first + 1}.8`] = { en: `Energy import L${phase}`, de: `Zählerstand Bezug L${phase}` };
    NAMES[`${first + 2}.8`] = { en: `Energy export L${phase}`, de: `Zählerstand Einspeisung L${phase}` };
    NAMES[`${first + 1}.7`] = { en: `Power import L${phase}`, de: `Leistung Bezug L${phase}` };
    NAMES[`${first + 2}.7`] = { en: `Power export L${phase}`, de: `Leistung Einspeisung L${phase}` };
    NAMES[`${first + 11}.7`] = { en: `Current L${phase}`, de: `Strom L${phase}` };
    NAMES[`${first + 12}.7`] = { en: `Voltage L${phase}`, de: `Spannung L${phase}` };
    NAMES[`${first + 16}.7`] = {
        en: `Power L${phase} (import minus export)`,
        de: `Leistung L${phase} (Bezug minus Einspeisung)`,
    };
}

// Values whose meaning is only defined for the complete OBIS ID
const SPECIAL_NAMES = {
    97.97: { en: 'Error code', de: 'Fehlercode' }, // F.F
    '1-0:97.97.0*255': { en: 'Error code', de: 'Fehlercode' },
    '1-0:0.0.9*255': { en: 'Device ID', de: 'Geräte-ID' },
    '1-0:96.1.0*255': { en: 'Device ID', de: 'Geräte-ID' },
    '1-0:96.5.0*255': { en: 'Status word', de: 'Statuswort' },
    '1-0:96.50.1*1': { en: 'Manufacturer', de: 'Hersteller' },
    '129-129:199.130.3*255': { en: 'Manufacturer', de: 'Hersteller' },
    '1-0:81.7.1*255': { en: 'Phase angle voltage L2 to L1', de: 'Phasenwinkel Spannung L2 zu L1' },
    '1-0:81.7.2*255': { en: 'Phase angle voltage L3 to L1', de: 'Phasenwinkel Spannung L3 zu L1' },
    '1-0:81.7.4*255': { en: 'Phase angle current to voltage L1', de: 'Phasenwinkel Strom zu Spannung L1' },
    '1-0:81.7.15*255': { en: 'Phase angle current to voltage L2', de: 'Phasenwinkel Strom zu Spannung L2' },
    '1-0:81.7.26*255': { en: 'Phase angle current to voltage L3', de: 'Phasenwinkel Strom zu Spannung L3' },
};

// Energy of the last days, sent by some electricity meters as last part of the OBIS ID, e.g. 1-0:1.8.0*96
// see https://tasmota.github.io/docs/Smart-Meter-Interface/
const LAST_DAYS = {
    96: { en: 'last day', de: 'letzter Tag' },
    97: { en: 'last 7 days', de: 'letzte 7 Tage' },
    98: { en: 'last 30 days', de: 'letzte 30 Tage' },
    99: { en: 'last 365 days', de: 'letzte 365 Tage' },
};

const TEXTS = {
    tariff: { en: 'tariff', de: 'Tarif' },
    previous: { en: 'previous value', de: 'Vorwert' },
    raw: { en: 'raw value', de: 'Rohwert' },
    value: { en: 'value', de: 'Wert' },
};

function isElectricity(obis) {
    // many D0 meters send the ID without medium
    return obis.getMedium() === undefined || obis.getMedium() === 1;
}

function isCurrentValue(obis) {
    return obis.getPreviousMeasurement() === undefined || obis.getPreviousMeasurement() === 255;
}

/**
 * Role of a state
 *
 * @param {object} obis ObisMeasurement of smartmeter-obis
 * @param {string} type common.type of the state
 * @param {string} [unit] unit of the value
 * @returns {string} role
 */
function getRole(obis, type, unit) {
    if (type !== 'number') {
        return type === 'string' ? 'text' : type === 'boolean' ? 'indicator' : 'state';
    }
    if (obis.getMedium() === 7 && /^(m³|m3)$/.test(unit)) {
        return 'value.energy'; // official role for gas
    }
    const entry = UNIT_ROLES.find(([regex]) => regex.test(unit));
    if (!entry) {
        return 'value';
    }
    const role = entry[1];
    // Only the meter readings and the present power, no maximum values or values of previous periods
    const measureType = { 'value.energy': 8, 'value.power': 7 }[role];
    if (measureType && obis.getMeasureType() === measureType && isElectricity(obis) && isCurrentValue(obis)) {
        if (IMPORT.includes(obis.getMeasurement())) {
            return `${role}.consumed`;
        }
        if (EXPORT.includes(obis.getMeasurement())) {
            return `${role}.produced`;
        }
    }
    return role;
}

/**
 * Readable name of an OBIS value
 *
 * @param {object} obis ObisMeasurement of smartmeter-obis
 * @param {'en' | 'de'} language language of the name
 * @returns {string} name
 */
function getName(obis, language) {
    const special = SPECIAL_NAMES[obis.idToString()];
    if (special) {
        return special[language];
    }
    const known = isElectricity(obis) && NAMES[`${obis.getMeasurement()}.${obis.getMeasureType()}`];
    if (!known) {
        const resolved = ObisNames.resolveObisName(obis, language);
        // smartmeter-obis combines the name of several parts, without the main parts it says nothing, e.g. "(Total)"
        const isUseful =
            resolved.customName ||
            (resolved.measurementName && (resolved.measurementTypeName || obis.getMedium() > 1));
        return isUseful ? resolved.obisName : obis.idToString();
    }
    let name = known[language];
    const tariff = obis.getTariffRate();
    if (tariff && tariff !== 255) {
        name += ` ${TEXTS.tariff[language]} ${tariff}`;
    }
    if (!isCurrentValue(obis)) {
        const previous = obis.getPreviousMeasurement();
        if (LAST_DAYS[previous] && obis.getChannel() === 0 && tariff === 0) {
            // energy of this time and no meter reading
            name = `${name.replace('Zählerstand ', '')} (${LAST_DAYS[previous][language]})`;
        } else if (previous < 100) {
            name += ` (${TEXTS.previous[language]} ${previous})`;
        } else {
            name += ` (*${previous})`;
        }
    }
    return name;
}

/**
 * Readable name of a state
 *
 * @param {object} obis ObisMeasurement of smartmeter-obis
 * @param {string} key last part of the state ID: value, value2, value3, ... or rawvalue
 * @param {'en' | 'de'} language language of the name
 * @returns {string} name
 */
function getStateName(obis, key, language) {
    const name = getName(obis, language);
    if (key === 'rawvalue') {
        return `${name} (${TEXTS.raw[language]})`;
    }
    return key === 'value' ? name : `${name} (${TEXTS.value[language]} ${key.substring(5)})`;
}

module.exports = { getRole, getName, getStateName };
