const sales = db.getSiblingDB('farmabajio').ventas;
const config = db.getSiblingDB('config');
for (const name of ['shard1', 'shard2']) {
  if (!config.shards.findOne({_id: name})) sh.addShard(`${name}/${name}:27017`);
}
print('mongos | listShards');
for (const shard of db.adminCommand({listShards: 1}).shards) print(shard._id, shard.host);
const ns = 'farmabajio.ventas';
if (!config.collections.findOne({_id: ns})) {
  sh.enableSharding('farmabajio');
  sh.shardCollection(ns, {folio: 'hashed'});
}
print(ns, JSON.stringify(config.collections.findOne({_id: ns}).key));
if (sales.countDocuments({}) === 0) {
  const branches = ['Aguascalientes', 'Zacatecas', 'Jalisco'];
  const batch = [];
  for (let i = 1; i <= 50000; i++) {
    batch.push({_id:i, folio:i, sucursal:branches[(i-1)%3], fecha:new Date(Date.UTC(2026,0,1,0,i)),
      cliente:'C'+(i%2500+1), total:50+i%950});
    if (batch.length === 1000) {
      sales.insertMany(batch);
      batch.length = 0;
    }
  }
}
print('Total:', sales.countDocuments({}));
for (const row of sales.aggregate([{$collStats:{count:{}}}]).toArray()) print(row.shard, row.count);
print(JSON.stringify(sales.findOne({folio:42},{_id:0})));
for (const filter of [{folio:42},{sucursal:'Aguascalientes'}]) {
  const result = sales.find(filter).explain('executionStats').executionStats;
  const nodes = result.executionStages.shards.map(s => s.shardName);
  print('find', JSON.stringify(filter), '| shards:', nodes.join(', '), '| sales:', result.nReturned);
}
