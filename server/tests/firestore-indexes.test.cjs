const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const root=path.resolve(__dirname,'..')
const config=JSON.parse(fs.readFileSync(path.join(root,'firebase.json'),'utf8'))
const manifest=JSON.parse(fs.readFileSync(path.join(root,config.firestore.indexes),'utf8'))
const expected=[['orders','userId','createdAt'],['orders','status','createdAt'],['consultations','userId','createdAt'],['consultations','status','createdAt'],['posts','status','publishedAt'],['posts','status','type','publishedAt'],['supportConversations','userId','lastMessageAt'],['supportConversations','status','lastMessageAt'],['authenticityCodes','status','createdAt']]
for(const [group,...fields] of expected){assert(manifest.indexes.some(i=>i.collectionGroup===group&&i.queryScope==='COLLECTION'&&i.fields.length===fields.length&&i.fields.every((f,j)=>f.fieldPath===fields[j]&&f.order===(j===fields.length-1?'DESCENDING':'ASCENDING'))),`Missing ${group}: ${fields.join(',')}`)}
assert.equal(new Set(manifest.indexes.map(i=>JSON.stringify(i))).size,manifest.indexes.length)
console.log(`Index manifest check passed: ${expected.length} audited composite definitions (including the reported consultations query).`)
