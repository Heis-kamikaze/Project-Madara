import { AdminRecord, DeleteAction } from '../../components/ui/AdminRecord'
import Media from '../../components/ui/Media'
import AtelierSelect from '../../components/ui/AtelierSelect'
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useCreatePost, useDeletePost, useHidePost, useUnhidePost, useModerationPosts, usePosts } from '../../api/community'
import { uploadMedia } from '../../api/media'
import { useAuth } from '../../auth/useAuth'
import ErrorMessage from '../../components/ui/ErrorMessage'
import Field from '../../components/ui/Field'
import ImageUploader from '../../components/ui/ImageUploader'
import LoadMore from '../../components/ui/LoadMore'
import Loading, { PendingLabel } from '../../components/ui/Loading'
import { usePageTitle } from '../../hooks/usePageTitle'
import { formatDate, humanize } from '../../lib/format'

/** Publish news and campaign updates; hide or delete posts that break the house rules. */
export default function AdminCommunityPage() {
  usePageTitle('Community · Admin')
  const { can, me, firebaseUser } = useAuth()
  const create = useCreatePost()
  const [view, setView] = useState<'published' | 'hidden'>('published')
  const moderate = can('community:moderate')
  const publicPosts = usePosts()
  const moderationPosts = useModerationPosts(view, moderate && me?.uid === firebaseUser?.uid ? me?.uid : undefined)
  const posts = moderate ? moderationPosts : publicPosts
  const hide = useHidePost()
  const unhide = useUnhidePost()
  const remove = useDeletePost()
  const [type, setType] = useState<'news' | 'campaign'>('news')
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [cover, setCover] = useState<string[]>([])
  const busy = hide.isPending || unhide.isPending || remove.isPending

  async function onSubmit(e: FormEvent) {
    try {
      e.preventDefault()
      await create.mutateAsync({ type, title: title.trim(), body: body.trim(), coverImageUrl: cover[0] ?? null })
      setTitle('')
      setBody('')
      setCover([])
    } catch {
      // The mutation cache reports the failure; keep the form intact.
      return
    }
  }

  return (
    <div>
      <h1 data-anim="content">Community</h1>
      <form data-anim="content" onSubmit={onSubmit}>
        <h2 data-anim="content">Publish an update</h2>
        <Field label="Type">
          <AtelierSelect value={type} onValueChange={(value) => setType(value as typeof type)}>
            <option value="news">News</option>
            <option value="campaign">Campaign</option>
          </AtelierSelect>
        </Field>
        <Field label="Title">
          <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={160} required />
        </Field>
        <Field label="Text">
          <textarea value={body} onChange={(e) => setBody(e.target.value)} maxLength={10000} rows={8} required />
        </Field>
        <ImageUploader label="Cover image (optional)" value={cover} onChange={(urls) => setCover(urls.slice(-1))} upload={(f) => uploadMedia('community', f)} max={1} />
        <button type="submit" disabled={create.isPending}>
          {create.isPending ? <PendingLabel label="Publishing…">Publish</PendingLabel> : 'Publish'}
        </button>
        <ErrorMessage error={create.error} />
      </form>

      <h2 data-anim="content">Manage posts</h2>
      {moderate && <div className="admin-filter-tabs" role="group" aria-label="Post visibility"><button type="button" aria-pressed={view==='published'} onClick={()=>setView('published')}>Published</button><button type="button" aria-pressed={view==='hidden'} onClick={()=>setView('hidden')}>Hidden</button></div>}
      {posts.isLoading ? <Loading variant="admin-media" /> : null}
      <ErrorMessage error={posts.error ?? hide.error ?? unhide.error ?? remove.error} />
      <ul data-anim="content-list">
        {posts.items.map(p=><AdminRecord key={p.id} title={<Link to={`/community/${p.id}`}>{p.title}</Link>} meta={`${humanize(p.type)} · ${p.authorName} · ${formatDate(p.publishedAt)}`} media={<Media src={p.coverImageUrl} seed={p.id} className="aspect-square w-full"/>} actions={moderate && <><button type="button" disabled={busy} onClick={()=>p.status==='hidden'?unhide.mutate(p.id):hide.mutate(p.id)}>{p.status==='hidden'?'Restore':'Hide'}</button><DeleteAction name={p.title} pending={busy} onDelete={()=>remove.mutate(p.id)} detail="This removes the post and its comments. This cannot be undone."/></>}/>)}
      </ul>
      {!posts.isLoading && !posts.error && posts.items.length===0 && <p className="admin-empty">No {moderate?view:'published'} posts.</p>}
      <LoadMore hasNextPage={!!posts.hasNextPage} isFetchingNextPage={posts.isFetchingNextPage} onClick={() => void posts.fetchNextPage()} />
    </div>
  )
}
