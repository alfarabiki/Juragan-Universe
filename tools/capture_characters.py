"""V31.3 visual proof: capture the standalone character preview (NOT the game runtime).

Serves the repo over a local http.server, opens tools/preview_characters.html in installed
Chrome via Playwright. First attempt: no SwiftShader flags; the WebGL UNMASKED_RENDERER string
is recorded. Falls back to --use-angle=swiftshader only if WebGL is unavailable/failed.
Run: PYTHONUTF8=1 python tools/capture_characters.py
"""
import functools, http.server, json, sys, threading
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'reports' / 'sprints' / 'V31' / 'captures'
CHROME = r'C:\Program Files\Google\Chrome\Application\chrome.exe'
# (name, query, width, height)
SHOTS = [
    ('lineup-idle', 'clip=idle&t=0.75&ppm=100&spacing=0.95', 1280, 400),
    ('lineup-walk', 'clip=walk&t=0.25&ppm=100&spacing=0.95', 1280, 400),
    ('lineup-front', 'clip=idle&t=0&ppm=100&spacing=0.95&yaw=0&pitch=12', 1280, 400),
    ('lineup-sit', 'clip=sit&t=0.5&ppm=100&spacing=0.95', 1280, 400),
    ('lineup-mixed', 'clip=mixed&t=0.4&ppm=100&spacing=0.95', 1280, 400),
    ('closeup-gamezoom', 'clip=mixed&t=0.4&ppm=34&layout=grid&cols=4&labels=0&cy=0.2', 844, 390),
    ('closeup-gamezoom-portrait', 'clip=mixed&t=0.4&ppm=34&layout=grid&cols=3&labels=0&cy=0.2', 390, 844),
    # FB-1: warung vignette with Blender props: cooking, eating, serving, washing, paying
    ('props-catalog-large', 'scene=props&cats=furniture,cookware&t=0.2&ppm=150&cy=0.35', 1280, 720),
    ('props-catalog-food', 'scene=props&cats=food&t=0.2&ppm=420&cy=0.05', 1280, 420),
    ('warung-interiorzoom', 'scene=warung&t=0.5&ppm=64&labels=0&cy=0.6&tx=0.2&tz=-0.4', 844, 390),
    ('warung-gamezoom', 'scene=warung&t=0.5&ppm=34&labels=0&cy=0.5&tx=0.2&tz=-0.4', 844, 390),
    ('warung-gamezoom-portrait', 'scene=warung&t=0.5&ppm=34&labels=0&cy=0.5&tx=0.2&tz=-0.4', 390, 844),
    ('warung-mid', 'scene=warung&t=0.5&ppm=90&cy=0.6&tx=0.1&tz=-0.4', 1280, 720),
    ('warung-cook-close', 'scene=warung&t=0.3&ppm=260&labels=0&cy=1.0&tx=-1.45&tz=-1.35', 900, 600),
    ('warung-eat-close', 'scene=warung&t=0.8&ppm=260&labels=0&cy=0.85&tx=0.45&tz=-0.15', 900, 600),
] + [  # motion frames: same camera, different times -> proves the clip actually moves
    (f'frames/cook-t{t:.2f}', f'scene=warung&t={t}&ppm=200&labels=0&cy=1.0&tx=-1.45&tz=-1.35', 480, 400) for t in (0.0, 0.3, 0.6, 0.9)
] + [
    (f'frames/eat-t{t:.2f}', f'scene=warung&t={t}&ppm=200&labels=0&cy=0.85&tx=0.3&tz=-0.3', 480, 400) for t in (0.0, 0.4, 0.8, 1.2)
]


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


def run(pw, args, base, tag):
    browser = pw.chromium.launch(executable_path=CHROME, headless=True, args=args)
    results = []
    try:
        for name, q, w, h in SHOTS:
            page = browser.new_page(viewport={'width': w, 'height': h})
            console = []
            page.on('console', lambda m: console.append(f'{m.type}: {m.text}'))
            page.goto(f'{base}/tools/preview_characters.html?{q}&w={w}&h={h}')
            page.wait_for_function('window.__ready === true || (window.__errors && window.__errors.length > 0)', timeout=30000)
            info = page.evaluate('({gl: window.__gl, info: window.__info, errors: window.__errors})')
            ok = bool(info['gl'] and info['gl'].get('webgl')) and not info['errors']
            path = OUT / f'{name}.png'
            if ok:
                page.screenshot(path=str(path))
            results.append({'shot': name, 'query': q, 'viewport': [w, h], 'ok': ok, 'file': str(path.relative_to(ROOT)) if ok else None,
                            'gl': info['gl'], 'info': info['info'], 'errors': info['errors'], 'console': console, 'mode': tag})
            page.close()
    finally:
        browser.close()
    return results


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    httpd = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    base = f'http://127.0.0.1:{httpd.server_address[1]}'
    attempts = []
    with sync_playwright() as pw:
        res = run(pw, [], base, 'default-flags (no swiftshader)')
        attempts.append({'args': [], 'results': res})
        if not all(r['gl'] and r['gl'].get('webgl') and r['gl'].get('unmaskedRenderer') for r in res):
            print('WARN: default launch has no WebGL context; falling back to SwiftShader', file=sys.stderr)
            args = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']
            attempts.append({'args': args, 'results': run(pw, args, base, 'swiftshader-fallback')})
    httpd.shutdown()
    final = attempts[-1]
    gl = final['results'][0]['gl'] or {}
    summary = {'chrome': CHROME, 'swiftshader_fallback_used': len(attempts) > 1,
               'unmasked_renderer': gl.get('unmaskedRenderer'), 'unmasked_vendor': gl.get('unmaskedVendor'),
               'renderer': gl.get('renderer'), 'gl_version': gl.get('version'), 'attempts': attempts,
               'note': 'Standalone preview renderer (tools/preview_characters.html, CPU skinning + WebGL1). NOT the game runtime.'}
    (OUT / 'renderer.json').write_text(json.dumps(summary, indent=2), encoding='utf-8')
    with open(OUT / 'capture-runs.log', 'a', encoding='utf-8') as f:  # append-only history; failures kept
        f.write(json.dumps({'renderer': summary['unmasked_renderer'], 'fallback': summary['swiftshader_fallback_used'],
                            'results': [{k: r[k] for k in ('shot', 'ok', 'errors', 'mode')} for a in attempts for r in a['results']]}) + '\n')
    for r in final['results']:
        print(('PASS ' if r['ok'] else 'FAIL ') + r['shot'] + ' -> ' + str(r['file']) + (' errors=' + str(r['errors']) if r['errors'] else ''))
    print('UNMASKED_RENDERER:', summary['unmasked_renderer'], '| fallback:', summary['swiftshader_fallback_used'])
    return 0 if all(r['ok'] for r in final['results']) else 1


if __name__ == '__main__':
    sys.exit(main())
