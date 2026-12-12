const base = db.getSiblingDB('farmabajio');
const text = { bsonType: 'string', pattern: '\\S' };
const schema = {
  bsonType: 'object',
  required: ['pacienteId', 'medicoId', 'fecha', 'sucursalId', 'medicamentos'],
  properties: {
    pacienteId: text, medicoId: text, sucursalId: text,
    fecha: { bsonType: 'date' },
    medicamentos: {
      bsonType: 'array', minItems: 1,
      items: {
        bsonType: 'object', required: ['nombre', 'dosis'],
        properties: { nombre: text, dosis: text }
      }
    }
  }
};
if (base.getCollectionNames().includes('recetas')) {
  throw new Error('Use a fresh Compose project to preserve existing data.');
}
base.createCollection('recetas', { validator: { $jsonSchema: schema } });
const recipes = base.recetas;
function sample(i) {
  return {
    _id: i + 1, pacienteId: 'P' + (i % 1000 + 1), medicoId: 'M' + (i % 37 + 1),
    fecha: new Date(Date.UTC(2026, 0, 1, 0, i * 10)),
    sucursalId: ['AGS', 'ZAC', 'JAL'][i % 3],
    medicamentos: [{ nombre: 'Demo A', dosis: '1 unidad' }]
  };
}
function test(label, doc) {
  try {
    recipes.insertOne(doc);
    throw new Error('Unexpected insert: ' + label);
  } catch (error) {
    if (error.code !== 121) throw error;
    print(label, error.code, error.message);
  }
}
const missingPatient = sample(0);
delete missingPatient.pacienteId;
const missingDrugs = sample(0);
delete missingDrugs.medicamentos;
print('farmabajio.recetas | insertOne');
test('Missing pacienteId:', missingPatient);
test('Missing medicamentos:', missingDrugs);
test('medicamentos: []', { ...sample(0), medicamentos: [] });
print('Saved after invalid inserts:', recipes.countDocuments({}));
const batch = [];
for (let i = 0; i < 10000; i++) batch.push(sample(i));
recipes.insertMany(batch);
print('Total:', recipes.countDocuments({}));
printjson(recipes.findOne({ _id: 1 }));
function measure() {
  const stats = recipes.find({ pacienteId: 'P42' }).explain('executionStats').executionStats;
  const stage = stats.executionStages;
  print(stage.stage, stage.inputStage?.stage || '', '| returned:', stats.nReturned,
    '| docs:', stats.totalDocsExamined, '| keys:', stats.totalKeysExamined,
    '| ms:', stats.executionTimeMillis);
}
print('find({ pacienteId: "P42" })');
measure();
print('createIndex:', recipes.createIndex({ pacienteId: 1 }));
measure();
