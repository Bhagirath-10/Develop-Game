// The shared rules: names, codes, the small maths.   node --test server/sabha/test/
import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../rules.js';

test('names: short, clean letters (Latin or Devanagari), trimmed', () => {
  assert.deepEqual(R.cleanName('  Veer   Singh '), { ok: true, name: 'Veer Singh' });
  assert.deepEqual(R.cleanName('वीर'), { ok: true, name: 'वीर' });
  assert.equal(R.cleanName('x').why, 'short');
  assert.equal(R.cleanName('a name far too long to fit').why, 'long');
  assert.equal(R.cleanName('<b>hi</b>').why, 'chars');
  assert.equal(R.cleanName('12345').why, 'chars');
  assert.equal(R.cleanName('Ra\u200bvi').name, 'Ravi');          // hidden characters taken out
});

test('names: rude words refused in English, Hindi and in leet spelling; place names that merely contain them pass', () => {
  for (const n of ['fuck you', 'F u c k', 'fuuuck', 'Sh1thead', 'Ch0tiya', 'chuuutiya', 'चूतिया', 'madarchod', 'Ass', 'mc bc', 'kys']) assert.equal(R.cleanName(n).why, 'rude', n);
  for (const n of ['Assam', 'Shitala', 'Grapes', 'Titan', 'Glass', 'Scunthorpe Jr']) assert.equal(R.cleanName(n).ok, true, n);
});

test("names: the story's heroes stay unique, and reserved words are refused", () => {
  for (const n of ['Arjuna', 'arjun 2', 'Bh1ma', 'KARNA', 'अर्जुन', 'Krishna']) assert.equal(R.cleanName(n).why, 'story', n);
  for (const n of ['Admin', 'Sabha', 'server']) assert.equal(R.cleanName(n).why, 'reserved', n);
});

test('room codes: five letters a phone types easily, no 0/O/1/I/L', () => {
  assert.equal(R.validCode('K7Q2M'), true);
  assert.equal(R.validCode('K7Q2'), false);
  assert.equal(R.validCode('O0I1L'), false);
  assert.equal(R.cleanCode(' k7q-2m '), 'K7Q2M');
});

test('maths: the forward of a yaw, a line crossed, an arrow flight, the rings', () => {
  const f = R.fwdOf(Math.PI);                 // the game's yaw pi faces north
  assert.ok(Math.abs(f[0]) < 1e-9 && Math.abs(f[1] - 1) < 1e-9);
  assert.ok(R.crossed([0, 5], [0, -5], [0, 0], [1, 0], 10) > 0.49);
  assert.equal(R.crossed([30, 5], [30, -5], [0, 0], [1, 0], 10), -1);
  const o = [0, 0, 1.5], q = [0, 30, 4], T = 1, g = 9.8;
  const v = [(q[0] - o[0]) / T, (q[1] - o[1]) / T, (q[2] - o[2]) / T + 0.5 * g * T];
  assert.ok(R.arrowMiss(o, v, q) < 0.05);
  assert.equal(R.ringScore(0.05), 10); assert.equal(R.ringScore(0.5), 4); assert.equal(R.ringScore(3), 0);
  assert.equal(R.isDay(17.9), true); assert.equal(R.isDay(18), false); assert.equal(R.isDay(5.9), false);
});
