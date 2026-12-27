const assert = require('node:assert/strict');
const { ObisMeasurement } = require('smartmeter-obis');
const { getRole, getName, getStateName } = require('../../lib/states');

describe('lib/states', () => {
    describe('getRole', () => {
        const tests = [
            ['1-0:1.8.0*255', 'kWh', 'value.energy.consumed'],
            ['1-0:1.8.1*255', 'kWh', 'value.energy.consumed'],
            ['1.8.0', 'kWh', 'value.energy.consumed'],
            ['1-0:2.8.0*255', 'kWh', 'value.energy.produced'],
            ['1-0:21.8.0*255', 'kWh', 'value.energy.consumed'],
            ['1-0:1.8.0*96', 'kWh', 'value.energy'],
            ['1.8.0*01', 'kWh', 'value.energy'],
            ['6-0:1.8.0*255', 'MWh', 'value.energy'],
            ['6.8', 'MWh', 'value.energy'],
            ['1-0:3.8.0*255', 'varh', 'value.energy.reactive'],
            ['1-0:1.7.0*255', 'W', 'value.power.consumed'],
            ['1-0:2.7.0*255', 'kW', 'value.power.produced'],
            ['1-0:16.7.0*255', 'W', 'value.power'],
            ['1-0:36.7.0*255', 'W', 'value.power'],
            ['1.6.0', 'kW', 'value.power'],
            ['1-0:3.7.0*255', 'var', 'value.power.reactive'],
            ['1-0:32.7.0*255', 'V', 'value.voltage'],
            ['1-0:31.7.0*255', 'A', 'value.current'],
            ['1-0:14.7.0*255', 'Hz', 'value.frequency'],
            ['1-0:96.50.0*2', '°C', 'value.temperature'],
            ['9.4', 'C', 'value.temperature'],
            ['6.27', 'm3ph', 'value.flow'],
            ['7-0:3.0.0*255', 'm³', 'value.energy'],
            ['6.26', 'm3', 'value'],
            ['1-0:81.7.1*255', '°', 'value'],
            ['1-0:9.7.0*255', 'VA', 'value'],
            ['0.9.1', undefined, 'value'],
        ];
        for (const [id, unit, role] of tests) {
            it(`${id} in ${unit} is ${role}`, () => {
                assert.equal(getRole(new ObisMeasurement(id), 'number', unit), role);
            });
        }

        it('uses the type of the state', () => {
            const obis = new ObisMeasurement('1-0:1.8.0*255');
            assert.equal(getRole(obis, 'string', 'kWh'), 'text');
            assert.equal(getRole(obis, 'boolean'), 'indicator');
        });
    });

    describe('getName', () => {
        const tests = [
            ['1-0:1.8.0*255', 'Energy import', 'Zählerstand Bezug'],
            ['1.8.0', 'Energy import', 'Zählerstand Bezug'],
            ['1-0:1.8.2*255', 'Energy import tariff 2', 'Zählerstand Bezug Tarif 2'],
            ['1-0:2.8.0*255', 'Energy export', 'Zählerstand Einspeisung'],
            ['1-0:1.8.0*97', 'Energy import (last 7 days)', 'Bezug (letzte 7 Tage)'],
            ['1-0:1.8.0*100', 'Energy import (*100)', 'Zählerstand Bezug (*100)'],
            ['1.8.0*97', 'Energy import (previous value 97)', 'Zählerstand Bezug (Vorwert 97)'],
            ['1-1:1.8.1*02', 'Energy import tariff 1 (previous value 2)', 'Zählerstand Bezug Tarif 1 (Vorwert 2)'],
            ['1-0:1.7.255*255', 'Power import', 'Leistung Bezug'],
            ['1-0:16.7.0*255', 'Power (import minus export)', 'Leistung (Bezug minus Einspeisung)'],
            ['1-0:52.7.0*255', 'Voltage L2', 'Spannung L2'],
            ['1-0:71.7.0*255', 'Current L3', 'Strom L3'],
            ['1-0:36.7.0*255', 'Power L1 (import minus export)', 'Leistung L1 (Bezug minus Einspeisung)'],
            ['1-0:81.7.26*255', 'Phase angle current to voltage L3', 'Phasenwinkel Strom zu Spannung L3'],
            ['F.F', 'Error code', 'Fehlercode'],
            ['1-0:96.50.1*1', 'Manufacturer', 'Hersteller'],
            // names of smartmeter-obis
            ['6.8', 'Heat quantity Nb', 'Heat quantity Nb'],
            ['6-0:1.8.0*255', 'Heat (Total)', 'Wärme (Total)'],
            // names of smartmeter-obis which say nothing: "(Total)", "Service entry (T1)"
            ['7-0:3.0.0*255', '7-0:3.0.0*255', '7-0:3.0.0*255'],
            ['0-0:96.1.1*255', '0-0:96.1.1*255', '0-0:96.1.1*255'],
        ];
        for (const [id, en, de] of tests) {
            it(`${id} is "${en}"`, () => {
                const obis = new ObisMeasurement(id);
                assert.equal(getName(obis, 'en'), en);
                assert.equal(getName(obis, 'de'), de);
            });
        }
    });

    it('getStateName distinguishes the states of a value', () => {
        const obis = new ObisMeasurement('1-0:1.8.0*255');
        assert.equal(getStateName(obis, 'value', 'de'), 'Zählerstand Bezug');
        assert.equal(getStateName(obis, 'value2', 'de'), 'Zählerstand Bezug (Wert 2)');
        assert.equal(getStateName(obis, 'value12', 'en'), 'Energy import (value 12)');
        assert.equal(getStateName(obis, 'rawvalue', 'en'), 'Energy import (raw value)');
    });
});
