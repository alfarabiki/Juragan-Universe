#!/usr/bin/env node
'use strict';
// V37.D1 validator for data/events-v37.json, data/origins-v37.json, data/calendar-v37.json
// plus a pure-function event-storm simulation. No eval, no dependencies, no state mutation of the game.
// The allowlists below ARE the contract: runtime (V37 living-npc) must use the same field/op names.
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const load = f => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));

const CATEGORIES = ['season', 'utility', 'market', 'holiday', 'campus', 'community', 'household', 'social', 'romance', 'guest', 'pet', 'noise', 'health', 'work'];
const PLACES = ['home', 'work', 'warung', 'kos', 'gym', 'laundry', 'retail', 'cafe', 'park', 'hospital', 'away'];
const ROLES = ['Mahasiswa', 'Pekerja', 'Pengemudi', 'Warga'];
const DISTRICTS = ['Kampung', 'Perkantoran', 'Kampus', 'Terminal', 'Perumahan', 'Pasar', 'Bali'];
const HOLIDAYS = ['ramadan', 'lebaran', 'iduladha', 'kemerdekaan', 'natal', 'tahunbaru', 'imlek', 'nyepi'];
const OBSERVANCES = ['lebaran', 'natal', 'imlek', 'nyepi'];
const ARCHETYPES = ['mahasiswa_pagi', 'mahasiswa_malam', 'pekerja_kantor', 'pekerja_shift', 'ojek_harian', 'pedagang_pasar', 'pengurus_rumah', 'pensiunan'];
const OVERRIDES = ['puasa', 'belajar', 'hemat', 'lembur', 'istirahat'];
const PAY = ['bulanan25', 'awalBulan', 'harian', 'kiriman'];
const CAMPUS = ['kuliah', 'uts', 'uas', 'libur', 'ospek'];
const INCIDENTS = ['guestNoise', 'noise', 'cat', 'wifi', 'sleep', 'heat', 'rain', 'broken', 'petNoise', 'curfew', 'flood']; // neighborhood.js cases + V37 additions petNoise/curfew/flood

// DSL field allowlist. status: exists (stored today), derived (computed from existing state), new (needs migration).
const F = (scope, type, source, status, extra = {}) => ({ scope, type, source, status, ...extra });
const FIELDS = {
  'world.weather': F('world', 'enum', 's.weather', 'exists', { values: ['Cerah', 'Hujan'] }),
  'world.minute': F('world', 'int', 's.minute', 'exists'),
  'world.day': F('world', 'int', 's.day', 'exists'),
  'world.month': F('world', 'int', 'calendar(s.day, s.calendar)', 'derived'),
  'world.dayOfMonth': F('world', 'int', 'calendar(s.day, s.calendar)', 'derived'),
  'world.weekday': F('world', 'int', '(s.day-1+s.calendar.startWeekday)%7, 0=Senin', 'derived'),
  'world.year': F('world', 'int', 'calendar(s.day, s.calendar)', 'derived'),
  'world.season': F('world', 'enum', 'calendar.seasons[month]', 'derived', { values: ['hujan', 'pancaroba', 'kemarau'] }),
  'world.holidays': F('world', 'tags', 'calendar holidays active today', 'derived', { values: HOLIDAYS }),
  'world.campusPhase': F('world', 'enum', 'calendar.campus segments', 'derived', { values: CAMPUS }),
  'world.district': F('world', 'enum', 's.origin.district', 'exists', { values: DISTRICTS }),
  'world.powerOut': F('world', 'bool', 's.lifeEvents.power.until > now', 'new'),
  'world.waterOut': F('world', 'bool', 's.lifeEvents.water.until > now', 'new'),
  'world.kosOpen': F('world', 'bool', 's.business.kos.open', 'exists'),
  'world.warungOpen': F('world', 'bool', 's.business.warung.open', 'exists'),
  'world.cafeOpen': F('world', 'bool', 's.cafe.open', 'exists'),
  'world.gymOpen': F('world', 'bool', 's.business.gym.open', 'exists'),
  'npc.id': F('npc', 'int', 'n.id', 'exists'),
  'npc.role': F('npc', 'enum', 'n.role', 'exists', { values: ROLES }),
  'npc.age': F('npc', 'int', 'n.life.age', 'exists'),
  'npc.budget': F('npc', 'int', 'n.budget', 'exists'),
  'npc.spendable': F('npc', 'int', 'JU.spendable(s,n)', 'derived'),
  'npc.mood': F('npc', 'int', 'n.life.mood', 'exists'),
  'npc.sleep': F('npc', 'int', 'n.life.sleep', 'exists'),
  'npc.energy': F('npc', 'int', 'n.energy', 'exists'),
  'npc.hunger': F('npc', 'int', 'n.hunger', 'exists'),
  'npc.health': F('npc', 'int', 'n.health.condition', 'exists'),
  'npc.injured': F('npc', 'bool', '!!n.health.injury', 'derived'),
  'npc.place': F('npc', 'enum', 'n.journey.place', 'exists', { values: PLACES }),
  'npc.inTransit': F('npc', 'bool', '!!n.journey.target', 'derived'),
  'npc.tenant': F('npc', 'bool', 'n.tenant', 'exists'),
  'npc.member': F('npc', 'bool', 'n.member', 'exists'),
  'npc.hasPet': F('npc', 'bool', 'n.habits.pet', 'exists'),
  'npc.petCare': F('npc', 'int', 'n.habits.petCare', 'exists'),
  'npc.noise': F('npc', 'int', 'n.habits.noise', 'exists'),
  'npc.streams': F('npc', 'bool', 'n.habits.stream', 'exists'),
  'npc.socialInterest': F('npc', 'int', 'n.social.interest', 'exists'),
  'npc.relationshipStage': F('npc', 'enum', 'n.relationship.stage', 'exists', { values: ['single', 'dating', 'committed'] }),
  'npc.dependents': F('npc', 'int', 'n.household.dependents', 'exists'),
  'npc.savings': F('npc', 'int', 'n.household.savings', 'exists'),
  'npc.fatigue': F('npc', 'int', 'n.training.fatigue', 'exists'),
  'npc.away': F('npc', 'bool', 'n.away !== null', 'new'),
  'npc.rantau': F('npc', 'bool', 'n.life.rantau', 'new'),
  'npc.observes': F('npc', 'tags', 'n.life.observances', 'new', { values: OBSERVANCES }),
  'npc.paySchedule': F('npc', 'enum', 'n.household.paySchedule', 'new', { values: PAY }),
  'npc.archetype': F('npc', 'enum', 'n.schedule.archetype', 'new', { values: ARCHETYPES }),
  'npc.arisanMember': F('npc', 'bool', 'n.household.arisan', 'new'),
  'room.id': F('room', 'int', 'r.id', 'exists'),
  'room.floor': F('room', 'int', 'r.floor (V16)', 'exists'),
  'room.clean': F('room', 'int', 'r.clean', 'exists'),
  'room.condition': F('room', 'int', 'r.condition', 'exists'),
  'room.comfort': F('room', 'int', 'r.comfort', 'exists'),
  'room.rulesPets': F('room', 'bool', 'r.rules.pets', 'exists'),
  'room.rulesQuiet': F('room', 'bool', 'r.rules.quiet', 'exists'),
  'room.rulesGuests': F('room', 'bool', 'r.rules.guests', 'exists'),
  'room.hasCooling': F('room', 'bool', 'fixture fan|ac condition>=20', 'derived'),
  'room.tenantPresent': F('room', 'bool', 'tenant journey.place==="kos" && !target', 'derived'),
  'room.guestVisiting': F('room', 'bool', 's.guestVisits status==="visiting" for room', 'derived'),
  'room.openIncidents': F('room', 'int', 's.incidents open count for room', 'derived'),
  'room.openIncidentKinds': F('room', 'tags', 's.incidents open kinds for room (existing dedup key)', 'derived', { values: INCIDENTS }),
  'room.overdueCase': F('room', 'bool', 'open incident age >= 1440 && !escalated', 'derived'),
  'room.curfew': F('room', 'int', 'r.rules.curfew (default 1260 = guests.js hard-coded 21:00)', 'new'),
};
const OPS_BY_TYPE = { int: ['eq', 'ne', 'lt', 'lte', 'gt', 'gte', 'in'], enum: ['eq', 'ne', 'in'], bool: ['eq', 'ne'], tags: ['has'] };
const DSL_LIMITS = { maxDepth: 4, maxNodes: 24 };

// Effect op allowlist. num/int: [min,max]; range:true allows [lo,hi] seeded uniform draw inside bounds.
const TARGETS = ['self', 'neighbour', 'partner', 'friend'];
const P = { int: (min, max, range = false) => ({ kind: 'int', min, max, range }), num: (min, max) => ({ kind: 'num', min, max }), en: values => ({ kind: 'enum', values }), str: () => ({ kind: 'str' }) };
const NPC = ['npc', 'room', 'world:npc'], ROOM = ['room', 'world:room'], ANY = ['npc', 'room', 'world', 'world:npc', 'world:room'];
const EFFECTS = {
  'npc.budget.add': { on: NPC, params: { amount: P.int(-300000, 500000, true), source: P.en(['externalIncome', 'externalExpense']) }, writes: 'n.budget via household settlement; s.externalIncome|externalExpense' },
  'npc.budget.addIncomeDays': { on: NPC, params: { days: P.int(1, 31, true), source: P.en(['externalIncome']) }, writes: 'n.budget += n.income*days via household settlement; s.externalIncome' },
  'npc.income.mul': { on: NPC, params: { factor: P.num(0.3, 1.5), days: P.int(1, 14) }, writes: 'n.household.incomeMods[] (new) read by household.beforeTick' },
  'npc.mood.add': { on: NPC, params: { amount: P.int(-25, 25, true) }, writes: 'n.life.mood clamp 0..100' },
  'npc.sleep.add': { on: NPC, params: { amount: P.int(-30, 20, true) }, writes: 'n.life.sleep clamp 0..100' },
  'npc.energy.add': { on: NPC, params: { amount: P.int(-30, 20, true) }, writes: 'n.energy clamp 0..100' },
  'npc.hunger.add': { on: NPC, params: { amount: P.int(-30, 30, true) }, writes: 'n.hunger clamp 0..100' },
  'npc.health.add': { on: NPC, params: { amount: P.int(-30, 0, true) }, writes: 'n.health.condition clamp 0..100' },
  'npc.injury.set': { on: NPC, params: { kind: P.en(['keseleo', 'luka_motor', 'demam', 'flu']), severity: P.en(['ringan', 'sedang']) }, writes: 'n.health.injury {status:"untreated"} only if null -> existing life.js hospital chain' },
  'npc.away.set': { on: NPC, params: { days: P.int(1, 21, true), reason: P.en(['mudik', 'libur_semester']) }, writes: 'n.away {until,reason} (new); journey.place="away"' },
  'npc.connection.add': { on: NPC, params: { amount: P.int(-10, 10, true) }, needsTarget: true, writes: 'n.social.connections reciprocal' },
  'npc.invite.place': { on: NPC, params: { place: P.en(['warung', 'cafe', 'park']) }, needsTarget: true, writes: 'n.social.invitation (existing life.js plan, not guaranteed arrival)' },
  'npc.guest.invite': { on: NPC, params: {}, needsTarget: true, writes: 'guests.offer() existing (room rules, curfew, consent)' },
  'npc.schedule.override': { on: NPC, params: { archetype: P.en(OVERRIDES), days: P.int(1, 30) }, writes: 'n.schedule.override (new)' },
  'npc.pet.adopt': { on: NPC, params: {}, writes: 'n.habits.pet=true only if room.rules.pets' },
  'npc.arisan.rotate': { on: ['world:npc'], params: { contribution: P.int(10000, 100000) }, writes: 'conserved transfer among targets; s.lifeEvents.arisan.order' },
  'npc.payday.release': { on: ['world:npc'], params: { schedule: P.en(['bulanan25', 'kiriman', 'awalBulan']) }, writes: 'n.household.accrued -> n.budget (new, V38)' },
  'npc.memory.add': { on: NPC, params: { text_id: P.str() }, writes: 'n.memory (bounded 8)' },
  'room.clean.add': { on: ROOM, params: { amount: P.int(-30, 0, true) }, writes: 'r.clean clamp' },
  'room.condition.add': { on: ROOM, params: { amount: P.int(-25, 0, true) }, writes: 'r.condition clamp' },
  'room.incident.open': { on: ROOM, params: { kind: P.en(INCIDENTS) }, writes: 'neighborhood incident() (dedup per room/kind/day)' },
  'world.demand.mul': { on: ANY, params: { sector: P.en(['warung', 'cafe', 'gym', 'laundry', 'retail', 'kos', 'park']), factor: P.num(0, 2), minutes: P.int(30, 20160) }, writes: 's.lifeEvents.modifiers[] (new), read by spawn/choose' },
  'world.price.mul': { on: ANY, params: { item: P.en(['all', 'beras', 'telur', 'kopi', 'mie']), factor: P.num(0.8, 1.5), days: P.int(1, 21) }, writes: 's.lifeEvents.modifiers[] read by marketFactor()' },
  'world.power.outage': { on: ANY, params: { minutes: P.int(30, 480, true) }, writes: 's.lifeEvents.power.until (new)' },
  'world.water.outage': { on: ANY, params: { minutes: P.int(60, 720, true) }, writes: 's.lifeEvents.water.until (new)' },
  'world.decor.set': { on: ANY, params: { theme: P.en(['ramadan', 'lebaran', 'merdeka', 'natal', 'imlek', 'tahunbaru']), days: P.int(1, 31) }, writes: 's.lifeEvents.decor (render-only)' },
  'story.inbox': { on: ANY, params: { text_id: P.str() }, writes: 's.events (bounded 100) + V30 envelope' },
};
const REQUIRED = ['id', 'parent', 'category', 'kind', 'scope', 'title_id', 'implementedBy', 'window', 'preconditions', 'probability', 'cooldown', 'globalCapPerDay', 'oncePer', 'effects', 'emits', 'subscribers', 'uiSurface', 'assets', 'failureStates', 'tests'];
const UI = ['toast', 'inbox', 'world_marker', 'none'];

// ---------- calendar (pure) ----------
function lunarStart(cal, k) { const l = cal.lunar.ramadan; return l.anchor + Math.floor(k * l.cycleNum / l.cycleDen); }
function solarAbs(cal, id, year) { const x = cal.lunisolar[id]; return (year - 1) * cal.daysPerYear + x.baseDoy + ((year - 1) * x.step) % x.mod; }
function occurrences(cal, maxAbs) { // [{id,k,start,length}] sorted, deterministic, no real date
  const out = [];
  for (let k = 0; lunarStart(cal, k) <= maxAbs + 400; k++) {
    const r = lunarStart(cal, k);
    out.push({ id: 'ramadan', k, start: r, length: cal.lunar.ramadan.length });
    for (const [id, d] of Object.entries(cal.lunar.derived)) out.push({ id, k, start: r + d.offset, length: d.length });
  }
  const years = Math.ceil((maxAbs + 1) / cal.daysPerYear) + 1;
  for (let y = 1; y <= years; y++) {
    for (const id of Object.keys(cal.lunisolar)) out.push({ id, k: y, start: solarAbs(cal, id, y), length: cal.lunisolar[id].length });
    for (const h of cal.fixedHolidays) out.push({ id: h.id, k: y, start: (y - 1) * cal.daysPerYear + (h.month - 1) * cal.daysPerMonth + h.day - 1, length: h.length });
  }
  return out.sort((a, b) => a.start - b.start || a.id.localeCompare(b.id));
}
function dateOf(cal, day) { // day = engine s.day (1-based)
  const c = day - 1 + cal.epoch.startOffset, doy = c % cal.daysPerYear, month = Math.floor(doy / cal.daysPerMonth) + 1, dom = doy % cal.daysPerMonth + 1;
  let phase = cal.campus[cal.campus.length - 1].phase;
  for (const seg of cal.campus) if (month > seg.from[0] || (month === seg.from[0] && dom >= seg.from[1])) phase = seg.phase;
  return { abs: c, year: Math.floor(c / cal.daysPerYear) + 1, month, dayOfMonth: dom, weekday: (day - 1 + cal.epoch.startWeekday) % 7, season: Object.keys(cal.seasons).find(k => cal.seasons[k].includes(month)), campusPhase: phase };
}

// ---------- DSL (no eval) ----------
function checkDsl(node, allowScopes, errs, where, depth = 1, count = { n: 0 }) {
  if (node === null) return;
  if (++count.n > DSL_LIMITS.maxNodes) return errs.push(`${where}: DSL exceeds ${DSL_LIMITS.maxNodes} nodes`);
  if (depth > DSL_LIMITS.maxDepth) return errs.push(`${where}: DSL deeper than ${DSL_LIMITS.maxDepth}`);
  if (typeof node !== 'object' || Array.isArray(node)) return errs.push(`${where}: DSL node must be object`);
  const keys = Object.keys(node);
  if (keys.length === 1 && (keys[0] === 'all' || keys[0] === 'any')) {
    if (!Array.isArray(node[keys[0]]) || !node[keys[0]].length) return errs.push(`${where}: ${keys[0]} needs non-empty array`);
    return node[keys[0]].forEach((c, i) => checkDsl(c, allowScopes, errs, `${where}.${keys[0]}[${i}]`, depth + 1, count));
  }
  if (keys.length === 1 && keys[0] === 'not') return checkDsl(node.not, allowScopes, errs, `${where}.not`, depth + 1, count);
  const f = FIELDS[node.field];
  if (!f) return errs.push(`${where}: field "${node.field}" not in allowlist`);
  if (!allowScopes.includes(f.scope)) errs.push(`${where}: field ${node.field} not usable in scope [${allowScopes}]`);
  const ops = keys.filter(k => k !== 'field');
  if (ops.length !== 1) return errs.push(`${where}: exactly one operator required`);
  const op = ops[0], v = node[op];
  if (!OPS_BY_TYPE[f.type].includes(op)) return errs.push(`${where}: op ${op} not allowed for ${f.type} field ${node.field}`);
  const okVal = x => f.type === 'int' ? Number.isSafeInteger(x) : f.type === 'bool' ? typeof x === 'boolean' : (f.values || []).includes(x);
  if (op === 'in' ? !(Array.isArray(v) && v.length && v.every(okVal)) : !okVal(v)) errs.push(`${where}: bad value ${JSON.stringify(v)} for ${node.field}`);
}
function evalDsl(node, get) {
  if (node === null) return true;
  if (node.all) return node.all.every(c => evalDsl(c, get));
  if (node.any) return node.any.some(c => evalDsl(c, get));
  if (node.not) return !evalDsl(node.not, get);
  const x = get(node.field);
  if (x === undefined || x === null) return false; // missing field never satisfies (safe default)
  if ('eq' in node) return x === node.eq; if ('ne' in node) return x !== node.ne;
  if ('lt' in node) return x < node.lt; if ('lte' in node) return x <= node.lte;
  if ('gt' in node) return x > node.gt; if ('gte' in node) return x >= node.gte;
  if ('in' in node) return node.in.includes(x); if ('has' in node) return x.includes(node.has);
  return false;
}

// ---------- schema validation ----------
const ID_RE = /^EV(\.[A-Z0-9_]+)*$/, EMIT_RE = /^[a-z]+(\.[a-z_]+)+$/;
const isIntArr = (a, lo, hi) => Array.isArray(a) && a.length > 0 && a.every(x => Number.isSafeInteger(x) && x >= lo && x <= hi);
function validateEvents(doc) {
  const errs = [], warns = [];
  if (doc.schemaVersion !== 1) errs.push('schemaVersion must be 1');
  const L = doc.limits || {};
  for (const k of ['totalPerDay', 'perNpcPerDay', 'perRoomPerDay']) if (!Number.isSafeInteger(L[k]) || L[k] < 1) errs.push(`limits.${k} must be int >= 1`);
  for (const c of CATEGORIES) if (!Number.isSafeInteger(L.categoryCapsPerDay?.[c]) || L.categoryCapsPerDay[c] < 1 || L.categoryCapsPerDay[c] > L.totalPerDay) errs.push(`limits.categoryCapsPerDay.${c} must be int 1..totalPerDay`);
  const ids = new Set(), groups = doc.groups || [], events = doc.events || [];
  for (const g of [...groups, ...events]) { if (ids.has(g.id)) errs.push(`duplicate id ${g.id}`); ids.add(g.id); if (!ID_RE.test(g.id || '')) errs.push(`bad id ${g.id}`); }
  for (const g of [...groups, ...events]) {
    if (g.id === 'EV') { if (g.parent !== null) errs.push('root EV parent must be null'); continue; }
    if (!ids.has(g.parent)) errs.push(`${g.id}: parent ${g.parent} missing`);
    else if (!g.id.startsWith(g.parent + '.')) errs.push(`${g.id}: id must extend parent ${g.parent}`);
  }
  const hooks = new Map();
  for (const e of events) {
    const at = e.id;
    for (const k of REQUIRED) if (!(k in e)) errs.push(`${at}: missing ${k}`);
    if (!CATEGORIES.includes(e.category)) errs.push(`${at}: category ${e.category}`);
    if (!['stochastic', 'scheduled', 'chain'].includes(e.kind)) errs.push(`${at}: kind`);
    if (e.kind === 'chain' && !(Array.isArray(e.causedBy) && e.causedBy.length && e.causedBy.every(x => events.some(o => o !== e && o.emits?.includes(x))))) errs.push(`${at}: chain needs causedBy[] emitted by another definition`);
    if (e.kind !== 'chain' && 'causedBy' in e) errs.push(`${at}: causedBy only for chain`);
    if (!['world', 'npc', 'room'].includes(e.scope)) errs.push(`${at}: scope`);
    if (typeof e.title_id !== 'string' || !e.title_id.trim()) errs.push(`${at}: title_id`);
    if (!(typeof e.probability === 'number' && e.probability > 0 && e.probability <= 1)) errs.push(`${at}: probability must be in (0,1]`);
    if (e.kind === 'scheduled' && (e.scope !== 'world' || e.probability !== 1 || !e.oncePer)) errs.push(`${at}: scheduled requires scope world, probability 1, oncePer`);
    if (![null, 'day', 'month', 'year', 'occurrence'].includes(e.oncePer)) errs.push(`${at}: oncePer`);
    if (e.oncePer === 'occurrence' && !e.window?.holiday) errs.push(`${at}: oncePer occurrence needs window.holiday`);
    const cd = e.cooldown;
    if (!cd || !Number.isSafeInteger(cd.days) || cd.days < 1 || cd.days > 400 || cd.entity !== e.scope) errs.push(`${at}: cooldown {entity:=scope, days 1..400} required`);
    if (!Number.isSafeInteger(e.globalCapPerDay) || e.globalCapPerDay < 1 || e.globalCapPerDay > (L.categoryCapsPerDay?.[e.category] ?? 0)) errs.push(`${at}: globalCapPerDay must be 1..category cap`);
    // window
    const w = e.window || {};
    if (!isIntArr(w.minutes, 0, 1435) || w.minutes.length !== 2 || w.minutes[0] > w.minutes[1] || w.minutes.some(m => m % 5)) errs.push(`${at}: window.minutes [start,end] multiples of 5`);
    if ('every' in w && (!Number.isSafeInteger(w.every) || w.every < 5 || w.every % 5)) errs.push(`${at}: window.every`);
    if ('months' in w && !isIntArr(w.months, 1, 12)) errs.push(`${at}: window.months`);
    if ('daysOfMonth' in w && !isIntArr(w.daysOfMonth, 1, 30)) errs.push(`${at}: window.daysOfMonth`);
    if ('weekdays' in w && !isIntArr(w.weekdays, 0, 6)) errs.push(`${at}: window.weekdays`);
    if ('dates' in w && !(Array.isArray(w.dates) && w.dates.length && w.dates.every(d => isIntArr(d, 1, 30) && d.length === 2 && d[0] <= 12))) errs.push(`${at}: window.dates [[month,day]]`);
    if ('holiday' in w && !(HOLIDAYS.includes(w.holiday.id) && isIntArr(w.holiday.offset, -30, 40) && w.holiday.offset[0] <= w.holiday.offset[1])) errs.push(`${at}: window.holiday`);
    for (const k of Object.keys(w)) if (!['minutes', 'every', 'months', 'daysOfMonth', 'weekdays', 'dates', 'holiday'].includes(k)) errs.push(`${at}: window.${k} unknown`);
    // DSL
    const pScopes = e.scope === 'world' ? ['world'] : e.scope === 'npc' ? ['world', 'npc', 'room'] : ['world', 'room', 'npc'];
    checkDsl(e.preconditions, pScopes, errs, `${at}.preconditions`);
    if (e.targets) {
      if (e.scope !== 'world' || !['npc', 'room'].includes(e.targets.kind)) errs.push(`${at}: targets only on world scope, kind npc|room`);
      else checkDsl(e.targets.where, e.targets.kind === 'npc' ? ['world', 'npc'] : ['world', 'room', 'npc'], errs, `${at}.targets.where`);
      if ('max' in e.targets && (!Number.isSafeInteger(e.targets.max) || e.targets.max < 1 || e.targets.max > 64)) errs.push(`${at}: targets.max 1..64`);
    }
    // effects
    if (!Array.isArray(e.effects) || !e.effects.length) errs.push(`${at}: effects required`);
    for (const [i, ef] of (e.effects || []).entries()) {
      const spec = EFFECTS[ef.op], wh = `${at}.effects[${i}]`;
      if (!spec) { errs.push(`${wh}: op ${ef.op} not in allowlist`); continue; }
      const ctx = e.scope === 'world' && ef.op.startsWith('npc.') ? 'world:npc' : e.scope === 'world' && ef.op.startsWith('room.') ? 'world:room' : e.scope;
      if (!spec.on.includes(ctx)) errs.push(`${wh}: op ${ef.op} not allowed in ${ctx}`);
      if (ctx.startsWith('world:') && e.targets?.kind !== ctx.slice(6)) errs.push(`${wh}: ${ef.op} in world scope needs targets.kind ${ctx.slice(6)}`);
      for (const k of Object.keys(ef)) if (k !== 'op' && k !== 'target' && !spec.params[k]) errs.push(`${wh}: unknown param ${k}`);
      if ('target' in ef && !TARGETS.includes(ef.target)) errs.push(`${wh}: target`);
      if ('target' in ef && !ef.op.startsWith('npc.')) errs.push(`${wh}: target only for npc ops`);
      if (spec.needsTarget && (!ef.target || ef.target === 'self')) errs.push(`${wh}: ${ef.op} needs non-self target`);
      for (const [k, p] of Object.entries(spec.params)) {
        const v = ef[k];
        if (v === undefined) { errs.push(`${wh}: missing ${k}`); continue; }
        if (p.kind === 'enum' && !p.values.includes(v)) errs.push(`${wh}: ${k}=${v} not in enum`);
        if (p.kind === 'str' && !(typeof v === 'string' && v.trim())) errs.push(`${wh}: ${k} string`);
        if (p.kind === 'int' || p.kind === 'num') {
          const vals = Array.isArray(v) && p.range ? v : [v];
          if (Array.isArray(v) && (!p.range || v.length !== 2 || v[0] > v[1])) errs.push(`${wh}: ${k} range not allowed/invalid`);
          for (const x of vals) if (!(p.kind === 'int' ? Number.isSafeInteger(x) : Number.isFinite(x)) || x < p.min || x > p.max) errs.push(`${wh}: ${k}=${x} outside [${p.min},${p.max}]`);
        }
      }
      if (ef.op === 'npc.budget.add') { // money direction must match ledger channel; never touches player cash
        const vals = [].concat(ef.amount);
        if (vals.some(x => x > 0) && ef.source !== 'externalIncome') errs.push(`${wh}: positive amount must be externalIncome`);
        if (vals.some(x => x < 0) && ef.source !== 'externalExpense') errs.push(`${wh}: negative amount must be externalExpense`);
        if (vals.some(x => x > 0) && vals.some(x => x < 0)) errs.push(`${wh}: range must not cross zero`);
      }
    }
    if (!Array.isArray(e.emits) || !e.emits.length || !e.emits.every(x => EMIT_RE.test(x))) errs.push(`${at}: emits`);
    for (const k of ['subscribers', 'failureStates', 'tests']) if (!Array.isArray(e[k]) || !e[k].length || !e[k].every(x => typeof x === 'string' && x)) errs.push(`${at}: ${k} non-empty string[]`);
    if (!Array.isArray(e.assets)) errs.push(`${at}: assets array`);
    if (!UI.includes(e.uiSurface)) errs.push(`${at}: uiSurface`);
    // implementation source: new engine or wrapper around exactly one existing hook (no duplicate scripted events)
    if (e.implementedBy !== 'v37') {
      const m = /^existing:(src\/[\w.-]+\.js)#([\w:.()]+)$/.exec(e.implementedBy || '');
      if (!m) errs.push(`${at}: implementedBy must be "v37" or "existing:src/<file>.js#hook"`);
      else {
        if (!fs.existsSync(path.join(ROOT, m[1]))) errs.push(`${at}: ${m[1]} does not exist`);
        if (hooks.has(e.implementedBy)) errs.push(`${at}: duplicate wrapper of ${e.implementedBy} (also ${hooks.get(e.implementedBy)})`);
        hooks.set(e.implementedBy, at);
      }
    }
    if (e.optional === true && !e.preconditions) warns.push(`${at}: optional without gating precondition`);
  }
  return { errs, warns };
}

function validateCalendar(cal) {
  const errs = [];
  if (cal.daysPerMonth !== 30 || cal.monthsPerYear !== 12 || cal.daysPerYear !== 360 || cal.ticksPerDay !== 288 || cal.minutesPerTick !== 5) errs.push('calendar constants must be 30/12/360/288/5');
  if (!Array.isArray(cal.rainChanceByMonth) || cal.rainChanceByMonth.length !== 12 || cal.rainChanceByMonth.some(p => !(p >= 0 && p <= 1))) errs.push('rainChanceByMonth 12 values in [0,1]');
  const months = Object.values(cal.seasons).flat().sort((a, b) => a - b);
  if (months.join() !== '1,2,3,4,5,6,7,8,9,10,11,12') errs.push('seasons must partition months 1..12');
  for (const row of cal.lunar.table) {
    const r = lunarStart(cal, row.k);
    if (row.ramadan !== r || row.lebaran !== r + cal.lunar.derived.lebaran.offset || row.iduladha !== r + cal.lunar.derived.iduladha.offset) errs.push(`lunar table k=${row.k} disagrees with formula`);
  }
  for (const row of cal.lunisolarTable || []) for (const id of Object.keys(cal.lunisolar)) if (row[id] !== solarAbs(cal, id, row.year)) errs.push(`lunisolar ${id} year ${row.year} disagrees with formula`);
  for (const seg of cal.campus) if (!CAMPUS.includes(seg.phase)) errs.push(`campus phase ${seg.phase}`);
  for (const h of cal.fixedHolidays) if (!HOLIDAYS.includes(h.id)) errs.push(`fixed holiday ${h.id}`);
  return { errs };
}

function engineOrigins() { // read legacy V2 origins from source without executing it
  const src = fs.readFileSync(path.join(ROOT, 'src/engine.js'), 'utf8'), body = /const origins=\[(.*?)\];/.exec(src)[1];
  return [...body.matchAll(/\['([^']+)','[^']*','(\w+)',(\d+),(\d+)\]/g)].map(m => ({ title: m[1], district: m[2], cash: +m[3], condition: +m[4] }));
}
function originScore(o, w) { return o.startingCash / w.cashPer + o.warungCondition / w.conditionPer + o.reputation / w.reputationPer + w.skillPoint * Object.values(o.skills).reduce((a, b) => a + b, 0) + w.relationship * o.startingRelationships.length; }
function validateOrigins(doc) {
  const errs = [], legacy = engineOrigins(), B = doc.balance, scores = {};
  if (!Array.isArray(doc.origins) || doc.origins.length < 6) errs.push('need >= 6 origins');
  const ids = new Set();
  for (const o of doc.origins || []) {
    if (ids.has(o.id)) errs.push(`duplicate origin ${o.id}`); ids.add(o.id);
    for (const k of ['id', 'title_id', 'story_id', 'district', 'startingCash', 'warungCondition', 'reputation', 'skills', 'startingRelationships', 'tradeoff_id', 'paidAdvantage']) if (!(k in o)) errs.push(`${o.id}: missing ${k}`);
    if (!DISTRICTS.slice(0, 6).includes(o.district)) errs.push(`${o.id}: district must be an existing engine district`);
    if (!(o.startingCash >= B.cashMin && o.startingCash <= B.cashMax)) errs.push(`${o.id}: startingCash outside engine band`);
    if (!(o.warungCondition >= 60 && o.warungCondition <= 90 && o.reputation >= 60 && o.reputation <= 75)) errs.push(`${o.id}: condition/reputation bounds`);
    const sk = Object.entries(o.skills || {});
    if (sk.map(([k]) => k).sort().join() !== B.skills.slice().sort().join() || sk.some(([, v]) => !Number.isSafeInteger(v) || v < 0 || v > 4) || sk.reduce((a, [, v]) => a + v, 0) !== B.skillPoints) errs.push(`${o.id}: skills must cover ${B.skills} with 0..4 summing to ${B.skillPoints}`);
    if (!Array.isArray(o.startingRelationships) || o.startingRelationships.length < 1 || o.startingRelationships.length > 3 || o.startingRelationships.some(r => !ROLES.includes(r.role) || !(r.trust >= 20 && r.trust <= 60))) errs.push(`${o.id}: 1..3 relationships to existing NPC roles, trust 20..60`);
    if (o.paidAdvantage !== false || 'diamonds' in o) errs.push(`${o.id}: no paid advantage / diamonds allowed`);
    scores[o.id] = originScore(o, B.weights);
  }
  const vals = Object.values(scores), mean = vals.reduce((a, b) => a + b, 0) / (vals.length || 1);
  for (const [id, v] of Object.entries(scores)) if (Math.abs(v - mean) / mean > B.tolerance) errs.push(`${id}: balance score ${v.toFixed(2)} outside ±${B.tolerance * 100}% of mean ${mean.toFixed(2)}`);
  for (const l of legacy) if (!doc.legacyMap[l.title]) errs.push(`legacy origin "${l.title}" has no legacyMap entry`);
  for (const [t, id] of Object.entries(doc.legacyMap || {})) if (!ids.has(id)) errs.push(`legacyMap ${t} -> unknown ${id}`);
  const lc = legacy.map(l => l.cash);
  if (B.cashMin !== Math.min(...lc) || B.cashMax !== Math.max(...lc) + 150000) errs.push('balance band must equal engine origin band (min, max+150000 jitter)');
  // schedule archetypes cover the full day with valid places
  for (const [k, blocks] of Object.entries(doc.scheduleArchetypes || {})) {
    if (![...ARCHETYPES, ...OVERRIDES].includes(k)) errs.push(`archetype ${k} unknown`);
    let t = 0; for (const b of blocks) { if (b.from !== t || b.to <= b.from || !PLACES.includes(b.place)) errs.push(`archetype ${k} block ${JSON.stringify(b)}`); t = b.to; }
    if (t !== 1440) errs.push(`archetype ${k} must end at 1440`);
  }
  for (const a of ARCHETYPES) if (!doc.scheduleArchetypes?.[a]) errs.push(`archetype ${a} missing`);
  return { errs, scores: Object.fromEntries(Object.entries(scores).map(([k, v]) => [k, +v.toFixed(2)])), mean: +mean.toFixed(2), legacyOrigins: legacy.length };
}

// ---------- seeded, order-independent RNG ----------
function fnv(str) { let h = 0x811c9dc5; for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 0x01000193); return h >>> 0; }
function mix(...xs) { let h = 0x9e3779b9; for (const x of xs) { h = Math.imul(h ^ (x >>> 0), 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16; } return h >>> 0; }
const u01 = (...xs) => mix(...xs) / 4294967296;
const draw = (v, ...xs) => Array.isArray(v) ? v[0] + Math.floor(u01(...xs) * (v[1] - v[0] + 1)) : v;

// ---------- event-storm simulation over a synthetic state stream ----------
function simulate({ events: doc, calendar: cal, origins }, { seeds = 20, days = 365, npcs = 24, rooms = 8 } = {}) {
  const defs = doc.events.slice().sort((a, b) => a.id.localeCompare(b.id)), L = doc.limits;
  const dh = new Map(defs.map(d => [d.id, fnv(d.id)]));
  const occ = occurrences(cal, days + cal.epoch.startOffset + 400);
  const report = { seeds, days, npcs, rooms, perSeed: [], categoryMaxPerDay: {}, npcMaxPerDay: 0, roomMaxPerDay: 0, totalMaxPerDay: 0, scheduledMaxPerDay: 0, chainMaxPerDay: 0, legacy: { categoryMaxPerDay: {}, npcMaxPerDay: 0, roomMaxPerDay: 0, totalMaxPerDay: 0 }, combined: { categoryMaxPerDay: {}, npcMaxPerDay: 0, roomMaxPerDay: 0, totalMaxPerDay: 0 }, risks: [], batchTouchesPerNpcMaxPerDay: 0, fired: {}, suppressed: { cooldown: 0, oncePer: 0, eventCap: 0, categoryCap: 0, totalCap: 0, npcCap: 0, roomCap: 0 }, chains: { injuries: 0, clinic: 0, recovered: 0, incomeLossDays: 0, mudikDepart: 0, awayDepartAll: 0, awayReturnAll: 0 }, duplicateEventIds: 0, arisanImbalance: 0, paydayImbalance: 0, violations: [] };
  for (const c of CATEGORIES) report.categoryMaxPerDay[c] = report.legacy.categoryMaxPerDay[c] = report.combined.categoryMaxPerDay[c] = 0;
  const digests = [];
  for (let seed = 1; seed <= seeds; seed++) {
    const r = runSeed(seed);
    report.perSeed.push({ seed, fired: r.total, digest: r.digest });
    digests.push(r.digest);
  }
  const det = runSeed(1).digest; // replay determinism
  report.determinism = { seed1Replay: det === report.perSeed[0].digest, distinctDigests: new Set(digests).size };
  const tot = report.perSeed.map(x => x.fired).sort((a, b) => a - b);
  report.firedPerSeed = { min: tot[0], median: tot[Math.floor(tot.length / 2)], max: tot[tot.length - 1] };
  report.neverFired = defs.filter(d => !report.fired[d.id]).map(d => d.id);
  report.caps = { totalPerDay: L.totalPerDay, perNpcPerDay: L.perNpcPerDay, perRoomPerDay: L.perRoomPerDay, categoryCapsPerDay: L.categoryCapsPerDay };
  for (const c of CATEGORIES) if (report.categoryMaxPerDay[c] > L.categoryCapsPerDay[c]) report.violations.push(`category ${c} ${report.categoryMaxPerDay[c]} > cap`);
  if (report.npcMaxPerDay > L.perNpcPerDay) report.violations.push('per-NPC cap exceeded');
  if (report.roomMaxPerDay > L.perRoomPerDay) report.violations.push('per-room cap exceeded');
  if (report.totalMaxPerDay > L.totalPerDay) report.violations.push('total cap exceeded');
  if (report.duplicateEventIds) report.violations.push('duplicate eventIds');
  if (report.arisanImbalance) report.violations.push('arisan transfers not conserved');
  if (report.paydayImbalance) report.violations.push('payday released != accrued');
  if (!report.determinism.seed1Replay) report.violations.push('seed replay not deterministic');
  // legacy existing:* hooks are condition-driven state facts; they are not suppressed, so combined overruns are reported as risks for the lead/owner
  for (const c of CATEGORIES) if (report.combined.categoryMaxPerDay[c] > L.categoryCapsPerDay[c]) report.risks.push(`combined (v37+legacy) ${c} ${report.combined.categoryMaxPerDay[c]}/day > cap ${L.categoryCapsPerDay[c]}`);
  for (const k of ['npcMaxPerDay', 'roomMaxPerDay', 'totalMaxPerDay']) { const cap = { npcMaxPerDay: L.perNpcPerDay, roomMaxPerDay: L.perRoomPerDay, totalMaxPerDay: L.totalPerDay }[k]; if (report.combined[k] > cap) report.risks.push(`combined (v37+legacy) ${k} ${report.combined[k]} > cap ${cap}`); }
  return report;

  function runSeed(seed) {
    // synthetic world: derived from seed only (independent of game s.rng, as the runtime must be)
    const N = Array.from({ length: npcs }, (_, i) => {
      const id = i + 1, role = ROLES[mix(seed, id, 1) % 4], rs = origins.npcSeeds;
      const obsPrimary = pick(rs.observanceShares.primary, u01(seed, id, 2)), obs = [obsPrimary];
      if (u01(seed, id, 3) < rs.observanceShares.imlekAdditional) obs.push('imlek');
      const arche = rs.archetypesByRole[role][mix(seed, id, 4) % rs.archetypesByRole[role].length];
      return { 'npc.id': id, 'npc.role': role, 'npc.age': 19 + mix(seed, id, 5) % 40, 'npc.budget': 80000, 'npc.mood': 60, 'npc.sleep': 80, 'npc.energy': 80, 'npc.hunger': 40, 'npc.health': 100, 'npc.injured': false, 'npc.place': 'home', 'npc.inTransit': false, 'npc.tenant': id <= rooms, 'npc.member': u01(seed, id, 6) < .3, 'npc.hasPet': u01(seed, id, 7) < .2, 'npc.petCare': 40 + mix(seed, id, 8) % 50, 'npc.noise': 35 + mix(seed, id, 9) % 50, 'npc.streams': u01(seed, id, 10) < .25, 'npc.socialInterest': 30 + mix(seed, id, 11) % 60, 'npc.relationshipStage': u01(seed, id, 12) < .15 ? 'dating' : 'single', 'npc.dependents': u01(seed, id, 13) < .17 ? 1 : 0, 'npc.savings': 0, 'npc.fatigue': 0, 'npc.away': false, 'npc.rantau': u01(seed, id, 14) < rs.rantauShareByRole[role], 'npc.observes': obs, 'npc.paySchedule': rs.payScheduleByArchetype[arche], 'npc.archetype': arche, 'npc.arisanMember': u01(seed, id, 15) < (rs.arisanShareByRole[role] || 0), friend: id % npcs + 1, partner: null, awayUntil: 0, injuredUntil: 0, injuryEvent: null, clinicDone: false, awayEvent: null, income: 60000 + mix(seed, id, 16) % 40000, incomeMul: [], accrued: 0 };
    });
    for (const n of N) if (n['npc.relationshipStage'] === 'dating') { const p = N.find(m => m !== n && !m.partner && m['npc.relationshipStage'] === 'dating' && m.partner === null && m !== n); if (p && !n.partner) { n.partner = p['npc.id']; p.partner = n['npc.id']; } else n['npc.relationshipStage'] = 'single'; }
    for (const n of N) if (n.partner && N[n.partner - 1].partner !== n['npc.id']) { n.partner = null; n['npc.relationshipStage'] = 'single'; }
    const R = Array.from({ length: rooms }, (_, i) => ({ 'room.id': i + 1, 'room.floor': Math.ceil((i + 1) / 4), 'room.clean': 90, 'room.condition': 100, 'room.comfort': 60, 'room.rulesPets': u01(seed, i, 20) < .7, 'room.rulesQuiet': true, 'room.rulesGuests': u01(seed, i, 21) < .8, 'room.hasCooling': u01(seed, i, 22) < .5, 'room.tenantPresent': false, 'room.guestVisiting': false, 'room.openIncidents': 0, 'room.curfew': 1260, 'room.openIncidentKinds': [], 'room.overdueCase': false, cases: [], tenant: i + 1 }));
    const W = { 'world.district': origins.origins[mix(seed, 99) % origins.origins.length].district, 'world.kosOpen': true, 'world.warungOpen': true, 'world.cafeOpen': seed % 2 === 0, 'world.gymOpen': seed % 3 !== 0, powerUntil: -1, waterUntil: -1 };
    const cool = new Map(), once = new Set(), seen = new Set();
    let total = 0, digest = 0x811c9dc5, arisanNet = 0, accruedTotal = 0, releasedTotal = 0;
    const log = [], bump = (m, k) => m.set(k, (m.get(k) || 0) + 1);
    for (let day = 1; day <= days; day++) {
      const D = dateOf(cal, day);
      const active = occ.filter(o => D.abs >= o.start && D.abs < o.start + o.length);
      Object.assign(W, { 'world.day': day, 'world.month': D.month, 'world.dayOfMonth': D.dayOfMonth, 'world.weekday': D.weekday, 'world.year': D.year, 'world.season': D.season, 'world.campusPhase': D.campusPhase, 'world.holidays': [...new Set(active.map(o => o.id))], 'world.weather': u01(seed, day, 30) < cal.rainChanceByMonth[D.month - 1] ? 'Hujan' : 'Cerah' });
      const perCat = new Map(), perNpc = new Map(), perRoom = new Map(), perDef = new Map(), touches = new Map();
      let dayTotal = 0, daySched = 0;
      // daily synthetic settlement: income (with injury/mods), living, recovery, return from away
      for (const n of N) {
        if (n['npc.away'] && day >= n.awayUntil) { n['npc.away'] = false; n['npc.place'] = 'home'; emit('life.mudik.return', 'npc', n['npc.id'], day, 0, n.awayEvent, n.awayEvent); report.chains.awayReturnAll++; }
        if (n['npc.injured'] && day >= n.injuredUntil && n.clinicDone) { n['npc.injured'] = false; n['npc.health'] = 90; emit('health.recovered', 'npc', n['npc.id'], day, 0, n.injuryEvent, n.injuryEvent); report.chains.recovered++; }
        let f = n['npc.injured'] ? .35 : 1; if (n['npc.injured']) report.chains.incomeLossDays++;
        n.incomeMul = n.incomeMul.filter(m => m.until >= day); for (const m of n.incomeMul) f *= m.factor;
        const earned = Math.round(n.income * f);
        if (n['npc.paySchedule'] === 'harian') n['npc.budget'] += earned; else { n.accrued += earned; accruedTotal += earned; } // monthly schedules accrue until payday
        n['npc.budget'] = Math.max(0, n['npc.budget'] - 20000 - Math.floor(n['npc.budget'] * .06));
        n['npc.spendable'] = Math.max(0, n['npc.budget'] - 20000);
      }
      for (const r of R) { r.cases = r.cases.filter(c => day - c.day < 1 + mix(seed, r['room.id'], c.day, 40) % 3); r['room.condition'] = clamp(r['room.condition'] - (mix(seed, r['room.id'], day, 41) % 3)); if (r['room.condition'] < 60) r['room.condition'] = 100; } // synthetic owner resolves cases after 1..3 days
      for (let minute = 0; minute < 1440; minute += 5) {
        W['world.minute'] = minute; W['world.powerOut'] = (day - 1) * 1440 + minute < W.powerUntil; W['world.waterOut'] = (day - 1) * 1440 + minute < W.waterUntil;
        if (minute % 60 === 0) drift(day, minute);
        const abs = (day - 1) * 1440 + minute, rot = mix(seed, abs) ;
        for (const d of defs) {
          if (!inWindow(d.window, D, minute, active)) continue;
          const ents = d.scope === 'world' ? [null] : d.scope === 'npc' ? N : R;
          for (let j = 0; j < ents.length; j++) {
            const ent = ents[(j + rot) % ents.length]; // seeded rotation: caps do not always favour low IDs
            const npc = d.scope === 'npc' ? ent : d.scope === 'room' ? N[ent.tenant - 1] : null, room = d.scope === 'room' ? ent : npc && npc['npc.tenant'] ? R[npc['npc.id'] - 1] : null;
            if (d.scope === 'room' && (!npc || npc['npc.away'])) continue;
            const eid = d.scope === 'world' ? 0 : d.scope === 'npc' ? npc['npc.id'] : room['room.id'];
            const get = f => f.startsWith('world.') ? W[f] : f.startsWith('npc.') ? npc?.[f] : room?.[f];
            if (!evalDsl(d.preconditions, get)) continue;
            const ck = d.id + '|' + eid, last = cool.get(ck);
            if (last !== undefined && day - last < d.cooldown.days) { report.suppressed.cooldown++; continue; }
            const ok = d.oncePer && onceKey(d, D, active, day);
            if (ok && once.has(ck + '|' + ok)) { report.suppressed.oncePer++; continue; }
            if (u01(seed, dh.get(d.id), eid, abs) >= d.probability) continue;
            if (d.implementedBy === 'v37' && (perDef.get(d.id) || 0) >= d.globalCapPerDay) { report.suppressed.eventCap++; continue; }
            // existing:* wrappers cannot be suppressed (legacy hook fires anyway) but they consume cap budget so v37 events back off
            if (d.kind === 'stochastic' && d.implementedBy === 'v37') {
              if ((perCat.get(d.category) || 0) >= L.categoryCapsPerDay[d.category]) { report.suppressed.categoryCap++; continue; }
              if (dayTotal >= L.totalPerDay) { report.suppressed.totalCap++; continue; }
              if (npc && (perNpc.get(npc['npc.id']) || 0) >= L.perNpcPerDay) { report.suppressed.npcCap++; continue; }
              if (room && d.scope === 'room' && (perRoom.get(room['room.id']) || 0) >= L.perRoomPerDay) { report.suppressed.roomCap++; continue; }
            }
            let targets = [];
            if (d.targets) { targets = (d.targets.kind === 'npc' ? N : R).filter(t => evalDsl(d.targets.where, f => f.startsWith('world.') ? W[f] : f.startsWith('room.') ? t[f] : d.targets.kind === 'room' ? N[t.tenant - 1][f] : t[f])).slice(0, d.targets.max || 64); if (!targets.length && d.effects.every(e => !e.op.startsWith('world.') && !e.op.startsWith('story.'))) continue; }
            // fire
            cool.set(ck, day); if (ok) once.add(ck + '|' + ok);
            bump(perDef, d.id); report.fired[d.id] = (report.fired[d.id] || 0) + 1; total++;
            if (d.kind === 'chain') { /* consequence of an earlier event: never suppressed, not a new random event */ } else if (d.kind === 'stochastic') { bump(perCat, d.category); dayTotal++; if (npc) bump(perNpc, npc['npc.id']); if (room && d.scope === 'room') bump(perRoom, room['room.id']); } else daySched++;
            const evId = emit(d.emits[0], d.scope, eid, day, minute, null, null, d.id);
            log.push({ day, cat: d.category, kind: d.kind, legacy: d.implementedBy !== 'v37', npc: npc?.['npc.id'] ?? null, room: d.scope === 'room' ? eid : null });
            if (d.scope === 'world') apply(d, null, null, targets, evId, abs, seed, touches); else apply(d, npc, room, [], evId, abs, seed, touches);
          }
        }
      }
      // independent recount from the fire log (not from enforcement counters)
      const today = log.filter(x => x.day === day), all = today.filter(x => x.kind === 'stochastic'), stoch = all.filter(x => !x.legacy);
      for (const [bucket, list] of [[report.legacy, all.filter(x => x.legacy)], [report.combined, all]]) { const c2 = new Map(), n2 = new Map(), r2 = new Map(); for (const x of list) { bump(c2, x.cat); if (x.npc) bump(n2, x.npc); if (x.room) bump(r2, x.room); } for (const [c, v] of c2) bucket.categoryMaxPerDay[c] = Math.max(bucket.categoryMaxPerDay[c], v); bucket.npcMaxPerDay = Math.max(bucket.npcMaxPerDay, ...n2.values(), 0); bucket.roomMaxPerDay = Math.max(bucket.roomMaxPerDay, ...r2.values(), 0); bucket.totalMaxPerDay = Math.max(bucket.totalMaxPerDay, list.length); }
      report.chainMaxPerDay = Math.max(report.chainMaxPerDay, today.filter(x => x.kind === 'chain').length);
      const cm = new Map(), nm = new Map(), rm = new Map();
      for (const x of stoch) { bump(cm, x.cat); if (x.npc) bump(nm, x.npc); if (x.room) bump(rm, x.room); }
      for (const [c, v] of cm) report.categoryMaxPerDay[c] = Math.max(report.categoryMaxPerDay[c], v);
      report.npcMaxPerDay = Math.max(report.npcMaxPerDay, ...nm.values(), 0);
      report.roomMaxPerDay = Math.max(report.roomMaxPerDay, ...rm.values(), 0);
      report.totalMaxPerDay = Math.max(report.totalMaxPerDay, stoch.length);
      report.scheduledMaxPerDay = Math.max(report.scheduledMaxPerDay, today.filter(x => x.kind === 'scheduled').length);
      report.batchTouchesPerNpcMaxPerDay = Math.max(report.batchTouchesPerNpcMaxPerDay, ...touches.values(), 0);
      log.length = 0;
    }
    if (arisanNet !== 0) report.arisanImbalance += Math.abs(arisanNet);
    for (const n of N) releasedTotal += n.accrued; // still-accrued counts as owed, not lost
    if (releasedTotal !== accruedTotal) report.paydayImbalance += Math.abs(accruedTotal - releasedTotal);
    return { total, digest: (digest >>> 0).toString(16) };

    function emit(type, kind, id, day, minute, causationId, correlationId, defId = null) {
      // V30 envelope; eventId is deterministic => doubles as idempotency key (requestId)
      const eventId = `${defId || type}@${kind}:${id}@d${day}m${minute}`;
      if (seen.has(eventId)) report.duplicateEventIds++; seen.add(eventId);
      const env = { eventId, type, schemaVersion: 1, tick: (day - 1) * 288 + minute / 5, day, minute, entity: { kind, id }, causationId, correlationId: correlationId || eventId, source: defId ? 'v37-life-events' : 'v37-chain', payload: { defId } };
      for (let i = 0; i < env.eventId.length; i++) digest = Math.imul(digest ^ env.eventId.charCodeAt(i), 0x01000193);
      return env.eventId;
    }
    function apply(d, npc, room, targets, evId, abs, seed, touches) {
      const who = (n, t) => !t || t === 'self' ? n : t === 'friend' ? N[n.friend - 1] : t === 'partner' ? (n.partner ? N[n.partner - 1] : null) : t === 'neighbour' ? (n['npc.tenant'] ? N[R[(n['npc.id'] % rooms)]?.tenant - 1] : null) : null;
      const npcTargets = d.scope === 'world' ? (d.targets?.kind === 'npc' ? targets : []) : [npc];
      const roomTargets = d.scope === 'world' ? (d.targets?.kind === 'room' ? targets : []) : room ? [room] : [];
      for (const t of npcTargets) touches.set(t['npc.id'], (touches.get(t['npc.id']) || 0) + (d.scope === 'world' ? 1 : 0));
      d.effects.forEach((ef, i) => {
        const v = k => draw(ef[k], seed, dh.get(d.id), abs, i, k.length);
        if (ef.op === 'world.power.outage') W.powerUntil = abs + v('minutes');
        else if (ef.op === 'world.water.outage') W.waterUntil = abs + v('minutes');
        else if (ef.op === 'npc.arisan.rotate') {
          if (targets.length < 2) return;
          const pot = ef.contribution * targets.length, winner = targets[(Math.floor(abs / 1440 / 30)) % targets.length];
          for (const t of targets) { t['npc.budget'] -= ef.contribution; arisanNet -= ef.contribution; }
          winner['npc.budget'] += pot; arisanNet += pot;
        } else if (ef.op.startsWith('room.')) {
          for (const rm of roomTargets) { if (ef.op === 'room.clean.add') rm['room.clean'] = clamp(rm['room.clean'] + v('amount')); if (ef.op === 'room.condition.add') rm['room.condition'] = clamp(rm['room.condition'] + v('amount')); if (ef.op === 'room.incident.open' && !rm.cases.some(c => c.kind === ef.kind)) rm.cases.push({ kind: ef.kind, day: W['world.day'], abs, escalated: false }); roomDerived(rm, abs); }
        } else if (ef.op.startsWith('npc.')) {
          if (d.emits.includes('kos.incident.escalated')) for (const rm of roomTargets) { for (const c of rm.cases) if (abs - c.abs >= 1440) c.escalated = true; roomDerived(rm, abs); }
          for (const base of npcTargets) {
            const n = who(base, ef.target); if (!n) continue;
            const k = { 'npc.mood.add': 'npc.mood', 'npc.sleep.add': 'npc.sleep', 'npc.energy.add': 'npc.energy', 'npc.hunger.add': 'npc.hunger', 'npc.health.add': 'npc.health' }[ef.op];
            if (k) n[k] = clamp(n[k] + v('amount'));
            else if (ef.op === 'npc.budget.add') n['npc.budget'] = Math.max(0, n['npc.budget'] + v('amount'));
            else if (ef.op === 'npc.budget.addIncomeDays') n['npc.budget'] += n.income * v('days');
            else if (ef.op === 'npc.income.mul') n.incomeMul.push({ factor: ef.factor, until: W['world.day'] + ef.days - 1 });
            else if (ef.op === 'npc.injury.set' && !n['npc.injured']) { n['npc.injured'] = true; n.clinicDone = false; n.injuredUntil = W['world.day'] + (ef.severity === 'sedang' ? 4 : 2); n.injuryEvent = evId; report.chains.injuries++; }
            else if (ef.op === 'npc.away.set' && !n['npc.away']) { n['npc.away'] = true; n['npc.place'] = 'away'; n.awayUntil = W['world.day'] + v('days'); n.awayEvent = evId; report.chains.awayDepartAll++; if (ef.reason === 'mudik') report.chains.mudikDepart++; }
            else if (ef.op === 'npc.pet.adopt' && room?.['room.rulesPets']) n['npc.hasPet'] = true;
            else if (ef.op === 'npc.payday.release') { n['npc.budget'] += n.accrued; releasedTotal += n.accrued; n.accrued = 0; }
          }
        }
      });
    }
    function drift(day, minute) {
      const abs = (day - 1) * 1440 + minute, night = minute < 360 || minute >= 1320;
      for (const n of N) {
        if (n['npc.injured'] && !n.clinicDone && !n['npc.away']) { n.clinicDone = true; n['npc.place'] = 'hospital'; emit('health.clinic.treated', 'npc', n['npc.id'], day, minute, n.injuryEvent, n.injuryEvent); report.chains.clinic++; continue; }
        if (n['npc.away']) continue;
        const roam = ['warung', 'cafe', 'park', 'gym', 'home'][mix(seed, n['npc.id'], abs) % 5];
        const evening = minute >= 1140 && n['npc.tenant'] && mix(seed, n['npc.id'], abs, 3) % 2 === 0;
        n['npc.place'] = n['npc.injured'] ? 'home' : night || evening ? (n['npc.tenant'] ? 'kos' : 'home') : minute >= 480 && minute < 960 && n['npc.role'] !== 'Warga' ? 'work' : roam;
        n['npc.hunger'] = [420, 720, 1140].includes(minute) ? 20 : clamp(n['npc.hunger'] + 4);
        n['npc.energy'] = clamp(n['npc.energy'] + (night ? 8 : -3));
        n['npc.sleep'] = clamp(n['npc.sleep'] + (night ? (n['npc.noise'] > 75 ? 3 : 4) : -2));
        n['npc.mood'] = clamp(n['npc.mood'] + (n['npc.mood'] < (n['npc.sleep'] < 30 ? 25 : 60) ? 1 : -1) + (mix(seed, n['npc.id'], abs, 7) % 5) - 2);
        n['npc.health'] = n['npc.injured'] ? n['npc.health'] : clamp(n['npc.health'] + (mix(seed, n['npc.id'], abs, 9) % 5) - 2);
      }
      for (const r of R) { const t = N[r.tenant - 1]; r['room.tenantPresent'] = t['npc.place'] === 'kos'; r['room.guestVisiting'] = r['room.tenantPresent'] && minute >= 1140 && minute < 1260 && mix(seed, r['room.id'], abs) % 6 === 0; r['room.clean'] = minute === 0 ? clamp(r['room.clean'] - 5 + (r['room.clean'] < 50 ? 50 : 0)) : r['room.clean']; roomDerived(r, abs); }
    }
    function roomDerived(r, abs) {
      r['room.openIncidentKinds'] = r.cases.map(c => c.kind); r['room.openIncidents'] = r.cases.length; r['room.overdueCase'] = r.cases.some(c => !c.escalated && abs - c.abs >= 1440);
    }
  }
  function inWindow(w, D, minute, active) {
    if (minute < w.minutes[0] || minute > w.minutes[1] || (minute - w.minutes[0]) % (w.every || 60)) return false;
    if (w.months && !w.months.includes(D.month)) return false;
    if (w.daysOfMonth && !w.daysOfMonth.includes(D.dayOfMonth)) return false;
    if (w.weekdays && !w.weekdays.includes(D.weekday)) return false;
    if (w.dates && !w.dates.some(([m, d]) => m === D.month && d === D.dayOfMonth)) return false;
    if (w.holiday && !holidayHit(w.holiday, D)) return false;
    return true;
  }
  function holidayHit(h, D) { return occ.some(o => o.id === h.id && D.abs - o.start >= h.offset[0] && D.abs - o.start <= h.offset[1]); }
  function onceKey(d, D) {
    if (d.oncePer === 'day') return 'd' + D.abs; if (d.oncePer === 'month') return `y${D.year}m${D.month}`; if (d.oncePer === 'year') return 'y' + D.year;
    const o = occ.find(o => o.id === d.window.holiday.id && D.abs - o.start >= d.window.holiday.offset[0] && D.abs - o.start <= d.window.holiday.offset[1]);
    return `${o.id}#${o.k}`;
  }
}
const clamp = v => Math.max(0, Math.min(100, v));
function pick(shares, u) { let acc = 0; for (const [k, p] of Object.entries(shares)) { acc += p; if (u < acc) return k; } return Object.keys(shares).pop(); }

function run(opts = {}) {
  const events = load('data/events-v37.json'), calendar = load('data/calendar-v37.json'), origins = load('data/origins-v37.json');
  const ev = validateEvents(events), ca = validateCalendar(calendar), or = validateOrigins(origins);
  const byStatus = s => Object.entries(FIELDS).filter(([, f]) => f.status === s).map(([k, f]) => `${k} <- ${f.source}`);
  const out = {
    tool: 'tools/validate_events.cjs', contract: 'V37.D1', node: process.version,
    counts: { events: events.events.length, groups: events.groups.length, origins: origins.origins.length, scheduled: events.events.filter(e => e.kind === 'scheduled').length, stochastic: events.events.filter(e => e.kind === 'stochastic').length, wrappersOfExisting: events.events.filter(e => e.implementedBy !== 'v37').length, byCategory: Object.fromEntries(CATEGORIES.map(c => [c, events.events.filter(e => e.category === c).length])) },
    schema: { errors: [...ev.errs, ...ca.errs, ...or.errs], warnings: ev.warns },
    originBalance: { scores: or.scores, mean: or.mean, legacyOriginsFound: or.legacyOrigins },
    allowlists: { dslOps: OPS_BY_TYPE, dslLimits: DSL_LIMITS, fields: { exists: byStatus('exists').length, derived: byStatus('derived').length, new: byStatus('new') }, effectOps: Object.keys(EFFECTS) },
  };
  out.storm = (ev.errs.length || ca.errs.length) ? null : simulate({ events, calendar, origins }, opts);
  out.pass = !out.schema.errors.length && !!out.storm && !out.storm.violations.length && out.storm.determinism.seed1Replay;
  return out;
}

module.exports = { FIELDS, EFFECTS, OPS_BY_TYPE, DSL_LIMITS, CATEGORIES, validateEvents, validateCalendar, validateOrigins, simulate, evalDsl, checkDsl, dateOf, occurrences, run, load };
if (require.main === module) {
  const a = process.argv.slice(2), num = (k, d) => { const i = a.indexOf(k); return i >= 0 ? +a[i + 1] : d; };
  const out = run({ seeds: num('--seeds', 20), days: num('--days', 365) });
  console.log(JSON.stringify(out, null, 2));
  process.exit(out.pass ? 0 : 1);
}
