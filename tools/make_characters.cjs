'use strict';
// V31.2 — Original procedural low-poly adult NPC generator (Juragan Universe).
// Node stdlib only. Writes glTF 2.0 binary (.glb) with skin + animation clips.
// Usage: node tools/make_characters.cjs [outDir]   (default assets/characters)
// Deterministic: same SEED -> byte-identical files. License: original, CC0.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'assets', 'characters'));
const SEED = 31031;
const GEN = 'tools/make_characters.cjs';

// ---------- palette (docs/ART-BIBLE.md) ----------
const C = {
  cream: '#EEE9DF', white: '#F4F0E6', sage: '#788E78', sageDeep: '#5D7260', wood: '#A48365',
  woodDeep: '#7B604A', blue: '#647C90', blueDeep: '#4D6175', denim: '#58697C', gold: '#D9B36C',
  ochre: '#C29A57', charcoal: '#303A36', slate: '#4A5450', brick: '#B07A62', diamond: '#86B9D6',
  khaki: '#B9A88A', rose: '#B89088'
};
const SKIN = { langsat: '#E0B894', sawo_terang: '#C99A74', sawo_matang: '#AD7C57', coklat: '#8C5F43', coklat_tua: '#6B4733' };
const HAIRC = { hitam: '#262120', hitam_coklat: '#352A24', coklat_tua: '#4A3A30', uban: '#8A857E' };

// ---------- identities (both sexes per role) ----------
const IDS = [
  { id: 'npc_budi', name: 'Budi', sex: 'M', role: 'mahasiswa', engineRole: 'Mahasiswa', skin: 'sawo_matang', hair: 'short_crop', hairColor: 'hitam',
    top: ['tshirt', 'blue'], bottom: ['pants', 'denim'], shoes: 'white', acc: [['backpack', 'woodDeep']] },
  { id: 'npc_siti', name: 'Siti', sex: 'F', role: 'mahasiswa', engineRole: 'Mahasiswa', skin: 'langsat', hair: 'kerudung', hairColor: 'hitam_coklat', kerudung: 'sage',
    top: ['longsleeve', 'cream'], bottom: ['skirt', 'blueDeep'], shoes: 'charcoal', acc: [['backpack', 'khaki']] },
  { id: 'npc_rizky', name: 'Rizky', sex: 'M', role: 'pekerja', engineRole: 'Pekerja', skin: 'sawo_terang', hair: 'side_part', hairColor: 'hitam',
    top: ['shirt', 'white'], bottom: ['pants', 'slate'], shoes: 'charcoal', acc: [['lanyard', 'diamond']] },
  { id: 'npc_dewi', name: 'Dewi', sex: 'F', role: 'pekerja', engineRole: 'Pekerja', skin: 'coklat', hair: 'bun', hairColor: 'hitam',
    top: ['blazer', 'blue'], bottom: ['pants', 'charcoal'], shoes: 'woodDeep', acc: [['lanyard', 'diamond']] },
  { id: 'npc_andi', name: 'Andi', sex: 'M', role: 'pengemudi', engineRole: 'Pengemudi', skin: 'coklat', hair: 'buzz', hairColor: 'hitam',
    top: ['jacket', 'sageDeep'], bottom: ['pants', 'denim'], shoes: 'charcoal', acc: [['helmet', 'cream'], ['stripe', 'gold']] },
  { id: 'npc_rina', name: 'Rina', sex: 'F', role: 'pengemudi', engineRole: 'Pengemudi', skin: 'sawo_matang', hair: 'kerudung', hairColor: 'hitam', kerudung: 'charcoal',
    top: ['jacket', 'blueDeep'], bottom: ['pants', 'charcoal'], shoes: 'woodDeep', acc: [['helmet', 'blue'], ['stripe', 'cream']] },
  { id: 'npc_agus', name: 'Agus', sex: 'M', role: 'warga', engineRole: 'Warga', skin: 'coklat_tua', hair: 'short_crop', hairColor: 'uban',
    top: ['shirt_short', 'khaki'], bottom: ['sarung', 'brick'], shoes: 'woodDeep', acc: [['peci', 'charcoal']] },
  { id: 'npc_lina', name: 'Lina', sex: 'F', role: 'warga', engineRole: 'Warga', skin: 'sawo_terang', hair: 'kerudung', hairColor: 'hitam', kerudung: 'rose',
    top: ['daster', 'ochre'], bottom: ['dress', 'ochre'], shoes: 'wood', acc: [] },
  { id: 'npc_eko', name: 'Eko', sex: 'M', role: 'juru_masak', engineRole: 'staff:cook', skin: 'sawo_matang', hair: 'buzz', hairColor: 'hitam_coklat',
    top: ['tshirt', 'charcoal'], bottom: ['pants', 'slate'], shoes: 'charcoal', acc: [['apron', 'cream'], ['headband', 'white']] },
  { id: 'npc_wulan', name: 'Wulan', sex: 'F', role: 'juru_masak', engineRole: 'staff:cook', skin: 'langsat', hair: 'ponytail', hairColor: 'coklat_tua',
    top: ['tshirt', 'sage'], bottom: ['pants', 'charcoal'], shoes: 'charcoal', acc: [['apron', 'wood']] },
  { id: 'npc_hadi', name: 'Hadi', sex: 'M', role: 'pegawai', engineRole: 'staff:pegawai', skin: 'coklat', hair: 'side_part', hairColor: 'hitam_coklat',
    top: ['polo', 'gold'], bottom: ['pants', 'charcoal'], shoes: 'charcoal', acc: [['waist_apron', 'woodDeep'], ['nametag', 'white']] },
  { id: 'npc_maya', name: 'Maya', sex: 'F', role: 'pegawai', engineRole: 'staff:pegawai', skin: 'coklat_tua', hair: 'bob', hairColor: 'hitam',
    top: ['polo', 'gold'], bottom: ['pants', 'charcoal'], shoes: 'charcoal', acc: [['waist_apron', 'woodDeep'], ['nametag', 'white']] }
];

// ---------- math ----------
function mulberry32(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function strHash(s) { let h = 2166136261; for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return h >>> 0; }
const r4 = x => Math.round(x * 1e4) / 1e4;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const mix = (a, b, t) => a + (b - a) * t;
function hexRGB(h) { return [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255); }
function rgbHex(c) { return '#' + c.map(v => Math.max(0, Math.min(255, Math.round(v * 255))).toString(16).padStart(2, '0')).join('').toUpperCase(); }
function mixHex(a, b, t) { const x = hexRGB(a), y = hexRGB(b); return rgbHex(x.map((v, i) => mix(v, y[i], t))); }
const toLin = v => v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
function quatEuler(dx, dy, dz) { // degrees; R = Ry * Rx * Rz
  const h = Math.PI / 360;
  const qx = [Math.sin(dx * h), 0, 0, Math.cos(dx * h)], qy = [0, Math.sin(dy * h), 0, Math.cos(dy * h)], qz = [0, 0, Math.sin(dz * h), Math.cos(dz * h)];
  return qmul(qmul(qy, qx), qz);
}
function qmul(a, b) { return [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]]; }

// ---------- skeleton ----------
const JOINTS = ['root', 'hips', 'spine', 'chest', 'neck', 'head', 'upperarm_L', 'forearm_L', 'hand_L', 'upperarm_R', 'forearm_R', 'hand_R', 'thigh_L', 'shin_L', 'foot_L', 'thigh_R', 'shin_R', 'foot_R'];
const PARENT = { hips: 'root', spine: 'hips', chest: 'spine', neck: 'chest', head: 'neck', upperarm_L: 'chest', forearm_L: 'upperarm_L', hand_L: 'forearm_L', upperarm_R: 'chest', forearm_R: 'upperarm_R', hand_R: 'forearm_R', thigh_L: 'hips', shin_L: 'thigh_L', foot_L: 'shin_L', thigh_R: 'hips', shin_R: 'thigh_R', foot_R: 'shin_R' };
const JI = Object.fromEntries(JOINTS.map((n, i) => [n, i]));

// ---------- mesh builder ----------
class Mesh {
  constructor() { this.prims = new Map(); }
  tri(mat, a, b, c, ref) {
    const n = cross(sub(b.p, a.p), sub(c.p, a.p));
    if (Math.hypot(...n) < 1e-12) return;
    const g = [(a.p[0] + b.p[0] + c.p[0]) / 3, (a.p[1] + b.p[1] + c.p[1]) / 3, (a.p[2] + b.p[2] + c.p[2]) / 3];
    if (dot(n, sub(g, ref)) < 0) [b, c] = [c, b];
    if (!this.prims.has(mat)) this.prims.set(mat, []);
    this.prims.get(mat).push(a, b, c);
  }
  get tris() { let t = 0; for (const v of this.prims.values()) t += v.length / 3; return t; }
}
const wv = (w, ang) => typeof w === 'function' ? w(ang) : w;
function ringPts(r, n) {
  const out = [];
  for (let i = 0; i < n; i++) { const a = 2 * Math.PI * i / n + Math.PI / n; out.push({ p: [r.c[0] + r.rx * Math.sin(a), r.c[1], r.c[2] + r.rz * Math.cos(a)], w: wv(r.w, a) }); }
  return out;
}
// rings: [{c,rx,rz,w}], mat: string | (seg)=>string
function loft(M, rings, mat, o = {}) {
  const n = o.n || 8, P = rings.map(r => ringPts(r, n)), L = rings.length - 1;
  const matOf = s => typeof mat === 'function' ? mat(s) : mat;
  for (let s = 0; s < L; s++) {
    const ref = [(rings[s].c[0] + rings[s + 1].c[0]) / 2, (rings[s].c[1] + rings[s + 1].c[1]) / 2, (rings[s].c[2] + rings[s + 1].c[2]) / 2];
    for (let j = 0; j < n; j++) {
      const k = (j + 1) % n, midA = 2 * Math.PI * (j + 1) / n;
      if (o.skip && o.skip(s, midA)) continue;
      const a = P[s][j], b = P[s][k], c = P[s + 1][k], d = P[s + 1][j];
      M.tri(matOf(s), a, b, c, ref); M.tri(matOf(s), a, c, d, ref);
    }
  }
  const cap = (i, nb, m) => { const r = rings[i], ctr = { p: r.c, w: wv(r.w, 0) }; for (let j = 0; j < n; j++) M.tri(m, ctr, P[i][j], P[i][(j + 1) % n], rings[nb].c); };
  if (o.capBottom) cap(0, 1, o.capBottomMat || matOf(0));
  if (o.capTop) cap(L, L - 1, o.capTopMat || matOf(L - 1));
}
function box(M, mat, c, s, w) {
  const v = []; for (let i = 0; i < 8; i++) { const p = [c[0] + (i & 1 ? .5 : -.5) * s[0], c[1] + (i & 2 ? .5 : -.5) * s[1], c[2] + (i & 4 ? .5 : -.5) * s[2]]; v.push({ p, w: typeof w === 'function' ? w(p) : w }); }
  for (const [a, b, cc, d] of [[0, 1, 3, 2], [4, 5, 7, 6], [0, 1, 5, 4], [2, 3, 7, 6], [0, 2, 6, 4], [1, 3, 7, 5]]) { M.tri(mat, v[a], v[b], v[cc], c); M.tri(mat, v[a], v[cc], v[d], c); }
}
// z of the front surface of an n-gon ring at lateral offset x
function frontZ(rx, rz, x, n) {
  const pts = []; for (let i = 0; i <= n; i++) { const a = 2 * Math.PI * i / n + Math.PI / n; pts.push([rx * Math.sin(a), rz * Math.cos(a)]); }
  let best = 0; for (let i = 0; i < n; i++) { const [x0, z0] = pts[i], [x1, z1] = pts[i + 1]; if (z0 + z1 <= 0) continue; const lo = Math.min(x0, x1), hi = Math.max(x0, x1); if (x >= lo && x <= hi && hi > lo) best = Math.max(best, z0 + (z1 - z0) * (x - x0) / (x1 - x0)); }
  return best;
}

// ---------- body ----------
const SEX = {
  M: { H: [1.64, 1.74], sx: .112, chestRx: .088, chestRz: .060, waistRx: .072, waistRz: .050, hipRx: .078, hipRz: .058, legX: .046, thighR: .040, armR: .026, neckR: .028, hw: .37 },
  F: { H: [1.53, 1.63], sx: .100, chestRx: .078, chestRz: .062, waistRx: .062, waistRz: .048, hipRx: .086, hipRz: .062, legX: .050, thighR: .042, armR: .022, neckR: .024, hw: .35 }
};
const HEAD_PROFILE = [[0, .42, .45, .10], [.16, .80, .85, .04], [.42, 1, 1, 0], [.68, .98, 1, -.02], [.88, .76, .80, -.03], [1, .30, .34, -.03]];

function buildCharacter(def) {
  const seed = (SEED ^ strHash(def.id)) >>> 0, rnd = mulberry32(seed), S = SEX[def.sex];
  const p = {
    stature: Math.round(mix(S.H[0], S.H[1], rnd()) * 100) / 100, build: r4(.94 + rnd() * .14), headW: r4(.95 + rnd() * .08),
    jaw: r4(.74 + rnd() * .12), eyeX: r4(.30 + rnd() * .08), eyeH: r4(.065 + rnd() * .02), browY: r4(.60 + rnd() * .05), browT: r4(.018 + rnd() * .014),
    mouthW: r4(.10 + rnd() * .06), nose: r4(.035 + rnd() * .025)
  };
  const H = p.stature, b = p.build, hh = H / 5.5, hw = S.hw * hh * p.headW, hd = .40 * hh, y0 = .803 * H;
  const skin = SKIN[def.skin], hairC = HAIRC[def.hairColor], topC = C[def.top[1]], botC = C[def.bottom[1]];
  const MAT = { skin, top: topC, bottom: botC, shoes: C[def.shoes], hair: hairC, eye: '#2B2826', brow: hairC === HAIRC.uban ? '#5E5953' : hairC, mouth: mixHex(skin, '#6B3B33', .45), nose: mixHex(skin, '#000000', .1) };
  const W = j => ({ [j]: 1 }), W2 = (a, wa, c) => ({ [a]: wa, [c]: 1 - wa });
  const M = new Mesh();
  // joints (rest global positions; rest rotations are identity)
  const J = {
    root: [0, 0, 0], hips: [0, .50 * H, 0], spine: [0, .57 * H, 0], chest: [0, .65 * H, 0], neck: [0, .765 * H, 0], head: [0, y0, 0],
    thigh_L: [S.legX * H, .475 * H, 0], shin_L: [S.legX * H, .27 * H, 0], foot_L: [S.legX * H, .055 * H, 0]
  };
  const sx = S.sx * H * (0.5 + b / 2);
  J.upperarm_L = [sx, .745 * H, 0]; J.forearm_L = [sx + .018 * H, .595 * H, 0]; J.hand_L = [sx + .032 * H, .462 * H, 0];
  for (const n of ['upperarm', 'forearm', 'hand', 'thigh', 'shin', 'foot']) { const q = J[n + '_L']; J[n + '_R'] = [-q[0], q[1], q[2]]; }

  const dress = ['skirt', 'dress', 'sarung'].includes(def.bottom[0]);
  // torso
  const tor = [
    [.455, S.hipRx * .7, S.hipRz * .8, W('hips')], [.50, S.hipRx, S.hipRz, W('hips')], [.565, S.waistRx, S.waistRz, W2('hips', .35, 'spine')],
    [.615, (S.waistRx + S.chestRx) / 2, S.chestRz * .95, W2('spine', .7, 'chest')], [.675, S.chestRx, S.chestRz, W2('spine', .2, 'chest')],
    [.74, S.chestRx * .96, S.chestRz * .88, W('chest')], [.768, S.chestRx * .55, S.chestRz * .6, W2('chest', .7, 'neck')]
  ].map(([y, rx, rz, w]) => ({ c: [0, y * H, def.sex === 'F' && y > .6 && y < .7 ? .004 * H : 0], rx: rx * H * b, rz: rz * H * b, w }));
  const topIsDress = def.top[0] === 'daster';
  loft(M, tor, s => s < 2 && !topIsDress ? 'bottom' : 'top', { capTop: true, capBottom: true });
  // neck
  loft(M, [{ c: [0, .752 * H, 0], rx: S.neckR * H * b, rz: S.neckR * H * b, w: W2('chest', .3, 'neck') }, { c: [0, .815 * H, .004 * H], rx: S.neckR * H * b * .95, rz: S.neckR * H * b, w: W2('neck', .6, 'head') }], 'skin', { n: 6 });
  // collar
  if (['shirt', 'shirt_short', 'polo', 'jacket', 'blazer'].includes(def.top[0])) {
    loft(M, [{ c: [0, .758 * H, 0], rx: S.neckR * H * b * 1.55, rz: S.neckR * H * b * 1.55, w: W('chest') }, { c: [0, .79 * H, -.004 * H], rx: S.neckR * H * b * 1.35, rz: S.neckR * H * b * 1.3, w: W2('chest', .6, 'neck') }], 'top', { n: 6 });
  }
  // arms
  const longSleeve = ['longsleeve', 'shirt', 'blazer', 'jacket'].includes(def.top[0]);
  for (const side of ['L', 'R']) {
    const sg = side === 'L' ? 1 : -1, ua = 'upperarm_' + side, fa = 'forearm_' + side, ha = 'hand_' + side;
    const sh = J[ua], el = J[fa], wr = J[ha], aR = S.armR * H * b;
    const lerp3 = (a, c, t) => [mix(a[0], c[0], t), mix(a[1], c[1], t), mix(a[2], c[2], t)];
    const rings = [
      { c: [sh[0] - sg * .006 * H, sh[1] + .022 * H, 0], rx: aR * .75, rz: aR * .8, w: W2('chest', .5, ua) },
      { c: sh, rx: aR * 1.15, rz: aR * 1.12, w: W2(ua, .65, 'chest') },
      { c: lerp3(sh, el, .42), rx: aR * (longSleeve ? 1.02 : 1.12), rz: aR * (longSleeve ? 1.02 : 1.1), w: W(ua) },
      { c: lerp3(sh, el, .45), rx: aR * .95, rz: aR * .95, w: W(ua) },
      { c: el, rx: aR * .9, rz: aR * .9, w: W2(ua, .5, fa) },
      { c: wr, rx: aR * .72, rz: aR * .72, w: W(fa) }
    ];
    loft(M, rings, s => longSleeve || s < 2 ? 'top' : 'skin', { n: 6, capTop: true, capBottom: true, capBottomMat: 'top', capTopMat: longSleeve ? 'top' : 'skin' });
    box(M, 'skin', [wr[0] + sg * .002 * H, wr[1] - .032 * H, .004 * H], [.026 * H * b, .062 * H, .036 * H], W(ha));
  }
  // legs
  for (const side of ['L', 'R']) {
    const th = 'thigh_' + side, sn = 'shin_' + side, ft = 'foot_' + side, x = J[th][0], tR = S.thighR * H * b;
    const rings = [
      { c: [x, .49 * H, 0], rx: tR, rz: tR, w: W2(th, .7, 'hips') }, { c: [x, .27 * H, .003 * H], rx: tR * .78, rz: tR * .8, w: W2(th, .5, sn) },
      { c: [x, .19 * H, -.004 * H], rx: tR * .72, rz: tR * .76, w: W(sn) }, { c: [x, .065 * H, -.004 * H], rx: tR * .52, rz: tR * .54, w: W2(sn, .7, ft) }
    ];
    loft(M, rings, s => dress && s > 0 ? 'skin' : 'bottom', { n: 6, capTop: true, capBottom: true, capBottomMat: dress ? 'skin' : 'bottom' });
    box(M, 'shoes', [x, .022 * H, .022 * H], [.054 * H, .044 * H, .145 * H], W(ft));
  }
  // skirt / dress / sarung: weights blend hips -> thighs by side, so walking does not tear the hem
  if (dress) {
    const skirtW = t => ang => { const xn = Math.sin(ang); const o = { hips: 1 - t }; if (t > 0) { o.thigh_L = t * (.5 + .5 * xn); o.thigh_R = t * (.5 - .5 * xn); } return o; };
    const kind = def.bottom[0], hemY = kind === 'skirt' ? .095 : kind === 'dress' ? .12 : .075, flare = kind === 'sarung' ? 1.12 : 1.3;
    const rings = [
      { c: [0, .57 * H, 0], rx: S.waistRx * H * b * 1.06, rz: S.waistRz * H * b * 1.08, w: skirtW(0) },
      { c: [0, .50 * H, 0], rx: S.hipRx * H * b * 1.1, rz: S.hipRz * H * b * 1.12, w: skirtW(0) },
      { c: [0, .37 * H, 0], rx: S.hipRx * H * b * mix(1.1, flare, .45), rz: S.hipRz * H * b * mix(1.15, flare, .5) * 1.15, w: skirtW(.4) },
      { c: [0, .23 * H, 0], rx: S.hipRx * H * b * mix(1.1, flare, .75), rz: S.hipRz * H * b * flare * 1.2, w: skirtW(.6) },
      { c: [0, hemY * H, 0], rx: S.hipRx * H * b * flare, rz: S.hipRz * H * b * flare * 1.25, w: skirtW(.75) }
    ];
    // sarung: woven check bands alternate two tones
    const mat = kind === 'sarung' ? (s => s % 2 ? 'bottom_band' : 'bottom') : (kind === 'dress' ? 'top' : 'bottom');
    if (kind === 'sarung') MAT.bottom_band = mixHex(botC, C.woodDeep, .55);
    loft(M, rings, mat, { n: 8 });
  }
  // head
  const hring = (yf, s = 1) => {
    const t = Math.max(0, Math.min(1, yf)); let i = 0; while (i < HEAD_PROFILE.length - 2 && HEAD_PROFILE[i + 1][0] < t) i++;
    const a = HEAD_PROFILE[i], c = HEAD_PROFILE[i + 1], u = (t - a[0]) / (c[0] - a[0]);
    let rx = mix(a[1], c[1], u); if (t <= .3) rx *= mix(p.jaw / .8, 1, t / .3);
    return { c: [0, y0 + yf * hh, mix(a[3], c[3], u) * hd], rx: rx * hw * s, rz: mix(a[2], c[2], u) * hd * s, w: W('head') };
  };
  loft(M, HEAD_PROFILE.map(r => hring(r[0])), 'skin', { capTop: true, capBottom: true });
  // ears
  for (const sg of [1, -1]) box(M, 'skin', [sg * hring(.46).rx * .93, y0 + .46 * hh, -.06 * hd], [.05 * hh, .14 * hh, .1 * hh], W('head'));
  // face features: placed on front surface of the octagonal head
  const feat = (mat, x, yf, w, h, d) => { const r = hring(yf); box(M, mat, [x, y0 + yf * hh, r.c[2] + frontZ(r.rx, r.rz, x, 8) + d * .25], [w, h, d], W('head')); };
  for (const sg of [1, -1]) {
    feat('eye', sg * p.eyeX * hw, .47, .06 * hh, p.eyeH * hh, .03 * hh);
    feat('brow', sg * p.eyeX * hw, p.browY, .12 * hh, p.browT * hh, .03 * hh);
  }
  feat('mouth', 0, .24, p.mouthW * hh, .024 * hh, .025 * hh);
  feat('nose', 0, .36, .05 * hh, .09 * hh, p.nose * hh * 2);
  // hair / headwear (shells around head; front panels skipped to open the face)
  const shell = (mat, yfs, sc, openUntil, o = {}) => loft(M, yfs.map(y => hring(y, typeof sc === 'function' ? sc(y) : sc)), mat, Object.assign({ capTop: true, skip: (s, a) => yfs[s + 1] <= openUntil && Math.cos(a) > (o.open ?? .5) }, o));
  const accs = Object.fromEntries(def.acc);
  const helmet = 'helmet' in accs;
  const hairStyle = def.hair;
  if (hairStyle === 'kerudung') {
    MAT.kerudung = C[def.kerudung];
    const yfs = [-.08, .1, .42, .68, .9, 1.02];
    loft(M, yfs.map(y => { const r = hring(y, 1.13); if (y < 0) { r.rx = .62 * hw * 1.13; r.rz = .7 * hd * 1.13; } return r; }), 'kerudung', { capTop: true, skip: (s, a) => s >= 0 && s <= 2 && Math.cos(a) > .35 });
    // drape over neck and shoulders
    loft(M, [
      { c: [0, y0 - .08 * hh, 0], rx: .62 * hw * 1.13, rz: .7 * hd * 1.13, w: W2('head', .5, 'neck') },
      { c: [0, .742 * H, 0], rx: S.chestRx * H * b * 1.12, rz: S.chestRz * H * b * 1.35, w: W('chest') },
      { c: [0, .675 * H, .004 * H], rx: S.chestRx * H * b * 1.08, rz: S.chestRz * H * b * 1.25, w: W2('chest', .8, 'spine') }
    ], 'kerudung', { n: 8 });
  } else if (!helmet || hairStyle !== 'buzz') {
    if (hairStyle === 'buzz') shell('hair', [.55, .72, .88, 1.0], 1.035, .88);
    if (hairStyle === 'short_crop') { shell('hair', [.48, .7, .9, 1.04], 1.07, .86); feat('hair', .02 * hh, .84, .55 * hw, .08 * hh, .06 * hh); }
    if (hairStyle === 'side_part') { shell('hair', [.46, .7, .9, 1.06], 1.07, .88); feat('hair', -.12 * hw, .88, .9 * hw, .1 * hh, .07 * hh); }
    if (hairStyle === 'bob') { shell('hair', [.14, .45, .72, .9, 1.04], 1.11, .8, { open: .35 }); feat('hair', 0, .82, 1.1 * hw, .12 * hh, .06 * hh); }
    if (hairStyle === 'bun' || hairStyle === 'ponytail') { shell('hair', [.45, .7, .9, 1.03], 1.05, .85); }
    if (hairStyle === 'bun') loft(M, [{ c: [0, y0 + .86 * hh, -.95 * hd], rx: .2 * hh, rz: .16 * hh, w: W('head') }, { c: [0, y0 + 1.0 * hh, -.98 * hd], rx: .24 * hh, rz: .2 * hh, w: W('head') }, { c: [0, y0 + 1.13 * hh, -.92 * hd], rx: .14 * hh, rz: .12 * hh, w: W('head') }], 'hair', { n: 6, capTop: true, capBottom: true });
    if (hairStyle === 'ponytail') loft(M, [{ c: [0, y0 + .8 * hh, -1.0 * hd], rx: .12 * hh, rz: .1 * hh, w: W('head') }, { c: [0, y0 + .5 * hh, -1.12 * hd], rx: .14 * hh, rz: .11 * hh, w: W('head') }, { c: [0, y0 + .12 * hh, -1.08 * hd], rx: .07 * hh, rz: .06 * hh, w: W('head') }], 'hair', { n: 6, capTop: true, capBottom: true });
  }
  // accessories
  const accOut = [];
  for (const [type, colName] of def.acc) {
    const m = 'acc_' + type; MAT[m] = C[colName]; accOut.push({ type, color: C[colName], colorName: colName });
    if (type === 'helmet') { shell(m, [.36, .62, .86, 1.04], 1.2, .86, { open: .3 }); feat(m, 0, .9, 1.3 * hw, .05 * hh, .5 * hd); }
    if (type === 'peci') loft(M, [{ ...hring(.8, 1.07), w: W('head') }, { ...hring(.8, 1.02), c: [0, y0 + 1.02 * hh, -.03 * hd], w: W('head') }], m, { capTop: true });
    if (type === 'headband') loft(M, [hring(.74, 1.07), hring(.84, 1.06)], m, {});
    if (type === 'backpack') { box(M, m, [0, .64 * H, -(S.chestRz * b + .038) * H], [.13 * H, .19 * H, .07 * H], W('chest')); for (const sg of [1, -1]) box(M, m, [sg * .05 * H, .7 * H, 0], [.018 * H, .02 * H, S.chestRz * H * b * 2.15], W('chest')); }
    if (type === 'lanyard') box(M, m, [0, .63 * H, S.chestRz * H * b * .97 + .004 * H], [.028 * H, .036 * H, .006 * H], W('chest'));
    if (type === 'nametag') box(M, m, [.035 * H, .68 * H, S.chestRz * H * b * .93 + .003 * H], [.03 * H, .012 * H, .006 * H], W('chest'));
    if (type === 'stripe') loft(M, [{ c: [0, .655 * H, 0], rx: S.chestRx * H * b * 1.03, rz: S.chestRz * H * b * 1.04, w: W2('spine', .3, 'chest') }, { c: [0, .67 * H, 0], rx: S.chestRx * H * b * 1.03, rz: S.chestRz * H * b * 1.04, w: W2('spine', .2, 'chest') }], m, {});
    if (type === 'apron' || type === 'waist_apron') {
      const z0 = S.hipRz * H * b * .95 + .006 * H, xw = S.hipRx * H * b * 1.0;
      const aw = () => pp => { const t = Math.max(0, Math.min(.7, (.5 * H - pp[1]) / (.2 * H))); const xn = Math.max(-1, Math.min(1, pp[0] / xw)); const o = { hips: 1 - t }; if (t > 0) { o.thigh_L = t * (.5 + .5 * xn); o.thigh_R = t * (.5 - .5 * xn); } return o; };
      const top = .56, bot = type === 'apron' ? .3 : .4;
      box(M, m, [0, (top + bot) / 2 * H, z0], [xw * 2, (top - bot) * H, .01 * H], aw());
      if (type === 'apron') box(M, m, [0, .655 * H, S.chestRz * H * b * .95 + .005 * H], [S.chestRx * H * b * 1.15, .17 * H, .01 * H], W2('chest', .7, 'spine'));
      box(M, m, [0, .565 * H, 0], [S.waistRx * H * b * 2.12, .016 * H, S.waistRz * H * b * 2.05], W2('hips', .4, 'spine'));
    }
  }
  if (def.top[0] === 'blazer') box(M, 'blazer_inner', [0, .705 * H, S.chestRz * H * b * .93], [.045 * H, .075 * H, .01 * H], W('chest')), MAT.blazer_inner = C.cream;
  return { M, MAT, J, params: p, seed, accOut };
}

// ---------- animation ----------
const CLIPS = [
  ['idle', 3.0, true], ['walk', 1.0, true], ['sit', 3.0, true], ['sit_eat', 1.6, true],
  ['cook_stir', 1.2, true], ['carry_tray', 1.0, true], ['pay', 1.6, false], ['wash', 1.2, true]
];
function legsWalk(R, s, c, amp) {
  R.thigh_L = [-amp * s, 0, 0]; R.thigh_R = [amp * s, 0, 0];
  R.shin_L = [6 + 34 * Math.max(0, c), 0, 0]; R.shin_R = [6 + 34 * Math.max(0, -c), 0, 0];
  R.foot_L = [-.5 * (R.thigh_L[0] + R.shin_L[0]), 0, 0]; R.foot_R = [-.5 * (R.thigh_R[0] + R.shin_R[0]), 0, 0];
}
function sitBase(R) {
  R.thigh_L = [-88, 0, 3]; R.thigh_R = [-88, 0, -3]; R.shin_L = [86, 0, 0]; R.shin_R = [86, 0, 0]; R.foot_L = [2, 0, 0]; R.foot_R = [2, 0, 0];
  R.upperarm_L = [-14, 0, 4]; R.upperarm_R = [-14, 0, -4]; R.forearm_L = [-48, 0, 0]; R.forearm_R = [-48, 0, 0]; R.spine = [4, 0, 0];
}
function pose(name, ph) {
  const R = {}, A = 2 * Math.PI * ph, s = Math.sin(A), c = Math.cos(A); let T = null;
  // FB-1: amplitudes are deliberately exaggerated so motion reads at ~50 px character height.
  const s2 = Math.sin(2 * A), c2 = Math.cos(2 * A);
  if (name === 'idle') { // weight shift + breathing + glance
    R.hips = [0, 0, 3 * s]; R.spine = [0, 0, -2 * s]; R.chest = [2.5 * s2, 0, 0]; R.head = [3, 12 * Math.sin(A + 1), -2 * s];
    R.upperarm_L = [3 * s, 0, 4 + 2 * s]; R.upperarm_R = [-3 * s, 0, -4 + 2 * s]; R.forearm_L = [-10, 0, 0]; R.forearm_R = [-10, 0, 0];
    R.thigh_L = [0, 0, -3 * s]; R.thigh_R = [0, 0, -3 * s];
  } else if (name === 'walk' || name === 'carry_tray') {
    legsWalk(R, s, c, name === 'walk' ? 32 : 24);
    R.spine = [5, 0, 0]; R.hips = [0, -7 * s, 2 * s]; T = [0, .012 * c2, 0];
    if (name === 'walk') { R.chest = [0, 9 * s, 0]; R.head = [0, -5 * s, 0]; R.upperarm_L = [28 * s, 0, 5]; R.upperarm_R = [-28 * s, 0, -5]; R.forearm_L = [-18 - 10 * Math.max(0, -s), 0, 0]; R.forearm_R = [-18 - 10 * Math.max(0, s), 0, 0]; }
    else { R.chest = [0, 5 * s, 0]; R.upperarm_L = [-20, 0, 8]; R.upperarm_R = [-20, 0, -8]; R.forearm_L = [-78 + 3 * c2, 0, 0]; R.forearm_R = [-78 + 3 * c2, 0, 0]; R.hand_L = [10, 0, 0]; R.hand_R = [10, 0, 0]; }
  } else if (name === 'sit' || name === 'sit_eat') {
    sitBase(R); T = [0, -.205, 0]; R.chest = [2 * s, 0, 0]; R.head = [4, 10 * Math.sin(A + 2), 0];
    if (name === 'sit_eat') { // scoop from plate (e=0) -> spoon to mouth (e=1); body leans in to meet the spoon
      const e = (1 - c) / 2; R.spine = [12 + 10 * e, 0, 0]; R.chest = [4 * e, 0, 0]; R.head = [22 - 18 * e, 0, 0];
      R.upperarm_R = [-28 - 32 * e, 0, -10]; R.forearm_R = [-55 - 80 * e, 0, 0]; R.hand_R = [-15 * e, 0, 0];
      R.upperarm_L = [-34, 0, 8]; R.forearm_L = [-58, 0, 0];
    }
  } else if (name === 'cook_stir') { // stir/toss: right arm circles, left arm jerks the wok, whole body bobs
    R.spine = [12 + 3 * s2, 0, 0]; R.head = [24, 6 * s, 0]; R.hips = [0, 5 * s, 3 * s]; T = [0, .006 * c2, 0];
    R.upperarm_R = [-38 + 14 * s, 22 * c, -10]; R.forearm_R = [-55 + 22 * s, 0, 0]; R.hand_R = [10 * c, 0, 15 * c];
    R.upperarm_L = [-30 + 10 * Math.max(0, s2), 0, 10]; R.forearm_L = [-70 - 12 * Math.max(0, s2), 0, 0]; R.hand_L = [-12 * Math.max(0, s2), 0, 0];
  } else if (name === 'pay') { // reach out with money, small polite nod
    const e = Math.sin(Math.PI * ph), n = Math.sin(Math.PI * Math.min(1, ph * 1.6));
    R.upperarm_R = [-12 - 62 * e, 0, -8]; R.forearm_R = [-24 - 14 * e, 0, 0]; R.hand_R = [-12 * e, 0, 0];
    R.head = [16 * n, 0, 0]; R.spine = [10 * n, 0, 0]; R.upperarm_L = [-8 * e, 0, 4]; R.forearm_L = [-30 * e, 0, 0];
  } else if (name === 'wash') { // two-handed scrub, shoulders and hips follow
    R.spine = [20, 0, 0]; R.chest = [0, 8 * s, 0]; R.head = [24, -6 * s, 0]; R.hips = [0, 5 * s, 0]; T = [0, .004 * c2, 0];
    R.upperarm_L = [-34 + 8 * s, 0, 8]; R.upperarm_R = [-34 - 8 * s, 0, -8];
    R.forearm_L = [-58 + 20 * s, 0, 0]; R.forearm_R = [-58 - 20 * s, 0, 0]; R.hand_L = [-15, 0, 10 * c]; R.hand_R = [-15, 0, -10 * c];
  }
  return { R, T };
}

// ---------- glTF writer ----------
function writeGLB(def, built) {
  const { M, MAT, J } = built, H = built.params.stature;
  const bufs = [], json = { asset: { version: '2.0', generator: 'Juragan Universe ' + GEN + ' (seed ' + SEED + ')', copyright: 'Original, CC0' }, scene: 0, scenes: [{ name: def.id, nodes: [0, JOINTS.length] }], nodes: [], meshes: [], materials: [], skins: [], animations: [], accessors: [], bufferViews: [], buffers: [] };
  let off = 0;
  const view = (buf, target) => { const pad = (4 - buf.length % 4) % 4; bufs.push(buf, Buffer.alloc(pad)); const v = { buffer: 0, byteOffset: off, byteLength: buf.length }; if (target) v.target = target; json.bufferViews.push(v); off += buf.length + pad; return json.bufferViews.length - 1; };
  const fAcc = (arr, type, target, mm) => {
    const b = Buffer.alloc(arr.length * 4); arr.forEach((v, i) => b.writeFloatLE(v, i * 4));
    const ncomp = { SCALAR: 1, VEC3: 3, VEC4: 4, MAT4: 16 }[type];
    const a = { bufferView: view(b, target), componentType: 5126, count: arr.length / ncomp, type };
    if (mm) { const mn = Array(ncomp).fill(Infinity), mx = Array(ncomp).fill(-Infinity); for (let i = 0; i < arr.length; i++) { const k = i % ncomp, v = Math.fround(arr[i]); if (v < mn[k]) mn[k] = v; if (v > mx[k]) mx[k] = v; } a.min = mn; a.max = mx; }
    json.accessors.push(a); return json.accessors.length - 1;
  };
  // nodes: joints then mesh node
  JOINTS.forEach(n => { const par = PARENT[n] ? J[PARENT[n]] : [0, 0, 0]; json.nodes.push({ name: 'J_' + n, translation: sub(J[n], par).map(v => Math.fround(v)) }); });
  JOINTS.forEach((n, i) => { const ch = JOINTS.map((c, k) => PARENT[c] === n ? k : -1).filter(k => k >= 0); if (ch.length) json.nodes[i].children = ch; });
  json.nodes.push({ name: def.id + '_mesh', mesh: 0, skin: 0 });
  // primitives
  const prims = [], names = [...M.prims.keys()].sort();
  let tris = 0, verts = 0;
  for (const mat of names) {
    const vs = M.prims.get(mat), pos = [], nrm = [], jb = Buffer.alloc(vs.length * 4), wts = [];
    for (let i = 0; i < vs.length; i += 3) {
      const n = norm(cross(sub(vs[i + 1].p, vs[i].p), sub(vs[i + 2].p, vs[i].p)));
      for (let k = 0; k < 3; k++) {
        const v = vs[i + k]; pos.push(...v.p); nrm.push(...n);
        const ent = Object.entries(v.w).filter(e => e[1] > 1e-6).sort((a, b2) => b2[1] - a[1] || JI[a[0]] - JI[b2[0]]).slice(0, 4);
        const sum = ent.reduce((t, e) => t + e[1], 0);
        // quantize to float32 and push residual into the largest weight so the sum is exact
        const w = [0, 0, 0, 0]; ent.forEach((e, q) => { w[q] = Math.fround(e[1] / sum); jb[(i + k) * 4 + q] = JI[e[0]]; });
        w[0] = Math.fround(1 - (w[1] + w[2] + w[3])); wts.push(...w);
      }
    }
    const ci = json.materials.length, hex = MAT[mat];
    if (!hex) throw new Error('no colour for material ' + mat + ' on ' + def.id);
    json.materials.push({ name: mat, pbrMetallicRoughness: { baseColorFactor: [...hexRGB(hex).map(v => Math.round(toLin(v) * 1e5) / 1e5), 1], metallicFactor: 0, roughnessFactor: mat.startsWith('acc_helmet') ? .45 : .85 }, doubleSided: true, extras: { srgb: hex } });
    const POSITION = fAcc(pos, 'VEC3', 34962, true), NORMAL = fAcc(nrm, 'VEC3', 34962);
    json.accessors.push({ bufferView: view(jb, 34962), componentType: 5121, count: vs.length, type: 'VEC4' });
    const JOINTS_0 = json.accessors.length - 1;
    prims.push({ attributes: { POSITION, NORMAL, JOINTS_0, WEIGHTS_0: fAcc(wts, 'VEC4', 34962) }, material: ci, mode: 4 });
    tris += vs.length / 3; verts += vs.length;
  }
  json.meshes.push({ name: def.id, primitives: prims });
  // skin: rest rotations identity -> inverse bind = translate(-restGlobal)
  const ibm = []; for (const n of JOINTS) ibm.push(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -J[n][0], -J[n][1], -J[n][2], 1);
  json.skins.push({ name: 'rig', inverseBindMatrices: fAcc(ibm, 'MAT4'), joints: JOINTS.map((_, i) => i), skeleton: 0 });
  // animations
  const N = 17;
  for (const [name, dur] of CLIPS) {
    const times = Array.from({ length: N }, (_, i) => r4(dur * i / (N - 1)));
    const samples = times.map((_, i) => pose(name, i / (N - 1)));
    const joints = [...new Set(samples.flatMap(sm => Object.keys(sm.R)))].sort((a, b2) => JI[a] - JI[b2]);
    const inAcc = fAcc(times, 'SCALAR', undefined, true);
    const anim = { name, channels: [], samplers: [] };
    for (const jn of joints) {
      const out = []; let prev = null;
      for (const sm of samples) { let q = quatEuler(...(sm.R[jn] || [0, 0, 0])); if (prev && dot4(prev, q) < 0) q = q.map(v => -v); out.push(...q); prev = q; }
      anim.samplers.push({ input: inAcc, output: fAcc(out, 'VEC4'), interpolation: 'LINEAR' });
      anim.channels.push({ sampler: anim.samplers.length - 1, target: { node: JI[jn], path: 'rotation' } });
    }
    if (samples.some(sm => sm.T)) {
      const base = sub(J.hips, J.root), out = [];
      for (const sm of samples) { const t = sm.T || [0, 0, 0]; out.push(base[0] + t[0] * H, base[1] + t[1] * H, base[2] + t[2] * H); }
      anim.samplers.push({ input: inAcc, output: fAcc(out, 'VEC3'), interpolation: 'LINEAR' });
      anim.channels.push({ sampler: anim.samplers.length - 1, target: { node: JI.hips, path: 'translation' } });
    }
    json.animations.push(anim);
  }
  const bin = Buffer.concat(bufs); json.buffers.push({ byteLength: bin.length });
  let js = Buffer.from(JSON.stringify(json)); js = Buffer.concat([js, Buffer.alloc((4 - js.length % 4) % 4, 0x20)]);
  const head = Buffer.alloc(12); head.writeUInt32LE(0x46546C67, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(12 + 8 + js.length + 8 + bin.length, 8);
  const ch = (len, type) => { const b = Buffer.alloc(8); b.writeUInt32LE(len, 0); b.writeUInt32LE(type, 4); return b; };
  const glb = Buffer.concat([head, ch(js.length, 0x4E4F534A), js, ch(bin.length, 0x004E4942), bin]);
  let mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
  for (const pr of prims) { const a = json.accessors[pr.attributes.POSITION]; mn = mn.map((v, i) => Math.min(v, a.min[i])); mx = mx.map((v, i) => Math.max(v, a.max[i])); }
  return { glb, tris, verts, bbox: { min: mn.map(r4), max: mx.map(r4) }, materials: names.map(n => ({ name: n, srgb: MAT[n] })) };
}
const dot4 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];

// ---------- main ----------
function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const ids = [];
  for (const def of IDS) {
    const built = buildCharacter(def), w = writeGLB(def, built), file = def.id + '.glb';
    if (w.tris > 1500) throw new Error(def.id + ' exceeds triangle budget: ' + w.tris);
    fs.writeFileSync(path.join(OUT, file), w.glb);
    const S = SEX[def.sex], H = built.params.stature;
    ids.push({
      id: def.id, name: def.name, sex: def.sex, role: def.role, engineRole: def.engineRole, file, bytes: w.glb.length,
      sha256: crypto.createHash('sha256').update(w.glb).digest('hex'),
      wardrobe: { top: { style: def.top[0], colorName: def.top[1], color: C[def.top[1]] }, bottom: { style: def.bottom[0], colorName: def.bottom[1], color: C[def.bottom[1]] }, shoes: { colorName: def.shoes, color: C[def.shoes] }, accessories: built.accOut, kerudung: def.kerudung ? { colorName: def.kerudung, color: C[def.kerudung] } : null },
      hair: def.hair, hairColor: { name: def.hairColor, color: HAIRC[def.hairColor] }, skinTone: { name: def.skin, color: SKIN[def.skin] },
      palette: [...new Set(w.materials.map(m => m.srgb))].sort(), materials: w.materials,
      triangles: w.tris, vertices: w.verts, joints: JOINTS.length, jointNames: JOINTS.map(n => 'J_' + n),
      clips: CLIPS.map(([name, duration, loop]) => ({ name, duration, loop })),
      statureM: H, heightM: w.bbox.max[1], bbox: w.bbox,
      pivot: 'feet at origin (minY=0), +Y up, faces +Z, 1 unit = 1 m', scaleM: 1,
      uv: 'none (flat per-material colour, no textures)', lod: [{ level: 0, triangles: w.tris }],
      collision: { type: 'capsule', radius: r4(S.sx * H + S.armR * H), height: w.bbox.max[1], center: [0, r4(w.bbox.max[1] / 2), 0] },
      faceParams: built.params, generator: GEN, seed: built.seed, license: 'original, generated by tools/make_characters.cjs, CC0'
    });
  }
  const manifest = {
    version: 31, generator: GEN, seed: SEED, units: 'meters', up: '+Y', forward: '+Z', format: 'glTF 2.0 binary (GLB), skinned, LINEAR rotation clips',
    license: 'original, generated by tools/make_characters.cjs, CC0', status: 'procedural low-poly placeholder-grade art; NOT final production art',
    palette: C, skinTones: SKIN, hairColors: HAIRC, identities: ids
  };
  fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
  console.log('PASS: ' + ids.length + ' characters -> ' + OUT);
  for (const i of ids) console.log('  ' + i.id.padEnd(10) + ' ' + i.sex + ' ' + i.role.padEnd(11) + ' tris=' + i.triangles + ' h=' + i.heightM + 'm hair=' + i.hair);
}
main();
