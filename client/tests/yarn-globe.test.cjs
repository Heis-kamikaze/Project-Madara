const assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript')
const src=fs.readFileSync('src/lib/globe.ts','utf8'),m={exports:{}}
new Function('exports','module',ts.transpileModule(src,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText)(m.exports,m)
const {globePoint,rotateGlobe,globeRelease,easedGlobeView}=m.exports
const near=(a,b)=>assert(Math.abs(a-b)<1e-9,`${a} != ${b}`)
let p=globePoint(12,10,{latitude:12,longitude:10});near(p.x,0);near(p.y,0);near(p.depth,1)
p=globePoint(0,180,{latitude:0,longitude:0});near(p.depth,-1)
p=globePoint(0,90,{latitude:0,longitude:0});near(p.x,1);near(p.depth,0)
p=globePoint(90,0,{latitude:0,longitude:0});near(p.y,1)
assert.deepEqual(rotateGlobe({latitude:80,longitude:170},30,20),{latitude:85,longitude:-160})
assert.deepEqual(rotateGlobe({latitude:-80,longitude:-170},-30,-20),{latitude:-85,longitude:160})
const start={latitude:0,longitude:170};
assert.deepEqual(globeRelease(start,0,0,0),start);assert.deepEqual(globeRelease(start,1,1,101),start);
assert.deepEqual(globeRelease(start,10,10,0),{latitude:65,longitude:-125});
const finish=globeRelease(start,.3,.2,0);assert.deepEqual(easedGlobeView(start,finish,1),finish);
assert(Math.abs(easedGlobeView(start,finish,.5).latitude-finish.latitude)<Math.abs(easedGlobeView(start,finish,.1).latitude-finish.latitude));
assert(fs.statSync('public/yarn-earth.jpg').size>10000)
const world=fs.readFileSync('src/pages/WorldPage.tsx','utf8');assert(world.includes('q.isError ? []'));assert(world.includes('requested&&precise&&uid'))
const address=fs.readFileSync('src/components/ui/AddressForm.tsx','utf8');assert(address.includes('setSuggestion(result)'));assert(address.includes('Use this address'));assert(address.includes('controller.signal.aborted'))
console.log('Yarn globe projection, hidden hemisphere, rotation limits, local texture, privacy gating and address preview wiring passed.')
