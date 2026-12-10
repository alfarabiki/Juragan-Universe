"""Original stylized dish geometry, not screenshots or third-party art."""
from pathlib import Path
import trimesh as t, numpy as np, json
out=Path(__file__).resolve().parents[1]/'assets'/'models';out.mkdir(exist_ok=True)
def add(scene,name,shape,xyz,color):
 shape.apply_translation(xyz);shape.visual.face_colors=tuple(bytes.fromhex(color))+(255,);scene.add_geometry(shape,node_name=name,geom_name=name)
def cyl(radius,height):return t.creation.cylinder(radius=radius,height=height,sections=24)
def ball(r,scale):
 m=t.creation.icosphere(subdivisions=1,radius=r);m.apply_scale(scale);return m
for idx,k in enumerate(['nasi','kopi','mie','goreng','telur','miegoreng']):
 s=t.Scene();add(s,'plate',cyl(.30,.035),(0,0,.025),'f3ebd9');add(s,'plate_inner',cyl(.25,.025),(0,0,.05),'ded7c3')
 if k=='kopi':
  add(s,'cup',cyl(.14,.23),(0,0,.16),'bba487');add(s,'coffee',cyl(.127,.009),(0,0,.28),'54382b');add(s,'handle',t.creation.torus(major_radius=.065,minor_radius=.018,major_sections=16,minor_sections=8),( .15,0,.17),'bba487')
 else:
  color='c18c49' if k in ('goreng','miegoreng','mie') else 'e5d8ac';add(s,'portion',ball(.22,(1,.82,.45)),(-.04,0,.12),color)
  rng=np.random.default_rng(idx+17)
  for i in range(38):
   a=rng.uniform(0,2*np.pi);r=rng.uniform(0,.17);add(s,'grain'+str(i),ball(.022,(1.5,.6,.45)),(-.04+r*np.cos(a),r*np.sin(a),.18-r*.28),color)
  if k!='miegoreng':
   add(s,'egg',ball(.115,(1,.8,.16)),(.11,-.03,.18),'faf1d9');add(s,'yolk',ball(.047,(1,1,.48)),(.12,-.03,.205),'d9a441')
  for i in range(3):add(s,'veg'+str(i),ball(.046,(1,.7,.25)),(-.18+i*.07,.16,.10),'789464')
  if k in ('goreng','miegoreng'):add(s,'sambal',ball(.04,(1,1,.45)),(.18,.14,.10),'a94e36')
 p=out/('food_'+k+'.glb');p.write_bytes(s.export(file_type='glb'));assert len(t.load(p,force='scene').geometry)>2
print('PASS: 6 original food GLB files built and read back')
