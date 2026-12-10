import json
from pathlib import Path
rows=[]
def add(id, title, status, source, test, deps, trigger, consequence):
 rows.append(dict(id=id,title=title,status=status,source=source,test=test,dependencies=deps,trigger=trigger,consequence=consequence))
def group(id,title):add(id,title,'group',None,None,[],None,None)
group('A','Kos & property');group('A.1','Room');group('A.1.1','Furnishings');group('A.1.1.1','Placement & access')
for i,(n,fx) in enumerate([('Kasur','Kebutuhan tidur; syarat kamar terisi'),('Sofa','Kenyamanan'),('Kipas','Cegah keluhan panas; listrik'),('AC','Kenyamanan; daya 5 unit'),('TV','Kenyamanan; listrik'),('Meja kerja','Kenyamanan'),('Wi-Fi','Cegah keluhan streaming'),('Lemari','Kenyamanan')],1):add(f'A.1.1.1.{i}',n,'implemented','src/neighborhood.js','tests/neighborhood.test.cjs',['E.1'],'place/move/sell',fx)
group('A.1.2','Tenant contract');add('A.1.2.1','Rent & due date','implemented','src/neighborhood.js','tests/neighborhood.test.cjs',['E.1'],'midnight, due date','NPC budget -> owner cash or move-out');add('A.1.2.2','Pet rule','implemented','src/neighborhood.js','tests/neighborhood.test.cjs',['B.1.1.2'],'roomRule','eligibility; reject change if current tenant has pet');add('A.1.2.3','Guest & visitor policy','planned',None,None,['B.3.2'],'visitor request','consent, capacity, complaint')
group('B','Minute cases');group('B.1','Kos complaints');group('B.1.1','Household behavior')
for i,(n,t,c) in enumerate([('Live streaming noise','22:00; stream/noise/quiet/neighbor','victim sleep/mood -> reminder or mediation'),('Cat visits neighbor','07:00; pet, petCare, neighbor','room clean and victim mood -> clean/remind'),('Sleep talking','01:00; habit, neighbor','sleep/mood -> mediate/remind'),('Heat','13:00; no working cooling, not rain','mood -> inspect/install cooling'),('Wi-Fi slow','23:00; stream, no working router','mood -> inspect/install router'),('Broken item','10:00; fixture condition below 20','mood -> repair'),('Leak','16:00; rain and condition below 85','condition -> repair')],1):add(f'B.1.1.{i}',n,'implemented','src/neighborhood.js','tests/neighborhood.test.cjs' if i in [1,2,4] else None,['A.1','C.1'],t,c)
add('B.1.2','Escalation after 1440 game minutes','implemented','src/neighborhood.js',None,['B.1.1'],'open complaint age','mood decreases; notification');group('B.2','Health');group('B.2.1','Gym risk');add('B.2.1.1','Injury trigger','implemented','src/life.js','tests/life.test.cjs',['D.2.1','C.1'],'visit, equipment wear, fatigue, seeded draw','health falls; hospital trip');add('B.2.1.2','Hospital arrival/treatment','implemented','src/life.js','tests/life.test.cjs',['C.1','E.1'],'arrival while untreated','external expense, debt, six-hour recovery');add('B.2.1.3','Recovery & debt repayment','implemented','src/life.js','tests/life.test.cjs',['B.2.1.2'],'recovery deadline / midnight','restore activities, repay outstanding debt');add('B.2.1.4','Doctor capacity / sick leave','planned',None,None,['B.2.1.2'],'hospital demand','queue, workforce, salary')
group('B.3','Social');add('B.3.1','Reciprocal acquaintance','implemented','src/life.js','tests/life.test.cjs',['C.1'],'30 min; co-location','mutual affinity');add('B.3.2','Mutual invitation','implemented','src/life.js','tests/life.test.cjs',['B.3.1','D.3'],'both interests high; affinity threshold','shared destination plan; independent travel/budget');add('B.3.3','Dating, family and visitors','planned',None,None,['B.3.2'],'mutual consent, relationship progression','household, shared activities, guest policy')
group('C','World & mobility');add('C.1','Exclusive place, trip, elapsed minute','implemented','src/life.js','tests/life.test.cjs',[],'elapsed minute','arrival, schedule, preferences, distance');add('C.2','Obstacle-aware navmesh','planned',None,None,['C.1'],'route request','walkable path, avoid buildings');add('C.3','Visual position','partial','src/world.js','tests/browser_v8.py',['C.1'],'frame','linear travel interpolation; fallback verified')
group('D','Businesses');add('D.1','Warung orders and menu','implemented','src/engine.js','tests/engine.test.cjs',['C.1','E.1'],'NPC present and hungry','recipe, stock, service, cash');group('D.2','Gym');add('D.2.1','Membership and exercise','implemented','src/engine.js','tests/life.test.cjs',['C.1','E.1'],'visit while present','wear, hunger, health risk');add('D.3','Café sales and build','implemented','src/neighborhood.js','tests/neighborhood.test.cjs',['C.1','E.1'],'job complete / present buyer','stock, shared budget and cash');add('D.4','Laundry and retail','implemented','src/engine.js','tests/engine.test.cjs',['C.1','E.1'],'eligible present customer','service jobs, stock');add('D.5','Other 24 sectors','planned',None,None,['C.1','E.1'],'expansion','sector-specific operations')
group('E','Economy & commerce');add('E.1','Shared ledger & NPC budgets','implemented','src/engine.js','tests/engine.test.cjs',[],'validated command / service','cash invariants');add('E.2','Diamond local sandbox','partial','src/engine.js','tests/engine.test.cjs',['E.1'],'demo receipt / acceleration','not authoritative');add('E.3','Real commerce and owner backend','planned',None,None,['E.2'],'platform verified receipt','server wallet, audit, reconciliation');add('E.4','Native release / deployment','planned',None,None,['C.2','E.3'],'release gate','signed package, device evidence')
# V9–V12 evidence and detailed leaf connections
for r in rows:
 if r['id']=='A.1.2.1':r.update(source='src/admissions.js',test='tests/admissions.test.cjs',trigger='30-day due date',consequence='locked rent -> NPC budget, owner cash or vacancy')
 if r['id']=='A.1.2.3':r.update(status='implemented',source='src/guests.js',test='tests/guests.test.cjs',consequence='mutual visit, curfew and complaint')
 if r['id']=='C.2':r.update(title='Obstacle-aware grid routes (not navmesh)',status='implemented',source='src/navigation.js',test='tests/navigation.test.cjs')
 if r['id']=='C.3':r.update(consequence='grid interpolation and Canvas fallback; GPU unverified')
 if r['id']=='D.2.1':r.update(source='src/admissions.js + src/engine.js',test='tests/admissions.test.cjs',trigger='monthly eligibility / visit')
for id,title,deps,trigger,consequence in [
 ('A.1.2.4','Room purchase',['E.1'],'roomBuy','cash debit -> owned empty room'),
 ('A.1.2.4.1','Furnish and list',['A.1.1','A.1.2.4'],'roomList','working bed and condition -> listing'),
 ('A.1.2.4.2','Hourly applications',['A.1.2.4.1','E.1.1','A.1.2.2'],'hourly tick','candidate scoring, pending record'),
 ('A.1.2.4.2.1','Approval / rejection',['A.1.2.4.2'],'application','revalidate, unique lease or reject'),
 ('A.1.2.4.2.2','Stale quote and expiry',['A.1.2.4.2'],'changed rate / 3 days','expire without charge'),
 ('D.2.2','Gym monthly plan',['E.1.1'],'eligibility / renewal','deduct budget or terminate member'),
 ('D.2.2.1','PT hiring and wage',['E.1'],'hire / midnight','staff slots, wage cost'),
 ('D.2.2.2','PT session eligibility',['D.2.2.1','E.1.1','B.2'],'physical visit','session charge, mood, cooldown'),
 ('E.1.1','Monthly affordability',['E.1'],'income and obligations','rent/gym/PT spending cap'),
 ('E.1.1.1','Accrued rent and gym reserve',['E.1.1','A.1.2.1','D.2.2'],'discretionary transaction','protect upcoming obligations'),
 ('E.1.1.2','Rolling PT spending',['E.1.1','D.2.2.2'],'30-day history','reduce remaining PT budget')]:
 add(id,title,'implemented','src/admissions.js' if id!='E.1.1.1' else 'src/engine.js','tests/admissions.test.cjs',deps,trigger,consequence)
add('A.1.1.2','Room cutaway mesh preview','partial','src/room-view.js','tests/browser_v12.py',['A.1.1.1'],'UI draw','CPU mesh preview; GPU unverified')
group('E.5','Household economy');group('E.5.1','Employment');group('B.3.4','Adult relationships');group('D.2.3','Training session lifecycle');group('F','Visual design')
for id,title,source,test,deps,trigger,consequence in [
 ('E.5.1.1','Attendance and earnings','src/household.js','tests/v13-household.test.cjs',['C.1','B.2'],'5-minute tick / midnight','work, rain, injury -> projected and actual pay'),
 ('E.5.1.1.1','Income and living cost ledger','src/engine.js','tests/v13-household.test.cjs',['E.5.1.1','E.1'],'midnight','NPC cash, external income and expense'),
 ('E.5.2','Dependent costs and savings','src/household.js','tests/v13-household.test.cjs',['E.5.1.1.1'],'midnight','living expense, savings transfer, reserve'),
 ('E.5.2.1','Projected affordability','src/admissions.js','tests/v13-household.test.cjs',['E.5.2','E.1.1'],'budget quote','rent and membership limits'),
 ('B.3.4.1','Mutual choice','src/relationships.js','tests/v14-relationships.test.cjs',['B.3.1','C.1'],'hourly, reciprocal affinity','exclusive reciprocal partner'),
 ('B.3.4.1.1','Trust and commitment','src/relationships.js','tests/v14-relationships.test.cjs',['B.3.4.1'],'co-location / absence','commitment or separation'),
 ('B.3.4.2','Partner guest preference','src/guests.js','tests/guests.test.cjs',['B.3.4.1','A.1.2.3'],'guest offer','prioritize partner without bypassing rules'),
 ('D.2.3.1','Eligibility and equipment slots','src/training.js','tests/v15-training.test.cjs',['D.2.2','C.1','E.5.2.1'],'15-minute boundary','one daily session, physical presence, capacity'),
 ('D.2.3.1.1','PT payment and concurrent trainer','src/training.js','tests/v15-training.test.cjs',['D.2.3.1','D.2.2.1','E.1.1.2'],'start session','cash debit and ledger exactly once'),
 ('D.2.3.2','Fitness, fatigue and injury','src/training.js','tests/v15-training.test.cjs',['D.2.3.1','B.2.1.2','E.5.1.1'],'session completion','wear, fitness or injury -> hospital -> income'),
 ('D.2.3.3','Equipment expansion','src/training.js','tests/v15-training.test.cjs',['D.2.3.1','E.1'],'gymEquipment','paid capacity expansion'),
 ('F.1','Gym mesh preview','src/gym-view.js','tests/browser_v15.py',['D.2.3.3'],'UI draw','equipment visuals and active sessions'),
 ('F.2','Adaptive HUD and backdrop','src/style.css + src/world.js','tests/browser_v15.py',['C.3'],'resize / frame','landscape, portrait, river, park, facade')]:
 add(id,title,'implemented',source,test,deps,trigger,consequence)
# V16–V18 deep nodes, with actual evidence boundaries.
group('A.4','Vertical property expansion');group('A.4.1','Construction lifecycle');group('E.6','District competition');group('F.3','V18 architectural rendering')
for id,title,source,test,deps,trigger,consequence,status in [
 ('A.4.1.1','Paid floor construction','src/property-v16.js','tests/v16-property.test.cjs',['E.1','A.1'],'floorBuild / legacy serviceExpand','cash debit, 180 demo seconds, reserve next floor','implemented'),
 ('A.4.1.1.1','Project collision and cap','src/property-v16.js','tests/v16-property.test.cjs',['A.4.1.1'],'construction request','one active project, max 24 rooms','implemented'),
 ('A.4.1.2','Completion and empty rooms','src/property-v16.js','tests/v16-property.test.cjs',['A.4.1.1','A.1.2.4'],'tick reaches zero','four unowned rooms, capacity increases','implemented'),
 ('A.4.1.2.1','Room ownership and listing gate','src/admissions.js','tests/v16-property.test.cjs',['A.4.1.2','A.1.2.4.1'],'roomBuy / roomList','purchase and working bed required','implemented'),
 ('A.4.1.3','Local diamond speed up','src/property-v16.js','tests/v16-property.test.cjs',['A.4.1.1','E.2'],'floorSkip with current quote','atomic local debit + one completion; reject stale/replay','implemented'),
 ('A.4.1.4','Save migration','src/property-v16.js','tests/v16-property.test.cjs',['A.4.1.2'],'migrate V15','retain room state and assign floors','implemented'),
 ('E.6.1','Rival stall and affordability','src/market-v17.js + src/life.js','tests/v17-market.test.cjs',['C.1','E.1.1.1','D.1'],'decision / park arrival','price, hunger, quality, distance, available balance','implemented'),
 ('E.6.1.1','Rival stock and external payment','src/market-v17.js','tests/v17-market.test.cjs',['E.6.1','E.1'],'eligible purchase','NPC budget debit, externalExpense, no player revenue, hunger reduction','implemented'),
 ('E.6.1.1.1','Cooldown and affordability recheck','src/market-v17.js','tests/v17-market.test.cjs',['E.6.1.1'],'purchase attempt','90 game minutes; prevent repeat and stockout','implemented'),
 ('E.6.2','Price and replenishment','src/market-v17.js','tools/soak-v17.cjs',['E.6.1.1','C.1'],'day rollover','restock 30; bounded daily price adjustment','implemented'),
 ('E.6.3','Market information panel','src/ui.js','tests/browser_v18.py',['E.6.1.1'],'open district-market','sales, stock, price comparison, history','implemented'),
 ('F.3.1','Floor facade and balconies','src/world.js','tests/browser_v18.py',['A.4.1.2','C.3'],'frame','storeys follow state; Canvas evidence','implemented'),
 ('F.3.1.1','Interior lighting and window/door','src/room-view.js','tests/browser_v18.py',['A.1.1.2'],'room draw','CPU projected mesh shading and contact shadows','implemented'),
 ('F.3.2','Walking animation and hair','src/world.js','tests/browser_v18.py',['C.1'],'frame / travel','procedural limb offsets, not skeletal rig','partial'),
 ('F.3.3','Original architectural GLB models','tools/generate_assets.py + tools/bake_meshes.py','evidence/v18-assets.txt',['F.3.1'],'asset build','38 GLBs readable and baked; native imports pending','implemented'),
 ('F.3.4','GPU WebGL scene parity','src/world.js','tests/browser_v18.py',['F.3.1','C.3'],'frame','road/park/river, geometry, camera; GPU unavailable in runner','partial')]:
 add(id,title,status,source,test,deps,trigger,consequence)
Path(__file__).with_name('subsystem-registry.json').write_text(json.dumps({'version':'18.0','nodes':rows},ensure_ascii=False,indent=2)+'\n')
