import json
import subprocess
import time
from pathlib import Path

nodes = ['mongo1', 'mongo2', 'mongo3']


def compose(*args):
    return subprocess.check_output(['docker', 'compose', *args], text=True,
                                   cwd=Path(__file__).parent, timeout=120).strip()


def shell(node, code):
    return compose('exec', '-T', node, 'mongosh', 'farmabajio', '--quiet', '--eval', code)


def status(node):
    return json.loads(shell(node, '''print(JSON.stringify(Object.fromEntries(
        rs.status().members.map(m => [m.name.split(':')[0], m.stateStr]))))'''))


def wait_ready(node):
    for _ in range(40):
        roles = status(node)
        if set(roles) == set(nodes) and list(roles.values()).count('SECONDARY') == 2 and 'PRIMARY' in roles.values():
            print(roles)
            return next(n for n in nodes if roles[n] == 'PRIMARY')
        time.sleep(1)
    raise TimeoutError('Replica set not ready')


print('docker compose up -d --wait | python replica.py')
compose('up', '-d', '--wait')
shell('mongo1', '''if (!db.hello().setName) rs.initiate({_id:'farmacia', members:[
    {_id:0,host:'mongo1:27017'}, {_id:1,host:'mongo2:27017'}, {_id:2,host:'mongo3:27017'}]})''')
print('farmacia | rs.status()')
primary = wait_ready('mongo1')
secondary = next(n for n in nodes if n != primary)
ids = shell(primary, '''const docs = ['AGS','ZAC','JAL'].map((s,i) => ({
    _id: new ObjectId().toString(), pacienteId:'P'+(i+1), medicoId:'M1', fecha:new Date(),
    sucursalId:s, medicamentos:[{nombre:'Demo A', dosis:'1 unidad'}]}));
db.recetas.insertMany(docs,{writeConcern:{w:3,wtimeout:15000}});
print(JSON.stringify(docs.map(d=>d._id)))''')
query = 'db.getMongo().setReadPref("secondaryPreferred"); print(JSON.stringify(db.recetas.find({_id:{$in:' + ids + '}}).sort({pacienteId:1}).toArray()))'
original = json.loads(shell(primary, query))
copy = json.loads(shell(secondary, query))
if len(original) != 3 or original != copy:
    raise ValueError('Replication check failed')
print('farmabajio.recetas | insertMany:', primary, '| find:', secondary)
for doc in copy:
    print(doc['_id'], doc['pacienteId'], doc['sucursalId'])
print('Identical documents:', len(copy))
print('docker compose stop', primary)
start = time.monotonic()
try:
    compose('stop', primary)
    for _ in range(30):
        roles = status(secondary)
        new = next((n for n in nodes if n != primary and roles[n] == 'PRIMARY'), None)
        if new and shell(new, 'print(db.hello().isWritablePrimary)') == 'true':
            print('Writable primary:', new, '| elapsed: %.2f s' % (time.monotonic()-start))
            break
    else:
        raise TimeoutError('Election not observed')
finally:
    print('docker compose start', primary)
    compose('start', primary)
wait_ready(secondary)
