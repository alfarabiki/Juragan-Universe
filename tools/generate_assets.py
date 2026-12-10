"""Original stylized GLB component assets; geometry source for production import.
Run with Python + trimesh + numpy. No web content or textures required."""
from pathlib import Path
import trimesh as t
import numpy as np,json
root=Path(__file__).resolve().parents[1]/'assets'; (root/'models').mkdir(parents=True,exist_ok=True);(root/'icons').mkdir(exist_ok=True)
colors={'cream':'#EEE9DF','sage':'#788E78','wood':'#A48365','blue':'#647C90','gold':'#D9B36C','charcoal':'#303A36','metal':'#A9B7B2','white':'#F7F3E7','brick':'#BB8064','glass':'#97B8BA','skin':'#C79978'}
def rgb(k):return tuple(bytes.fromhex(colors[k][1:]))+(255,)
def mesh(scene,name,size,pos,color):
 m=t.creation.box(extents=size);m.apply_translation(pos);m.visual.face_colors=rgb(color);scene.add_geometry(m,node_name=name,geom_name=name)
def sphere(scene,name,r,pos,color):
 m=t.creation.icosphere(subdivisions=1,radius=r);m.apply_translation(pos);m.visual.face_colors=rgb(color);scene.add_geometry(m,node_name=name,geom_name=name)
models={
 'table':[('top',(1,.7,.08),(0,0,.73),'wood')]+[(f'leg{i}',(.09,.09,.7),(x,y,.35),'wood') for i,(x,y) in enumerate([(-.4,-.25),(.4,-.25),(-.4,.25),(.4,.25)])],
 'stool':[('seat',(.35,.35,.07),(0,0,.42),'sage'),('base',(.23,.23,.4),(0,0,.2),'wood')],
 'stove':[('body',(.75,.45,.12),(0,0,.06),'metal'),('burner1',(.22,.22,.05),(-.18,0,.145),'charcoal'),('burner2',(.22,.22,.05),(.18,0,.145),'charcoal')],
 'fridge':[('body',(.65,.65,1.6),(0,0,.8),'metal'),('door',(.60,.06,1.15),(0,-.35,.94),'white'),('handle',(.05,.06,.4),(.22,-.41,1),'charcoal')],
 'bed':[('base',(1.0,1.9,.28),(0,0,.14),'wood'),('mattress',(.96,1.84,.17),(0,0,.365),'white'),('pillow',(.65,.35,.15),(0,.66,.52),'cream'),('blanket',(.96,1.1,.06),(0,-.3,.48),'sage')],
 'washer':[('body',(.65,.65,.88),(0,0,.44),'white'),('door',(.44,.045,.44),(0,-.35,.40),'blue'),('controls',(.55,.04,.13),(0,-.35,.77),'metal')],
 'treadmill':[('base',(.75,1.6,.15),(0,0,.075),'metal'),('belt',(.58,1.42,.05),(0,0,.17),'charcoal'),('post',(.12,.12,1.05),(0,.65,.62),'metal'),('screen',(.55,.24,.1),(0,.65,1.17),'blue')],
 'shelf':[('back',(1,.09,1.5),(0,.19,.75),'wood')]+[(f'rack{i}',(1,.45,.07),(0,0,.3+i*.4),'cream') for i in range(3)],
 'counter':[('base',(1.4,.65,.9),(0,0,.45),'wood'),('top',(1.48,.72,.09),(0,0,.945),'cream')],
 'cart':[('base',(1.5,.7,.8),(0,0,.4),'wood'),('top',(1.55,.75,.08),(0,0,.84),'cream'),('roof',(1.7,.9,.12),(0,0,1.8),'brick')]+[(f'pole{i}',(.06,.06,.9),(x,y,1.35),'wood') for i,(x,y) in enumerate([(-.7,-.3),(.7,-.3),(-.7,.3),(.7,.3)])],
 'plot':[('ground',(4,4,.10),(0,0,.05),'wood')],
 'building_shell':[('floor',(4,4,.15),(0,0,.075),'cream'),('wall_x',(.15,4,2.5),(-1.95,0,1.25),'cream'),('wall_y',(4,.15,2.5),(0,1.95,1.25),'white')],
 'npc':[('body',(.32,.22,.45),(0,0,.62),'sage'),('leg_l',(.12,.15,.39),(-.09,0,.195),'charcoal'),('leg_r',(.12,.15,.39),(.09,0,.195),'charcoal')],
 'tree':[('trunk',(.14,.14,.95),(0,0,.475),'wood')],
 'car':[('body',(1.5,.76,.36),(0,0,.30),'blue'),('cabin',(.76,.68,.32),(-.08,0,.62),'glass')],
 'lamp':[('pole',(.08,.08,2.1),(0,0,1.05),'charcoal'),('light',(.27,.27,.13),(0,0,2.1),'gold')],
 'cctv':[('body',(.25,.12,.12),(0,0,.15),'white'),('lens',(.05,.1,.1),(.15,0,.15),'charcoal')],
 'fan':[('stand',(.07,.07,1.0),(0,0,.5),'metal'),('base',(.4,.4,.07),(0,0,.035),'metal'),('motor',(.22,.15,.22),(0,0,1.06),'sage')],
 'bin':[('body',(.4,.4,.6),(0,0,.3),'sage'),('lid',(.43,.43,.07),(0,0,.635),'charcoal')],
 'gas_cylinder':[('base',(.30,.30,.42),(0,0,.21),'sage'),('valve',(.09,.09,.1),(0,0,.47),'metal')]
}
models.update({
 'sofa':[('base',(1.5,.65,.32),(0,0,.16),'wood'),('cushion',(1.36,.60,.20),(0,0,.42),'sage'),('back',(1.5,.16,.65),(0,.31,.53),'sage'),('arm_l',(.15,.65,.45),(-.68,0,.45),'sage'),('arm_r',(.15,.65,.45),(.68,0,.45),'sage')],
 'ac':[('shell',(.9,.24,.28),(0,0,.14),'white'),('vent',(.76,.05,.07),(0,-.13,.07),'metal')],
 'tv':[('frame',(.78,.12,.48),(0,0,.52),'charcoal'),('screen',(.68,.02,.40),(0,-.07,.52),'blue'),('stand',(.18,.18,.22),(0,0,.20),'charcoal'),('foot',(.4,.23,.05),(0,0,.06),'metal')],
 'desk':[('top',(.9,.6,.08),(0,0,.7),'wood'),('left',(.10,.55,.68),(-.38,0,.34),'wood'),('right',(.10,.55,.68),(.38,0,.34),'wood')],
 'router':[('base',(.35,.22,.08),(0,0,.04),'white'),('a1',(.035,.035,.22),(-.13,.08,.14),'charcoal'),('a2',(.035,.035,.22),(.13,.08,.14),'charcoal')],
 'wardrobe':[('body',(.65,.45,1.35),(0,0,.675),'wood'),('door1',(.30,.04,1.22),(-.16,-.24,.68),'cream'),('door2',(.30,.04,1.22),(.16,-.24,.68),'cream'),('handle1',(.04,.05,.15),(-.05,-.27,.7),'charcoal'),('handle2',(.04,.05,.15),(.05,-.27,.7),'charcoal')]
})
models.update({
 'weight_bench':[('pad',(0.42,1.25,.12),(0,0,.45),'sage'),('leg1',(.48,.12,.39),(0,-.45,.20),'metal'),('leg2',(.48,.12,.39),(0,.45,.20),'metal'),('base',(.1,1.25,.08),(0,0,.06),'charcoal')],
 'dumbbell_rack':[('rack',(1.25,.48,.09),(0,0,.70),'metal'),('base',(1.25,.45,.10),(0,0,.10),'charcoal'),('leg1',(.1,.42,.6),(-.53,0,.35),'metal'),('leg2',(.1,.42,.6),(.53,0,.35),'metal')]+[(f'weight{i}',(.19,.32,.16),(-.46+i*.23,0,.82),'charcoal') for i in range(5)],
 'exercise_mat':[('mat',(.72,1.45,.05),(0,0,.03),'sage'),('towel',(.24,.35,.05),(.15,.40,.075),'cream')],
 'locker':[('body',(.9,.40,1.5),(0,0,.75),'wood')]+[(f'door{i}',(.40,.045,.65),(x,-.22,z),'cream') for i,(x,z) in enumerate([(-.22,.40),(.22,.40),(-.22,1.12),(.22,1.12)])],
 'water_station':[('base',(.38,.38,.85),(0,0,.425),'white'),('bottle',(.32,.32,.38),(0,0,1.04),'glass'),('tap',(.08,.1,.08),(0,-.23,.62),'blue')],
 'plant_pot':[('pot',(.38,.38,.36),(0,0,.18),'brick'),('stem',(.055,.055,.65),(0,0,.58),'wood')],
 'motorbike':[('frame',(.28,.95,.24),(0,0,.32),'blue'),('seat',(.25,.38,.10),(0,.12,.50),'charcoal'),('handle',(.45,.07,.09),(0,-.35,.65),'metal'),('wheel1',(.16,.32,.32),(0,-.35,.16),'charcoal'),('wheel2',(.16,.32,.32),(0,.35,.16),'charcoal')]
})
# V18 reusable architectural components; original geometry.
models.update({
 'balcony_rail':[('top',(1.6,.06,.06),(0,0,.65),'sage')]+[(f'post{i}',(.045,.045,.65),(-.75+i*.3,0,.325),'sage') for i in range(6)],
 'water_tank':[('base',(.72,.72,.09),(0,0,.045),'metal'),('tank',(.63,.63,.55),(0,0,.365),'blue'),('lid',(.48,.48,.06),(0,0,.67),'metal')],
 'rival_stall':[('counter',(.8,.56,.64),(0,0,.32),'wood'),('awning',(.94,.72,.10),(0,0,1.05),'gold')]+[(f'post{i}',(.055,.055,.4),(x,y,.83),'wood') for i,(x,y) in enumerate([(-.36,-.24),(.36,-.24),(-.36,.24),(.36,.24)])],
 'window_frame':[('glass',(.65,.035,.75),(0,0,.40),'glass'),('top',(.75,.06,.055),(0,0,.80),'cream'),('bottom',(.75,.06,.055),(0,0,.025),'cream'),('divider',(.04,.06,.75),(0,0,.40),'cream')],
 'street_bench':[('seat',(.85,.34,.07),(0,0,.34),'wood'),('back',(.85,.07,.29),(0,.15,.52),'wood'),('leg_l',(.09,.30,.3),(-.32,0,.15),'metal'),('leg_r',(.09,.30,.3),(.32,0,.15),'metal')]
})
manifest=[]
for name,parts in models.items():
 sc=t.Scene()
 for part,sz,pos,c in parts:mesh(sc,part,sz,pos,c)
 if name=='npc':sphere(sc,'head',.16,(0,0,1.02),'skin')
 if name=='plant_pot':sphere(sc,'leaves',.29,(0,0,.88),'sage')
 if name=='tree':sphere(sc,'crown',.58,(0,0,1.25),'sage')
 f=root/'models'/f'{name}.glb';f.write_bytes(sc.export(file_type='glb'));check=t.load(f,force='scene');assert len(check.geometry)>0
 manifest.append({'id':name,'file':f'models/{name}.glb','mesh_count':len(check.geometry),'units':'meters','up':'Z in generator; import orientation needs verification','runtime':'GLB source baked into WebGL triangle data'})
for n,c in colors.items():
 (root/'icons'/f'{n}.svg').write_text(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect x="4" y="4" width="56" height="56" rx="12" fill="{c}" stroke="#303A36" stroke-opacity=".15"/></svg>')
(root/'manifest.json').write_text(json.dumps({'palette':colors,'models':manifest},indent=2))
print('Validated GLB files:',len(manifest))
