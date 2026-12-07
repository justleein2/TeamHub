import test from 'node:test';
import assert from 'node:assert/strict';
import { toDate } from '../../src/lib/format.js';
test('zero epoch', () => assert.deepEqual(toDate(0), new Date(0)));
test('invalid Date', () => assert.ok(toDate(new Date(NaN)) === null));
test('invalid timestamp shape', () => assert.equal(toDate({toDate:42}), null));
test('invalid timestamp return', () => assert.ok(toDate({toDate:()=>new Date(NaN)}) === null));
test('timestamp returning a non-Date value', () => assert.equal(toDate({toDate:()=>123}), null));
test('timestamp conversion throws', () => assert.equal(toDate({toDate:()=>{throw new Error('Invalid timestamp');}}), null));
