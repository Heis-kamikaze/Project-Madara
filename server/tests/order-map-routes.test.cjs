// Isolated route/service tests: fake Firebase and Express registration; no live data or credentials.
const assert = require('node:assert/strict')
const Module = require('node:module')
const fs = require('node:fs')
const path = require('node:path')
const ts = process.env.TSC_PATH ? require(path.resolve(path.dirname(process.env.TSC_PATH), '../lib/typescript.js')) : require('typescript')
const root = path.resolve(__dirname, '../src')
const oldLoad = Module._load
const oldTs = require.extensions['.ts']
require.extensions['.ts'] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), {compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,filename)
const routes = []
const router = {get:(paths,...handlers)=>{for(const p of [].concat(paths))routes.push({method:'GET',path:p,handlers})},put:(p,...handlers)=>routes.push({method:'PUT',path:p,handlers})}
const roleByToken = {customer:'customer', editor:'editor', support:'support', manager:'manager', demoted:'admin', revoked:'admin'}
const adminAuth = {
  async verifyIdToken(token,checkRevoked){if(!roleByToken[token]||(checkRevoked&&token==='revoked'))throw Error('invalid');return {uid:token,role:roleByToken[token]}},
  async getUser(uid){return {disabled:false,customClaims:{role:uid==='demoted'?'customer':roleByToken[uid]}}},
}
const rows=[
  {id:'a',status:'cancelled',paymentStatus:'paid',shippingAddress:{country:'NG',line1:'Test A'}},
  {id:'b',status:'paid',paymentStatus:'paid',shippingAddress:{country:'Nigeria',line1:'Test B'},orderNumber:'B'},
  {id:'c',status:'paid',paymentStatus:'paid',shippingAddress:{country:'US',line1:'Test C'},orderNumber:'C'},
  {id:'d',status:'pending_payment',paymentStatus:'unpaid',shippingAddress:{country:'GB',line1:'Test D'}},
]
const locations=new Map()
let privateReads=0, orderReads=0, publicProjection, auditCount=0
const doc = (id, data) => ({id,exists:data!==undefined,data:()=>data})
class Query {
  constructor(filters={}){this.filters=filters}
  where(field,op,value){assert.equal(op,'==');return new Query({...this.filters,field,value})}
  orderBy(){return this}
  select(...fields){return new Query({...this.filters,fields})}
  startAfter(cursor){return new Query({...this.filters,cursor})}
  limit(limit){return new Query({...this.filters,limit})}
  async get(){orderReads++; const {field,value,fields,cursor,limit}=this.filters; if(fields?.includes('shippingAddress.country'))publicProjection=fields;const filtered=rows.filter(r=>(!field||r[field]===value)&&(!cursor||r.id>cursor)).slice(0,limit);const docs=filtered.map(row=>doc(row.id,fields?.includes('shippingAddress.country')?{status:row.status,paymentStatus:row.paymentStatus,shippingAddress:{country:row.shippingAddress.country}}:row));return {size:docs.length,docs}}
  doc(id){return {id,kind:'orders'}}
}
const db={collection(name){if(name==='orders')return new Query();if(name==='orderMapLocations')return {doc:id=>({id,kind:'locations'})};if(name==='auditLogs')return {add:async()=>{auditCount++}};throw Error('unexpected collection '+name)},async getAll(...refs){privateReads++;return refs.map(r=>doc(r.id,locations.get(r.id)))},async runTransaction(fn){return fn({get:async r=>doc(r.id,r.kind==='orders'?rows.find(x=>x.id===r.id):locations.get(r.id)),set:(r,value)=>locations.set(r.id,value)})}}
// Zod and Express are unavailable in the isolated environment. Route validation itself is
// tested by the documented live smoke checks, not by this stub. Actual auth middleware runs.
const schema=new Proxy({}, {get:()=>()=>schema})
const z=new Proxy({}, {get:(_target,key)=>key==='coerce'?schema:()=>schema})
Module._load=function(request,parent,isMain){
  if(request==='express')return {Router:()=>router}
  if(request==='zod')return {z}
  if(request==='firebase-admin/firestore')return {FieldPath:{documentId:()=> '__name__'}}
  if(request.endsWith('/config/firebase'))return {db,adminAuth,FieldValue:{serverTimestamp:()=>0}}
  if(request.endsWith('/middleware/validate'))return {validate:()=> (_req,_res,next)=>next()}
  if(request==='./piece-map.service')return {}
  if(request==='./map.service')return {getRegions:async()=>({regions:[],total:0})}
  if(request.endsWith('/lib/logger')||request==='./logger')return {logger:{warn(){}}}
  return oldLoad.call(this,request,parent,isMain)
}
async function invoke(method,route,token,query={},params={},body={}){
  const target=routes.find(r=>r.method===method&&r.path===route);assert(target,route)
  const req={headers:token?{authorization:`Bearer ${token}`}:{},query,params,body};const headers={};let code=200
  return new Promise((resolve,reject)=>{
    const res={set(k,v){headers[k]=v;return this},vary(k){headers.Vary=k;return this},status(n){code=n;return this},json(data){resolve({code,headers,data})}}
    let i=0;const next=err=>{if(err)return resolve({code:err.status||500,headers,error:err});const handler=target.handlers[i++];if(!handler)return reject(Error('no response'));try{handler(req,res,next)}catch(e){next(e)}};next()
  })
}
async function main(){
  require(path.join(root,'modules/map/map.routes.ts'))
  const data=require(path.join(root,'modules/map/order-map-data.ts'))
  locations.set('c',{addressHash:data.addressHash(rows[2].shippingAddress),source:'manual',precision:'verified',latitude:10,longitude:20})
  const pub=await invoke('GET','/orders/regions',null)
  assert.deepEqual(pub.data,{data:[{country:'NG',count:1},{country:'US',count:1}],meta:{total:2,unknownCountryCount:0}})
  assert.equal(privateReads,0);assert.deepEqual(publicProjection,['paymentStatus','status','shippingAddress.country'])
  const before=orderReads
  for(const [token,code] of [[null,401],['customer',403],['editor',403],['demoted',403],['revoked',401]]){const result=await invoke('GET','/orders/points',token,{limit:1});assert.equal(result.code,code);assert.equal(result.headers['Cache-Control'],'private, no-store')}
  assert.equal(orderReads,before);assert.equal(privateReads,0)
  const first=await invoke('GET','/orders/points','support',{limit:1})
  assert.deepEqual(first.data,{data:[],meta:{nextCursor:'a',scannedEligibleCount:0,missingCoordinatesCount:0}})
  const second=await invoke('GET','/orders/points','support',{limit:1,cursor:'a'})
  assert.deepEqual(second.data,{data:[],meta:{nextCursor:'b',scannedEligibleCount:1,missingCoordinatesCount:1}})
  const third=await invoke('GET','/orders/points','manager',{limit:1,cursor:'b'})
  assert.deepEqual(third.data,{data:[{id:'c',orderNumber:'C',country:'US',latitude:10,longitude:20}],meta:{nextCursor:null,scannedEligibleCount:1,missingCoordinatesCount:0}})
  assert.equal((await invoke('PUT','/orders/points/:id','support',{}, {id:'b'},{latitude:1,longitude:2})).code,403)
  assert.equal((await invoke('PUT','/orders/points/:id','manager',{}, {id:'b'},{latitude:1,longitude:2})).code,200)
  assert.equal(locations.get('b').precision,'verified');assert.equal(rows[1].latitude,undefined);assert(auditCount>=4)
  console.log('Mocked route/service tests passed: public projection, 401/403, demotion, revocation, pagination, private storage and staff-only writes.')
}
main().catch(err=>{console.error(err);process.exitCode=1}).finally(()=>{Module._load=oldLoad;if(oldTs)require.extensions['.ts']=oldTs;else delete require.extensions['.ts']})
