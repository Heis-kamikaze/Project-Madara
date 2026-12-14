# ARADAM final flow update

## Deploy together

Use the updated client and server source. Restore your existing local environment files and hosting secrets (they are intentionally not included). Deploy the server first because the client sends an optional `requestId` in the order-create request. Install dependencies with `npm ci` using a Node version supported by the locked dependencies, then run `npm run build` in each project. The supplied server ZIP is source-only; rebuild `dist` before deploying (including Vercel, which uses `dist/index.js`). Do not reuse the old compiled output.

In the backend environment, set `APP_BASE_URL` to your deployed client origin and `PAYMENT_CALLBACK_URL` to `<client-origin>/checkout/complete` (or leave the latter unset to use the corrected default). The old `/account/orders?reference=...` return path is redirected by the updated client. In the Paystack dashboard for the matching test/live mode, set the webhook to `<api-origin>/api/v1/payments/webhook` (adjust if `API_PREFIX` differs). Keep the Paystack secret key on the server only. Deploy the updated Firestore composite index with the existing Firebase project selected: `npm run indexes:deploy`; review index changes and allow the index to become ready before checking status-filtered orders. Do not deploy to an unintended Firebase project.

## Order flow

1. Checkout creates a pending_payment / unpaid order at POST /orders. The cart clears only after creation succeeds; the client opens My orders. A retry of the same form submission uses the same request ID while the form remains mounted. The server scopes its order ID to the authenticated customer and request ID and checks the submitted payload fingerprint.
2. Open the order and select Pay now. The backend calculates the Paystack amount from the saved order in kobo, checks ownership, and reserves a reference atomically before contacting Paystack. In-progress attempts reuse the saved checkout URL when available; failed or abandoned attempts may start a new one. Pending/unknown/reversed states are not treated as failed payments. Existing legacy attempts without a stored URL may require completion of the original checkout or support if Paystack reports them in progress. Unfinished initialization without a delivered checkout URL can be retried after the short recovery window.
3. Paystack sends the user to the callback page. The client calls the authenticated verify endpoint; the API checks the transaction reference, amount, currency and status. A signed charge.success webhook can update the order without a browser callback. Order status and relevant query caches refresh after verification. The order details can also check payment status on reopening. Confirmed orders do not show Pay now. Amount/stock conflicts go to needs_attention; successful additional references are flagged on the admin order for reconciliation, not automatically refunded. Historical references recorded before this update and overwritten by the previous server cannot be recovered automatically; reconcile these in Paystack if needed.
4. Uncertain active payments cannot be cancelled by the customer or automatically cancelled as stale until their status is checked and failed/abandoned; late success on a cancelled order is flagged for review. Reversals/refunds and duplicate successful charges require manual reconciliation; no automatic refunds are issued.

## Admin support

Select a support ticket to open a native modal bottom sheet at 72% of the dynamic viewport height. Drag the top handle up to expand to full screen or down to dismiss. Expand/Minimize and Close buttons, Escape, and backdrop clicks are alternative controls. The message history scrolls independently and the reply box remains at the bottom. Staff with support:read may view conversations; support:reply is required for replies or status changes. Resolved chats are read-only until reopened. The radial menu remains white-swan-only and the other swan placements are unchanged.

## Verification performed

- Client: 6 test files passed, including flow wiring and pure gesture/payment-state tests.
- Server: 5 test files passed, including real service logic tested using mocked Firestore and mocked Paystack, and the restored Firestore index manifest. Existing order map test ran using the preinstalled Node typings.
- 247 TypeScript/TSX source files parsed with no syntax diagnostics.
- Full npm install/build and real browser end-to-end testing were not completed: required packages were unavailable in the local npm cache. The client and server are not deployed and no live payment or Firestore operation was performed.

## Staging acceptance checklist

- Create an order with valid test stock/address; confirm no redirect to Paystack, one new order in My orders, and an empty cart. Retry an identical submission after simulated network failure and confirm it does not duplicate within that checkout session.
- Open the order and Pay now; complete a Paystack TEST-mode payment. Verify callback, order status, amount, stock deduction, and inbox. Repeat verification and replay the signed test webhook; no extra stock deduction.
- Test a failed/abandoned checkout, a pending transfer, a provider/network failure, and closing the browser before webhook delivery. Confirm no premature paid status and no new charge while an existing attempt remains uncertain. Test wrong account access and wrong amount in a non-production environment.
- Check order list filters and the admin order page for correct statuses, including needs_attention.
- In admin Support, test phone and desktop: open ticket, swipe handle up/down, scroll messages, send reply, resolve/reopen, Escape/backdrop close, read-only staff, keyboard focus restoration, and light/dark themes.
