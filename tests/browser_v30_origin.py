"""V30.5 real browser-origin persistence proof (no localStorage mock).

Serves the repo root over http://127.0.0.1:<random port>, drives play.html with REAL window.localStorage in a
persistent Chrome profile, proves reload + browser-restart persistence, loads legacy fixtures through the real boot
path, probes corrupted/tampered saves, service worker, WebGL renderer strings and responsive captures.

Result semantics: CHECK = hard assertion (exit 1 if any fail). XFAIL = known defect (V30.5-Dn) asserted as the
desired behaviour; XPASS means the defect looks fixed. FINDING/INFO = recorded observation, not a pass claim.
Run: PYTHONUTF8=1 python tests/browser_v30_origin.py
"""
import functools, hashlib, json, os, shutil, sys, tempfile, threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
CAP = ROOT / 'reports/sprints/V30/captures'
FIX = ROOT / 'tests/fixtures/saves'
KEY = 'juragan-universe-v5'  # src/ui.js
CLOCK0 = 1767225600000  # 2026-01-01T00:00:00Z, makes ui.js seed=Date.now() deterministic
fails, xfails, xpasses, findings, info = [], [], [], [], {}


def browser_path():
    for p in [os.environ.get('CHROMIUM_PATH'), r'C:\Program Files\Google\Chrome\Application\chrome.exe',
              r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe', '/usr/bin/chromium']:
        if p and Path(p).exists():
            return p
    sys.exit('BLOCKED: no Chromium/Chrome/Edge executable found (set CHROMIUM_PATH)')


def check(name, ok, detail=''):
    print(('PASS  ' if ok else 'FAIL  ') + name + (f' :: {detail}' if detail else ''))
    if not ok:
        fails.append(name)


def xfail(defect, name, ok, detail=''):
    print((f'XPASS {defect} ' if ok else f'XFAIL {defect} ') + name + (f' :: {detail}' if detail else ''))
    (xpasses if ok else xfails).append(f'{defect}: {name}')


def finding(text):
    print('FINDING ' + text)
    findings.append(text)


requests = []


class Handler(SimpleHTTPRequestHandler):
    # Explicit JS/manifest MIME so Windows registry mimetypes cannot break module/SW loading; recorded below.
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript',
                      '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml'}

    def log_message(self, fmt, *args):
        requests.append(fmt % args)


class Server(ThreadingHTTPServer):
    def handle_error(self, request, client_address):  # client aborted transfer (navigation/SW cancel): count, don't spam
        aborted.append(repr(sys.exc_info()[1])[:120])


aborted = []


def serve():
    srv = Server(('127.0.0.1', 0), functools.partial(Handler, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv


STATE = 'JSON.stringify(window.__ju.getState())'
RAW = f'localStorage.getItem({json.dumps(KEY)})'
SUMMARY = '''(t)=>{let s=JSON.parse(t);return s&&{t:s.t,day:s.day,minute:s.minute,cash:s.cash,diamond:s.diamond,ledger:s.ledger.length,
 diamondLog:s.diamondLog.length,orders:s.orders.length,served:s.served,jobs:s.jobs.length,tenants:(s.rooms||[]).filter(r=>r.tenant).length,
 owned:(s.rooms||[]).filter(r=>r.owned).length,floors:s.construction?.floors,stock:s.stock,name:s.name,seed:s.seed}}'''
sha = lambda t: hashlib.sha256(t.encode()).hexdigest()[:16] if t is not None else None


def summary(page, text):
    return page.evaluate(SUMMARY, text)


def open_page(ctx, url, errors):
    page = ctx.pages[0] if ctx.pages else ctx.new_page()
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('dialog', lambda d: d.accept())
    page.goto(url)
    page.wait_for_function('window.__ju&&window.JU')
    return page


def notice_text(page):
    return page.evaluate("document.getElementById('toast').textContent+' | '+(document.getElementById('intro').open?'intro-open':'intro-closed')")


def persistence(p, exe, base, name='play.html'):
    url = base + '/' + name
    prof = Path(tempfile.mkdtemp(prefix='ju-v30-profile-'))
    errors = []
    try:
        ctx = p.chromium.launch_persistent_context(str(prof), executable_path=exe, headless=True, viewport={'width': 1200, 'height': 676})
        ctx.clock.install(time=CLOCK0)
        page = open_page(ctx, url, errors)
        info.setdefault(name, {})['origin'] = page.evaluate('location.origin')
        info[name]['localStorage_is_native'] = page.evaluate("Object.prototype.toString.call(window.localStorage)+' '+(Object.getOwnPropertyDescriptor(window,'localStorage')?.get?.toString().includes('[native code]'))")
        check(f'[{name}] real Storage object (not a mock) on http origin', info[name]['localStorage_is_native'].startswith('[object Storage] true'), info[name]['localStorage_is_native'])
        page.evaluate('localStorage.clear()')
        page.reload(); page.wait_for_function('window.__ju')
        check(f'[{name}] fresh start: intro dialog shown, nothing saved yet', page.evaluate("document.getElementById('intro').open") and page.evaluate(RAW) is None)
        page.fill('#name', 'Uji Origin'); page.click('#start')
        raw0 = page.evaluate(RAW)
        check(f'[{name}] Start writes a save to real localStorage', raw0 is not None and page.evaluate('t=>JU.valid(JSON.parse(t))', raw0))
        c0 = summary(page, raw0)
        # real UI actions through clicks
        page.click('.left [data-panel=market]')
        page.locator('#content [data-act*=\'"type":"buy"\']').first.click()
        page.click('nav [data-panel=warung]')
        page.locator('#content [data-act*=\'"type":"job"\']').first.click()  # Servis kompor (repair job)
        page.click('nav [data-panel=jobs]')
        page.locator('#content [data-act*=\'"type":"quote"\']').first.click()  # confirm() auto-accepted -> diamond skip
        page.click('nav [data-panel=warung]')
        cooked = served = False
        for _ in range(240):
            ctx.clock.run_for(1000)
            cook = page.locator('#content button:not([disabled])', has_text='Masak')
            if not cooked and cook.count():
                cook.first.click(); cooked = True
            srv = page.locator('#content button:not([disabled])', has_text='Sajikan')
            if cooked and srv.count():
                srv.first.click(); served = True; break
        page.click('#pause')
        raw1 = page.evaluate(RAW)
        s1 = summary(page, raw1)
        info[name]['after_actions'] = {'start': c0, 'after': s1, 'cooked': cooked, 'served': served, 'sha': sha(raw1)}
        check(f'[{name}] UI buy changed stock and ledger', s1['ledger'] > c0['ledger'] and s1['cash'] < c0['cash'], f"cash {c0['cash']}->{s1['cash']} ledger {c0['ledger']}->{s1['ledger']}")
        check(f'[{name}] UI diamond skip spent diamond', s1['diamond'] < c0['diamond'] and s1['diamondLog'] > 0, f"diamond {c0['diamond']}->{s1['diamond']}")
        check(f'[{name}] UI cook+serve via buttons', cooked and served and s1['served'] >= 1, f'cooked={cooked} served={served} served_total={s1["served"]}')
        check(f'[{name}] in-memory state == localStorage bytes after actions', page.evaluate(STATE) == raw1)
        page.reload(); page.wait_for_function('window.__ju')
        after_reload = page.evaluate(STATE)
        check(f'[{name}] page.reload() restores state byte-identical (cash/ledger/day/orders/diamond)', after_reload == raw1, f'sha {sha(raw1)} vs {sha(after_reload)}')
        check(f'[{name}] reload continues game (no intro)', not page.evaluate("document.getElementById('intro').open"))
        ctx.clock.run_for(3000)
        raw2 = page.evaluate(RAW); s2 = summary(page, raw2)
        info[name]['save_cadence'] = {'t_before': s1['t'], 't_after_3s': s2['t']}
        check(f'[{name}] autosave cadence: 1 tick + save per second', s2['t'] == s1['t'] + 3, info[name]['save_cadence'])
        page.click('#pause')
        raw2 = page.evaluate(RAW)
        ctx.close()
        check(f'[{name}] no page errors in session 1', not errors, errors)

        # browser restart, same profile dir
        errors.clear()
        ctx = p.chromium.launch_persistent_context(str(prof), executable_path=exe, headless=True, viewport={'width': 1200, 'height': 676})
        ctx.clock.install(time=CLOCK0 + 10**7)
        page = open_page(ctx, url, errors)
        restored = page.evaluate(STATE)
        check(f'[{name}] close browser + relaunch same profile restores state byte-identical', restored == raw2, f'sha {sha(raw2)} vs {sha(restored)}')
        info[name]['restart'] = summary(page, restored)

        # legacy fixtures through the real boot path (storage -> JU.valid -> JU.migrate)
        info[name]['legacy_boot'] = {}
        for fid in ['v2-engine', 'v8-life', 'v16-property', 'v29-kitchen', 'v30-core']:
            text = (FIX / f'{fid}.json').read_text(encoding='utf-8')
            page.evaluate('([k,v])=>localStorage.setItem(k,v)', [KEY, text])
            page.reload(); page.wait_for_function('window.__ju')
            got = page.evaluate(STATE)
            r = page.evaluate('''([a,b])=>{a=JSON.parse(a);b=JSON.parse(b);return {valid:JU.valid(b),intro:document.getElementById('intro').open,
              cash:a.cash===b.cash,ledger:JSON.stringify(a.ledger)===JSON.stringify(b.ledger),diamond:a.diamond===b.diamond&&JSON.stringify(a.diamondLog)===JSON.stringify(b.diamondLog),
              tenants:JSON.stringify((a.rooms||[]).map(r=>r.tenant))===JSON.stringify((b.rooms||[]).slice(0,(a.rooms||[]).length).map(r=>r.tenant)),
              budgets:JSON.stringify(a.npcs.map(n=>n.budget))===JSON.stringify(b.npcs.map(n=>n.budget))}}''', [text, got])
            info[name]['legacy_boot'][fid] = r
            check(f'[{name}] legacy {fid} boots from real storage, migrated, valid, money/ledger/diamond/tenants/NPC budgets kept', not r['intro'] and all(v for k, v in r.items() if k != 'intro'), r)
        page.click('#pause')

        # corrupted saves
        good = (FIX / 'v29-kitchen.json').read_text(encoding='utf-8')
        cases = {'garbage-json': '{"v":2,"cash":12,garbage', 'tampered-cash': json.dumps({**json.loads(good), 'cash': json.loads(good)['cash'] + 1000000}),
                 'truncated': good[:len(good) // 2]}
        info[name]['corrupt'] = {}
        for case, bad in cases.items():
            errors.clear()
            page.evaluate('([k,v])=>localStorage.setItem(k,v)', [KEY, bad])
            page.reload(); page.wait_for_function('window.__ju')
            st = json.loads(page.evaluate(STATE))
            kept_before_start = page.evaluate(RAW) == bad
            notice = notice_text(page)
            body = page.evaluate('document.body.innerText')
            notified = any(w in (notice + body).lower() for w in ['rusak', 'tidak valid', 'invalid', 'gagal memuat', 'korup', 'dipulihkan'])
            keys_before = page.evaluate('Object.keys(localStorage)')
            page.click('#start')
            after_start = page.evaluate(RAW)
            keys_after = page.evaluate('Object.keys(localStorage)')
            backup = [k for k in keys_after if k != KEY and bad in (page.evaluate('k=>localStorage.getItem(k)', k) or '')]
            r = {'page_errors': list(errors), 'fresh_game_loaded': st['t'] == 0 and not st['ledger'] and page.evaluate('JU.valid(window.__ju.getState())'), 'intro_shown': 'intro-open' in notice,
                 'bad_bytes_kept_until_start': kept_before_start, 'player_notified': notified, 'overwritten_on_start': after_start != bad,
                 'backup_keys': backup, 'keys_before': keys_before, 'keys_after': keys_after}
            info[name]['corrupt'][case] = r
            check(f'[{name}] corrupt save [{case}]: no crash, invalid save rejected (not loaded)', not errors and r['fresh_game_loaded'], r)
            xfail('V30.5-D2', f'[{name}] corrupt save [{case}]: player told the save was rejected', notified, notice)
            xfail('V30.5-D3', f'[{name}] corrupt save [{case}]: rejected bytes preserved (backup) after New Game', bool(backup), f'overwritten_on_start={r["overwritten_on_start"]} keys_after={keys_after}')
            page.click('#pause')
        ctx.close()
    finally:
        shutil.rmtree(prof, ignore_errors=True)


def service_worker(p, exe, base):
    b = p.chromium.launch(executable_path=exe, headless=True)
    info['service_worker'] = {}
    for path in ['/index.html', '/play.html']:
        ctx = b.new_context(); errors = []; failed = []
        page = ctx.new_page(); page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('requestfailed', lambda r: failed.append(f'{r.url} {r.failure}'))
        page.goto(base + path)
        try:
            page.wait_for_function('window.__ju', timeout=60000)
        except Exception as e:
            diag = page.evaluate("document.readyState+' JU:'+typeof JU+' World:'+typeof World+' scripts:'+document.scripts.length")
            check(f'{path} boots (window.__ju) on http origin', False, f'{e!r} {diag} failed={failed} errors={errors}')
            ctx.close(); continue
        r = page.evaluate('''async()=>{if(!('serviceWorker' in navigator))return {supported:false};
          let reg=await Promise.race([navigator.serviceWorker.ready,new Promise(r=>setTimeout(()=>r(null),10000))]);
          if(!reg)return {supported:true,registered:false,regs:(await navigator.serviceWorker.getRegistrations()).length};
          await new Promise(r=>setTimeout(r,1500));let keys=await caches.keys(),n=0;for(const k of keys)n+=(await (await caches.open(k)).keys()).length;
          return {supported:true,registered:true,scope:reg.scope,active:reg.active?.state,caches:keys,cachedEntries:n}}''')
        r['page_errors'] = errors; r['failed_requests'] = failed
        r['JU_renderer'] = page.evaluate('World.diagnostics()')
        info['service_worker'][path] = r
        check(f'{path} loads standalone on http origin without page errors', not errors, errors)
        ctx.close()
    b.close()
    sw_reqs = [x for x in requests if 'sw.js' in x]
    info['sw_requests'] = sw_reqs[:3]
    sw = info['service_worker'].get('/index.html', {})
    check('service worker registers and activates on http://127.0.0.1 (index.html)', sw.get('registered') is True and sw.get('active') == 'activated', sw)


WEBGL = '''()=>{let out={};for(const kind of ['webgl','webgl2']){const c=document.createElement('canvas');const gl=c.getContext(kind);
 if(!gl){out[kind]=null;continue;}const e=gl.getExtension('WEBGL_debug_renderer_info');
 out[kind]={vendor:e?gl.getParameter(e.UNMASKED_VENDOR_WEBGL):null,renderer:e?gl.getParameter(e.UNMASKED_RENDERER_WEBGL):null,version:gl.getParameter(gl.VERSION)};}return out;}'''


def webgl(p, exe, base):
    variants = {'default-headless': [], 'swiftshader': ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
                'angle-d3d11+ignore-blocklist': ['--use-angle=d3d11', '--ignore-gpu-blocklist']}
    info['webgl'] = {}
    for name, args in variants.items():
        b = p.chromium.launch(executable_path=exe, headless=True, args=args)
        page = b.new_page(); page.goto(base + '/play.html'); page.wait_for_function('window.__ju')
        page.wait_for_timeout(500)
        r = page.evaluate(WEBGL); r['World.diagnostics'] = page.evaluate('World.diagnostics()'); r['browser'] = b.version
        info['webgl'][name] = r
        print(f'INFO  WebGL[{name}] args={args}: {json.dumps(r)}')
        b.close()


LAYOUT = '''()=>{const W=innerWidth,H=innerHeight,out=[],clip=[];const d=e=>e.tagName.toLowerCase()+(e.id?'#'+e.id:'')+(e.className&&typeof e.className==='string'?'.'+e.className.split(' ')[0]:'')+(e.dataset.panel?'[panel='+e.dataset.panel+']':'');
 for(const e of document.querySelectorAll('header, header > *, nav, nav button, aside, aside button, .camera button, .district, .hint, #level, #panel, #panel .panelhead, #panel .panelhead button')){
  if(e.closest('[hidden]'))continue;const cs=getComputedStyle(e);if(cs.display==='none'||cs.visibility==='hidden'||+cs.opacity===0)continue;
  const r=e.getBoundingClientRect();if(!r.width||!r.height)continue;
  if(r.left<-1||r.top<-1||r.right>W+1||r.bottom>H+1)out.push(d(e)+' ['+[r.left,r.top,r.right,r.bottom].map(Math.round)+']');}
 for(const e of document.querySelectorAll('header b, header small, header strong, .district *, .hint, nav button span, aside button small, #ptitle')){
  const cs=getComputedStyle(e);if(cs.display==='none'||e.closest('[hidden]'))continue;if(e.scrollWidth>e.clientWidth+1&&cs.overflow!=='visible')clip.push(d(e)+' "'+e.textContent.slice(0,20)+'" '+e.scrollWidth+'>'+e.clientWidth);}
 const hud=[...document.querySelectorAll('header, .district, aside button, .camera button, nav, #level, .hint, #panel')].filter(e=>!e.closest('[hidden]')&&getComputedStyle(e).display!=='none'&&getComputedStyle(e).visibility!=='hidden'),overlap=[];
 for(let i=0;i<hud.length;i++)for(let j=i+1;j<hud.length;j++){const a=hud[i].getBoundingClientRect(),b=hud[j].getBoundingClientRect();
  const w=Math.min(a.right,b.right)-Math.max(a.left,b.left),h=Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top);if(w>2&&h>2&&w*h>16)overlap.push(d(hud[i])+' x '+d(hud[j])+' '+Math.round(w)+'x'+Math.round(h));}
 const se=document.scrollingElement;return {viewport:[W,H],docScroll:[se.scrollWidth,se.scrollHeight],hOverflow:se.scrollWidth>W,vOverflow:se.scrollHeight>H,outside:out,clipped:clip,hudOverlap:overlap};}'''


def captures(p, exe, base):
    CAP.mkdir(parents=True, exist_ok=True)
    b = p.chromium.launch(executable_path=exe, headless=True)
    fixture = (FIX / 'v29-kitchen.json').read_text(encoding='utf-8')
    info['captures'] = {}
    for w, h in [(390, 844), (844, 390), (1200, 676), (360, 640), (640, 360)]:
        mobile = w < 1000
        ctx = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=1, is_mobile=mobile, has_touch=mobile)
        page = ctx.new_page(); errors = []; page.on('pageerror', lambda e: errors.append(str(e)))
        page.goto(base + '/play.html'); page.wait_for_function('window.__ju')
        page.evaluate('([k,v])=>localStorage.setItem(k,v)', [KEY, fixture])
        page.reload(); page.wait_for_function('window.__ju')
        page.click('#pause'); page.wait_for_timeout(600)
        rec = {}
        for view in ['world', 'warung']:
            if view == 'warung':
                page.click('nav [data-panel=warung]'); page.wait_for_timeout(400)
            f = CAP / f'v30-origin-{w}x{h}-{view}.png'
            page.screenshot(path=str(f))
            lay = page.evaluate(LAYOUT)
            rec[view] = {'file': str(f.relative_to(ROOT)).replace('\\', '/'), **lay}
            print(f'INFO  capture {w}x{h} {view}: {json.dumps(lay)}')
            if lay['hOverflow'] or lay['vOverflow']:
                finding(f'{w}x{h} {view}: document scroll overflow {lay["docScroll"]} > viewport {lay["viewport"]}')
            if lay['outside']:
                finding(f'{w}x{h} {view}: elements outside viewport {lay["outside"]}')
            if lay['hudOverlap']:
                finding(f'{w}x{h} {view}: overlapping HUD elements {lay["hudOverlap"]}')
            if lay['clipped']:
                finding(f'{w}x{h} {view}: clipped text {lay["clipped"]}')
        rec['page_errors'] = errors
        rec['state_loaded_from_real_storage'] = page.evaluate('JSON.parse(localStorage.getItem("%s")).t>0' % KEY)
        check(f'captures {w}x{h}: no page errors', not errors, errors)
        info['captures'][f'{w}x{h}'] = rec
        ctx.close()
    b.close()


def main():
    exe = browser_path()
    srv = serve()
    base = f'http://127.0.0.1:{srv.server_address[1]}'
    info['browser_executable'] = exe; info['base'] = base
    print('INFO  serving', ROOT.name, 'at', base, 'browser', exe)
    with sync_playwright() as p:
        steps = [functools.partial(persistence, name='play.html'), functools.partial(persistence, name='index.html'), service_worker, webgl, captures]
        for step in steps:
            try:
                step(p, exe, base)
            except Exception as e:  # a crashed step is a failure, never a silent skip
                check(f'{getattr(step, "func", step).__name__}{getattr(step, "keywords", "")} step completed', False, repr(e)[:800])
    srv.shutdown()
    info['http_requests'] = len(requests); info['client_aborted_transfers'] = aborted
    print('RESULT_JSON ' + json.dumps({'fails': fails, 'xfails': xfails, 'xpasses': xpasses, 'findings': findings, 'info': info}, default=str))
    print(f'SUMMARY hard_fail={len(fails)} xfail={len(xfails)} xpass={len(xpasses)} findings={len(findings)}')
    sys.exit(1 if fails else 0)


if __name__ == '__main__':
    main()
