const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { execFileSync } = require('node:child_process')
let ts; try { ts = require('typescript') } catch { ts = require(path.join(execFileSync('npm',['root','-g'],{encoding:'utf8'}).trim(),'typescript')) }
function source(file){return fs.readFileSync(path.join(__dirname,'../src',file),'utf8')}
function load(file){const out=ts.transpileModule(source(file),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText;const module={exports:{}};new Function('module','exports',out)(module,module.exports);return module.exports}
const {canRetryPayment}=load('lib/paymentState.ts')
assert(canRetryPayment('failed'));assert(canRetryPayment('abandoned'));for(const status of ['success','pending','processing','ongoing','queued','reversed',null,undefined])assert(!canRetryPayment(status))
const {chatSheetGesture}=load('components/support/chatSheetGesture.ts')
assert.equal(chatSheetGesture(100,500),'close');assert.equal(chatSheetGesture(-90,500),'expand');assert.equal(chatSheetGesture(-45,100),'expand');assert.equal(chatSheetGesture(45,100),'close');assert.equal(chatSheetGesture(10,80),'snap');assert.equal(chatSheetGesture(45,500),'snap')
const checkout=source('pages/CheckoutPage.tsx');assert(!checkout.includes('startPayment'));assert(checkout.includes("navigate('/account/orders'"));assert(checkout.includes('requestId: attempt.current.id'));assert(checkout.indexOf('await createOrder.mutateAsync')<checkout.indexOf('clear()'))
assert(source('pages/OrderPage.tsx').includes('await startPayment(order.id)'));assert(source('pages/OrdersPage.tsx').includes('/checkout/complete?reference='));assert(source('pages/CheckoutCompletePage.tsx').includes("queryKey: ['orders']"));assert(source('pages/CheckoutCompletePage.tsx').includes('Payment not yet confirmed'))
const admin=source('pages/admin/AdminSupportPage.tsx');assert(admin.includes('<AdminChatSheet'));assert(admin.includes('readOnly={!canReply'));const sheet=source('components/support/AdminChatSheet.tsx');assert(sheet.includes('dialog.showModal()'));assert(sheet.includes('createPortal('));assert(sheet.includes('onPointerCancel'));assert(sheet.includes('onCancel'));assert(source('components/support/AdminChatSheet.css').includes('height: 100dvh'))
console.log('Client flow wiring and pure payment/gesture tests passed (not a browser integration test).')
