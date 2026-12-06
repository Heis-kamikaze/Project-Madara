const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
const path = require('node:path');
const Module = require('node:module');
const root = path.resolve(__dirname, '../src');
const original = Module._load;
const originalTs = require.extensions['.ts'];
require.extensions['.ts'] = (mod, file) => mod._compile(ts.transpileModule(fs.readFileSync(file, 'utf8'), {compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText, file);
const records = { orders: [{paymentStatus:'paid',status:'paid',totalNgn:400},{paymentStatus:'paid',status:'needs_attention'},{paymentStatus:'unpaid',status:'pending_payment',totalNgn:200}], products:[], collections:[], consultations:[], supportConversations:[], users:[] };
let failRevenue = false;
const logs = [];
function query(rows) {
  return {
    where: (field, op, value) => query(rows.filter(r => r[field] === value)),
    count: () => ({get: async () => ({data: () => ({count: rows.length})})}),
    aggregate: () => ({get: async () => { if (failRevenue) throw Object.assign(new Error('index required'), {code:9}); return {data:()=>({revenueNgn:rows.reduce((n,r)=>n+(r.totalNgn??0),0)})} }}),
  };
}
Module._load = function(name, parent, isMain) {
  if (name === '../../config/firebase') return {db:{collection: name => query(records[name])},AggregateField:{sum: f=>f}};
  if (name === '../../lib/firestore') return {};
  if (name === '../../lib/firebaseErrors') return {describeFirebaseError: e=>({code:'INDEX_REQUIRED',hint:e.message})};
  if (name === '../../lib/logger') return {logger:{error:(...args)=>logs.push(args)}};
  return original.apply(this, arguments);
};
(async () => {
  try {
    const {stats} = require(path.join(root,'modules/admin/admin.service.ts'));
    const {collectMetrics} = require(path.join(root,'modules/admin/stats-metrics.ts'));
    const all = await stats();
    assert.deepEqual(all.orders, {total:3,paid:2,pendingPayment:1,needsAttention:1,revenueNgn:400});
    assert.equal(all.customers, 0);
    failRevenue = true;
    const partial = await stats();
    assert.equal(partial.orders.revenueNgn, null);
    assert.equal(partial.orders.paid, 2);
    assert.equal(partial.pieces.active, 0);
    assert.match(logs[0][0], /revenueNgn.*INDEX_REQUIRED/);
    const errors=[];
    const result = await collectMetrics({zero:async()=>0,missing:async()=>undefined,invalid:async()=>NaN,rejected:async()=>{throw new Error('bad')},slow:()=>new Promise(()=>{})},(key)=>errors.push(key),20);
    assert.deepEqual(result,{zero:0,missing:null,invalid:null,rejected:null,slow:null});
    assert.equal(errors.length,4);
    console.log('Admin stats passed: healthy, failed revenue index, zero, undefined, NaN, rejection and timeout.');
  } finally { Module._load=original; require.extensions['.ts']=originalTs; }
})().catch(e=>{console.error(e);process.exitCode=1});
