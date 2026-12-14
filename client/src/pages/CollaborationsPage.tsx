import { usePageTitle } from '../hooks/usePageTitle'

/**
 * Placeholder: the design has a Collaborations grid, but the API has no collaborations module yet.
 * When one exists, add src/api/collaborations.ts and render a grid like PiecesPage here.
 */
export default function CollaborationsPage() {
  usePageTitle('Collaborations')
  return (
    <section className="atelier-catalog pt-2 lg:pt-6">
      <div className="atelier-masthead"><p className="eyebrow">The house</p><h1>Collaborations</h1></div>
      <p data-anim="content" className="tag">Price</p>
      <p className="mt-2 max-w-md text-[12px] leading-relaxed text-ink-faint lg:text-[14px]">Limited-run pieces with guest designers &amp; partner ateliers.</p>
      <p data-anim="content" className="mt-10 font-serif text-[15px] italic text-ink-soft">The first collaborations arrive soon.</p>
    </section>
  )
}
