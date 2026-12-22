// Executes the actual services with an in-memory Firestore transaction adapter.
const assert = require('node:assert/strict')
const Module = require('node:module')
const fs = require('node:fs')
const path = require('node:path')
const { execFileSync } = require('node:child_process')
let ts; try { ts = require('typescript') } catch { ts = require(path.join(execFileSync('npm',['root','-g'],{encoding:'utf8'}).trim(),'typescript')) }
const oldLoad = Module._load, oldTs = require.extensions['.ts']
require.extensions['.ts'] = (mod, file) => mod._compile(ts.transpileModule(fs.readFileSync(file,'utf8'), {compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,file)
const rows = {collections:new Map(), products:new Map()}
const old = '2000-01-01T00:00:00.000Z', future='2099-01-01T00:00:00.000Z', later='2099-02-01T00:00:00.000Z'
const snapshot = (group,id) => {const value=rows[group].get(id);return {id,ref:new Ref(group,id),exists:value!==undefined,data:()=>structuredClone(value)}}
class Ref {constructor(group,id){this.group=group;this.id=id} async get(){return snapshot(this.group,this.id)}}
class Query {constructor(group,filters=[]){this.group=group;this.filters=filters}doc(id){return new Ref(this.group,id)}where(f,op,v){return new Query(this.group,[...this.filters,[f,op,v]])}limit(){return this}async get(){const docs=[...rows[this.group]].filter(([id,row])=>this.filters.every(([f,op,v])=>op==='=='?row[f]===v:v.includes(row[f]))).map(([id])=>snapshot(this.group,id));return {docs,empty:!docs.length}}}
let beforeNextTx
const db={collection:g=>new Query(g),getAll:(...refs)=>Promise.all(refs.map(r=>r.get())),async runTransaction(fn){if(beforeNextTx){const hook=beforeNextTx;beforeNextTx=null;hook()}const writes=[];let writeStarted=false;const result=await fn({get:r=>{assert(!writeStarted,'all reads must precede writes');return r.get()},update:(r,p)=>{writeStarted=true;writes.push([r,p])}});for(const [r,p] of writes)rows[r.group].set(r.id,{...rows[r.group].get(r.id),...p});return result}}
Module._load=function(request){if(request.endsWith('/config/firebase'))return {db,FieldValue:{serverTimestamp:()=>new Date().toISOString()}};if(request.endsWith('/lib/firestore'))return {snapToObject:s=>({id:s.id,...s.data()}),toTimestamp:v=>v??null,compareValues:(a,b)=>a===b?0:a<b?-1:1};if(request.endsWith('/lib/slug'))return {uniqueSlug:async(_,s)=>s};return oldLoad.apply(this,arguments)}
const c=require('../src/modules/collections/collections.service.ts'), p=require('../src/modules/products/products.service.ts')
const col=(id,patch={})=>rows.collections.set(id,{title:id,slug:id,coverImageUrl:'https://example.invalid/cover.jpg',status:'active',availableFrom:null,availableUntil:old,...patch})
const piece=(id,collectionId,status,stock,patch={})=>rows.products.set(id,{title:id,slug:id,collectionId,status,stock,...patch})
const state=(g,id)=>rows[g].get(id)
async function main(){
 col('c');piece('live','c','active',3);piece('manual','c','archived',4,{archivedByCollectionId:null});piece('legacy','c','archived',2);piece('draft','c','draft',9);piece('sold','c','sold_out',0)
 assert.deepEqual(await c.archiveExpired(),['c']);assert.equal(state('collections','c').archiveReason,'expired');assert.equal(state('products','live').archivedByCollectionId,'c');assert.equal(state('products','draft').status,'draft');assert.equal(state('products','sold').status,'sold_out');assert.deepEqual(await c.archiveExpired(),[])
 await assert.rejects(c.update('c',{restore:true}),e=>e.code==='WINDOW_ENDED');assert.equal(state('collections','c').status,'archived')
 await c.update('c',{title:'edited',availableUntil:old});assert.equal(state('collections','c').status,'archived')
 // A payment could have depleted inventory during the archive period.
 state('products','live').stock=0
 const reopened=await c.update('c',{availableUntil:future});assert.equal(reopened.status,'active');assert.equal(reopened.archivedAt,null);assert.equal(reopened.archiveReason,null);assert.equal(reopened.orderable,true);assert.equal(state('products','live').status,'sold_out');assert.equal(state('products','manual').status,'archived');assert.equal(state('products','legacy').status,'archived');assert.equal(state('products','draft').status,'draft');assert.deepEqual(await c.archiveExpired(),[])
 await p.update('manual',{status:'active'});assert.equal(state('products','manual').status,'active');await p.update('manual',{status:'archived'});assert.equal(state('products','manual').archivedByCollectionId,null)
 await c.archive('c','manual');await c.update('c',{restore:true,restoreLegacyPieces:true});assert.equal(state('products','legacy').status,'active');assert.equal(state('products','manual').status,'archived')
 await c.archive('c','manual');await assert.rejects(p.update('legacy',{status:'active'}),e=>e.code==='COLLECTION_UNAVAILABLE');await c.update('c',{availableUntil:later});assert.equal(state('products','legacy').status,'active');assert.equal(state('products','manual').status,'archived')
 await assert.rejects(p.update('legacy',{status:'draft'}),e=>e.code==='INVALID_STATE')
 piece('single',null,'archived',0);await p.update('single',{status:'active'});assert.equal(state('products','single').status,'sold_out');await p.update('single',{stock:2});assert.equal(state('products','single').status,'active')
 col('race');piece('r','race','active',1);beforeNextTx=()=>{state('collections','race').availableUntil=future};assert.deepEqual(await c.archiveExpired(),[]);assert.equal(state('collections','race').status,'active');assert.equal(state('products','r').status,'active')
 col('clear',{status:'archived'});await c.update('clear',{availableUntil:null,restore:true});assert.equal(state('collections','clear').status,'active');assert.equal(state('collections','clear').availableUntil,null)
 col('no-cover',{status:'archived',coverImageUrl:null});await assert.rejects(c.update('no-cover',{availableUntil:future}),e=>e.code==='COVER_REQUIRED');assert.equal(state('collections','no-cover').availableUntil,old)
 col('upcoming',{status:'archived',availableFrom:'2098-12-31T00:00:00.000Z'});await assert.rejects(c.update('upcoming',{availableUntil:'2098-01-01T00:00:00.000Z'}),e=>e.status===400);const upcoming=await c.update('upcoming',{availableUntil:future});assert.equal(upcoming.availability,'upcoming');assert.equal(upcoming.orderable,false)
 col('sold-out',{availableUntil:future});piece('s','sold-out','sold_out',0);assert.equal(await c.archiveIfSoldOut('sold-out'),true);assert.equal(state('collections','sold-out').archiveReason,'sold_out');assert.equal(await c.archiveIfSoldOut('sold-out'),false)
 console.log('Catalog restoration: automatic archive, date extension, explicit restore, legacy opt-in, provenance, stock, parent guards, draft guard, stale job and availability checks passed.')
}
main().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>{Module._load=oldLoad;require.extensions['.ts']=oldTs})
