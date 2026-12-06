/** Only a verified success may confirm an order. Unknown states remain uncertain. */
export function canRetryPayment(status: string | null | undefined): boolean {
  return status === 'failed' || status === 'abandoned'
}
