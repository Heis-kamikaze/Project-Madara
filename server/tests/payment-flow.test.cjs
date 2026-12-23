// Runs the actual order/payment services with an in-memory Firestore and fake Paystack.
const assert = require('node:assert/strict')
const Module = require('node:module')
const path = require('node:path')
const fs = require('node:fs')
const { execFileSync } = require('node:child_process')
const { createHmac } = require('node:crypto')
let ts; try { ts = require('typescript') } catch { ts = require(path.join(execFileSync('npm', ['root', '-g'], {encoding:'utf8'}).trim(),'typescript')) }
const oldLoad = Module._load, oldTs = require.extensions['.ts'], oldFetch = global.fetch
require.extensions['.ts'] = (mod, file) => mod._compile(ts.transpileModule(fs.readFileSync(file,'utf8'), {compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,file)
const rows = { orders: new Map(), products: new Map([['p',{title:'Piece',collectionId:null,status:'active',stock:50,sizes:[],priceNgn:2500,imageUrls:[]}]]), collections:new Map(), reservationGuards:new Map(), auditLogs:new Map(), jobState:new Map() }
let counter=0, messages=[], initCalls=0, failInit=false, refunds=new Map(), refundCalls=0, txQueue=Promise.resolve(), provider=new Map()
class Ref {
  constructor(group,id){this.group=group;this.id=id}
  async get(){const value=rows[this.group].get(this.id);return {id:this.id,ref:this,exists:value!==undefined,data:()=>value && structuredClone(value)}}
}
class Query {
  constructor(group, filters=[], max=Infinity){this.group=group;this.filters=filters;this.max=max}
  doc(id){return new Ref(this.group,id??`auto-${++counter}`)}
  where(field,op,value){return new Query(this.group,[...this.filters,[field,op,value]],this.max)}
  limit(n){return new Query(this.group,this.filters,n)}
  orderBy(){return this}
  async get(){const docs=[];for(const [id,row] of rows[this.group])if(this.filters.every(([f,op,v])=>op==='=='?row[f]===v:op==='array-contains'?row[f]?.includes(v):false))docs.push(await this.doc(id).get());return {docs:docs.slice(0,this.max),empty:!docs.length}}
}
const fieldValue={serverTimestamp:()=>new Date().toISOString(),arrayUnion:(...values)=>({union:values})}
const db={collection:g=>new Query(g),getAll:(...refs)=>Promise.all(refs.map(r=>r.get())),runTransaction(fn){const work=txQueue.then(async()=>{const writes=[];const result=await fn({get:r=>r.get(),getAll:(...refs)=>db.getAll(...refs),update:(r,p)=>writes.push([r,p]),set:(r,p)=>writes.push([r,p])});for(const [r,p] of writes){const old=rows[r.group].get(r.id)??{};const patch={};for(const [key,value] of Object.entries(p))patch[key]=value?.union?[...new Set([...(old[key]??[]),...value.union])]:value;rows[r.group].set(r.id,{...old,...patch})}return result});txQueue=work.catch(()=>{});return work}}
Module._load=function(request,parent,isMain){
  if(request.endsWith('/config/firebase'))return {db,FieldValue:fieldValue,Timestamp:{fromDate:x=>x}}
  if(request.endsWith('/config/env'))return {env:{SHIPPING_FLAT_FEE_NGN:500,PAYSTACK_BASE_URL:'https://fake.invalid',PAYSTACK_SECRET_KEY:'test-secret',PAYMENT_CALLBACK_URL:'https://client.invalid/checkout/complete'}}
  if(request.endsWith('/lib/firestore'))return {snapToObject:s=>({id:s.id,...s.data()}),paginate:async(q)=>({items:(await q.get()).docs.map(s=>({id:s.id,...s.data()})),nextCursor:null})}
  if(request.endsWith('/lib/logger'))return {logger:{warn(){},error(){}}}
  if(request.endsWith('/middleware/authorize'))return {can:()=>false}
  if(request.endsWith('/collections/collections.service'))return {archiveIfSoldOut:async()=>{}}
  if(request.endsWith('/inbox/inbox.service'))return {sendMessage:async(uid,msg)=>messages.push({uid,...msg}),enqueueMessage:(_tx,uid,msg)=>messages.push({uid,...msg})}
  return oldLoad.apply(this,arguments)
}
global.fetch=async(url,init)=>{
  if(url.includes('/refund?reference=')){const r=refunds.get(decodeURIComponent(url.split('reference=')[1]));return {ok:true,json:async()=>({status:true,data:r?[r]:[]})}}
  if(url.endsWith('/refund')){refundCalls++;const body=JSON.parse(init.body);const r={id:1,reference:body.reference,currency:body.currency,amount:body.amount,status:'pending'};refunds.set(r.reference,r);return {ok:true,json:async()=>({status:true,data:r})}}

  if(url.endsWith('/transaction/initialize')){
    initCalls++;const body=JSON.parse(init.body);assert.equal(body.amount,300000);assert.equal(body.currency,'NGN');assert.equal(body.callback_url,'https://client.invalid/checkout/complete');
    if(failInit){failInit=false;throw Error('offline')}
    provider.set(body.reference,{status:'ongoing',reference:body.reference,amount:body.amount,currency:body.currency})
    return {ok:true,json:async()=>({status:true,data:{reference:body.reference,authorization_url:`https://checkout.invalid/${body.reference}`,access_code:'access'}})}
  }
  const reference=decodeURIComponent(url.split('/').pop());const result=provider.get(reference);return {ok:!!result,status:result?200:404,json:async()=>({status:!!result,data:result})}
}
const orders=require('../src/modules/orders/orders.service.ts'), payments=require('../src/modules/payments/payments.service.ts')
const user={uid:'customer',email:'buyer@example.invalid'}, other={uid:'other',email:'other@example.invalid'}
const input={items:[{productId:'p',quantity:1}],shippingAddress:{line1:'Example',city:'Lagos',state:'Lagos',country:'NG'}}
async function run(){
  const a=await orders.createOrder(user,{...input,requestId:'first'});assert.equal(a.status,'pending_payment');assert.equal(a.paymentStatus,'unpaid');assert.equal(initCalls,0);assert.equal(rows.products.get('p').stock,50)
  assert.equal((await orders.createOrder(user,{...input,requestId:'first'})).id,a.id)
  await assert.rejects(orders.createOrder(user,{...input,notes:'changed',requestId:'first'}),e=>e.code==='IDEMPOTENCY_CONFLICT')
  assert.equal((await orders.listMine(user.uid,20)).items[0].id,a.id)
  await assert.rejects(payments.initialize(a.id,other),e=>e.status===403)
  const concurrent=await Promise.allSettled([payments.initialize(a.id,user),payments.initialize(a.id,user)]);assert.equal(initCalls,1);const first=concurrent.find(x=>x.status==='fulfilled').value
  await assert.rejects(payments.verify(first.reference,other),e=>e.status===404)
  assert.equal((await payments.verify(first.reference,user)).providerStatus,'ongoing')
  assert.equal((await payments.initialize(a.id,user)).reference,first.reference);assert.equal(initCalls,1)
  await assert.rejects(orders.cancelOwn(a.id,user),e=>e.code==='PAYMENT_IN_PROGRESS')
  provider.get(first.reference).status='failed';const failure=await payments.verify(first.reference,user);assert.equal(failure.paid,false);assert.equal(failure.order.status,'pending_payment');assert.equal(failure.order.paymentProviderStatus,'failed')
  const second=await payments.initialize(a.id,user);assert.notEqual(second.reference,first.reference);assert.equal(initCalls,2)
  assert.equal((await orders.findByReference(first.reference)).id,a.id)
  provider.get(second.reference).status='pending';assert.equal((await payments.verify(second.reference,user)).paid,false);assert.equal((await payments.initialize(a.id,user)).reference,second.reference);assert.equal(initCalls,2)
  const success=provider.get(second.reference);success.status='success';const verified=await payments.verify(second.reference,user);assert.equal(verified.paid,true);assert.equal(verified.order.status,'paid');assert.equal(rows.products.get('p').stock,49)
  await payments.handleWebhookEvent({event:'charge.success',data:success});assert.equal(rows.products.get('p').stock,49);assert.equal(messages.length,1)
  provider.get(first.reference).status='success';await payments.handleWebhookEvent({event:'charge.success',data:provider.get(first.reference)});assert.equal(rows.products.get('p').stock,49);assert.deepEqual((await orders.getRaw(a.id)).duplicatePaymentReferences,[first.reference]);assert.equal((await payments.verify(first.reference,user)).paid,false)
  const b=await orders.createOrder(user,input);const third=await payments.initialize(b.id,user);provider.get(third.reference).status='success';provider.get(third.reference).amount=1;const mismatch=await payments.verify(third.reference,user);assert.equal(mismatch.paid,false);assert.equal(mismatch.order.status,'needs_attention');assert.equal((await payments.verify(third.reference,user)).paid,false);assert.equal(rows.products.get('p').stock,49);assert.equal(messages.length,2)
  const c=await orders.createOrder(user,input);failInit=true;await assert.rejects(payments.initialize(c.id,user),e=>e.code==='PAYMENT_PROVIDER_UNREACHABLE');assert.equal((await orders.getRaw(c.id)).paymentReference,null);const fourth=await payments.initialize(c.id,user);provider.get(fourth.reference).status='success';await payments.handleWebhookEvent({event:'charge.success',data:provider.get(fourth.reference)});assert.equal((await orders.getRaw(c.id)).status,'paid');assert.equal(rows.products.get('p').stock,48)
  // Actual service concurrency: one last unit may be held by exactly one customer.
  rows.products.set('last',{title:'Last',collectionId:null,status:'active',stock:1,sizes:[],priceNgn:2500,imageUrls:[]});
  const lastInput={...input,items:[{productId:'last',quantity:1}]};
  const race=await Promise.allSettled([orders.createOrder(user,lastInput),orders.createOrder(other,lastInput)]);
  assert.equal(race.filter(x=>x.status==='fulfilled').length,1);assert.equal(rows.products.get('last').reservedStock,1);assert.equal(rows.products.get('last').stock,1);
  const winning=race.find(x=>x.status==='fulfilled').value;const owner=winning.userId===user.uid?user:other;
  await orders.cancelOwn(winning.id,owner);assert.equal(rows.products.get('last').reservedStock,0);
  await assert.rejects(orders.createOrder(other,{...lastInput,items:[{productId:'last',quantity:1,expectedUnitPriceNgn:1}]}),e=>e.code==='PRICE_CHANGED');assert.equal(rows.products.get('last').reservedStock,0);
  const staff={uid:'admin',role:'admin'};
  const refund=await payments.requestRefund(c.id,staff,true);assert.equal(refund.refundStatus,'pending');assert.equal(refund.paymentStatus,'paid');assert.equal(rows.products.get('p').stock,48);
  await payments.requestRefund(c.id,staff,true);assert.equal(refundCalls,1);
  refunds.get(refund.refundReference).status='processed';await payments.reconcileRefund(refund);await payments.reconcileRefund(refund);assert.equal((await orders.getRaw(c.id)).paymentStatus,'refunded');assert.equal(rows.products.get('p').stock,49);
  const raw=Buffer.from('{"event":"charge.success"}');assert(payments.isValidSignature(raw,createHmac('sha512','test-secret').update(raw).digest('hex')));assert(!payments.isValidSignature(raw,'invalid'))
  console.log('Payment service scenarios passed: create, idempotency, ownership, concurrent initialization, retry, pending, callback, webhook-only, duplicate success, amount mismatch, provider failure, signature.')
}
run().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>{Module._load=oldLoad;require.extensions['.ts']=oldTs;global.fetch=oldFetch})
