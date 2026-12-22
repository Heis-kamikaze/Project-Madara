const assert = require('node:assert/strict')
const fs = require('node:fs')
const ts = require(process.env.TYPESCRIPT_PATH || 'typescript')
const jsx = (type, props, key) => ({ type, props: props || {}, key })
function load(file, stubs = {}) {
  const compiled = ts.transpileModule(fs.readFileSync(file, 'utf8'), { fileName: file, compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true }, reportDiagnostics: true })
  assert.equal(compiled.diagnostics.filter(d => d.category === ts.DiagnosticCategory.Error).length, 0, file)
  const mod = { exports: {} }
  new Function('require', 'module', 'exports', compiled.outputText)(name => {
    if (name === 'react/jsx-runtime') return { jsx, jsxs: jsx, Fragment: ({ children }) => children }
    if (name in stubs) return 'default' in stubs[name] ? { __esModule: true, ...stubs[name] } : stubs[name]
    throw new Error(`Unexpected import: ${name}`)
  }, mod, mod.exports)
  return mod.exports
}
function nodes(value) {
  if (Array.isArray(value)) return value.flatMap(nodes)
  if (!value || typeof value !== 'object') return []
  if (typeof value.type === 'function') return nodes(value.type(value.props))
  return [value, ...nodes(value.props.children)]
}
function text(value) {
  if (Array.isArray(value)) return value.map(text).join('')
  if (value == null || typeof value === 'boolean') return ''
  if (typeof value !== 'object') return String(value)
  return typeof value.type === 'function' ? text(value.type(value.props)) : text(value.props.children)
}
const { purchasePinLayout } = load('src/lib/purchasePins.ts')
for (const invalid of [0,-1,NaN,Infinity,1.2]) assert.deepEqual(purchasePinLayout(invalid), { offsets: [], label: null })
for (const count of [1,2,3,4,12345]) {
  const result = purchasePinLayout(count)
  assert.equal(result.offsets.length, Math.min(3,count))
  assert.equal(result.offsets.reduce((a,b)=>a+b,0), 0)
  assert.equal(result.label, count > 3 ? count.toLocaleString('en-US') : null)
}
const { easedGlobeView, globePoint } = load('src/lib/globe.ts')
const from = {latitude:0,longitude:170}, to = {latitude:40,longitude:-170}
assert.deepEqual(easedGlobeView(from,to,0),from)
assert.deepEqual(easedGlobeView(from,to,1),to)
assert(easedGlobeView(from,to,.5).longitude < -170, 'Cross the date line by shortest arc')
assert.equal(easedGlobeView(from,to,.5).latitude,35)
// Confirm forward projection and inverse texture lookup agree for visible points.
const rad=Math.PI/180
for (const view of [{latitude:12,longitude:10},{latitude:40,longitude:-75},{latitude:-33,longitude:151},{latitude:0,longitude:179}]) {
  for (const lat of [-70,-33,0,12,40,75]) for (const lon of [-179,-75,0,10,151,179]) {
    const p=globePoint(lat,lon,view)
    if(p.depth<=0) continue
    const tilt=view.latitude*rad
    const latitude=Math.asin(p.y*Math.cos(tilt)+p.depth*Math.sin(tilt))/rad
    const longitude=Math.atan2(p.x,p.depth*Math.cos(tilt)-p.y*Math.sin(tilt))/rad+view.longitude
    assert(Math.abs(latitude-lat)<1e-8)
    assert(Math.abs(((longitude-lon+540)%360)-180)<1e-8)
  }
}
const globeSource=fs.readFileSync('src/components/map/YarnGlobe.tsx','utf8')
assert(globeSource.includes('scale(${1 / zoom}) translate(-33px, -44px)'))
assert(globeSource.includes('p.depth <= 0'))
const alignmentCss=fs.readFileSync('src/styles/pin-alignment.css','utf8')
assert(alignmentCss.includes('transform-origin: 0 0'))
let ids=0
const PurchasePin = load('src/components/map/PurchasePin.tsx', {react:{useId:()=>`test-${++ids}`},'../../lib/purchasePins':{purchasePinLayout}}).default
for (const count of [1,2,3,4,100]) {
  const view = PurchasePin({count})
  assert.equal(nodes(view).filter(n=>n.type==='g').length,Math.min(count,3))
  assert.equal(nodes(view).filter(n=>n.props.className==='purchase-pin-count').length,count>3?1:0)
  assert.equal(text(view),count>3?String(count):'')
  assert.equal(view.props['aria-hidden'],'true')
  // Every shaft's actual SVG endpoint must be the exact same geographic anchor.
  for (const group of nodes(view).filter(n=>n.type==='g')) {
    const [gx,gy] = group.props.transform.match(/-?\d+(?:\.\d+)?/g).map(Number)
    const shaft = nodes(group).find(n=>n.props['data-pin-needle']==='true')
    const [x,y] = shaft.props.d.match(/L(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?) Z$/).slice(1).map(Number)
    assert.equal(gx+x,33)
    assert.equal(gy+y,44)
  }
}
const image = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 800"%3E%3Crect width="600" height="800" fill="%239b8063"/%3E%3Cpath d="M0 0L600 800M600 0L0 800" stroke="%23d4c2a8" stroke-width="20"/%3E%3C/svg%3E'
const Media = load('src/components/ui/Media.tsx', {'./SkeletonImage':{default:'img'},'../../lib/swatch':{swatchFor:()=> 'bg-bg-alt'},'../icons':{IconLock:'svg'}}).default
assert(!text(Media({src:image,seed:'a'})).includes('Archived'))
assert(text(Media({src:image,seed:'a',locked:true})).includes('Archived'))
assert(nodes(Media({src:image,seed:'a',locked:true})).some(n=>n.props.className==='archive-media-label'))
const ProductCard = load('src/components/ui/ProductCard.tsx', {'react-router-dom':{Link:'a'},'../../lib/format':{formatNaira:n=>`₦${n}`},'./Media':{default:Media}}).default
const Loading = load('src/components/ui/Loading.tsx').default
const collection={id:'c1',slug:'the-thread',title:'The Thread Between Us',story:'Every thread tells a story.\n\nA second chapter of the collection.',coverImageUrl:image,status:'active',availability:'active',availableFrom:'2025-01-01',availableUntil:null}
const products=[{id:'p1',slug:'one',title:'Handwoven coat',priceNgn:25000,imageUrls:[image],status:'archived'},{id:'p2',slug:'two',title:'Evening scarf',priceNgn:20000,imageUrls:[image],status:'active'},{id:'p3',slug:'draft',title:'Hidden draft',priceNgn:10000,imageUrls:[],status:'draft'}]
let pending=false, piecePending=false
const Collection = load('src/pages/CollectionPage.tsx', {
  react:{useState:v=>[v,()=>{}]}, 'react-router-dom':{Link:'a',useParams:()=>({idOrSlug:'c1'})}, '../api/collections':{useCollection:()=>({data:pending?undefined:{collection},isLoading:pending})}, '../api/products':{useProducts:()=>({data:piecePending?undefined:products,isLoading:piecePending})}, '../components/ui/AtelierSelect':{default:({children})=>jsx('select',{children})}, '../components/ui/ErrorMessage':{default:()=>null}, '../components/ui/HelpLink':{default:()=>jsx('a',{children:'Help'})}, '../components/ui/Loading':{default:Loading}, '../components/ui/Media':{default:Media}, '../components/ui/ProductCard':{default:ProductCard}, '../hooks/useDebouncedValue':{useDebouncedValue:x=>x}, '../hooks/usePageTitle':{usePageTitle:()=>{}}, '../lib/format':{formatDate:()=> 'Jan 1, 2025'}, '../lib/usePageMotion':{usePageMotion:()=>null}
}).default
const article=Collection(), parts=nodes(article)
assert.equal(article.type,'article')
assert.equal(parts.filter(n=>n.type==='h1').length,1)
assert(parts.some(n=>n.type==='figure'))
assert(parts.some(n=>n.props.className==='collection-lead'))
assert(parts.some(n=>n.props.className==='collection-piece-grid'))
assert(!text(article).includes('Hidden draft'))
assert(text(article).includes('2 pieces'))
assert(text(article).includes('Archived'))
collection.status='archived'; assert(text(Collection()).includes('can no longer be ordered'))
collection.status='active'
pending=true; assert(nodes(Collection()).some(n=>n.props['data-skeleton']==='collection')); pending=false
piecePending=true; assert(nodes(Collection()).some(n=>n.props['data-skeleton']==='collection-pieces')); piecePending=false
for(const variant of ['collection','collection-pieces','world','admin-table','account','checkout']) assert(nodes(Loading({variant})).some(n=>n.props['data-skeleton']===variant))
console.log('Refinements: pin count/anchor contracts, shortest-arc easing, archive overlays, editorial article, draft exclusion and matched loading states passed.')
