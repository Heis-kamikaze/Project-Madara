// Isolated tests of real registry service and registered route handlers with mocked Firebase/Express.
const assert = require('node:assert/strict')
const Module = require('node:module')
const fs = require('node:fs')
const path = require('node:path')
const ts = process.env.TSC_PATH ? require(path.resolve(path.dirname(process.env.TSC_PATH), '../lib/typescript.js')) : require('typescript')
const root = path.resolve(__dirname, '../src')
const oldLoad = Module._load, oldTs = require.extensions['.ts']
require.extensions['.ts'] = (mod, file) => mod._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,file)
const data = {
  authenticityCodes: new Map([
    ['claimed',{status:'claimed',title:'Confirmed',productId:'p',claimedBy:'customer-a',ownerUid:'customer-a',claimedAt:'2026-01-01',createdAt:6}],
    ['custom',{status:'unclaimed',title:'Custom',productId:null,ownerUid:'customer-a',closetItemId:'closet',createdAt:5}],
    ['qr-a',{status:'unclaimed',title:'Standard',productId:'p',ownerUid:null,createdAt:4}],
    ['qr-b',{status:'unclaimed',title:'Standard',productId:'p',ownerUid:null,createdAt:3}],
    ['qr-c',{status:'unclaimed',title:'Other',productId:'other',ownerUid:null,createdAt:2}],
    ['qr-d',{status:'unclaimed',title:'Standard',productId:'p',ownerUid:null,createdAt:1}],
  ]),
  orders: new Map([
    ['paid',{status:'delivered',paymentStatus:'paid',userId:'customer-a',items:[{productId:'p',quantity:1}]}],
    ['other-order',{status:'processing',paymentStatus:'paid',userId:'customer-b',items:[{productId:'p',quantity:1}]}],
    ['unpaid',{status:'pending_payment',paymentStatus:'unpaid',userId:'customer-a',items:[{productId:'p',quantity:1}]}],
  ]),
  users: new Map([['customer-a',{role:'customer'}],['customer-b',{role:'customer'}]]),
  auditLogs:new Map(),
}
let dbReads=0, messages=[]
class Ref { constructor(collection,id){this.collection=collection;this.id=id} async get(){dbReads++;const value=data[this.collection].get(this.id);return {id:this.id,exists:value!==undefined,data:()=>value}} }
class Query {
  constructor(collection,opts={}){this.collection=collection;this.opts=opts}
  doc(id){return new Ref(this.collection,id)}
  where(field,operator,value){assert.equal(operator,'==');return new Query(this.collection,{...this.opts,field,value})}
  orderBy(field,order){return new Query(this.collection,{...this.opts,sort:field,order})}
  startAfter(cursor){return new Query(this.collection,{...this.opts,cursor:cursor.id})}
  limit(limit){return new Query(this.collection,{...this.opts,limit})}
  count(){return {get:async()=>{const q=await this.get();return {data:()=>({count:q.size})}}}}
  async get(){dbReads++;const o=this.opts;let rows=[...data[this.collection]].filter(([,v])=>!o.field||v[o.field]===o.value);if(o.sort)rows.sort((a,b)=>(b[1][o.sort]-a[1][o.sort])||a[0].localeCompare(b[0]));if(o.cursor){const i=rows.findIndex(([id])=>id===o.cursor);if(i>=0)rows=rows.slice(i+1)}if(o.limit)rows=rows.slice(0,o.limit);return {size:rows.length,docs:rows.map(([id,v])=>({id,exists:true,data:()=>v}))}}
  async add(value){data[this.collection].set(String(data[this.collection].size),value);return {id:'audit'}}
}
const db={collection:(name)=>new Query(name),runTransaction:async(fn)=>{const updates=[];const result=await fn({get:r=>r.get(),update:(r,patch)=>updates.push([r,patch])});for(const [r,patch] of updates)data[r.collection].set(r.id,{...data[r.collection].get(r.id),...patch});return result}}
const tokenRoles={owner:'owner',manager:'manager',support:'support',editor:'editor',customer:'customer',demoted:'admin',revoked:'admin'}
const adminAuth={async verifyIdToken(token,revocation){if(!tokenRoles[token]||(revocation&&token==='revoked'))throw Error('invalid');return {uid:token,role:tokenRoles[token]}},async getUser(uid){return {disabled:false,customClaims:{role:uid==='demoted'?'customer':tokenRoles[uid]}}}}
const schema=new Proxy({}, {get:()=>()=>schema}), z=new Proxy({}, {get:(_t,key)=>key==='coerce'?schema:()=>schema})
const routers=[]
function makeRouter(){const routes=[],global=[];const router={routes,global,use:(...handlers)=>global.push(...handlers)};for(const method of ['get','post','put','patch','delete'])router[method]=(paths,...handlers)=>{for(const p of [].concat(paths))routes.push({method:method.toUpperCase(),path:p,handlers})};routers.push(router);return router}
Module._load=function(request,parent,isMain){
  if(request==='express')return {Router:makeRouter}
  if(request==='zod')return {z}
  if(request==='firebase-admin/firestore')return {Timestamp:class {},FieldPath:{documentId:()=> '__name__'}}
  if(request.endsWith('/config/firebase'))return {db,adminAuth,FieldValue:{serverTimestamp:()=>0}}
  if(request.endsWith('/middleware/validate'))return {validate:()=> (_req,_res,next)=>next()}
  if(request==='./map.service')return {getRegions:async()=>({regions:[{country:'NG',count:2},{country:'Nigeria',count:1},{country:'GB',count:1},{country:'XX',count:4}],total:8})}
  if(request==='./order-map.service')return {}
  if(request==='./inbox.service')return {sendMessage:async(uid,message,options)=>{messages.push({uid,message,options});return 'message-id'}}
  if(request.endsWith('/lib/logger')||request==='./logger')return {logger:{warn(){}}}
  return oldLoad.call(this,request,parent,isMain)
}
async function invoke(router,method,route,token,query={},params={},body={}){
  const target=router.routes.find(r=>r.method===method&&r.path===route);assert(target,route)
  const req={headers:token?{authorization:`Bearer ${token}`}:{},query,params,body};const headers={};let code=200;const handlers=[...router.global,...target.handlers]
  return new Promise((resolve,reject)=>{const res={set(k,v){headers[k]=v;return this},vary(k){headers.Vary=k;return this},status(n){code=n;return this},json(data){resolve({code,headers,data})}};let i=0;const next=err=>{if(err)return resolve({code:err.status||500,headers,error:err});const handler=handlers[i++];if(!handler)return reject(Error('no response'));try{handler(req,res,next)}catch(e){next(e)}};next()})
}
async function main(){
  const service=require(path.join(root,'modules/map/piece-map.service.ts'))
  require(path.join(root,'modules/map/map.routes.ts'))
  require(path.join(root,'modules/inbox/inbox.routes.ts'))
  const [map,inbox]=routers
  let before=dbReads
  for(const [token,code] of [[null,401],['customer',403],['editor',403],['support',403],['demoted',403],['revoked',401]]){
    const result=await invoke(map,'GET','/pieces/summary',token);assert.equal(result.code,code);assert.equal(result.headers['Cache-Control'],'private, no-store')
    assert.equal((await invoke(map,'GET','/pieces/codes',token,{limit:2,status:'unclaimed'})).code,code)
  }
  assert.equal(dbReads,before)
  const summary=await invoke(map,'GET','/pieces/summary','manager');assert.deepEqual(summary.data.data,{confirmed:1,unconfirmed:5,regions:[{country:'NG',count:3},{country:'GB',count:1}]})
  const claimed=await invoke(map,'GET','/pieces/codes','manager',{limit:2,status:'claimed'});assert.equal(claimed.data.data[0].ownerUid,null);assert.equal('claimedBy' in claimed.data.data[0],false)
  const first=await invoke(map,'GET','/pieces/codes','manager',{limit:2,status:'unclaimed'});assert.deepEqual(first.data.data.map(r=>r.id),['custom','qr-a']);assert.equal(first.data.meta.nextCursor,'qr-a')
  const second=await invoke(map,'GET','/pieces/codes','manager',{limit:2,status:'unclaimed',cursor:'qr-a'});assert.deepEqual(second.data.data.map(r=>r.id),['qr-b','qr-c'])
  const assign=(token,id,orderId)=>invoke(map,'PUT','/pieces/codes/:id/assignment',token,{}, {id},{orderId})
  assert.equal((await assign('customer','qr-a','paid')).code,403)
  assert.equal((await assign('manager','claimed','paid')).code,409)
  assert.equal((await assign('manager','custom','paid')).code,409)
  assert.equal((await assign('manager','qr-a','unpaid')).code,400)
  assert.equal((await assign('manager','qr-c','paid')).code,400)
  assert.equal((await assign('manager','qr-a','paid')).code,200)
  assert.equal(data.authenticityCodes.get('qr-a').ownerUid,'customer-a')
  assert.equal((await assign('manager','qr-a','paid')).code,200)
  assert.equal((await assign('manager','qr-a','other-order')).code,409)
  assert.equal((await assign('manager','qr-b','paid')).code,409)
  await service.assertReminderRecipient('qr-a','customer-a')
  await assert.rejects(service.assertReminderRecipient('qr-a','customer-b'),/no longer unconfirmed/)
  const reminder={pieceCodeId:'qr-a',userId:'customer-a',title:'Authenticate your piece',body:'If received, scan the packaging QR.',type:'production',link:'/closet',mirrorToEmail:true}
  assert.equal((await invoke(inbox,'POST','/send','support',{}, {},reminder)).code,403)
  assert.equal((await invoke(inbox,'POST','/send','demoted',{}, {},reminder)).code,403)
  assert.equal((await invoke(inbox,'POST','/send','manager',{}, {},{...reminder,userId:'customer-b'})).code,409)
  assert.equal((await invoke(inbox,'POST','/send','manager',{}, {},reminder)).code,201)
  assert.equal(messages.length,1);assert.equal(messages[0].uid,'customer-a');assert.equal(messages[0].options.mirrorToEmail,true)
  data.authenticityCodes.get('qr-a').status='claimed';assert.equal((await invoke(inbox,'POST','/send','manager',{}, {},reminder)).code,409)
  data.authenticityCodes.get('qr-a').status='unclaimed';data.orders.get('paid').status='refunded';assert.equal((await invoke(inbox,'POST','/send','manager',{}, {},reminder)).code,409)
  assert.equal(messages.length,1)
  console.log('Piece-map service and route tests passed: anonymous counts, pagination, permission and revocation checks, QR assignment and quantity limits, existing inbox flow and stale reminder refusal.')
}
main().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>{Module._load=oldLoad;if(oldTs)require.extensions['.ts']=oldTs;else delete require.extensions['.ts']})
