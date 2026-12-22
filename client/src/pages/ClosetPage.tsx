import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useCloset } from '../api/closet'
import ErrorMessage from '../components/ui/ErrorMessage'
import Loading from '../components/ui/Loading'
import Media from '../components/ui/Media'
import StatusBadge from '../components/ui/StatusBadge'
import { usePageTitle } from '../hooks/usePageTitle'
import { formatDate } from '../lib/format'

const filters = [['all','All pieces'],['favorites','Favourites'],['verified','Authenticated']] as const
export default function ClosetPage() {
  usePageTitle('Closet')
  const navigate = useNavigate()
  const { data: items, isLoading, error, refetch } = useCloset()
  const [filter, setFilter] = useState<(typeof filters)[number][0]>('all')
  const [code, setCode] = useState('')
  const verified = items?.filter(i=>i.authenticated).length ?? 0
  const favorites = items?.filter(i=>i.isFavorite).length ?? 0
  const visible = items?.filter(i=>filter==='all' || (filter==='favorites' ? i.isFavorite : i.authenticated)) ?? []
  function onCode(e: FormEvent) { e.preventDefault(); const value=code.trim().toUpperCase(); if(value) navigate(`/verify/${encodeURIComponent(value)}`) }
  if (isLoading) return <Loading variant="closet" />
  return <section className="closet-v6">
    <header className="closet-masthead" data-anim="content"><div><p className="eyebrow">Private collection</p><h1>My closet</h1><p>A personal archive of the pieces you have made your own.</p></div>{items && <dl className="closet-metrics"><div><dt>Pieces</dt><dd>{items.length}</dd></div><div><dt>Verified</dt><dd>{verified}</dd></div><div><dt>Favourites</dt><dd>{favorites}</dd></div></dl>}</header>
    <ErrorMessage error={error}/>{error && <button className="btn btn-outline" onClick={()=>void refetch()}>Retry loading closet</button>}
    {items && <><div className="closet-toolbar"><div role="group" aria-label="Filter closet" className="closet-filters">{filters.map(([key,label])=><button type="button" key={key} aria-pressed={filter===key} onClick={()=>setFilter(key)}>{label}</button>)}</div><p aria-live="polite">{visible.length} {visible.length===1?'piece':'pieces'}</p></div>
      {visible.length ? <ul key={filter} className="closet-grid" data-anim="content-list">{visible.map(item=><li key={item.id} className="closet-card"><Link to={`/closet/${encodeURIComponent(item.id)}`} className="closet-card-link"><div className="closet-card-image"><Media src={item.imageUrls[0]} seed={item.id} alt={item.title} className="aspect-[4/5] w-full"/>{item.isFavorite && <span className="closet-favorite" aria-label="Favourite">♥</span>}</div><div className="closet-card-copy"><div className="closet-card-meta"><span>{item.source==='custom'?'Bespoke':'Collection piece'}</span>{item.authenticated && <span className="closet-verified">✓ Verified</span>}</div><h2>{item.title}</h2><div className="closet-card-bottom"><StatusBadge status={item.status}/><span className="closet-open">View piece <span aria-hidden="true">↗</span></span></div><p className="closet-date">Added {formatDate(item.addedAt)}</p></div></Link></li>)}</ul> : <div className="closet-empty"><p className="eyebrow">{items.length?'Your selection':'Your private collection'}</p><h2>{items.length?'No pieces in this view':'Every collection begins with a piece.'}</h2><p>{items.length?'Choose another filter to explore your closet.':'Authenticate a piece from your packaging or explore the house collections.'}</p>{items.length?<button type="button" className="btn btn-outline" onClick={()=>setFilter('all')}>View all pieces</button>:<Link to="/collections" className="btn btn-outline">Explore collections</Link>}</div>}
    </>}
    <aside className="closet-auth"><div><p className="eyebrow">Certificate of authenticity</p><h2>Make it yours.</h2><p>Enter the code from your packaging to verify a piece and add it to your private collection.</p></div><form onSubmit={onCode}><label htmlFor="closet-code">Authenticity code</label><input id="closet-code" value={code} onChange={e=>setCode(e.target.value)} autoCapitalize="characters" autoComplete="off" spellCheck={false} placeholder="ARD-XXXX-XXXX-XXXX" required/><button type="submit" disabled={!code.trim()} className="btn">Authenticate a piece <span aria-hidden="true">↗</span></button></form></aside>
  </section>
}
