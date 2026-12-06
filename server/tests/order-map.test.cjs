const assert = require('node:assert/strict')
const { mkdtempSync, rmSync } = require('node:fs')
const { tmpdir } = require('node:os')
const { join } = require('node:path')
const { execFileSync } = require('node:child_process')
const out = mkdtempSync(join(tmpdir(), 'aradam-map-'))
try {
  const tsc = process.env.TSC_PATH || require.resolve('typescript/bin/tsc')
  execFileSync(process.execPath, [tsc, '--strict', '--skipLibCheck', '--target', 'es2022', '--module', 'commonjs', '--types', 'node', ...(process.env.NODE_TYPE_ROOT ? ['--typeRoots', process.env.NODE_TYPE_ROOT] : []), '--rootDir','src','--outDir',out,'src/modules/map/order-map-data.ts','src/types/models.ts'], { stdio: 'inherit' })
  const {normalizeCountry, eligible, publicRegions, addressHash, staffPoint, mapboxPoint}=require(join(out,'modules/map/order-map-data.js'))
  const order={id:'1',orderNumber:'A',status:'paid',paymentStatus:'paid',shippingAddress:{country:'Nigeria',line1:'Test address'}}
  assert.equal(normalizeCountry('United States of America'),'US'); assert.equal(normalizeCountry('uk'),'GB'); assert.equal(normalizeCountry(null),undefined)
  assert.equal(eligible({...order,status:'cancelled'}),false); assert.equal(eligible({...order,paymentStatus:'unpaid'}),false)
  assert.deepEqual(publicRegions([order,{...order,id:'2',shippingAddress:{country:'NG'}},{...order,id:'3',paymentStatus:'unpaid'},{...order,id:'4',shippingAddress:{country:'invalid'}}]),{data:[{country:'NG',count:2}],meta:{total:3,unknownCountryCount:1}})
  const location={addressHash:addressHash(order.shippingAddress),precision:'rooftop',latitude:6.5,longitude:3.3,source:'mapbox'}
  assert.deepEqual(staffPoint(order,location),{id:'1',orderNumber:'A',country:'NG',latitude:6.5,longitude:3.3})
  assert.equal(staffPoint(order,{...location,latitude:91}),undefined); assert.equal(staffPoint(order,{...location,precision:'unmatched'}),undefined); assert.equal(staffPoint({...order,shippingAddress:{country:'NG',line1:'changed'}},location),undefined)
  const props={feature_type:'address',coordinates:{accuracy:'rooftop',latitude:6.5,longitude:3.3},match_code:{confidence:'exact',address_number:'matched',street:'matched'},context:{country:{country_code:'NG'}}}
  assert.deepEqual(mapboxPoint({features:[{properties:props}]},'NG'),{latitude:6.5,longitude:3.3})
  assert.equal(mapboxPoint({features:[{properties:props}]},'US'),undefined); assert.equal(mapboxPoint({features:[{properties:{...props,coordinates:{...props.coordinates,accuracy:'interpolated'}}}]},'NG'),undefined)
  console.log('Server order-map policy and geocoder tests passed.')
} finally { rmSync(out, { recursive: true, force: true }) }
