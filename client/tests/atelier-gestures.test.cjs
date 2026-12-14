const assert=require('node:assert/strict'), fs=require('node:fs'), os=require('node:os'), path=require('node:path'), {execFileSync}=require('node:child_process')
const out=fs.mkdtempSync(path.join(os.tmpdir(),'atelier-gesture-'))
try {
  execFileSync(process.execPath,[process.env.TSC_PATH||require.resolve('typescript/bin/tsc'),'--strict','--skipLibCheck','--target','es2022','--module','commonjs','--rootDir','src','--outDir',out,'src/lib/mapGesture.ts'],{stdio:'inherit'})
  const {gestureView,boundedMapView}=require(path.join(out,'lib/mapGesture.js'))
  const rect={left:0,top:0,width:500,height:250}, full={x:500,y:250,zoom:1}
  const swipe=gestureView({view:full,x:250,y:125,distance:0},{x:300,y:125,distance:0},rect,true)
  assert.equal(swipe.zoom,1.5);assert(swipe.x<500)
  assert.deepEqual(gestureView({view:full,x:250,y:125,distance:50},{x:250,y:125,distance:100},rect,true),{x:500,y:250,zoom:2})
  assert.deepEqual(gestureView({view:{x:500,y:250,zoom:2},x:250,y:125,distance:0},{x:300,y:150,distance:0},rect,true),{x:450,y:225,zoom:2})
  assert.deepEqual(boundedMapView({x:-1000,y:1000,zoom:2}),{x:250,y:375,zoom:2})
  assert.equal(gestureView({view:full,x:250,y:125,distance:1},{x:250,y:125,distance:999},rect,true).zoom,128)
  assert.equal(gestureView({view:{x:500,y:250,zoom:2},x:250,y:125,distance:100},{x:250,y:125,distance:1},rect,true).zoom,1)
  console.log('Atelier gesture math: swipe at overview, two-finger pinch, drag, bounds and zoom limits passed.')
} finally {fs.rmSync(out,{recursive:true,force:true})}
