const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const ts = require(process.env.TYPESCRIPT_PATH || 'typescript')

// Dependency-light component contract checks: compile the real TSX and evaluate with a minimal JSX factory.
const jsx = (type, props, key) => ({ type, props: props || {}, key })
function load(file, stubs = {}) {
  const compiled = ts.transpileModule(fs.readFileSync(file, 'utf8'), { fileName: file, compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX }, reportDiagnostics: true })
  assert.equal(compiled.diagnostics.filter(d => d.category === ts.DiagnosticCategory.Error).length, 0, file)
  const module = { exports: {} }
  new Function('require', 'module', 'exports', compiled.outputText)(name => {
    if (name === 'react/jsx-runtime') return { jsx, jsxs: jsx, Fragment: ({ children }) => children }
    if (name in stubs) return stubs[name]
    throw new Error(`Unexpected import: ${name}`)
  }, module, module.exports)
  return module.exports
}
function nodes(value) {
  if (Array.isArray(value)) return value.flatMap(nodes)
  if (value == null || typeof value === 'boolean' || typeof value === 'string' || typeof value === 'number') return []
  if (typeof value.type === 'function') return nodes(value.type(value.props))
  return [value, ...nodes(value.props.children)]
}
function visibleText(value, hidden = false) {
  if (Array.isArray(value)) return value.map(x => visibleText(x, hidden)).join('')
  if (value == null || typeof value === 'boolean') return ''
  if (typeof value !== 'object') return hidden ? '' : String(value)
  if (typeof value.type === 'function') return visibleText(value.type(value.props), hidden)
  return visibleText(value.props.children, hidden || !!value.props['aria-hidden'] || /(?:^|\s)(sr-only|invisible)(?:\s|$)/.test(value.props.className || ''))
}
const { default: Loading, PendingLabel, TableSkeletonRows } = load('src/components/ui/Loading.tsx')
const variants = ['rows', 'cards', 'collection-cards', 'inbox', 'order-list', 'consultation-list', 'auth-form', 'consultation-form', 'support-page', 'article', 'collaborations', 'admin-piece-map', 'registry-records', 'upload-preview', 'portraits', 'exhibits', 'feed', 'detail', 'collection', 'form', 'chat', 'search', 'map', 'stats', 'rail', 'hero', 'notice', 'inline', 'collection-pieces', 'world', 'post', 'order', 'consultation', 'bag', 'checkout', 'closet', 'account', 'intro', 'admin-table', 'closet-detail', 'admin-media', 'admin-records', 'admin-support', 'admin-consultations', 'admin-qr', 'admin-site', 'admin-community', 'admin-authenticity', 'admin-media-page', 'admin-custom', 'admin-message', 'admin-product-form', 'admin-collection-form']
for (const variant of variants) {
  const view = Loading({ variant, label: 'Loading test data' })
  assert.equal(view.props.role, 'status')
  assert.equal(view.props['data-skeleton'], variant)
  assert.equal(visibleText(view), '', variant)
  const blocks = nodes(view).filter(n => /\baradam-skeleton\b/.test(n.props.className || ''))
  assert(blocks.length > 0, variant)
  assert(blocks.every(n => n.props['aria-hidden'] === 'true'), variant)
}
const pending = PendingLabel({ children: 'Save changes', label: 'Saving changes' })
assert.equal(visibleText(pending), '')
assert(nodes(pending).some(n => n.props.className === 'sr-only' && n.props.children === 'Saving changes'))
const table = nodes(TableSkeletonRows({ columns: 5, count: 3 }))
assert.equal(table.filter(n => n.type === 'tr').length, 3)
assert.equal(table.filter(n => n.type === 'td').length, 15)
console.log(`Skeleton contracts passed (${variants.length} variants + pending label + table rows).`)

const { routeSkeleton } = load('src/lib/routeSkeleton.ts')
const expected = { '/': 'hero', '/pieces': 'cards', '/pieces/example': 'detail', '/collections/example': 'collection', '/collections/': 'collection-cards', '/team': 'portraits', '/museum': 'exhibits', '/account': 'account', '/account/orders': 'order-list', '/account/orders/123': 'order', '/closet': 'closet', '/support': 'support-page', '/world': 'world', '/admin': 'stats', '/admin/piece-map': 'admin-piece-map', '/admin/messages': 'admin-message', '/admin/pieces/new': 'admin-product-form', '/admin/pieces': 'admin-table', '/admin/collections': 'admin-table', '/admin/users': 'admin-table', '/admin/audit': 'admin-table', '/checkout/complete': 'notice', '/checkout': 'checkout', '/cart': 'bag', '/community/123': 'post', '/account/consultations/123': 'consultation', '/account/consultations/new': 'consultation-form', '/account/consultations': 'consultation-list', '/account/inbox':'inbox', '/login':'auth-form', '/register':'auth-form', '/about':'article', '/collaborations':'collaborations', '/verify/ABC': 'notice' }
for (const [route, variant] of Object.entries(expected)) assert.equal(routeSkeleton(route), variant, route)
console.log(`Route skeleton mapping passed (${Object.keys(expected).length} paths).`)

// Every distinct lazy page is either already GSAP-scoped or explicitly opts in to the new scoped route boundary.
const router = fs.readFileSync('src/router.tsx', 'utf8')
const pages = [...new Set([...router.matchAll(/import\('\.\/(pages\/[^']+)'\)/g)].map(m => m[1]))]
assert(pages.length > 40)
assert(router.includes('<RouteMotion><Page /></RouteMotion>'))
for (const page of pages) {
  const source = fs.readFileSync(path.join('src', page + '.tsx'), 'utf8')
  assert(/usePageMotion(?:<[^>]+>)?\(/.test(source) || /data-anim="content(?:-list)?"/.test(source), `Uncovered page: ${page}`)
}
const motion = fs.readFileSync('src/components/layout/RouteMotion.tsx', 'utf8')
for (const contract of ['useGSAP', 'scope: root', 'mm.add(MOTION_OK', 'observer.disconnect()', 'mm.revert()', 'focusin', 'WeakSet']) assert(motion.includes(contract), contract)
const css = fs.readFileSync('src/styles/aradam.css', 'utf8')
assert(css.includes('@media (prefers-reduced-motion: reduce)'))
assert(/\.aradam-skeleton\s*\{\s*animation:\s*none;/.test(css))
assert(css.includes('.on-dark .aradam-skeleton'))
console.log(`Motion source audit passed (${pages.length} distinct lazy page modules + scoped boundary and reduced-motion contracts).`)
