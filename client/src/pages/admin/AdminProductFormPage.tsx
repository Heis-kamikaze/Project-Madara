import { useAuth } from '../../auth/useAuth'
import { DeleteAction } from '../../components/ui/AdminRecord'
import '../../styles/admin-actions.css'
import AtelierDate from '../../components/ui/AtelierDate'
import AtelierSelect from '../../components/ui/AtelierSelect'
import { IconLeft } from '../../components/icons'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useCollections } from '../../api/collections'
import { uploadMedia } from '../../api/media'
import { useCreateProduct, useDeleteProduct, useProduct, useUpdateProduct, type ProductInput } from '../../api/products'
import ErrorMessage from '../../components/ui/ErrorMessage'
import Field from '../../components/ui/Field'
import ImageUploader from '../../components/ui/ImageUploader'
import Loading, { PendingLabel } from '../../components/ui/Loading'
import { usePageTitle } from '../../hooks/usePageTitle'
import { fromLocalInput, toLocalInput } from '../../lib/format'
import type { Product } from '../../types/api'

function ProductForm({ initial }: { initial: Product | null }) {
  const navigate = useNavigate()
  const collections = useCollections({ status: 'all' })
  const create = useCreateProduct()
  const remove = useDeleteProduct()
  const { me } = useAuth()
  const canDelete = me?.role === 'owner' || me?.role === 'admin'
  const update = useUpdateProduct()
  const [collectionId, setCollectionId] = useState(initial?.collectionId ?? '')
  const [title, setTitle] = useState(initial?.title ?? '')
  const [slug, setSlug] = useState(initial?.slug ?? '')
  const [story, setStory] = useState(initial?.story ?? '')
  const [price, setPrice] = useState(initial ? String(initial.priceNgn) : '')
  const [colorName, setColorName] = useState(initial?.colorName ?? '')
  const [colorHex, setColorHex] = useState(initial?.colorHex ?? '')
  const [sizes, setSizes] = useState(initial?.sizes.join(', ') ?? '')
  const [images, setImages] = useState<string[]>(initial?.imageUrls ?? [])
  const [stock, setStock] = useState(initial ? String(initial.stock) : '1')
  const [status, setStatus] = useState<ProductInput['status']>(initial ? (initial.status === 'sold_out' ? 'active' : initial.status) : 'draft')
  const [releaseAt, setReleaseAt] = useState(toLocalInput(initial?.releaseAt))

  async function onSubmit(e: FormEvent) {
    try {
      e.preventDefault()
      const body: ProductInput = {
        collectionId: collectionId || null,
        title: title.trim(),
        slug: slug.trim() || undefined,
        story: story.trim(),
        priceNgn: Math.round(Number(price)),
        colorName: colorName.trim(),
        colorHex: colorHex.trim() || null,
        sizes: sizes
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        imageUrls: images,
        stock: Math.round(Number(stock)),
        status,
        releaseAt: fromLocalInput(releaseAt),
      }
      if (initial) await update.mutateAsync({ id: initial.id, patch: body })
      else await create.mutateAsync(body)
      navigate('/admin/pieces')
    } catch {
      // The mutation cache reports the failure; keep the form intact.
      return
    }
  }

  return (
    <div>
      <p>
        <Link to="/admin/pieces"><span className="inline-flex items-center gap-1"><IconLeft /> Pieces</span></Link>
      </p>
      <h1 data-anim="content">{initial ? `Edit “${initial.title}”` : 'New piece'}</h1>
      <p>Pieces in a collection have a fixed colour and design. Customers cannot change them when ordering.</p>
      <form data-anim="content" onSubmit={onSubmit}>
        <Field label="Collection" hint="Leave empty for a standalone piece">
          <AtelierSelect disabled={collections.isLoading} value={collectionId} onValueChange={(value) => setCollectionId(value)}>
            <option value="">No collection</option>
            {collections.data?.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title} ({c.status})
              </option>
            ))}
          </AtelierSelect>
        </Field>
        {collections.isLoading ? <Loading variant="inline" label="Loading collections" /> : null}
        <ErrorMessage error={collections.error} />
        <Field label="Title">
          <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} required />
        </Field>
        <Field label="URL name (optional)">
          <input value={slug} onChange={(e) => setSlug(e.target.value)} maxLength={80} pattern="[a-z0-9\-]+" />
        </Field>
        <Field label="Story">
          <textarea value={story} onChange={(e) => setStory(e.target.value)} maxLength={10000} rows={5} />
        </Field>
        <Field label="Price (₦)">
          <input type="number" min={0} step={1} value={price} onChange={(e) => setPrice(e.target.value)} required />
        </Field>
        <Field label="Colour name">
          <input value={colorName} onChange={(e) => setColorName(e.target.value)} maxLength={40} required />
        </Field>
        <Field label="Colour hex (optional)" hint="e.g. #1a1a1a">
          <input value={colorHex} onChange={(e) => setColorHex(e.target.value)} pattern="#[0-9a-fA-F]{6}" placeholder="#000000" />
        </Field>
        <Field label="Sizes (optional)" hint="Comma separated, e.g. S, M, L. Leave empty if the piece has no sizes.">
          <input value={sizes} onChange={(e) => setSizes(e.target.value)} />
        </Field>
        <ImageUploader label="Photos" value={images} onChange={setImages} upload={(f) => uploadMedia('products', f)} max={12} />
        <Field label="Stock">
          <input type="number" min={0} step={1} value={stock} onChange={(e) => setStock(e.target.value)} required />
        </Field>
        <Field label="Status" hint="Choose Active to restore an archived piece. Stock 0 shows as sold out automatically. Reopen its collection first if necessary.">
          <AtelierSelect value={status} onValueChange={(value) => setStatus(value as ProductInput['status'])}>
            {(!initial || initial.status === 'draft') && <option value="draft">Draft (hidden)</option>}
            <option value="active">Active</option>
            <option value="archived">Archived</option>
          </AtelierSelect>
        </Field>
        <Field label="Release date (optional)">
          <AtelierDate value={releaseAt} onValueChange={setReleaseAt} withTime />
        </Field>
        <button type="submit" disabled={remove.isPending || create.isPending || update.isPending}>
          {create.isPending || update.isPending ? <PendingLabel label="Saving…">Save</PendingLabel> : 'Save'}
        </button>
      </form>
      {initial && canDelete && <div className="mt-5 border-t border-line pt-4"><DeleteAction name={initial.title} pending={remove.isPending || create.isPending || update.isPending} detail="Moves this record to Recently deleted. Existing records and media are retained. Active reservations, authenticity codes or linked pieces may prevent deletion." onDelete={() => void remove.mutateAsync(initial.id).then(() => navigate('/admin/pieces', { replace: true })).catch(() => undefined)} /></div>}
      <ErrorMessage error={remove.error ?? create.error ?? update.error} />
    </div>
  )
}

export default function AdminProductFormPage() {
  const { id } = useParams()
  const existing = useProduct(id)
  usePageTitle(id ? 'Edit piece · Admin' : 'New piece · Admin')

  if (id && existing.isLoading) return <div><h1>Edit piece</h1><Loading variant="admin-product-form" /></div>
  if (id && (existing.error || !existing.data)) return <ErrorMessage error={existing.error ?? new Error('Piece not found')} />
  return <ProductForm key={id ?? 'new'} initial={existing.data ?? null} />
}
