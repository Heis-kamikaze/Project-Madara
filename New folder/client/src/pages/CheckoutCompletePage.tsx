import { notify } from '../lib/toast'
import { useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { usePageMotion } from '../lib/usePageMotion'
import { Link, useSearchParams } from 'react-router-dom'
import { useVerifyPayment } from '../api/orders'
import ErrorMessage from '../components/ui/ErrorMessage'
import Loading from '../components/ui/Loading'
import { canRetryPayment } from '../lib/paymentState'
import { usePageTitle } from '../hooks/usePageTitle'

const wrap = 'mx-auto max-w-md pt-8 text-center lg:pt-16'

/** Paystack sends the customer back here with ?reference=… — confirm it with the API. */
export default function CheckoutCompletePage() {
  usePageTitle('Payment')
  const [params] = useSearchParams()
  const reference = params.get('reference') || params.get('trxref')
  const verify = useVerifyPayment(reference)
  const queryClient = useQueryClient()
  useEffect(() => {
    if (verify.data) {
      void queryClient.invalidateQueries({ queryKey: ['orders'] })
      void queryClient.invalidateQueries({ queryKey: ['order-map'] })
      void queryClient.invalidateQueries({ queryKey: ['order-map-private'] })
    }
    if (verify.data?.paid) {
      notify('success', 'Payment received', undefined, `payment:${reference}`)
    } else if (verify.data && reference && !verify.error) {
      notify('info', verify.data.status === 'needs_attention' ? 'Order under review' : 'Payment status updated', 'Check your order for the latest status.', `payment:${reference}:pending`)
    }
  }, [verify.data, verify.error, queryClient, reference])

  const motionRoot = usePageMotion({ revealKey: !verify.isLoading && !verify.error && !!verify.data?.paid && !!reference ? reference : false })

  if (!reference) {
    return (
      <section className={wrap}>
        <h1 data-anim="content" className="font-serif text-[24px]">Payment</h1>
        <p className="mt-3 text-[12.5px] leading-relaxed text-ink-soft">We could not find a payment reference. If you were charged, check your orders or contact us.</p>
        <Link to="/account/orders" className="btn btn-outline btn-sm mt-6">My orders</Link>
      </section>
    )
  }
  if (verify.isLoading) return <Loading variant="notice" label="Confirming your payment…" />
  if (verify.error) {
    return (
      <section className={wrap}>
        <h1 data-anim="content" className="font-serif text-[24px]">We could not confirm your payment</h1>
        <ErrorMessage error={verify.error} />
        <button type="button" className="btn btn-sm mt-4" disabled={verify.isFetching} onClick={() => void verify.refetch()}>Check again</button>
        <p className="mt-3 text-[12.5px] leading-relaxed text-ink-soft">If you were charged, do not pay again. Check the payment status again or contact support.</p>
        <Link to="/account/orders" className="btn btn-outline btn-sm mt-6">My orders</Link>
      </section>
    )
  }

  const result = verify.data
  if (result?.paid) {
    return (
      <section ref={motionRoot} className={wrap}>
        <p className="eyebrow">Thank you</p>
        <h1 data-anim="reveal" className="mt-2 font-serif text-[26px]">Payment received</h1>
        <p className="mt-3 text-[12.5px] leading-relaxed text-ink-soft">Order {result.orderNumber} is confirmed. We will update you in your inbox as it moves along.</p>
        <Link to={`/account/orders/${result.orderId}`} className="btn mt-6">View order</Link>
      </section>
    )
  }
  if (result?.status === 'needs_attention' && result.paymentStatus === 'paid') {
    return (
      <section className={wrap}>
        <h1 data-anim="content" className="font-serif text-[24px]">We are reviewing your order</h1>
        <p className="mt-3 text-[12.5px] leading-relaxed text-ink-soft">We received your payment for order {result.orderNumber} but need to check something. Our team will contact you shortly.</p>
        <Link to={`/account/orders/${result.orderId}`} className="btn btn-outline btn-sm mt-6">View order</Link>
      </section>
    )
  }
  const failed = result?.paymentStatus === 'unpaid' && canRetryPayment(result.providerStatus)
  const review = result?.providerStatus === 'reversed' || result?.paymentStatus === 'refunded' || result?.providerStatus === 'success' || result?.paymentStatus === 'paid'
  return (
    <section className={wrap}>
      <h1 data-anim="content" className="font-serif text-[24px]">{failed ? 'Payment not completed' : review ? 'Check your order status' : 'Payment not yet confirmed'}</h1>
      <p className="mt-3 text-[12.5px] leading-relaxed text-ink-soft">{failed ? 'Your payment was not completed. If the order is still awaiting payment, you can retry from its details.' : review ? 'This payment needs reconciliation or the order has already changed. Do not pay again; view your order or contact support.' : 'Paystack has not confirmed this payment yet. Do not start another payment while it is processing.'}</p>
      {!failed && !review ? <button type="button" className="btn mt-6" disabled={verify.isFetching} onClick={() => void verify.refetch()}>{verify.isFetching ? 'Checking…' : 'Check payment status'}</button> : null}
      <Link to={result ? `/account/orders/${result.orderId}` : '/account/orders'} className="btn btn-outline mt-6">Back to {result ? 'the order' : 'My orders'}</Link>
    </section>
  )
}
