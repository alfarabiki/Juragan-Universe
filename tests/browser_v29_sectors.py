from pathlib import Path
from playwright.sync_api import sync_playwright
import subprocess,json
root=Path(__file__).resolve().parents[1]
state=json.loads(subprocess.check_output(['node','-e',"""let J=require('./src/kitchen-v29'),s=J.create('Adi',42);for(let b of ['kos','gym','laundry','retail'])s.business[b].open=true;s.cafe.open=true;s.minute=1200;s.npcs[0].journey.place='cafe';s.npcs[0].journey.target=null;s.npcs[1].journey.place='laundry';s.npcs[1].journey.target=null;console.log(JSON.stringify(s));"""],cwd=root))
html=(root/'play.html').read_text();marker="<script>(function(){'use strict';const $=id=>document.getElementById(id)";assert marker in html
fixture='<script>window.testStore='+json.dumps(json.dumps(state))+';Object.defineProperty(window,"localStorage",{value:{getItem:()=>window.testStore,setItem:(k,v)=>window.testStore=v,removeItem:()=>{window.testStore=null}}});</script>'
html=html.replace(marker,fixture+marker,1)
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);page=b.new_page(viewport={'width':1200,'height':676});errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.set_content(html);page.locator('#pause').click()
 for k in ['cafe','laundry','retail','hospital','kos']:
  page.evaluate('(k)=>openPanel(k)',k);cv=page.locator('#sector-preview');assert cv.get_attribute('data-sector')==k;assert cv.get_attribute('data-lighting')=='night';assert int(cv.get_attribute('data-equipment'))>0;page.screenshot(path=str(root/f'evidence/v29-{k}-night.png'));print('PASS sector',k,'people',cv.get_attribute('data-people'),'equipment visual count',cv.get_attribute('data-equipment'))
 page.evaluate("openPanel('warung')");assert page.locator('#warung-preview').get_attribute('data-lighting')=='night';page.screenshot(path=str(root/'evidence/v29-warung-night.png'))
 page.evaluate("openPanel('property')");page.get_by_role('button',name='Pindah',exact=True).first.click();assert page.locator('.warung-grid').count()==1;page.get_by_role('button',name='1, 3',exact=True).click();assert page.evaluate('window.__ju.getState().property.warung[0].x')==.5;assert page.evaluate('window.__ju.getState().property.warung[0].y')==2.5;assert page.evaluate('JU.valid(window.__ju.getState())');print('PASS placement editor, night mode, state integrity')
 assert not errors,errors;b.close()
