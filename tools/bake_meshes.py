from pathlib import Path
import json,trimesh,numpy as np
root=Path(__file__).resolve().parents[1]
out={}
for f in sorted((root/'assets/models').glob('*.glb')):
 s=trimesh.load(f,force='scene'); data=[]
 for node in s.graph.nodes_geometry:
  matrix,g=s.graph[node]; m=s.geometry[g].copy();m.apply_transform(matrix)
  colors=m.visual.face_colors
  for i,face in enumerate(m.faces):
   for v in m.vertices[face]:data.extend([*np.round(v,4).tolist(),*np.round(colors[i][:3]/255,4).tolist()])
 out[f.stem]=data
(root/'src/meshes.js').write_text('globalThis.JUMeshes='+json.dumps(out,separators=(',',':'))+';\n')
print('Baked GLB meshes:',len(out))
