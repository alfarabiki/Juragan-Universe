'use strict';
// V31 character + prop asset validation. Independent GLB parser (does not reuse the generator).
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto'), { execFileSync } = require('child_process');

const ROOT = path.join(__dirname, '..'), CDIR = path.join(ROOT, 'assets', 'characters'), PDIR = path.join(ROOT, 'assets', 'props');
const CLIPS = ['idle', 'walk', 'sit', 'sit_eat', 'cook_stir', 'carry_tray', 'pay', 'wash'];
const NC = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT2: 4, MAT3: 9, MAT4: 16 }, CS = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 };
const sha = b => crypto.createHash('sha256').update(b).digest('hex');

function parseGLB(buf) {
  assert.equal(buf.readUInt32LE(0), 0x46546C67, 'magic glTF');
  assert.equal(buf.readUInt32LE(4), 2, 'version 2');
  assert.equal(buf.readUInt32LE(8), buf.length, 'header length == file length');
  const jl = buf.readUInt32LE(12); assert.equal(buf.readUInt32LE(16), 0x4E4F534A, 'JSON chunk'); assert.equal(jl % 4, 0);
  const json = JSON.parse(buf.subarray(20, 20 + jl).toString('utf8'));
  const bl = buf.readUInt32LE(20 + jl); assert.equal(buf.readUInt32LE(24 + jl), 0x004E4942, 'BIN chunk'); assert.equal(bl % 4, 0);
  assert.equal(28 + jl + bl, buf.length, 'chunks fill file exactly');
  const bin = buf.subarray(28 + jl, 28 + jl + bl);
  assert.equal(json.asset.version, '2.0');
  assert.ok(json.buffers[0].byteLength <= bl);
  for (const v of json.bufferViews) assert.ok((v.byteOffset || 0) + v.byteLength <= bl, 'bufferView in BIN range');
  json.accessors.forEach((a, i) => {
    const v = json.bufferViews[a.bufferView], el = NC[a.type] * CS[a.componentType], stride = v.byteStride || el;
    assert.ok((a.byteOffset || 0) + stride * (a.count - 1) + el <= v.byteLength, 'accessor ' + i + ' in bufferView range');
  });
  const read = i => { const a = json.accessors[i], v = json.bufferViews[a.bufferView], o = (v.byteOffset || 0) + (a.byteOffset || 0), n = a.count * NC[a.type], out = new Array(n);
    const f = { 5126: 'readFloatLE', 5121: 'readUInt8', 5123: 'readUInt16LE', 5125: 'readUInt32LE' }[a.componentType];
    for (let k = 0; k < n; k++) out[k] = bin[f](o + k * CS[a.componentType]); return out; };
  return { json, read };
}
const mat4mul = (a, b) => { const o = new Array(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
const T = t => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, t[0], t[1], t[2], 1];

const man = JSON.parse(fs.readFileSync(path.join(CDIR, 'manifest.json'), 'utf8'));

test('V31 manifest: >=8 identities, every role has both sexes, license provenance', () => {
  assert.ok(man.identities.length >= 8);
  const roles = {}; for (const m of man.identities) (roles[m.role] ||= new Set()).add(m.sex);
  for (const [r, s] of Object.entries(roles)) assert.deepEqual([...s].sort(), ['F', 'M'], 'role ' + r + ' has M and F');
  assert.ok(Object.keys(roles).length >= 4);
  for (const m of man.identities) { assert.match(m.license, /CC0/); assert.equal(m.generator, 'tools/make_characters.cjs'); assert.ok(Number.isInteger(m.seed)); }
  const files = fs.readdirSync(CDIR).filter(f => f.endsWith('.glb')).sort();
  assert.deepEqual(files, man.identities.map(m => m.file).sort(), 'manifest lists exactly the GLB files present');
});

for (const m of man.identities) {
  test('V31 character ' + m.id + ': valid skinned GLB matching manifest', () => {
    const buf = fs.readFileSync(path.join(CDIR, m.file));
    assert.equal(buf.length, m.bytes); assert.equal(sha(buf), m.sha256);
    const { json, read } = parseGLB(buf);
    const skin = json.skins[0];
    assert.ok(skin.joints.length >= 16, 'joint count');
    assert.equal(skin.joints.length, m.joints);
    const ibmAcc = json.accessors[skin.inverseBindMatrices];
    assert.equal(ibmAcc.type, 'MAT4'); assert.equal(ibmAcc.count, skin.joints.length, 'IBM count == joints');
    // inverse bind * rest world == identity for every joint
    const parent = json.nodes.map(() => -1); json.nodes.forEach((n, i) => (n.children || []).forEach(c => { parent[c] = i; }));
    const world = i => parent[i] < 0 ? T(json.nodes[i].translation || [0, 0, 0]) : mat4mul(world(parent[i]), T(json.nodes[i].translation || [0, 0, 0]));
    const ibm = read(skin.inverseBindMatrices);
    skin.joints.forEach((j, k) => { assert.ok(!json.nodes[j].rotation, 'rest rotation identity'); const p = mat4mul(ibm.slice(k * 16, k * 16 + 16), world(j)); [0, 5, 10, 15].forEach(d => assert.ok(Math.abs(p[d] - 1) < 1e-5)); [12, 13, 14].forEach(d => assert.ok(Math.abs(p[d]) < 1e-5, 'IBM inverts rest pose')); });
    let tris = 0, mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
    for (const p of json.meshes[0].primitives) {
      const pos = json.accessors[p.attributes.POSITION], ja = json.accessors[p.attributes.JOINTS_0], wa = json.accessors[p.attributes.WEIGHTS_0];
      assert.equal(ja.componentType === 5121 || ja.componentType === 5123, true); assert.equal(wa.componentType, 5126);
      assert.equal(ja.count, pos.count); assert.equal(wa.count, pos.count);
      const J = read(p.attributes.JOINTS_0), Wt = read(p.attributes.WEIGHTS_0);
      for (let v = 0; v < pos.count; v++) {
        let s = 0; for (let k = 0; k < 4; k++) { s += Wt[v * 4 + k]; assert.ok(Wt[v * 4 + k] >= 0); assert.ok(J[v * 4 + k] < skin.joints.length, 'joint index in range'); }
        assert.ok(Math.abs(s - 1) <= 1e-3, 'weights sum to 1 (got ' + s + ')');
      }
      const P = read(p.attributes.POSITION); for (let v = 0; v < P.length; v += 3) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], P[v + k]); mx[k] = Math.max(mx[k], P[v + k]); }
      for (let k = 0; k < 3; k++) { assert.ok(Math.abs(pos.min[k] - Math.min(...P.filter((_, i) => i % 3 === k))) < 1e-6, 'POSITION.min exact'); }
      tris += (p.indices !== undefined ? json.accessors[p.indices].count : pos.count) / 3;
    }
    assert.equal(tris, m.triangles); assert.ok(tris <= 1500, 'mobile triangle budget');
    assert.ok(Math.abs(mn[1]) < 1e-3, 'feet pivot: minY ~ 0 (got ' + mn[1] + ')');
    assert.ok(mx[1] >= 1.5 && mx[1] <= 1.8, 'height 1.5-1.8 m (got ' + mx[1] + ')');
    assert.ok(Math.abs(mx[1] - m.heightM) < 1e-3); assert.ok(m.statureM >= 1.5 && m.statureM <= 1.8);
    // clips
    const names = json.animations.map(a => a.name);
    for (const c of CLIPS) assert.ok(names.includes(c), 'clip ' + c);
    assert.deepEqual(m.clips.map(c => c.name), names);
    for (const a of json.animations) {
      let dur = 0;
      for (const s of a.samplers) {
        assert.equal(s.interpolation, 'LINEAR');
        const tin = read(s.input), ia = json.accessors[s.input], oa = json.accessors[s.output];
        for (let i = 1; i < tin.length; i++) assert.ok(tin[i] > tin[i - 1], 'times strictly increase');
        assert.ok(ia.min && ia.max, 'input accessor has min/max');
        assert.equal(oa.count, ia.count, 'one output per keyframe');
        dur = Math.max(dur, tin[tin.length - 1]);
      }
      assert.ok(dur >= 0.5 && dur <= 5, a.name + ' duration sane (' + dur + ')');
      assert.ok(Math.abs(dur - m.clips.find(c => c.name === a.name).duration) < 1e-3);
      for (const ch of a.channels) {
        assert.ok(skin.joints.includes(ch.target.node), 'channel targets a joint');
        if (ch.target.path === 'rotation') { const q = read(a.samplers[ch.sampler].output); for (let i = 0; i < q.length; i += 4) assert.ok(Math.abs(Math.hypot(q[i], q[i + 1], q[i + 2], q[i + 3]) - 1) < 1e-4, 'unit quaternion'); }
      }
      assert.ok(a.channels.some(c => c.target.path === 'rotation'));
    }
  });
}

test('V31 identities pairwise distinct (at least 2 of wardrobe / hair / colour set differ)', () => {
  const ids = man.identities;
  for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
    const a = ids[i], b = ids[j];
    const diffs = [JSON.stringify(a.wardrobe) !== JSON.stringify(b.wardrobe), a.hair !== b.hair || a.hairColor.color !== b.hairColor.color, JSON.stringify(a.palette) !== JSON.stringify(b.palette)].filter(Boolean).length;
    assert.ok(diffs >= 2, a.id + ' vs ' + b.id + ' too similar');
  }
  assert.ok(new Set(ids.map(m => m.hair).filter(h => h !== 'kerudung')).size >= 4, '>=4 hair styles');
  assert.ok(ids.some(m => m.hair === 'kerudung'));
  assert.ok(ids.some(m => m.wardrobe.accessories.some(x => x.type === 'helmet') && m.role === 'pengemudi'));
  assert.ok(ids.some(m => m.wardrobe.accessories.some(x => x.type === 'apron') && m.role === 'juru_masak'));
  assert.ok(new Set(ids.map(m => m.skinTone.color)).size >= 4, 'skin tone range');
});

test('V31 generator is deterministic: regeneration is byte-identical', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'v31chars-'));
  try {
    execFileSync(process.execPath, [path.join(ROOT, 'tools', 'make_characters.cjs'), tmp], { stdio: 'pipe' });
    const want = fs.readdirSync(CDIR).sort(), got = fs.readdirSync(tmp).sort();
    assert.deepEqual(got, want);
    for (const f of want) assert.equal(sha(fs.readFileSync(path.join(tmp, f))), sha(fs.readFileSync(path.join(CDIR, f))), f + ' differs after regeneration');
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});

// ---------- Blender-authored props (FB-1). Regeneration needs Blender, so only files are validated here. ----------
const pman = JSON.parse(fs.readFileSync(path.join(PDIR, 'manifest.json'), 'utf8'));
test('V31 props: manifest/license and required kitchen + dining set present', () => {
  const ids = pman.props.map(p => p.id);
  for (const need of ['kompor', 'api_kompor', 'tabung_lpg', 'wajan', 'wajan_isi', 'panci', 'piring', 'piring_kotor', 'meja', 'kursi_plastik', 'nampan', 'uap'])
    assert.ok(ids.includes(need), 'prop ' + need);
  for (const k of ['nasi', 'kopi', 'mie', 'goreng', 'telur', 'miegoreng']) assert.ok(pman.props.some(p => p.engineRefs.includes('menu.' + k)), 'dish for menu.' + k);
  assert.deepEqual(fs.readdirSync(PDIR).filter(f => f.endsWith('.glb')).sort(), pman.props.map(p => p.file).sort());
  for (const p of pman.props) assert.match(p.license, /CC0/);
});
for (const p of pman.props) {
  test('V31 prop ' + p.id + ': valid GLB matching manifest', () => {
    const buf = fs.readFileSync(path.join(PDIR, p.file));
    assert.equal(buf.length, p.bytes); assert.equal(sha(buf), p.sha256);
    const { json, read } = parseGLB(buf);
    let tris = 0, mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
    for (const n of json.nodes) assert.ok(!n.matrix && !n.rotation && !n.scale && !(n.translation || [0, 0, 0]).some(Boolean), 'transforms baked');
    for (const m of json.meshes) for (const pr of m.primitives) {
      const pos = json.accessors[pr.attributes.POSITION], I = read(pr.indices);
      assert.ok(I.every(i => i < pos.count), 'indices in range');
      tris += I.length / 3;
      for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], pos.min[k]); mx[k] = Math.max(mx[k], pos.max[k]); }
      const P = read(pr.attributes.POSITION); for (let k = 0; k < 3; k++) assert.equal(Math.min(...P.filter((_, i) => i % 3 === k)), pos.min[k], 'POSITION.min exact');
    }
    assert.equal(tris, p.triangles); assert.ok(tris <= 1500);
    for (let k = 0; k < 3; k++) { assert.ok(Math.abs(mn[k] - p.bbox.min[k]) < 2e-3); assert.ok(Math.abs(mx[k] - p.bbox.max[k]) < 2e-3); }
    if (!/grip/.test(p.pivot)) assert.ok(Math.abs(mn[1]) < 0.03, 'base pivot minY ~ 0 (got ' + mn[1] + ')');
    for (const m of json.materials) assert.ok(m.pbrMetallicRoughness.baseColorFactor.slice(0, 3).every(c => c >= 0 && c <= 1));
  });
}
