const assert = require('node:assert/strict')
const fs = require('node:fs')
const ts = require(process.env.TYPESCRIPT_PATH || 'typescript')
const jsx = (type, props, key) => ({ type, props: props || {}, key })
const Fragment = Symbol('Fragment')
function load(file, stubs = {}) {
  const result = ts.transpileModule(fs.readFileSync(file, 'utf8'), { fileName: file, compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX }, reportDiagnostics: true })
  assert.equal(result.diagnostics.filter(d => d.category === ts.DiagnosticCategory.Error).length, 0, file)
  const module = { exports: {} }
  new Function('require', 'module', 'exports', result.outputText)(name => {
    if (name === 'react/jsx-runtime') return { jsx, jsxs: jsx, Fragment }
    if (name in stubs) return stubs[name]
    throw new Error(`Unexpected import ${name}`)
  }, module, module.exports)
  return module.exports
}
function nodes(value) {
  if (Array.isArray(value)) return value.flatMap(nodes)
  if (!value || typeof value !== 'object') return []
  return [value, ...nodes(value.props.children)]
}
const text = value => Array.isArray(value) ? value.map(text).join('') : value && typeof value === 'object' ? text(value.props.children) : typeof value === 'string' || typeof value === 'number' ? String(value) : ''
const useState = value => [typeof value === 'function' ? value() : value, () => {}]
const defaultStub = { default: 'stub' }

// Persist across module reloads (simulating full page reload); local midnight resets eligibility.
const storage = new Map()
global.window = { localStorage: { getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value) } }
const a = new Date(2026, 11, 6, 23, 59), b = new Date(2026, 11, 7, 0, 0)
let daily = load('src/lib/dailyIntro.ts')
assert.equal(daily.localDay(a), '2026-12-06')
assert.equal(daily.hasSeenIntroToday(a), false)
daily.markIntroShown(a)
assert.equal(daily.hasSeenIntroToday(a), true)
daily = load('src/lib/dailyIntro.ts')
assert.equal(daily.hasSeenIntroToday(a), true)
assert.equal(daily.hasSeenIntroToday(b), false)
daily.markIntroShown(b)
assert.equal(storage.get(daily.INTRO_DAY_KEY), '2026-12-07')
Object.defineProperty(global.window, 'localStorage', { get() { throw new Error('Storage disabled') } })
daily = load('src/lib/dailyIntro.ts')
assert.equal(daily.hasSeenIntroToday(a), false)
daily.markIntroShown(a)
assert.equal(daily.hasSeenIntroToday(a), true)
assert.equal(daily.hasSeenIntroToday(b), false)
console.log('Daily intro: reload, local midnight and blocked-storage fallback passed.')

let perms = ['authenticity:manage', 'inbox:send', 'orders:read']
let identity = { status: 'signedIn', firebaseUser: { uid: 'staff' }, me: { uid: 'staff' }, isStaff: true, can: p => perms.includes(p) }
const useAuth = () => identity
let fail = false
const fixture = [
  { id: 'QR1', title: 'Coat', ownerUid: 'buyer', status: 'unclaimed' },
  { id: 'QR2', title: 'Unused', ownerUid: null, status: 'unclaimed' },
  { id: 'QR3', title: 'Claimed', ownerUid: 'other', status: 'claimed' },
]
const summary = () => ({ isError: fail, data: { data: { confirmed: 5, unconfirmed: 120, regions: [] } } })
const codes = () => ({ data: { pages: [{ data: fixture }] }, hasNextPage: true })
const registry = load('src/components/map/PieceRegistry.tsx', {
  react: { useState }, 'react-router-dom': { Link: 'Link', useSearchParams: () => [new URLSearchParams()] },
  '../../api/pieceMap': { useAssignPiece: () => ({}), usePieceCodes: codes, usePieceSummary: summary }, '../../auth/useAuth': { useAuth },
  '../icons': { IconMail: 'Mail', IconRefresh: 'Refresh', IconLink: 'LinkIcon' }, './OrderWorldMap': defaultStub,
  '../ui/ErrorMessage': defaultStub, '../ui/Loading': { default: 'Loading', PendingLabel: 'PendingLabel' }, '../../lib/orderMap': { countryMarkers: x => x },
}).default
let tree = registry({ uid: 'staff', world: true })
let links = nodes(tree).filter(x => x.type === 'Link')
assert.equal(links.length, 1)
assert.equal(links[0].props.to, '/admin/messages')
assert.deepEqual(links[0].props.state, { pieceReminder: { userId: 'buyer', title: 'Coat', code: 'QR1' }, fromPieceMap: 'world' })
assert(text(tree).includes('120'))
assert(text(tree).includes('Unclaimed pieces / QR codes'))
assert.equal(nodes(registry({ uid: 'staff' })).find(x => x.type === 'Link').props.state.fromPieceMap, 'admin')
perms = ['authenticity:manage']
assert.equal(nodes(registry({ uid: 'staff', world: true })).filter(x => x.type === 'Link').length, 0)
fail = true
assert.equal(nodes(registry({ uid: 'staff', world: true })).filter(x => x.type === 'Link').length, 0)
assert(!text(registry({ uid: 'staff' })).includes('120'))
fail = false
let view = ''
const World = load('src/pages/WorldPage.tsx', {
  'react-router-dom': { Link: 'Link', useSearchParams: () => [new URLSearchParams(view)] },
  '../api/orderMap': {}, '../auth/useAuth': { useAuth }, '../components/map/YarnGlobe': defaultStub, '../components/ui/Loading': { SkeletonBlock: 'SkeletonBlock' },
  '../hooks/usePageTitle': { usePageTitle() {} }, '../lib/orderMap': {},
}).default
identity = { ...identity, isStaff: true, me: { uid: 'staff' } }; perms = ['authenticity:manage','orders:read']
assert.equal(World().type.name, 'PublicWorld')
assert.equal(World().props.registry,true)
assert.equal(World().props.staff,true)
view='view=staff'; assert.equal(World().type.name,'StaffWorld')
identity = { ...identity, isStaff: false }; assert.equal(World().type.name,'PublicWorld'); assert.equal(World().props.registry,false)
identity = { ...identity, isStaff: true, me: { uid: 'different' } }; assert.equal(World().type.name,'PublicWorld')
identity = { ...identity, me: { uid: 'staff' } }; perms = ['inbox:send']; assert.equal(World().type.name,'PublicWorld')
console.log('World registry and explicit private globe: identity, permission and route gating passed.')

// Exercise the real composer submit handler with the map link state.
let payload
const state = links[0].props.state
const ComposerPage = load('src/pages/admin/AdminMessagesPage.tsx', {
  '../../components/ui/AtelierSelect': { default: 'AtelierSelect' },
  react: { useState }, 'react-router-dom': { Link: 'Link', useLocation: () => ({ state, key: 'key' }) },
  '../../api/inbox': { useSendMessage: () => ({ mutateAsync: async value => { payload = value } }) },
  '../../components/ui/Loading': { PendingLabel: 'PendingLabel' }, '../../components/ui/ErrorMessage': defaultStub, '../../components/ui/Field': defaultStub, '../../hooks/usePageTitle': { usePageTitle() {} },
}).default
async function main() {
  const component = ComposerPage()
  tree = component.type(component.props)
  assert(nodes(tree).some(x => x.type === 'input' && x.props.value === 'buyer' && x.props.readOnly))
  assert(nodes(tree).some(x => x.type === 'Link' && x.props.to === '/world'))
  await nodes(tree).find(x => x.type === 'form').props.onSubmit({ preventDefault() {} })
  assert.equal(payload.userId, 'buyer')
  assert.equal(payload.pieceCodeId, 'QR1')
  assert.equal(payload.mirrorToEmail, true)
  console.log('Existing message composer: prefill, locked recipient, return link and send payload passed.')

  // Exercise playback button with a mock media element and browser play rejection.
  let calls = 0, pauses = 0, reject = false, playing = false, error = ''
  const media = { play: async () => { calls++; if (reject) throw new Error('Blocked') }, pause: () => { pauses++ } }
  let cursor = 0
  const Video = load('src/components/ui/HeroBackgroundVideo.tsx', { react: {
    useRef: () => ({ current: media }), useState: () => cursor++ === 0 ? [playing, value => { playing = value }] : [error, value => { error = value }],
  }, './SkeletonVideo': { default: 'Video' } }).default
  const render = autoPlay => { cursor = 0; return nodes(Video({ src: 'film.mp4', autoPlay, showControl: true, style: {} })) }
  let elements = render(false)
  let video = elements.find(x => x.type === 'Video')
  assert.equal(video.props.autoPlay, false); assert(video.props.muted && video.props.loop && video.props.playsInline)
  elements.find(x => x.type === 'button').props.onClick()
  await Promise.resolve()
  assert.equal(calls, 1)
  video.props.onPlaying()
  elements = render(true)
  assert.equal(elements.find(x => x.type === 'button').props['aria-label'], 'Pause background video')
  elements.find(x => x.type === 'button').props.onClick()
  assert.equal(pauses, 1)
  video.props.onPause(); reject = true
  render(true).find(x => x.type === 'button').props.onClick()
  await Promise.resolve()
  assert(error.includes('retry'))
  assert(render(true).some(x => x.props.role === 'status'))
  console.log('Video: manual start, pause, autoplay setting and rejected-play recovery passed.')
}
main().catch(error => { console.error(error); process.exitCode = 1 })
