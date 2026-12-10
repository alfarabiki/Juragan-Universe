from pathlib import Path
from playwright.sync_api import sync_playwright
import subprocess,time
root=Path(__file__).resolve().parents[1]
server=subprocess.Popen(['python','-m','http.server','8768','--bind','127.0.0.1'],cwd=root,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
try:
 time.sleep(.4)
 with sync_playwright() as p:
  b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-proxy-server']);page=b.new_page(viewport={'width':1200,'height':676});errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.set_content((root/'play.html').read_text(),wait_until='load');page.locator('#name').fill('Adi');page.locator('#start').click();page.wait_for_function('World.diagnostics().frames>2');page.locator('#pause').click();page.screenshot(path=str(root/'evidence/v8-world.png'));print('Renderer:',page.evaluate('World.diagnostics()'))
  page.locator('nav [data-panel=property]').click();page.get_by_role('button',name='Pasang').first.click();assert page.evaluate('window.__ju.getState().capacity')==6;page.locator('#close').click()
  page.locator('#rotate').click();page.locator('#plus').click();page.locator('#resetcam').click()
  page.locator('nav [data-panel=people]').click();page.get_by_role('button',name='Profil',exact=True).first.click();assert 'Kesehatan' in page.locator('#content').inner_text();page.screenshot(path=str(root/'evidence/v8-npc.png'));page.locator('#close').click()
  page.evaluate("openPanel('hospital')");assert 'Biaya medis warga' in page.locator('#content').inner_text();page.locator('#close').click()
  page.evaluate("openPanel('cafe')");assert 'Kafe Melati' in page.locator('#content').inner_text();page.locator('#close').click()
  assert page.evaluate('JU.valid(window.__ju.getState())')
  page.set_viewport_size({'width':844,'height':390});page.wait_for_timeout(400);page.screenshot(path=str(root/'evidence/v8-mobile.png'));assert page.evaluate('document.documentElement.scrollWidth<=innerWidth');assert not errors,errors
  print('PASS: start, rendered frames, property purchase, camera, NPC detail, hospital, cafe, mobile viewport, invariant, no JS errors. No GPU or device claim.');b.close()
finally: server.terminate();server.wait()
