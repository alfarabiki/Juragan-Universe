"""V34 warung equipment panel + stove scene. Run: python tools/run_browser.py tests/browser_v34.py
Captures go to reports/sprints/V34/captures/ (never evidence/)."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import subprocess,json
root=Path(__file__).resolve().parents[1];out=root/'reports/sprints/V34/captures';out.mkdir(parents=True,exist_ok=True)
state=json.loads(subprocess.check_output(['node','-e',"""let J=require('./src/kitchen-v34'),s=J.create('Adi',42);s.cash+=1000000;s.initialCash+=1000000;s.capacity=6;
for(const k of Object.keys(s.stock)){s.stock[k]=30;s.lots[k]=[{q:30,expires:99999}]}
for(const kind of ['burner','burner','wajan','gas'])J.action(s,{type:'buyEquipment',kind});J.action(s,{type:'hire'});J.action(s,{type:'menuToggle',recipe:'goreng'});
['goreng','mie','kopi','nasi'].forEach((recipe,i)=>{let n=s.npcs[i];n.journey.place='warung';n.journey.target=null;n.journey.path=null;n.journey.until=999999;n.budget=100000;n.hunger=80;s.orders.push({id:s.nextOrder++,npc:n.id,recipe,price:s.price[recipe],stage:'waiting',work:0,age:0,limit:90,seat:i,station:null})});
J.action(s,{type:'cook',id:1});J.action(s,{type:'cook',id:2});s.kitchen34.gas[0].fuel=30;J.tick(s,0);console.log(JSON.stringify(s));"""],cwd=root))
html=(root/'play.html').read_text(encoding='utf-8');marker="<script>(function(){'use strict';const $=id=>document.getElementById(id)";assert marker in html
fixture='<script>window.testStore='+json.dumps(json.dumps(state))+';Object.defineProperty(window,"localStorage",{value:{getItem:()=>window.testStore,setItem:(k,v)=>window.testStore=v,removeItem:()=>{window.testStore=null}}});</script>'
html=html.replace(marker,fixture+marker,1)
# Scroll the equipment section heading to the top of whichever container scrolls (column on desktop, panel on phone).
GEAR="[...document.querySelectorAll('#content *')].find(e=>e.childElementCount===0&&e.textContent==='Peralatan · panci, wajan, gas').scrollIntoView({block:'start'})"
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);page=b.new_page(viewport={'width':1200,'height':676});errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.set_content(html);page.locator('#pause').click();page.evaluate("openPanel('warung')");page.wait_for_timeout(200)
 cv=page.locator('#warung-preview');tools=cv.get_attribute('data-cookware').split(',');print('cookware per burner',tools,'gas',cv.get_attribute('data-gas'))
 assert tools==['wajan','panci','none','-'],tools;assert cv.get_attribute('data-cooking')=='2'
 text=page.locator('#content').text_content()
 for t in ['Kompor 1','Wajan #','Tabung LPG 1','Tabung LPG 2 · cadangan','Beli peralatan','Juru masak','Masih berisi — tukar saat ≤25%']:assert t in text,t
 page.get_by_role('button',name='Dapur',exact=True).click();page.wait_for_timeout(100);page.screenshot(path=str(out/'v34-kitchen-equipment-1200x676.png'))
 page.get_by_role('button',name='Semua',exact=True).click();page.evaluate(GEAR);page.wait_for_timeout(100);page.screenshot(path=str(out/'v34-equipment-panel-1200x676.png'))
 cash=page.evaluate('window.__ju.getState().cash');page.get_by_role('button',name='Beli · Rp45.000',exact=True).click();page.wait_for_timeout(100)
 assert page.evaluate('window.__ju.getState().cash')==cash-45000;assert page.evaluate('JU.valid(window.__ju.getState())')
 page.set_viewport_size({'width':390,'height':844});page.wait_for_timeout(200);assert page.evaluate('document.querySelector("#panel").getBoundingClientRect().right<=innerWidth')
 page.evaluate(GEAR);page.wait_for_timeout(100);page.screenshot(path=str(out/'v34-equipment-panel-390x844.png'))
 page.locator('#content').evaluate('(el)=>el.scrollTop=0');page.screenshot(path=str(out/'v34-warung-390x844.png'))
 assert not errors,errors;print('PASS: separate wok/pot per burner from state, gas tanks, equipment rows with engine reasons, buy panci charged once, 1200x676 + 390x844 bounds, no JS errors; mocked storage, seeded fixture.');b.close()
