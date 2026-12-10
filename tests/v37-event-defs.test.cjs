'use strict';
// V37.D1 event/origin/calendar data contracts. Full 20x365 storm run: node tools/validate_events.cjs
const test = require('node:test'), assert = require('node:assert/strict');
const V = require('../tools/validate_events.cjs');
const events = V.load('data/events-v37.json'), calendar = V.load('data/calendar-v37.json'), origins = V.load('data/origins-v37.json');
const clone = x => JSON.parse(JSON.stringify(x));
const errsWith = mutate => { const d = clone(events); mutate(d); return V.validateEvents(d).errs; };

test('V37 data files validate with no schema errors', () => {
  assert.deepEqual(V.validateEvents(events).errs, []);
  assert.deepEqual(V.validateCalendar(calendar).errs, []);
  assert.deepEqual(V.validateOrigins(origins).errs, []);
  assert.ok(events.events.length >= 40, 'need >= 40 events');
  assert.ok(origins.origins.length >= 6, 'need >= 6 origins');
  for (const c of V.CATEGORIES) assert.ok(events.events.some(e => e.category === c), `category ${c} covered`);
});

test('V37 validator rejects unsafe or malformed definitions', () => {
  const at = id => d => d.events.find(e => e.id === id);
  const flood = 'EV.SEASON.RAIN.FLOOD', thr = 'EV.HOLIDAY.LEBARAN.THR', pet = 'EV.KOS.PET.SICK';
  assert.ok(errsWith(d => { at(flood)(d).preconditions = { field: 'process.exit', eq: 1 }; }).some(e => /not in allowlist/.test(e)));
  assert.ok(errsWith(d => { at(flood)(d).preconditions = { field: 'world.weather', eq: 'hujan' }; }).some(e => /bad value/.test(e)), 'enum case must match engine "Hujan"');
  assert.ok(errsWith(d => { at(flood)(d).preconditions = { field: 'world.weather', lt: 3 }; }).some(e => /not allowed for enum/.test(e)));
  assert.ok(errsWith(d => { at(flood)(d).effects.push({ op: 'player.cash.add', amount: 1 }); }).some(e => /not in allowlist/.test(e)));
  assert.ok(errsWith(d => { at(thr)(d).effects[0].days = 90; }).some(e => /outside/.test(e)));
  assert.ok(errsWith(d => { at(pet)(d).effects[0].source = 'externalIncome'; }).some(e => /negative amount must be externalExpense/.test(e)));
  assert.ok(errsWith(d => { at(flood)(d).probability = 0; }).some(e => /probability/.test(e)));
  assert.ok(errsWith(d => { delete at(flood)(d).cooldown; }).some(e => /cooldown/.test(e)));
  assert.ok(errsWith(d => { d.events.push(clone(at(flood)(d))); }).some(e => /duplicate id/.test(e)));
  assert.ok(errsWith(d => { at(flood)(d).parent = 'EV.NOPE'; }).some(e => /parent/.test(e)));
  assert.ok(errsWith(d => { const c = clone(at('EV.KOS.PET.MESS')(d)); c.id = 'EV.KOS.PET.MESS2'; d.events.push(c); }).some(e => /duplicate wrapper/.test(e)), 'no duplicate scripted hook');
  assert.ok(errsWith(d => { at(thr)(d).kind = 'stochastic'; at(thr)(d).scope = 'npc'; }).some(e => /targets only on world|not allowed/.test(e)));
});

test('V37 DSL evaluates without eval and missing fields never match', () => {
  const s = { 'world.weather': 'Hujan', 'npc.health': 30, 'npc.observes': ['lebaran'] }, get = f => s[f];
  assert.equal(V.evalDsl({ all: [{ field: 'world.weather', eq: 'Hujan' }, { field: 'npc.health', lt: 40 }] }, get), true);
  assert.equal(V.evalDsl({ any: [{ field: 'npc.observes', has: 'natal' }, { not: { field: 'npc.health', gte: 40 } }] }, get), true);
  assert.equal(V.evalDsl({ field: 'npc.mood', lt: 100 }, get), false);
  assert.equal(V.evalDsl({ not: { field: 'npc.mood', lt: 100 } }, get), true, 'not(missing) documented as true; use positive guards');
});

test('V37 calendar is fixed, deterministic and holiday-shifting', () => {
  const d1 = V.dateOf(calendar, 1);
  assert.deepEqual([d1.year, d1.month, d1.dayOfMonth, d1.weekday, d1.season, d1.campusPhase], [1, 7, 1, 0, 'kemarau', 'libur']);
  assert.equal(V.dateOf(calendar, 47).dayOfMonth, 17); // 17 Agustus at game day 47
  const r = V.occurrences(calendar, 2000).filter(o => o.id === 'ramadan').map(o => o.start);
  for (let i = 1; i < r.length; i++) assert.ok([354, 355].includes(r[i] - r[i - 1]), 'lunar spacing 354/355');
  for (let i = 1; i < r.length; i++) assert.ok([5, 6].includes((r[i - 1] % 360 - r[i] % 360 + 360) % 360), 'Ramadan moves 5-6 days earlier each 360-day year');
  assert.deepEqual(V.occurrences(calendar, 800), V.occurrences(calendar, 800));
});

test('V37 storm simulation stays under caps, is reproducible and conserves transfers', () => {
  const r = V.simulate({ events, calendar, origins }, { seeds: 3, days: 365 });
  assert.deepEqual(r.violations, []);
  for (const c of V.CATEGORIES) assert.ok(r.categoryMaxPerDay[c] <= events.limits.categoryCapsPerDay[c], c);
  assert.ok(r.npcMaxPerDay <= events.limits.perNpcPerDay && r.roomMaxPerDay <= events.limits.perRoomPerDay && r.totalMaxPerDay <= events.limits.totalPerDay);
  assert.equal(r.duplicateEventIds, 0);
  assert.equal(r.arisanImbalance, 0);
  assert.equal(r.paydayImbalance, 0);
  assert.equal(r.determinism.seed1Replay, true);
  assert.equal(r.determinism.distinctDigests, 3, 'different seeds produce different worlds');
  assert.equal(r.chains.injuries, r.chains.clinic, 'every injury reaches clinic');
  assert.ok(r.chains.incomeLossDays > 0 && r.chains.mudikDepart > 0);
  assert.ok(r.fired['EV.HOLIDAY.LEBARAN.THR'] <= 3 * 2, 'THR at most once per Lebaran occurrence per seed');
});
