import { ArrowLeft, Bookmark, BookOpen, ChevronLeft, ChevronRight, Download, ListChecks, NotebookPen, Search, Trash2, ZoomIn, ZoomOut } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import { Link, useNavigate, useParams } from 'react-router-dom'
import ProductCard, { Cover } from '../../components/ProductCard'
import { LinkButton, LoadError, PageTitle, Skeletons } from '../../components/study/bits'
import { openPdf, PdfPage } from '../../components/study/PdfPages'
import Button from '../../components/ui/Button'
import EmptyState from '../../components/ui/EmptyState'
import FullPageSpinner from '../../components/ui/FullPageSpinner'
import { Textarea } from '../../components/ui/Input'
import { PRODUCT_TYPES } from '../../config/site'
import useLoad from '../../hooks/useLoad'
import usePageMeta from '../../hooks/usePageMeta'
import { apiErrorMessage } from '../../services/api'
import { saveBlob, studyApi } from '../../services/studyService'
import { formatDate } from '../../utils/format'

export function LibraryPage() {
  usePageMeta('Library')
  const { data, error, reload } = useLoad(() => studyApi.get('/library'), [])
  const [busy, setBusy] = useState(null)
  const download = async (p) => {
    setBusy(p.id)
    try {
      const blob = await studyApi.blob(`/library/${p.id}/file`)
      saveBlob(blob, `${p.slug}.${{ 'application/pdf': 'pdf', 'application/zip': 'zip', 'application/epub+zip': 'epub', 'audio/mpeg': 'mp3', 'audio/mp4': 'm4a', 'video/mp4': 'mp4' }[blob.type] ?? 'bin'}`)
    } catch (e) {
      toast.error(apiErrorMessage(e))
    } finally {
      setBusy(null)
    }
  }
  if (error) return <LoadError message={error} onRetry={reload} />
  return (
    <div className="mx-auto max-w-6xl">
      <PageTitle title="Library" action={<LinkButton to="/products" variant="secondary">Find more material</LinkButton>} />
      {!data ? <Skeletons /> : data.length === 0 ? <EmptyState icon={BookOpen} title="Your library is empty" message="Material appears here as soon as you get it, including free resources." action={<LinkButton to="/products?free=1">See free resources</LinkButton>} /> : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {data.map((p) => (
            <article key={p.id} className="flex flex-col overflow-hidden rounded-[14px] border border-slate-200 bg-white">
              <Cover product={p} className="h-24 w-full" />
              <div className="flex flex-1 flex-col gap-1 p-4">
                <h2 className="text-lg font-bold text-slate-900">{p.name}</h2>
                <p className="text-slate-500">{PRODUCT_TYPES[p.type]}{p.expires_at ? ` · until ${formatDate(p.expires_at)}` : ''}</p>
                {p.total_pages > 0 && <p className="text-slate-500">Page {p.page} of {p.total_pages}</p>}
                <div className="mt-auto flex flex-wrap gap-2 pt-3">
                  {p.has_file && <LinkButton to={`/dashboard/library/${p.id}`} className="px-4! py-2!">{p.page > 1 ? 'Continue' : 'Open'}</LinkButton>}
                  {p.has_file && p.downloadable && <Button variant="secondary" loading={busy === p.id} onClick={() => download(p)}><Download className="h-4 w-4" /> Download</Button>}
                  {p.type === 'test_series' && <LinkButton to={`/products/${p.slug}`} className="px-4! py-2!"><ListChecks className="h-4 w-4" /> See tests</LinkButton>}
                  {p.type === 'bundle' && <LinkButton to={`/products/${p.slug}`} variant="secondary" className="px-4! py-2!">What is inside</LinkButton>}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  )
}

export function WishlistPage() {
  const { data, error, reload } = useLoad(() => studyApi.get('/wishlist'), [])
  if (error) return <LoadError message={error} onRetry={reload} />
  return (
    <div className="mx-auto max-w-6xl">
      <PageTitle title="Wishlist" />
      {!data ? <Skeletons /> : data.length === 0 ? <EmptyState title="Nothing saved yet" message="Tap the heart on any material to keep it here." action={<LinkButton to="/products">Browse material</LinkButton>} /> : <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{data.map((p) => <ProductCard key={p.id} product={p} />)}</div>}
    </div>
  )
}

const ZOOMS = [0.75, 1, 1.25, 1.5, 2]

export function ReaderPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [meta, setMeta] = useState(null)
  const [pdf, setPdf] = useState(null)
  const [media, setMedia] = useState(null)
  const [error, setError] = useState('')
  const [page, setPage] = useState(1)
  const [zoom, setZoom] = useState(1)
  const [side, setSide] = useState(null) // notes | search
  const [draft, setDraft] = useState('')
  const [term, setTerm] = useState('')
  const [hits, setHits] = useState(null)
  const touch = useRef(0)
  usePageMeta(meta?.product.name)

  useEffect(() => {
    let live = true
    let objectUrl
    Promise.all([studyApi.get(`/library/${id}`), studyApi.blob(`/library/${id}/file`, { inline: 1 })])
      .then(async ([info, blob]) => {
        if (!live) return
        setMeta(info)
        if (blob.type === 'application/pdf') {
          const doc = await openPdf(blob)
          if (live) {
            setPage(Math.min(info.page, doc.numPages))
            setPdf(doc)
          }
        } else if (/^(audio|video)\//.test(blob.type)) setMedia({ type: blob.type, url: (objectUrl = URL.createObjectURL(blob)) })
        else setError(info.product.downloadable ? 'This file type cannot be read here. Download it from your library.' : 'This file type cannot be opened in the reader. Please contact support.')
      })
      .catch((e) => live && setError(e.response ? apiErrorMessage(e) : e.message))
    return () => {
      live = false
      objectUrl && URL.revokeObjectURL(objectUrl)
    }
  }, [id])

  const total = pdf?.numPages ?? 0
  const go = useCallback((n) => setPage((p) => Math.min(Math.max(typeof n === 'function' ? n(p) : n, 1), total)), [total])

  useEffect(() => {
    if (!pdf) return
    window.scrollTo({ top: 0 })
    const timer = setTimeout(() => studyApi.put(`/library/${id}/progress`, { page, total_pages: pdf.numPages }).catch(() => {}), 800)
    return () => clearTimeout(timer)
  }, [pdf, page, id])
  useEffect(() => {
    const onKey = (e) => {
      if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return
      if (e.key === 'ArrowRight') go((p) => p + 1)
      if (e.key === 'ArrowLeft') go((p) => p - 1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [go])

  if (error) return <div className="space-y-4"><LoadError message={error} /><Link to="/dashboard/library" className="text-brand-600 underline">Back to library</Link></div>
  if (media) return <div className="mx-auto max-w-3xl space-y-4"><PageTitle title={meta.product.name} />{media.type.startsWith('video') ? <video src={media.url} controls className="w-full rounded-xl" /> : <audio src={media.url} controls className="w-full" />}</div>
  if (!pdf) return <FullPageSpinner />

  const bookmark = meta.notes.find((n) => n.kind === 'bookmark' && n.page === page)
  const save = async (body) => {
    try {
      const note = await studyApi.post(`/library/${id}/notes`, body)
      setMeta((m) => ({ ...m, notes: [...m.notes, note].sort((a, b) => a.page - b.page) }))
      return true
    } catch (e) {
      toast.error(apiErrorMessage(e))
    }
  }
  const remove = (note) => studyApi.del(`/library/notes/${note.id}`).then(() => setMeta((m) => ({ ...m, notes: m.notes.filter((n) => n.id !== note.id) }))).catch((e) => toast.error(apiErrorMessage(e)))
  const search = async (e) => {
    e.preventDefault()
    const found = []
    const needle = term.trim().toLowerCase()
    for (let n = 1; n <= total && found.length < 50; n++) {
      const text = (await (await pdf.getPage(n)).getTextContent()).items.map((i) => i.str).join(' ')
      const at = text.toLowerCase().indexOf(needle)
      if (at >= 0) found.push({ page: n, text: text.slice(Math.max(0, at - 30), at + needle.length + 50) })
    }
    setHits(found)
  }
  const zi = ZOOMS.indexOf(zoom)
  const tool = 'grid h-10 w-10 place-items-center rounded-lg text-slate-600 hover:bg-slate-100 disabled:opacity-40'

  return (
    <div className="mx-auto max-w-6xl">
      <div className="sticky top-0 z-20 -mx-4 mb-4 flex flex-wrap items-center gap-1 border-b border-slate-200 bg-slate-50 px-4 py-2 sm:-mx-6 sm:px-6">
        <button type="button" className={tool} aria-label="Back to library" onClick={() => navigate('/dashboard/library')}><ArrowLeft className="h-5 w-5" /></button>
        <h1 className="mr-auto min-w-0 max-w-full truncate text-lg font-bold text-slate-900">{meta.product.name}</h1>
        <button type="button" className={tool} aria-label="Previous page" disabled={page <= 1} onClick={() => go(page - 1)}><ChevronLeft className="h-5 w-5" /></button>
        <label className="text-slate-600"><input type="number" aria-label="Page" min={1} max={total} value={page} onChange={(e) => e.target.value && go(Number(e.target.value))} className="w-14 rounded-lg border border-slate-300 bg-white px-2 py-1 text-center" /> of {total}</label>
        <button type="button" className={tool} aria-label="Next page" disabled={page >= total} onClick={() => go(page + 1)}><ChevronRight className="h-5 w-5" /></button>
        <button type="button" className={`${tool} hidden sm:grid`} aria-label="Zoom out" disabled={zi <= 0} onClick={() => setZoom(ZOOMS[zi - 1])}><ZoomOut className="h-5 w-5" /></button>
        <button type="button" className={tool} aria-label="Zoom in" disabled={zi >= ZOOMS.length - 1} onClick={() => setZoom(ZOOMS[zi + 1])}><ZoomIn className="h-5 w-5" /></button>
        <button type="button" className={tool} aria-pressed={!!bookmark} aria-label={bookmark ? 'Remove bookmark' : 'Bookmark this page'} onClick={() => (bookmark ? remove(bookmark) : save({ kind: 'bookmark', page }))}><Bookmark className={`h-5 w-5 ${bookmark ? 'fill-current text-brand-600' : ''}`} /></button>
        <button type="button" className={tool} aria-expanded={side === 'notes'} aria-label="Notes and bookmarks" onClick={() => setSide(side === 'notes' ? null : 'notes')}><NotebookPen className="h-5 w-5" /></button>
        <button type="button" className={tool} aria-expanded={side === 'search'} aria-label="Search in this PDF" onClick={() => setSide(side === 'search' ? null : 'search')}><Search className="h-5 w-5" /></button>
      </div>

      <div className={side ? 'grid gap-5 lg:grid-cols-[1fr_300px]' : ''}>
        <div className={`min-w-0 select-none ${side ? 'order-2 lg:order-1' : ''}`} onTouchStart={(e) => { touch.current = e.touches[0].clientX }} onTouchEnd={(e) => { const d = e.changedTouches[0].clientX - touch.current; if (zoom <= 1 && Math.abs(d) > 70) go(page + (d < 0 ? 1 : -1)) }}>
          <PdfPage pdf={pdf} number={page} zoom={zoom} />
          <p className="mt-3 text-center text-sm text-slate-500">Licensed to your account. Your details are printed on every page.</p>
        </div>
        {side === 'notes' && (
          <aside className="order-1 space-y-4 lg:order-2">
            <form onSubmit={async (e) => { e.preventDefault(); (await save({ kind: 'note', page, body: draft })) && setDraft('') }} className="space-y-2"><Textarea label={`Note on page ${page}`} required rows={3} maxLength={3000} value={draft} onChange={(e) => setDraft(e.target.value)} /><Button size="sm" type="submit">Save note</Button></form>
            {meta.notes.length === 0 ? <p className="text-slate-500">Your notes and bookmarks will be listed here. Only you can see them.</p> : <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">{meta.notes.map((n) => <li key={n.id} className="flex items-start gap-2 p-3"><button type="button" className="min-w-0 flex-1 text-left" onClick={() => go(n.page)}><b className="text-brand-600">Page {n.page}</b><span className="block whitespace-pre-line text-slate-600">{n.kind === 'bookmark' ? 'Bookmark' : n.body}</span></button><button type="button" aria-label="Delete" className="p-1 text-slate-500 hover:text-red-600" onClick={() => remove(n)}><Trash2 className="h-4 w-4" /></button></li>)}</ul>}
          </aside>
        )}
        {side === 'search' && (
          <aside className="order-1 space-y-3 lg:order-2">
            <form onSubmit={search} className="flex gap-2"><input autoFocus required minLength={2} aria-label="Find text" placeholder="Find text" value={term} onChange={(e) => setTerm(e.target.value)} className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5" /><Button size="sm" type="submit">Find</Button></form>
            {hits && (hits.length === 0 ? <p className="text-slate-500">No match. Scanned pages cannot be searched.</p> : <ul className="space-y-2">{hits.map((h) => <li key={h.page}><button type="button" className="text-left text-slate-600 hover:underline" onClick={() => go(h.page)}><b className="text-brand-600">Page {h.page}</b> …{h.text}…</button></li>)}</ul>)}
          </aside>
        )}
      </div>
    </div>
  )
}
