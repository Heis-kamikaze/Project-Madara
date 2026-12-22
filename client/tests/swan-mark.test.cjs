const assert = require('node:assert/strict')
const fs = require('node:fs')
const ts = require(process.env.TYPESCRIPT_PATH || 'typescript')
const jsx = (type, props) => ({ type, props })
function load(file, stubs = {}) {
  const result = ts.transpileModule(fs.readFileSync(file, 'utf8'), { fileName: file, compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true }, reportDiagnostics: true })
  assert.equal(result.diagnostics.filter(d => d.category === ts.DiagnosticCategory.Error).length, 0, file)
  const module = { exports: {} }
  new Function('require', 'module', 'exports', result.outputText)(name => {
    if (name === 'react/jsx-runtime') return { jsx, jsxs: jsx }
    if (name in stubs) return stubs[name]
    throw new Error(`Unexpected import: ${name}`)
  }, module, module.exports)
  return module.exports
}
const storage = new Map()
global.document = { documentElement: { dataset: {} } }
global.window = new EventTarget()
global.localStorage = { getItem: key => storage.get(key) ?? null, setItem: (key, val) => storage.set(key, val) }
window.matchMedia = () => Object.assign(new EventTarget(), { matches: false })
const theme = load('src/theme/theme.ts')
const cleanup = theme.initializeTheme()
let updates = 0
const unsubscribe = theme.subscribeTheme(() => updates++)
const SwanMark = load('src/components/ui/SwanMark.tsx', {
  react: { useSyncExternalStore: (subscribe, getSnapshot) => { assert.equal(subscribe, theme.subscribeTheme); return getSnapshot() } },
  '../../theme/theme': theme,
  '../../assets/brand/swan-light.png': 'light.png',
  '../../assets/brand/swan-dark.png': 'dark.png',
}).default
for (const mode of ['light', 'dark', 'light']) {
  theme.setTheme(mode)
  const plain = SwanMark({ alt: 'Aradam' })
  assert.equal(plain.props.children.props.src, `${mode}.png`)
  assert.equal(plain.props.children.props.alt, 'Aradam')
  assert(!plain.props.className.includes('bg-bg'))
  const menu = SwanMark({ onDarkSurface: true, forceWhite: true })
  assert.equal(menu.props.children.props.src, 'dark.png')
  assert(!menu.props.className.includes('bg-bg'))
  const intro = SwanMark({ onDarkSurface: true })
  assert.equal(intro.props.children.props.src, `${mode}.png`)
  assert.equal(intro.props.children.props.alt, '')
  assert.equal(intro.props.className.includes('bg-bg'), mode === 'light')
}
assert.equal(updates, 2)
unsubscribe(); cleanup()
for (const [file, count] of [['src/components/layout/RadialMenu.tsx', 1], ['src/pages/LandingPage.tsx', 1], ['src/components/layout/Topbar.tsx', 2]]) {
  const source = fs.readFileSync(file, 'utf8')
  assert.equal(/<SwanMark[^>]*\bforceWhite\b/.test(source), file.endsWith('/RadialMenu.tsx'))
  assert.equal((source.match(/<SwanMark\b/g) || []).length, count)
  assert.equal(ts.transpileModule(source, { fileName: file, compilerOptions: { jsx: ts.JsxEmit.ReactJSX }, reportDiagnostics: true }).diagnostics.filter(d => d.category === ts.DiagnosticCategory.Error).length, 0)
}
for (const mode of ['light', 'dark']) {
  const png = fs.readFileSync(`src/assets/brand/swan-${mode}.png`)
  assert.equal(png.readUInt32BE(16), 768)
  assert.equal(png.readUInt32BE(20), 768)
  assert.equal(png[25], 6) // RGBA
}
console.log('Swan marks: theme switching, always-white radial menu, intro contrast backing, PNGs, and remaining placements passed.')
