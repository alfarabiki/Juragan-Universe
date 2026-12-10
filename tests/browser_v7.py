from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-proxy-server'])
 page=b.new_page(viewport={'width':1200,'height':676});errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.set_content((root/'play.html').read_text(),wait_until='load');page.locator('#name').fill('Adi');page.locator('#start').click();page.wait_for_function('World.diagnostics && World.diagnostics().frames>2',timeout=12000);page.locator('#pause').click();page.screenshot(path=str(root/'evidence/v7-world.png'))
 print('Renderer',page.evaluate('World.diagnostics()'),flush=True)
 page.locator('[data-label=warung]').click();assert page.locator('#ptitle').inner_text()=='Warung';page.locator('#close').click();page.locator('nav [data-panel=property]').click();page.get_by_role('button',name='Pasang').first.click();assert page.evaluate('window.__ju.getState().capacity')==6;page.locator('#close').click();page.locator('#rotate').click();page.locator('#plus').click();page.locator('#resetcam').click()
 page.evaluate("openPanel('cafe')");assert 'Kafe Melati' in page.locator('#content').inner_text();page.locator('#close').click()
 # actual UI room navigation on fixture: set state via test-only hook disabled in release; no injection of game state via debug in release
 page.set_viewport_size({'width':844,'height':390});page.wait_for_timeout(500);page.screenshot(path=str(root/'evidence/v7-mobile.png'));assert page.evaluate('document.documentElement.scrollWidth<=innerWidth');assert page.evaluate('JU.valid(window.__ju.getState())');assert not errors,errors
 print('PASS: inline WebGL rendering, camera, map selection, furniture capacity, cafe panel, mobile viewport, state integrity; no page errors. No save reload or real device.',flush=True);b.close()
