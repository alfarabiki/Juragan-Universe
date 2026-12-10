from pathlib import Path
from playwright.sync_api import sync_playwright
import subprocess,time
root=Path(__file__).resolve().parents[1]
server=subprocess.Popen(['python','-m','http.server','8765','--bind','127.0.0.1'],cwd=root,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
try:
 time.sleep(.4)
 with sync_playwright() as p:
  browser=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
  page=browser.new_page(viewport={'width':1200,'height':676}); errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.set_content((root/'play.html').read_text());page.wait_for_selector('#intro[open]');page.screenshot(path=str(root/'evidence/01-origin.png'))
  page.locator('#name').fill('Adi');page.locator('#start').click();page.wait_for_timeout(300);page.screenshot(path=str(root/'evidence/02-world.png'))
  page.locator('nav [data-panel=warung]').click();page.get_by_role('button',name='Rekrut · Rp100 rb').click();page.wait_for_function('window.__ju.getState().served>0',timeout=40000)
  page.screenshot(path=str(root/'evidence/03-warung.png'));page.locator('#close').click()
  page.locator('.left [data-panel=market]').click();page.get_by_role('button',name='Pesan',exact=True).click();page.locator('#close').click();page.locator('nav [data-panel=jobs]').click();page.once('dialog',lambda d:d.accept());page.get_by_role('button',name='Percepat',exact=False).click();assert page.evaluate('window.__ju.getState().jobs[0].status')=='done'
  page.locator('#close').click();page.locator('[data-panel=diamond]').click();page.get_by_role('button',name='Uji beli').first.click();page.locator('#close').click();page.locator('.right [data-panel=owner]').click();page.screenshot(path=str(root/'evidence/04-owner.png'));assert page.get_by_text('PASS',exact=True).is_visible()
  assert page.evaluate('JU.valid(window.__ju.getState())')
  page.set_viewport_size({'width':844,'height':390});page.wait_for_timeout(400);page.screenshot(path=str(root/'evidence/05-mobile-landscape.png'));assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
  assert not errors,errors
  print('PASS: Chromium 1200x676 + 844x390; onboarding, hiring, auto-serve, procurement, diamond skip, demo purchase, owner integrity, state integrity; no page errors (inline DOM; persistence browser reload not run due navigation policy).')
  browser.close()
finally: server.terminate()
