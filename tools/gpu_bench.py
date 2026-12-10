"""V35.S1 GPU spike: WebGL context probe + frame-time benchmark of the V29 renderer (play.html) vs the
Three.js prototype (prototypes/gpu-spike). Evidence only; never edits src/.

usage: PYTHONUTF8=1 python tools/gpu_bench.py [--seconds 10] [--headed] [--configs a,b] [--chrome PATH]
Writes reports/sprints/V35/spike/run-<UTC>/ (new dir per run, earlier runs are never overwritten).
"""
import argparse, functools, hashlib, http.server, json, os, platform, statistics, subprocess, sys, threading, time
from datetime import datetime, timezone
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
CHROME = os.environ.get('CHROMIUM_PATH') or r'C:\Program Files\Google\Chrome\Application\chrome.exe'
CONFIGS = {  # name: (headless, extra args). No config is assumed to be GPU; the probe decides.
    'headless-default': (True, []),
    'headless-swiftshader': (True, ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']),
    'headless-enable-gpu': (True, ['--enable-gpu']),
    'headless-ignore-blocklist': (True, ['--ignore-gpu-blocklist']),
    'headless-d3d11': (True, ['--use-angle=d3d11']),
    'headless-d3d11-gpu-blocklist': (True, ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist']),
    # vsync/frame-rate cap removed: rAF then runs as fast as CPU+GPU allow, so frame time reflects actual cost, not 60 Hz
    'headless-swiftshader-uncapped': (True, ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-gpu-vsync', '--disable-frame-rate-limit']),
    'headless-default-uncapped': (True, ['--disable-gpu-vsync', '--disable-frame-rate-limit']),
    'headed-default': (False, []),
    'headed-d3d11-gpu-blocklist': (False, ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist']),
}
COMMON_ARGS = ['--enable-precise-memory-info']
VIEWPORTS = {'desktop-1200x676': dict(viewport={'width': 1200, 'height': 676}, device_scale_factor=1),
             'portrait-390x844': dict(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True)}
SOFTWARE_MARKERS = ('swiftshader', 'llvmpipe', 'basic render', 'software')

PROBE_JS = """async () => {
  const out = {};
  for (const kind of ['webgl2', 'webgl']) {
    const gl = document.createElement('canvas').getContext(kind);
    if (!gl) { out[kind] = null; continue; }
    const d = gl.getExtension('WEBGL_debug_renderer_info');
    out[kind] = { version: gl.getParameter(gl.VERSION), vendor: gl.getParameter(gl.VENDOR), renderer: gl.getParameter(gl.RENDERER),
      unmaskedVendor: d && gl.getParameter(d.UNMASKED_VENDOR_WEBGL), unmaskedRenderer: d && gl.getParameter(d.UNMASKED_RENDERER_WEBGL),
      maxTextureSize: gl.getParameter(gl.MAX_TEXTURE_SIZE),
      timerQuery: !!(gl.getExtension('EXT_disjoint_timer_query_webgl2') || gl.getExtension('EXT_disjoint_timer_query')) };
  }
  out.webglNoMajorPerfCaveat = !!document.createElement('canvas').getContext('webgl', { failIfMajorPerformanceCaveat: true });
  out.webgpu = null;
  if (navigator.gpu) {
    try {
      const a = await Promise.race([navigator.gpu.requestAdapter(), new Promise(r => setTimeout(() => r('timeout'), 3000))]);
      out.webgpu = a === 'timeout' ? 'timeout' : a ? { vendor: a.info?.vendor, architecture: a.info?.architecture, device: a.info?.device, description: a.info?.description, isFallbackAdapter: a.info?.isFallbackAdapter ?? a.isFallbackAdapter } : 'no adapter';
    } catch (e) { out.webgpu = 'error: ' + e.message; }
  }
  out.userAgent = navigator.userAgent; out.dpr = devicePixelRatio; out.hardwareConcurrency = navigator.hardwareConcurrency;
  return out;
}"""

# rAF wrapper: records every frame timestamp and the CPU time of each page rAF callback (render JS cost).
BENCH_INIT = """(() => { const raf = window.requestAnimationFrame.bind(window); window.__bench = { ts: [], cpu: [], on: false };
  window.requestAnimationFrame = f => raf(t => { const a = performance.now(); f(t); if (__bench.on) __bench.cpu.push(performance.now() - a); });
  const obs = t => { if (__bench.on) __bench.ts.push(t); raf(obs); }; raf(obs); })();"""


def pct(xs, p):
    if not xs: return None
    xs = sorted(xs); return round(xs[min(len(xs) - 1, int(round(p / 100 * (len(xs) - 1))))], 3)


def summarize(ts, cpu):
    iv = [b - a for a, b in zip(ts, ts[1:])]
    span = (ts[-1] - ts[0]) / 1000 if len(ts) > 1 else 0
    return {'frames': len(ts), 'seconds': round(span, 2), 'fps_mean': round((len(ts) - 1) / span, 2) if span else None,
            'frame_ms': {'p50': pct(iv, 50), 'p95': pct(iv, 95), 'p99': pct(iv, 99), 'max': round(max(iv), 3) if iv else None,
                         'mean': round(statistics.mean(iv), 3) if iv else None, 'over_33ms': sum(i > 33.4 for i in iv)},
            'raf_cpu_ms': {'p50': pct(cpu, 50), 'p95': pct(cpu, 95), 'p99': pct(cpu, 99), 'max': round(max(cpu), 3) if cpu else None}}


def classify(probe):
    gl = probe.get('webgl2') or probe.get('webgl')
    if not gl: return 'no-webgl'
    r = (gl.get('unmaskedRenderer') or gl.get('renderer') or '').lower()
    if any(m in r for m in SOFTWARE_MARKERS) or not probe.get('webglNoMajorPerfCaveat'): return 'software'
    return 'hardware'


def serve():
    class H(http.server.SimpleHTTPRequestHandler):
        extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript',
                          '.glb': 'model/gltf-binary', '.json': 'application/json', '.html': 'text/html'}
        def log_message(self, *a): pass
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(H, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv, f'http://127.0.0.1:{srv.server_address[1]}'


def node(code):
    return subprocess.check_output(['node', '-e', code], cwd=ROOT, text=True).strip()


def fixture():  # identical seeded starting state for A and B: JU.create('Adi',42) + 120 ticks
    return node("let J=require('./src/kitchen-v29'),s=J.create('Adi',42);J.tick(s,120);process.stdout.write(JSON.stringify(s))")


def launch(pw, name, chrome):
    headless, extra = CONFIGS[name]
    return pw.chromium.launch(executable_path=chrome, headless=headless, args=COMMON_ARGS + extra)


def probe_config(pw, name, base, chrome, out):
    rec = {'config': name, 'headless': CONFIGS[name][0], 'args': COMMON_ARGS + CONFIGS[name][1]}
    try:
        b = launch(pw, name, chrome)
    except Exception as e:
        rec['launch_error'] = str(e).splitlines()[0]; return rec
    try:
        rec['browser_version'] = b.version
        cdp = b.new_browser_cdp_session()
        try: rec['command_line'] = cdp.send('Browser.getBrowserCommandLine').get('arguments')
        except Exception as e: rec['command_line'] = 'unavailable: ' + str(e).splitlines()[0]
        try:
            info = cdp.send('SystemInfo.getInfo')['gpu']
            rec['cdp_gpu'] = {'devices': info.get('devices'), 'featureStatus': info.get('featureStatus'), 'driverBugWorkarounds': len(info.get('driverBugWorkarounds', []))}
        except Exception as e: rec['cdp_gpu'] = 'unavailable: ' + str(e).splitlines()[0]
        page = b.new_page()
        page.goto(base + '/prototypes/gpu-spike/index.html?render=0&autotick=0')
        rec['probe'] = page.evaluate(PROBE_JS)
        rec['class'] = classify(rec['probe'])
        try:
            page.goto('chrome://gpu'); page.wait_for_timeout(1500)
            # top of chrome://gpu (feature status + driver info); full page is ~3 MB, full detail already in cdp_gpu
            page.set_viewport_size({'width': 1280, 'height': 1400}); page.screenshot(path=str(out / f'chrome-gpu-{name}.png')); rec['chrome_gpu_screenshot'] = f'chrome-gpu-{name}.png'
        except Exception as e: rec['chrome_gpu_screenshot'] = 'failed: ' + str(e).splitlines()[0]
    finally:
        b.close()
    return rec


def bench_scene(b, base, scene, vp, seconds, fx, out, tag):
    ctx = b.new_context(**VIEWPORTS[vp]); page = ctx.new_page(); errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.add_init_script(BENCH_INIT)
    if scene == 'A-v29-play':
        page.add_init_script('window.__fx=' + json.dumps(fx) + ';Object.defineProperty(window,"localStorage",{value:{getItem:()=>window.__fx,setItem:(k,v)=>{window.__fx=v},removeItem:()=>{}}});')
        page.goto(base + '/play.html'); page.wait_for_function('window.World && World.diagnostics().frames > 5', timeout=30000)
        diag = lambda: page.evaluate('World.diagnostics()')
    else:
        grid, shadows = scene.split('-')[2][1:], '0' if scene.endswith('noshadow') else '1'
        page.add_init_script('window.__fixture=' + json.dumps(fx) + ';')
        page.goto(base + f'/prototypes/gpu-spike/index.html?grid={grid}&shadows={shadows}')
        page.wait_for_function('window.spike && spike.ready && spike.diagnostics().frames > 5', timeout=60000)
        diag = lambda: page.evaluate('spike.diagnostics()')
    page.wait_for_timeout(1000)  # warm-up
    cdp = ctx.new_cdp_session(page); cdp.send('Performance.enable')
    m0 = {m['name']: m['value'] for m in cdp.send('Performance.getMetrics')['metrics']}
    page.evaluate('() => { __bench.ts = []; __bench.cpu = []; __bench.on = true; }')
    page.wait_for_timeout(seconds * 1000)
    raw = page.evaluate('() => { __bench.on = false; return { ts: __bench.ts, cpu: __bench.cpu, heap: performance.memory ? { used: performance.memory.usedJSHeapSize, total: performance.memory.totalJSHeapSize } : null }; }')
    m1 = {m['name']: m['value'] for m in cdp.send('Performance.getMetrics')['metrics']}
    wall = m1['Timestamp'] - m0['Timestamp']
    rec = {'scene': scene, 'viewport': vp, **summarize(raw['ts'], raw['cpu']), 'js_heap_used_mb': round(raw['heap']['used'] / 2**20, 2) if raw['heap'] else None,
           'main_thread_busy_pct': round(100 * (m1['TaskDuration'] - m0['TaskDuration']) / wall, 1), 'script_pct': round(100 * (m1['ScriptDuration'] - m0['ScriptDuration']) / wall, 1),
           'diagnostics': diag(), 'page_errors': errors}
    shot = f'{tag}-{scene}-{vp}.png'; page.screenshot(path=str(out / shot)); rec['screenshot'] = shot
    if scene.startswith('B-'):  # picking: click the projected centre of a known object, record what the raycaster returned
        pos = page.evaluate("spike.screenOf('warung:fridge')")
        if pos:
            page.mouse.click(pos['x'], pos['y']); page.wait_for_timeout(100)
            rec['pick'] = {'target': 'warung:fridge', 'at': pos, 'result': page.evaluate('spike.picks.at(-1)')}
    (out / f'raw-{tag}-{scene}-{vp}.json').write_text(json.dumps(raw))
    ctx.close()
    return rec


def parity(pw, name, base, chrome, fx, k):
    """State-outcome parity: K ticks in node, in browser without renderer, and in browser with renderer running."""
    p = subprocess.run(['node', '-e', "let J=require('./src/kitchen-v29'),c=require('crypto'),s=J.migrate(JSON.parse(require('fs').readFileSync(0,'utf8')));for(let i=0;i<%d;i++)J.tick(s);process.stdout.write(JSON.stringify({day:s.day,minute:s.minute,valid:J.valid(s),hash:c.createHash('sha256').update(JSON.stringify(s)).digest('hex')}))" % k],
                       cwd=ROOT, input=fx, capture_output=True, text=True, check=True)
    res = {'config': name, 'ticks': k, 'node': json.loads(p.stdout)}
    b = launch(pw, name, chrome)
    try:
        for label, q in (('browser_no_render', 'render=0'), ('browser_render_grid1', 'render=1&grid=1')):
            page = b.new_page(); page.add_init_script('window.__fixture=' + json.dumps(fx) + ';')
            page.goto(base + f'/prototypes/gpu-spike/index.html?autotick=0&{q}'); page.wait_for_function('window.spike && spike.ready', timeout=60000)
            if label.endswith('grid1'): res['render_only_check'] = page.evaluate('spike.renderOnlyCheck(60)')
            res[label] = page.evaluate(f'spike.runTicks({k})'); page.close()
    finally:
        b.close()
    hs = {res[x]['hash'] for x in ('node', 'browser_no_render', 'browser_render_grid1')}
    roc = res.get('render_only_check', {})
    res['verdict'] = 'PASS' if len(hs) == 1 and roc.get('before') == roc.get('after') else 'FAIL'
    return res


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--seconds', type=int, default=10); ap.add_argument('--chrome', default=CHROME)
    ap.add_argument('--configs', default=','.join(CONFIGS)); ap.add_argument('--no-headed', action='store_true'); ap.add_argument('--parity-ticks', type=int, default=600)
    a = ap.parse_args()
    stamp = datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%SZ')
    out = ROOT / 'reports/sprints/V35/spike' / f'run-{stamp}'; out.mkdir(parents=True)
    git = lambda *c: subprocess.run(['git', *c], cwd=ROOT, capture_output=True, text=True).stdout.strip()
    env = {'utc': stamp, 'git_sha': git('rev-parse', 'HEAD'), 'git_dirty': bool(git('status', '--porcelain')), 'python': sys.version.split()[0],
           'platform': platform.platform(), 'node': node('process.stdout.write(process.version)'), 'chrome': a.chrome, 'argv': sys.argv}
    try: env['playwright'] = __import__('importlib.metadata').metadata.version('playwright')
    except Exception: pass
    if os.name == 'nt':
        env['host_gpu_wmi'] = subprocess.run(['powershell', '-NoProfile', '-Command', 'Get-CimInstance Win32_VideoController | Select-Object Name,DriverVersion | ConvertTo-Json'], capture_output=True, text=True).stdout.strip()
        env['host_cpu_wmi'] = subprocess.run(['powershell', '-NoProfile', '-Command', '(Get-CimInstance Win32_Processor).Name'], capture_output=True, text=True).stdout.strip()
    (out / 'env.json').write_text(json.dumps(env, indent=1))
    names = [n for n in a.configs.split(',') if not (a.no_headed and not CONFIGS[n][0])]
    srv, base = serve(); fx = fixture(); results = {'env': env, 'probe': [], 'bench': [], 'parity': None}
    with sync_playwright() as pw:
        for n in names:
            r = probe_config(pw, n, base, a.chrome, out); results['probe'].append(r)
            gl = (r.get('probe') or {}).get('webgl2') or (r.get('probe') or {}).get('webgl') or {}
            print(f"PROBE {n:30s} class={r.get('class', 'launch-failed')} renderer={gl.get('unmaskedRenderer')!r} err={r.get('launch_error', '')}", flush=True)
        (out / 'probe.json').write_text(json.dumps(results['probe'], indent=1))
        hw = [r['config'] for r in results['probe'] if r.get('class') == 'hardware']
        sw = [r['config'] for r in results['probe'] if r.get('class') == 'software']
        # bench: first software + first headless hardware + first headed hardware + every uncapped config (sw and hw)
        pick = lambda xs, cond: [x for x in xs if cond(x) and 'uncapped' not in x][:1]
        chosen = pick(sw, lambda x: True) + pick(hw, lambda x: CONFIGS[x][0]) + pick(hw, lambda x: not CONFIGS[x][0]) + [x for x in sw + hw if 'uncapped' in x]
        results['bench_configs'] = chosen
        scenes = ['A-v29-play', 'B-three-g1', 'B-three-g1-noshadow', 'B-three-g3']
        for n in chosen:
            b = launch(pw, n, a.chrome)
            try:
                for vp in VIEWPORTS:
                    for sc in scenes:
                        try: r = bench_scene(b, base, sc, vp, a.seconds, fx, out, n)
                        except Exception as e: r = {'scene': sc, 'viewport': vp, 'error': str(e).splitlines()[0]}
                        r['config'] = n; r['class'] = next(p['class'] for p in results['probe'] if p['config'] == n); results['bench'].append(r)
                        print(f"BENCH {n:28s} {vp:17s} {sc:20s} fps={r.get('fps_mean')} p50={r.get('frame_ms', {}).get('p50')} p95={r.get('frame_ms', {}).get('p95')} p99={r.get('frame_ms', {}).get('p99')} cpu_p95={r.get('raf_cpu_ms', {}).get('p95')} tris={r.get('diagnostics', {}).get('triangles')} err={r.get('error', '') or r.get('page_errors', '')}", flush=True)
            finally:
                b.close()
            (out / 'bench.json').write_text(json.dumps(results['bench'], indent=1))
        pc = (hw or sw or [None])[0]
        if pc:
            results['parity'] = parity(pw, pc, base, a.chrome, fx, a.parity_ticks)
            print('PARITY', json.dumps(results['parity']), flush=True)
    srv.shutdown()
    (out / 'results.json').write_text(json.dumps(results, indent=1))
    print('OUT', out.relative_to(ROOT).as_posix())
    return 0 if results['parity'] and results['parity']['verdict'] == 'PASS' else 1


if __name__ == '__main__':
    sys.exit(main())
