// V35.S1 GPU spike: Three.js renderer reading the real JU simulation. Prototype only; renderer never mutates state.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const q = new URLSearchParams(location.search);
const RENDER = q.get('render') !== '0', SHADOWS = q.get('shadows') !== '0', GRID = Math.max(1, +q.get('grid') || 1);
const AUTOTICK = q.get('autotick') !== '0', WARM = +(q.get('warm') ?? 120);
const hud = document.getElementById('hud');

// --- simulation (same API the game uses) ---
let s;
if (window.__fixture) s = JU.migrate(JSON.parse(window.__fixture));
else { s = JU.create('Adi', 42); JU.tick(s, WARM); }
const absMinute = () => (s.day - 1) * 1440 + s.minute;
async function hash() {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(s)));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}
const frame = () => new Promise(r => requestAnimationFrame(r));
let tickTimer = AUTOTICK ? setInterval(() => JU.tick(s), 1000) : null; // same 1 Hz cadence as src/ui.js
const picks = [];
window.spike = {
  picks, hash,
  stopAutotick() { clearInterval(tickTimer); tickTimer = null; },
  async runTicks(k) { this.stopAutotick(); for (let i = 0; i < k; i++) { JU.tick(s); if (i % 10 === 9) await frame(); } return { day: s.day, minute: s.minute, valid: JU.valid(s), hash: await hash() }; },
  async renderOnlyCheck(n = 30) { this.stopAutotick(); const a = await hash(); for (let i = 0; i < n; i++) await frame(); return { before: a, after: await hash(), frames: n }; },
  diagnostics: () => ({ renderer: 'none', render: false }),
  ready: !RENDER,
};
if (!RENDER) { hud.textContent = 'render=0 (simulation only)'; }
else await boot();

async function boot() {
  const canvas = document.createElement('canvas'); document.body.prepend(canvas);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(1.5, devicePixelRatio || 1)); // same cap as src/world.js WebGL path
  renderer.shadowMap.enabled = SHADOWS; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const gl = renderer.getContext(), dbg = gl.getExtension('WEBGL_debug_renderer_info');
  const glInfo = { version: gl.getParameter(gl.VERSION), vendor: dbg ? gl.getParameter(dbg.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.VENDOR), unmaskedRenderer: dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER), webgl2: gl instanceof WebGL2RenderingContext };

  const scene = new THREE.Scene(); scene.background = new THREE.Color(0xb0c9c4);
  scene.add(new THREE.HemisphereLight(0xf2efe2, 0x6f7f66, 1.6));
  const sun = new THREE.DirectionalLight(0xfff3dd, 2.2); sun.position.set(18, 30, 12); sun.castShadow = SHADOWS;
  Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 1, far: 90 }); sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0008;
  scene.add(sun, sun.target);

  // sim (x,y,h) -> three (x-13, h, y-10). The sim grid is y-down, so src/world.js projects a mirrored (left-handed) embedding;
  // we keep that handedness so layouts match V29. GLBs are Z-up (manifest: "import orientation needs verification"):
  // mirror Y then rotate -90deg about X, i.e. glb (x,y,z) -> (x,z,y), the same mapping world.js applies to baked meshes.
  const P = (x, y, h = 0) => new THREE.Vector3(x - 13, h, y - 10);
  const mat = c => new THREE.MeshStandardMaterial({ color: c, roughness: .85 });
  const district = new THREE.Group();
  const add = (o, id) => { o.traverse(m => { if (m.isMesh) { m.castShadow = m.receiveShadow = true; } }); if (id) o.userData.id = id; district.add(o); return o; };
  const box = (x, y, z, w, d, h, c, id) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c)); m.position.copy(P(x + w / 2, y + d / 2, z + h / 2)); return add(m, id); };

  box(-16, -14, -.28, 57, 52, .2, 0xc7d5b0, 'ground'); box(-15, 25, -.06, 55, 8, .03, 0x8fb8b9, 'river');
  // buildings = real navigation obstacles (src/navigation.js); warung obstacle is rendered as a cut-away shell
  const names = ['home', 'home2', 'office', 'office2', 'work', 'park_kiosk', 'house3', 'warung', 'kos', 'gym', 'laundry', 'retail', 'cafe', 'hospital'];
  JUNav.obstacles.forEach(([x, y, w, d], i) => {
    const id = 'building:' + names[i];
    if (names[i] === 'warung') { box(x, y, 0, w, d, .12, 0xe9dcc1, id); box(x, y, 0, w, .14, 1.5, 0xf1e6ce, id); box(x, y, 0, .14, d, 1.5, 0xf1e6ce, id); return; }
    const h = 1.4 + (i % 3) * .55; box(x, y, 0, w, d, h, 0xede3d0, id); box(x - .12, y - .12, h, w + .24, d + .24, .22, 0x879d87, id);
  });

  // GLB import: every model listed in assets/manifest.json
  const manifest = await (await fetch('../../assets/manifest.json')).json();
  const loader = new GLTFLoader(), models = {}, failures = [];
  // food GLBs exist in assets/models but are missing from manifest.json (finding); load them by filename
  const unlisted = ['food_nasi', 'food_mie', 'food_kopi', 'food_goreng', 'food_telur', 'food_miegoreng'].filter(id => !manifest.models.some(m => m.id === id)).map(id => ({ id, file: 'models/' + id + '.glb' }));
  await Promise.all([...manifest.models, ...unlisted].map(m => loader.loadAsync('../../assets/' + m.file).then(g => { models[m.id] = g.scene; }).catch(e => failures.push(m.id + ': ' + e.message))));
  const glb = (id, x, y, z = 0, sc = 1, ang = 0, pickId) => {
    if (!models[id]) return;
    const inner = models[id].clone(); inner.rotation.x = -Math.PI / 2; inner.scale.y = -1; // scale applies before rotation: (x,-y,z) then rotX(-90) -> (x,z,y)
    const o = new THREE.Group(); o.add(inner); o.position.copy(P(x, y, z)); o.scale.setScalar(sc); o.rotation.y = -ang;
    return add(o, pickId || id);
  };
  // warung interior, same placements as src/world.js WebGL path where available
  const wx = 7, wy = 8;
  glb('counter', wx + 1.1, wy + .6, .13, 1.1, 0, 'warung:counter'); glb('stove', wx + 1.1, wy + .6, 1.18, 1, 0, 'warung:stove-1');
  glb('stove', wx + 2.0, wy + .6, 1.18, 1, 0, 'warung:stove-2'); glb('fridge', wx + 3.7, wy + .55, .13, 1, 0, 'warung:fridge'); glb('gas_cylinder', wx + 2.1, wy + .6, .13);
  [[2, 2.2], [4, 2.2], [2, 3.3], [4, 3.3]].forEach(([fx, fy], i) => {
    glb('table', wx + fx, wy + fy, .13, .8, 0, 'warung:table-' + (i + 1));
    glb('stool', wx + fx - .65, wy + fy, .13, .75, 0, 'warung:seat-' + (2 * i + 1)); glb('stool', wx + fx + .65, wy + fy, .13, .75, 0, 'warung:seat-' + (2 * i + 2));
    glb(['food_nasi', 'food_mie', 'food_kopi', 'food_goreng'][i], wx + fx, wy + fy, .13 + .62, .8);
  });
  for (const [x, y] of [[.5, 5.6], [5.4, 6], [10.4, 5.3], [13.9, 3.8], [19.6, 4], [26, 5], [26, 11], [4.8, 14], [8, 14.8], [13, 19], [18, 19], [25, 19], [.4, 11], [6, 10.8]]) glb('tree', x, y, 0, 1.2);
  for (let x = 1; x < 28; x += 5) glb('lamp', x, 11.7, 0, .8);
  glb('street_bench', 9.8, 21.3); glb('street_bench', 7.9, 21.3); glb('rival_stall', 8, 19.2);
  glb('motorbike', 12, 12.5, 0, 1, .3); glb('car', 15, 12.4, 0, 1);

  // NPC capsules: one per real sim NPC, position from JU.position (same call as src/world.js)
  const capsule = new THREE.CapsuleGeometry(.09, .32, 4, 8), shirts = [0x789185, 0xb18b70, 0x718e9f, 0xad9b77].map(c => mat(c));
  const copies = [];
  const groups = [];
  for (let gx = 0; gx < GRID; gx++) for (let gz = 0; gz < GRID; gz++) { const g = (gx || gz) ? district.clone() : district; g.position.set(gx * 34, 0, gz * 32); groups.push(g); }
  for (const g of groups) {
    scene.add(g);
    const npcs = s.npcs.map((n, i) => { const m = new THREE.Mesh(capsule, shirts[i % 4]); m.castShadow = true; m.userData.id = 'npc:' + n.id; g.add(m); return m; });
    copies.push(npcs);
  }
  const placeNpcs = () => {
    const t = absMinute();
    copies.forEach(npcs => s.npcs.forEach((n, i) => {
      const j = n.journey, [a, b] = JU.position(j, t), x = a + (j.target ? 0 : (i % 4) * .23), y = b + (j.target ? 0 : Math.floor(i % 8 / 4) * .3);
      npcs[i].position.copy(P(x, y, .25));
    }));
  };

  // camera: orthographic isometric framing matching src/world.js scale (px per diagonal unit = sc*sqrt2)
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, -200, 400);
  const elev = Math.asin(.48), dist = 80;
  cam.position.set(Math.cos(elev) / Math.SQRT2 * dist, Math.sin(elev) * dist, Math.cos(elev) / Math.SQRT2 * dist); // viewer at sim +x,+y like world.js
  const controls = new OrbitControls(cam, canvas); controls.enableDamping = false; controls.minZoom = .65; controls.maxZoom = 2.5;
  controls.minPolarAngle = .5; controls.maxPolarAngle = 1.3; controls.screenSpacePanning = true;
  function resize() {
    const W = innerWidth, H = innerHeight, sc = Math.min(W / 850, H / 510) * 20 * (H > W ? 1.53 : 1), k = sc * Math.SQRT2;
    Object.assign(cam, { left: -W / 2 / k, right: W / 2 / k, top: H / 2 / k, bottom: -H / 2 / k }); cam.updateProjectionMatrix(); renderer.setSize(W, H, false);
  }
  addEventListener('resize', resize); resize();

  // raycast picking
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(); let down;
  const pickAt = (cx, cy) => {
    const r = canvas.getBoundingClientRect(); ndc.set((cx - r.left) / r.width * 2 - 1, -((cy - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, cam);
    for (const hit of ray.intersectObjects(scene.children, true)) { let o = hit.object; while (o && !o.userData.id) o = o.parent; if (o) return o.userData.id; }
    return null;
  };
  canvas.addEventListener('pointerdown', e => down = [e.clientX, e.clientY]);
  canvas.addEventListener('pointerup', e => { if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return; const id = pickAt(e.clientX, e.clientY); picks.push({ id, x: e.clientX, y: e.clientY }); console.log('pick', id); });

  let frames = 0;
  function loop() {
    controls.update(); placeNpcs(); renderer.render(scene, cam); frames++;
    if (frames % 30 === 0) { const i = renderer.info.render; hud.textContent = `three r${THREE.REVISION} · ${glInfo.unmaskedRenderer}\ntris ${i.triangles} · calls ${i.calls} · tick day ${s.day} ${s.minute}`; }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
  Object.assign(window.spike, {
    ready: true,
    screenOf(id) { let found; district.traverse(x => { if (!found && x.userData.id === id) found = x; }); if (!found) return null; const v = new THREE.Box3().setFromObject(found).getCenter(new THREE.Vector3()).project(cam); const r = canvas.getBoundingClientRect(); return { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height }; },
    pickAt,
    diagnostics() { const i = renderer.info; return { renderer: 'three.js WebGL', three: THREE.REVISION, ...glInfo, frames, triangles: i.render.triangles, calls: i.render.calls, geometries: i.memory.geometries, textures: i.memory.textures, modelsLoaded: Object.keys(models).length, modelsListed: manifest.models.length, modelsUnlisted: unlisted.map(m => m.id), glbFailures: failures, npcs: s.npcs.length * GRID, grid: GRID, shadows: SHADOWS, pixelRatio: renderer.getPixelRatio() }; },
  });
}
