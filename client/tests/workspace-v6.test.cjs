const assert = require('node:assert/strict')
const fs = require('node:fs')
const ts = require(process.env.TYPESCRIPT_PATH || 'typescript')
const jsx=(type,props,key)=>({type,props:props||{},key})
const Fragment=({children})=>children
function load(file, stubs={}) {
  const result=ts.transpileModule(fs.readFileSync(file,'utf8'),{fileName:file,compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true},reportDiagnostics:true})
  assert.equal(result.diagnostics.filter(d=>d.category===ts.DiagnosticCategory.Error).length,0,file)
  const mod={exports:{}}
  new Function('require','module','exports',result.outputText)(name=>{if(name==='react/jsx-runtime')return{jsx,jsxs:jsx,Fragment};if(name in stubs)return 'default' in stubs[name]?{__esModule:true,...stubs[name]}:stubs[name];throw Error('Unexpected import '+name)},mod,mod.exports)
  return mod.exports
}
function nodes(v){if(Array.isArray(v))return v.flatMap(nodes);if(!v||typeof v!=='object')return[];if(typeof v.type==='function')return nodes(v.type(v.props));return[v,...nodes(v.props.children)]}
const find=(v,sel)=>nodes(v).find(sel)
const Link=({to,children,...rest})=>jsx('a',{href:to,children,...rest})
const media=({className,alt})=>jsx('div',{className:`atelier-media swatch bg-bg-alt ${className}`,children:jsx('img',{alt,src:'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 500"%3E%3Crect width="400" height="500" fill="%23b9a891"/%3E%3C/svg%3E',className:'absolute inset-0 size-full object-cover'})})
const Loading=load('src/components/ui/Loading.tsx').default
const items=[{id:'1',title:'The evening coat',source:'purchase',authenticated:true,isFavorite:true,status:'owned',imageUrls:[],addedAt:'2026-01-01'},{id:'2',title:'Bespoke handwoven scarf with a particularly long title',source:'custom',authenticated:false,isFavorite:false,status:'in_production',imageUrls:[],addedAt:'2026-01-02'}]
let filter='all',loading=false, data=items
const Closet=load('src/pages/ClosetPage.tsx',{react:{useState:v=>[v==='all'?filter:v,()=>{}]},'react-router-dom':{Link,useNavigate:()=>()=>{}},'../api/closet':{useCloset:()=>({data,isLoading:loading})},'../components/ui/ErrorMessage':{default:()=>null},'../components/ui/Loading':{default:Loading},'../components/ui/Media':{default:media},'../components/ui/StatusBadge':{default:({status})=>jsx('span',{children:status,className:'tag'})},'../hooks/usePageTitle':{usePageTitle(){}},'../lib/format':{formatDate:()=> 'Jan 1, 2026'}}).default
const countCards=v=>nodes(v).filter(n=>n.props.className==='closet-card').length
assert.equal(countCards(Closet()),2);filter='favorites';assert.equal(countCards(Closet()),1);filter='verified';assert.equal(countCards(Closet()),1);filter='all';const closet=Closet();data=[];assert(find(Closet(),n=>n.props.className==='closet-empty'));loading=true;const closetSkeleton=Closet();assert(find(closetSkeleton,n=>n.props['data-skeleton']==='closet'));loading=false;data=items
let deferred, navigated, reduced=false, didFocus=false, closed=0, opened=0
const win=global.window; global.window={clearTimeout(){deferred=undefined},setTimeout(fn,ms){assert.equal(ms,280);deferred=fn;return 1},matchMedia:()=>({matches:reduced,addEventListener(){},removeEventListener(){}})}
const Menu=load('src/components/layout/HouseMenu.tsx',{react:{useEffect(){},useRef:v=>({current:v}),useState:v=>[v,()=>{}]},'react-router-dom':{Link,useLocation:()=>({pathname:'/collections'}),useNavigate:()=>to=>{navigated=to}},'../../auth/useAuth':{useAuth:()=>({status:'signedIn',isStaff:true})},'../icons':{IconClose:'svg',IconMenu:'svg'},'../ui/SwanMark':{default:()=>jsx('span',{children:'◊'})}}).default
const menu=Menu(), dlg=find(menu,n=>n.type==='dialog'), trigger=find(menu,n=>n.props['aria-label']==='Open menu'), closer=find(menu,n=>n.props['aria-label']==='Close menu')
const fake={open:false,dataset:{},showModal(){this.open=true;opened++},close(){this.open=false;closed++;dlg.props.onClose()}}
dlg.props.ref.current=fake;trigger.props.ref.current={focus(){didFocus=true}}
trigger.props.onClick();assert.equal(opened,1);closer.props.onClick();assert.equal(fake.dataset.closing,'true');assert.equal(closed,0);deferred();assert.equal(closed,1);assert(didFocus);assert(!fake.dataset.closing)
trigger.props.onClick();const world=find(menu,n=>n.props.href==='/world');let prevented=false;world.props.onClick({button:0,preventDefault(){prevented=true}});assert(prevented);assert.equal(navigated,undefined);deferred();assert.equal(navigated,'/world')
trigger.props.onClick();reduced=true;dlg.props.onCancel({preventDefault(){}});assert.equal(fake.open,false);global.window=win
const { AdminRecord, DeleteAction }=load('src/components/ui/AdminRecord.tsx',{'../../lib/atelierConfirm':{atelierConfirm:async()=>true},'lucide-react':{Trash2:'svg'}})
const record=AdminRecord({title:'Museum entry',meta:'Draft',media:media({className:'aspect-square w-full'}),actions:DeleteAction({name:'Museum entry',pending:false,onDelete(){}})})
assert(find(record,n=>n.props.className==='admin-delete'));assert.equal(DeleteAction({name:'test',pending:true,onDelete(){}}).props.disabled,true)
const routes=load('src/lib/routeSkeleton.ts').routeSkeleton
for(const [path,variant] of Object.entries({'/closet/1':'closet-detail','/admin/orders':'admin-records','/admin/support':'admin-support','/admin/consultations':'admin-consultations','/admin/community':'admin-community','/admin/authenticity':'admin-authenticity','/admin/team':'admin-media-page','/admin/site':'admin-site','/admin/custom-pieces':'admin-custom','/admin/collections/new':'admin-collection-form','/admin/pieces/new':'admin-product-form','/admin/messages':'admin-message'})) assert.equal(routes(path),variant)
const Layout=load('src/components/layout/AdminLayout.tsx',{'lucide-react':new Proxy({},{get:()=> 'svg'}),'react-router-dom':{NavLink:Link,Outlet:()=>jsx('div',{children:[jsx('h1',{children:'Pieces'}),jsx('ul',{children:record}),Loading({variant:'admin-table',columns:6,labels:['Piece','Collection','Price','Stock','Status','Actions']})]}),useLocation:()=>({pathname:'/admin/pieces'}),useNavigate:()=>()=>{},useNavigation:()=>({state:'idle'})},'../../auth/useAuth':{useAuth:()=>({can:()=>true,me:{role:'owner'}})},'./RouteLoading':{default:()=>null}}).default
const admin=Layout();assert(find(admin,n=>n.props.id==='staff-section'));assert.equal(find(admin,n=>n.props.id==='staff-section').props.value,'/admin/pieces');assert.equal(nodes(admin).filter(n=>n.type==='option').length,16)
if(process.env.V6_FIXTURES){
 const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;')
 const render=v=>{if(Array.isArray(v))return v.map(render).join('');if(v==null||typeof v==='boolean')return'';if(typeof v!=='object')return esc(v);if(typeof v.type==='function')return render(v.type(v.props));const a=Object.entries(v.props).filter(([k,x])=>!['children','key','ref','style','autoFocus'].includes(k)&&!k.startsWith('on')&&x!==undefined&&x!==null&&x!==false&&typeof x!=='object'&&typeof x!=='function').map(([k,x])=>`${k==='className'?'class':k==='htmlFor'?'for':k}="${esc(x)}"`).join(' ');return `<${v.type} ${a}>${['img','input','br','hr'].includes(v.type)?'':render(v.props.children)+`</${v.type}>`}`}
 fs.writeFileSync(process.env.V6_FIXTURES,JSON.stringify({menu:render(menu),closet:render(closet),closetSkeleton:render(closetSkeleton),admin:render(admin)}))
}
console.log('Workspace V6: closet filters/empty/loading, delayed menu closing and navigation, reduced motion, admin actions, permission-aware navigation structure and route skeletons passed.')
