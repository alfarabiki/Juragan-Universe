from pathlib import Path
import json
root=Path(__file__).resolve().parents[1]
x=json.loads((root/'docs/subsystem-registry.json').read_text(encoding='utf-8'));nodes=x['nodes'];ids={n['id'] for n in nodes};assert len(ids)==len(nodes)
for n in nodes:
    assert all(d in ids for d in n['dependencies']), n['id']
    for k in ('source','test'):
        if n[k]:
            for f in n[k].split(' + '): assert (root/f).is_file(), (n['id'],f)
print(f'PASS: {len(nodes)} nodes; {sum(len(n["dependencies"]) for n in nodes)} dependency references; source/test paths exist. Structural only.')
# V30+ leaf contract: nodes with schema>=2 must carry the full traceability fields (MASTER-PROMPT section 4).
LEAF=('parent','purpose','state','command','preconditions','mutation','event','subscribers','timer','ui','failure','persistence','evidence')
STATUS={'implemented','partial','planned','blocked','deprecated'}
v2=[n for n in nodes if n.get('schema',1)>=2]
for n in v2:
    missing=[k for k in LEAF if k not in n]; assert not missing,(n['id'],'missing',missing)
    assert n['parent'] is None or n['parent'] in ids,(n['id'],'parent',n['parent'])
    assert n['status'] in STATUS,(n['id'],'status',n['status'])
    if n['status']=='implemented': assert n['source'] and n['test'],(n['id'],'implemented needs source+test')
    if n['evidence']:
        for f in n['evidence'].split(' + '): assert (root/f).exists(),(n['id'],'evidence',f)
print(f'PASS: {len(v2)} schema-2 leaf nodes carry full contract fields (parent/purpose/state/command/preconditions/mutation/event/subscribers/timer/ui/failure/persistence/evidence).')
