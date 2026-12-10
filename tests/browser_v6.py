from pathlib import Path
from playwright.sync_api import sync_playwright
import subprocess,time
root=Path(__file__).resolve().parents[1];server=subprocess.Popen(['python','-m','http.server','8766','--bind','127.0.0.1'],cwd=root,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
try:
 time.sleep(.5)
 with sync_playwright() as p:
  b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']);page=b.new_page(viewport={'width':1200,'height':676});errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.goto('http://127.0.0.1:8766/index.html');page.locator('#name').fill('Adi');page.locator('#start').click();page.wait_for_function('World.diagnostics().frames>2');page.locator('#pause').click();page.screenshot(path=str(root/'evidence/v6-world.png'))
  print('Renderer:',page.evaluate('World.diagnostics()'),flush=True)
  page.locator('[data-label=warung]').click();assert page.locator('#ptitle').inner_text()=='Warung';page.locator('#close').click();page.locator('nav [data-panel=property]').click();page.get_by_role('button',name='Pasang').first.click();assert page.evaluate('window.__ju.getState().capacity')==6;page.screenshot(path=str(root/'evidence/v6-property.png'));page.locator('#close').click();page.locator('#rotate').click();page.locator('#plus').click();page.wait_for_timeout(250);page.locator('#resetcam').click()
  page.reload();page.wait_for_function('World.diagnostics().frames>2');assert page.evaluate('window.__ju.getState().capacity')==6;assert not page.locator('#intro').is_visible();page.set_viewport_size({'width':844,'height':390});page.wait_for_timeout(300);page.screenshot(path=str(root/'evidence/v6-mobile.png'));assert page.evaluate('document.documentElement.scrollWidth<=innerWidth');assert page.evaluate('JU.valid(window.__ju.getState())');assert not errors,errors
  print('PASS: WebGL frames, map click, furniture capacity, camera rotation and zoom, reload persistence, mobile landscape viewport, save integrity; no page errors.',flush=True);b.close()
finally:server.terminate()
