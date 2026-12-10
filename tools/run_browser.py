"""Run a legacy browser suite unmodified on any host.

Legacy suites hardcode executable_path='/usr/bin/chromium' (the original Linux
sandbox). This runner rewrites only that launch argument to CHROMIUM_PATH (or the
first local Chrome/Edge found), forces UTF-8 file reads, then executes the suite.
Usage: python tools/run_browser.py tests/browser_v29.py
"""
import os, sys, runpy, shutil, pathlib
from playwright.sync_api._generated import BrowserType

CANDIDATES = [os.environ.get('CHROMIUM_PATH'), '/usr/bin/chromium',
    r'C:\Program Files\Google\Chrome\Application\chrome.exe',
    r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe',
    shutil.which('chromium'), shutil.which('google-chrome')]
exe = next((c for c in CANDIDATES if c and os.path.exists(c)), None)
_launch = BrowserType.launch
def launch(self, *a, **k):
    if k.get('executable_path') == '/usr/bin/chromium' and exe:
        k['executable_path'] = exe
    return _launch(self, *a, **k)
BrowserType.launch = launch
_rt = pathlib.Path.read_text
pathlib.Path.read_text = lambda self, encoding='utf-8', errors=None, **k: _rt(self, encoding=encoding, errors=errors, **k)
print(f'[run_browser] browser={exe}', flush=True)
sys.argv = sys.argv[1:]
runpy.run_path(sys.argv[0], run_name='__main__')
