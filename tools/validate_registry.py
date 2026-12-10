from pathlib import Path
import json
root=Path(__file__).resolve().parents[1]
x=json.loads((root/'docs/subsystem-registry.json').read_text());nodes=x['nodes'];ids={n['id'] for n in nodes};assert len(ids)==len(nodes)
for n in nodes:
    assert all(d in ids for d in n['dependencies']), n['id']
    for k in ('source','test'):
        if n[k]:
            for f in n[k].split(' + '): assert (root/f).is_file(), (n['id'],f)
print(f'PASS: {len(nodes)} nodes; {sum(len(n["dependencies"]) for n in nodes)} dependency references; source/test paths exist. Structural only.')
