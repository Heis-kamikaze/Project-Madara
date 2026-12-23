const assert = require('node:assert/strict')
const fs = require('node:fs')
const ts = require(process.env.TYPESCRIPT_PATH || 'typescript')
const jsx = (type, props) => ({ type, props: props || {} })
const Fragment = ({children}) => children
let pending = false, accepted = true, calls = [], role = 'owner'
const mutation = (name) => ({ isPending: pending, mutate: value => calls.push([name, value]) })
const statuses = ['draft','active','sold_out','archived']
const records = statuses.map(status => ({id: status, title: status, status, stock: 2}))
const Link = ({to, ...props}) => jsx('a', {...props, href:to})
const stubs = {
  'react/jsx-runtime': {jsx, jsxs:jsx, Fragment},
  '../../auth/useAuth': {useAuth:()=>({me:{role}})},
  'react': {useState:v=>[v,()=>{}]},
  'react-router-dom': {Link},
  '../../components/ui/LoadMore': {default:()=>null},
  '../../components/ui/CatalogTrash': {default:()=>null},
  '../../components/ui/AdminRecord': {DeleteAction: ({onDelete,pending})=>jsx('button',{children:'Delete',disabled:pending,onClick:onDelete})},
  '../../lib/atelierConfirm': {atelierConfirm:async()=>accepted},
  '../../api/collections': {useCollections:()=>({data:records.filter(r=>r.status!=='sold_out')}),useStaffCollections:()=>({items:records.filter(r=>r.status!=='sold_out')}),usePublishCollection:()=>mutation('publish'),useArchiveCollection:()=>mutation('archive'),useDeleteCollection:()=>mutation('delete'),useUpdateCollection:()=>mutation('restore')},
  '../../api/products': {useProducts:()=>({data:records}),useStaffProducts:()=>({items:records}),useUpdateProduct:()=>mutation('update'),useDeleteProduct:()=>mutation('delete')},
  '../../components/ui/AtelierSelect': {default:()=>null},
  '../../components/ui/ErrorMessage': {default:()=>null},
  '../../components/ui/Loading': {default:()=>null,TableSkeletonRows:()=>null},
  '../../components/ui/StatusBadge': {default:()=>null},
  '../../hooks/usePageTitle': {usePageTitle(){}},
  '../../lib/format': {formatDate:()=>'',formatNaira:()=>''},
  '../../styles/admin-actions.css': {}
}
function load(file) {
  const r=ts.transpileModule(fs.readFileSync(file,'utf8'),{fileName:file,compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true},reportDiagnostics:true})
  assert.equal(r.diagnostics.filter(x=>x.category===ts.DiagnosticCategory.Error).length,0)
  const mod={exports:{}}
  new Function('require','module','exports',r.outputText)(name=>{assert(name in stubs,name);const s=stubs[name];return 'default' in s?{__esModule:true,...s}:s},mod,mod.exports)
  return mod.exports.default
}
function nodes(v){if(Array.isArray(v))return v.flatMap(nodes);if(!v||typeof v!=='object')return [];if(typeof v.type==='function')return nodes(v.type(v.props));return [v,...nodes(v.props.children)]}
const actions = page => nodes(page()).filter(n=>n.props.className==='admin-cell-value admin-row-actions').map(n=>nodes(n).filter(x=>['a','button'].includes(x.type)))
const labels = rows => rows.map(row=>row.map(x=>x.props.children))
const collections=load('src/pages/admin/AdminCollectionsPage.tsx')
const pieces=load('src/pages/admin/AdminProductsPage.tsx')
async function main(){
  assert.deepEqual(labels(actions(collections)),[['Edit','Publish','Delete'],['Edit','Archive','Delete'],['Edit','Restore','Delete']])
  assert.deepEqual(labels(actions(pieces)),[['Edit','Publish','Delete'],['Edit','Archive','Delete'],['Edit','Archive','Delete'],['Edit','Restore','Delete']])
  for(const [page,kind,list] of [[collections,'collections',records.filter(r=>r.status!=='sold_out')],[pieces,'pieces',records]]) actions(page).forEach((row,i)=>assert.equal(row[0].props.href,`/admin/${kind}/${list[i].id}`))
  await actions(pieces)[0][1].props.onClick();assert.deepEqual(calls.pop(),['update',{id:'draft',patch:{status:'active'}}])
  await actions(pieces)[2][1].props.onClick();assert.deepEqual(calls.pop(),['update',{id:'sold_out',patch:{status:'archived'}}])
  await actions(collections)[2][1].props.onClick();assert.deepEqual(calls.pop(),['restore',{id:'archived',patch:{restore:true}}])
  await actions(pieces)[3][1].props.onClick();assert.deepEqual(calls.pop(),['update',{id:'archived',patch:{status:'active'}}])
  records[3].availableUntil='2000-01-01T00:00:00Z';assert.equal(actions(collections)[2][1].props.href,'/admin/collections/archived#availability');delete records[3].availableUntil
  accepted=false;await actions(pieces)[1][1].props.onClick();assert.equal(calls.length,0)
  for(const denied of ['manager','editor','support','customer']) {role=denied; for(const page of [collections,pieces]) assert(labels(actions(page)).every(row=>!row.includes('Delete')))}
  role='admin'; for(const page of [collections,pieces]) assert(labels(actions(page)).every(row=>row.includes('Delete')))
  await actions(pieces)[1].at(-1).props.onClick();assert.deepEqual(calls.pop(),['delete','active'])
  pending=true;for(const page of [collections,pieces]) for(const row of actions(page)) for(const button of row.slice(1))assert.equal(button.props.disabled,true)
  console.log('Catalog actions: all status rows, edit destinations, publish/archive mutations, cancellation and pending states passed.')
}
main().catch(e=>{console.error(e);process.exitCode=1})
