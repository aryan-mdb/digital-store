import { ArrowLeft, ArrowRight, BookOpen, ExternalLink, ListChecks } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { LoadError, page, PageTitle, Skeletons } from '../../components/study/bits'
import { openPdf, PdfPage } from '../../components/study/PdfPages'
import Button from '../../components/ui/Button'
import { Select } from '../../components/ui/Input'
import { NOTES } from '../../data/notes'
import useLoad from '../../hooks/useLoad'
import usePageMeta from '../../hooks/usePageMeta'
import { useI18n } from '../../i18n'
import { apiErrorMessage } from '../../services/api'
import { studyApi } from '../../services/studyService'

const MAIN = ['English', 'Hindi', 'Punjabi']
const LANG = { en: 'English', hi: 'Hindi', pa: 'Punjabi' }
const slug = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

export function ClassGrid() {
  const { t } = useI18n()
  return (
    <div className="grid grid-cols-4 gap-2.5 sm:grid-cols-6 lg:grid-cols-12">
      {Array.from({ length: 12 }, (_, i) => i + 1).map((n) => (
        <Link key={n} to={`/classes/${n}`} className="neon-card flex flex-col items-center justify-center py-4 text-center hover:border-[var(--brand-text)]">
          <span className="text-sm text-slate-500">{t('Class')}</span>
          <span className="font-display text-3xl font-bold text-slate-900">{n}</span>
        </Link>
      ))}
    </div>
  )
}

export function ClassesPage() {
  usePageMeta('Classes 1 to 12', 'NCERT textbooks for every class, free to read, with notes and tests.')
  const { t } = useI18n()
  return (
    <div className={page}>
      <PageTitle title={t('Classes 1 to 12')} lead={t('NCERT textbooks for every subject, free to read here.')} />
      <ClassGrid />
    </div>
  )
}

export function ClassPage() {
  const { n } = useParams()
  const { t, lang } = useI18n()
  usePageMeta(`Class ${n}`, `Free NCERT textbooks for Class ${n}, by subject.`)
  const { data, error, reload } = useLoad(() => studyApi.get(`/classes/${n}`), [n])
  const tests = useLoad(() => (data?.category ? studyApi.get('/exams', { category_id: data.category.id }) : Promise.resolve(null)), [data?.category?.id])
  const [language, setLanguage] = useState('')
  if (error) return <div className={page}><LoadError message={error} onRetry={reload} /></div>
  if (!data) return <div className={page}><Skeletons className="h-32" /></div>

  const languages = [...new Set(data.books.map((b) => b.language))].sort((a, b) => (MAIN.indexOf(b) !== -1) - (MAIN.indexOf(a) !== -1) || a.localeCompare(b))
  const chosen = language || LANG[lang]
  // Language subjects keep their own books: Hindi is studied in Hindi whatever the medium.
  const books = data.books.filter((b) => b.language === chosen || (b.language === b.subject && MAIN.includes(b.language)))
  const subjects = Object.entries(Object.groupBy ? Object.groupBy(books, (b) => b.subject) : books.reduce((all, b) => ({ ...all, [b.subject]: [...(all[b.subject] ?? []), b] }), {}))
  const notes = NOTES[n]

  return (
    <div className={page}>
      <PageTitle title={`${t('Class')} ${n}`} lead={t('Tap a book to read it here. It is free.')}
        action={<div className="w-44"><Select label={t('Books in')} value={chosen} onChange={(e) => setLanguage(e.target.value)}>{languages.map((l) => <option key={l}>{l}</option>)}</Select></div>} />

      {(notes || tests.data?.data.length > 0) && (
        <div className="mb-8 grid gap-3 sm:grid-cols-2">
          {notes && Object.entries(notes).map(([subject, list]) => (
            <Link key={subject} to={`/classes/${n}/notes/${slug(subject)}`} className="flex items-center justify-between gap-3 rounded-[14px] bg-brand-50 p-4 text-brand-700">
              <span><b className="block font-display text-lg">{t('{subject} revision notes', { subject: t(subject) })}</b>{t('{n} chapters', { n: list.length })}</span><ArrowRight className="h-5 w-5" />
            </Link>
          ))}
          {tests.data?.data.map((e) => (
            <Link key={e.id} to={`/tests/${e.slug}`} className="neon-card flex items-center justify-between gap-3 p-4">
              <span><b className="block font-display text-lg text-slate-900">{e.title}</b><span className="text-slate-500">{t('{n} questions', { n: e.questions_count })} · {t('{n} min', { n: e.duration_minutes })}</span></span><ListChecks className="h-5 w-5 text-brand-600" />
            </Link>
          ))}
        </div>
      )}

      <div className="space-y-7">
        {subjects.map(([subject, list]) => (
          <section key={subject}>
            <h2 className="mb-3 text-xl font-bold text-slate-900">{t(subject)}</h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {list.map((b) => (
                <Link key={b.code} to={`/books/${b.code}`} className="neon-card flex items-center gap-4 p-4">
                  <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600"><BookOpen className="h-6 w-6" /></span>
                  <span className="min-w-0"><b className="block text-slate-900">{b.title}</b><span className="text-slate-500">{t('{n} chapters', { n: b.chapters })} · {b.language}</span></span>
                </Link>
              ))}
            </div>
          </section>
        ))}
      </div>
      <p className="mt-8 text-sm text-slate-500">{t('Textbooks © NCERT, from ncert.nic.in.')}</p>
    </div>
  )
}

export function ChapterNotesPage() {
  const { n, subject: wanted } = useParams()
  const { t } = useI18n()
  const [subject, chapters] = Object.entries(NOTES[n] ?? {}).find(([s]) => slug(s) === wanted) ?? []
  usePageMeta(subject && `Class ${n} ${subject} notes`)
  if (!subject) return <div className={page}><LoadError message={t('These notes do not exist.')} /></div>
  return (
    <div className={`${page} max-w-3xl`}>
      <Link to={`/classes/${n}`} className="mb-3 inline-flex items-center gap-1 font-medium text-brand-600 hover:underline"><ArrowLeft className="h-4 w-4" /> {t('Class')} {n}</Link>
      <PageTitle title={t('{subject} revision notes', { subject: t(subject) })} lead={t('The main points of each chapter, for quick revision. In English.')} />
      <div className="space-y-3">
        {chapters.map(([title, points], i) => (
          <details key={title} open={i === 0} className="rounded-[14px] border border-slate-200 bg-white p-4 sm:p-5">
            <summary className="cursor-pointer font-display text-lg font-bold text-slate-900">{i + 1}. {title}</summary>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-slate-700">{points.map((p) => <li key={p}>{p}</li>)}</ul>
          </details>
        ))}
      </div>
    </div>
  )
}

/** Draws a page only when the reader gets near it, so long chapters stay light on phones. */
function LazyPage({ pdf, number, zoom }) {
  const box = useRef(null)
  const [near, setNear] = useState(false)
  useEffect(() => {
    const watcher = new IntersectionObserver(([entry]) => setNear(entry.isIntersecting), { rootMargin: '1200px 0px' })
    watcher.observe(box.current)
    return () => watcher.disconnect()
  }, [])
  return <div ref={box} style={near ? undefined : { aspectRatio: '0.75' }} className="mx-auto w-full max-w-[860px] rounded-md bg-slate-100">{near && <PdfPage pdf={pdf} number={number} zoom={zoom} />}</div>
}

function Chapter({ book, number }) {
  const { t } = useI18n()
  const [state, setState] = useState({})
  const [zoom, setZoom] = useState(1)
  useEffect(() => {
    let live = true
    let doc
    studyApi.blob(`/books/${book.code}/${number}`).then(openPdf).then((pdf) => { doc = pdf; live ? setState({ pdf }) : pdf.destroy() }).catch((e) => live && setState({ error: e.response ? apiErrorMessage(e) : e.message }))
    return () => { live = false; doc?.destroy() }
  }, [book.code, number])
  const official = `https://ncert.nic.in/textbook/pdf/${book.code}${String(number).padStart(2, '0')}.pdf`

  if (state.error) return <div className="rounded-xl bg-amber-50 p-5 text-amber-700"><p>{state.error}</p><a href={official} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 font-semibold underline">{t('Open on ncert.nic.in')} <ExternalLink className="h-4 w-4" /></a></div>
  if (!state.pdf) return <div role="status" className="rounded-xl bg-slate-100 p-10 text-center text-slate-600">{t('Opening the chapter. Large ones can take a minute.')}</div>
  return (
    <>
      <div className="mb-3 flex items-center justify-between gap-2 text-slate-500"><span>{t('{n} pages', { n: state.pdf.numPages })}</span><span className="flex gap-1">{[['−', -0.25, 'Zoom out'], ['+', 0.25, 'Zoom in']].map(([sign, by, label]) => <button key={sign} type="button" aria-label={t(label)} disabled={zoom + by < 0.75 || zoom + by > 2.5} onClick={() => setZoom(zoom + by)} className="h-9 w-9 rounded-lg border border-slate-300 bg-white text-lg font-bold text-slate-700 disabled:opacity-40">{sign}</button>)}</span></div>
      <div className="grid gap-3">{Array.from({ length: state.pdf.numPages }, (_, i) => <LazyPage key={i} pdf={state.pdf} number={i + 1} zoom={zoom} />)}</div>
    </>
  )
}

export function BookPage() {
  const { code } = useParams()
  const { t } = useI18n()
  const [params, setParams] = useSearchParams()
  const { data: book, error, reload } = useLoad(() => studyApi.get(`/books/${code}`), [code])
  usePageMeta(book && `${book.title}, Class ${book.class}`)
  if (error) return <div className={page}><LoadError message={error} onRetry={reload} /></div>
  if (!book) return <div className={page}><Skeletons count={1} className="h-96" grid="" /></div>
  const number = Math.min(book.chapters, Math.max(0, parseInt(params.get('chapter') || '0', 10) || 0))
  const open = (n) => { setParams(n ? { chapter: String(n) } : {}); window.scrollTo({ top: 0 }) }
  const steps = (
    <div className="my-4 flex justify-between gap-2">
      <Button variant="secondary" disabled={number <= 1} onClick={() => open(number - 1)}><ArrowLeft className="h-4 w-4" /> {t('Previous')}</Button>
      <Button disabled={number >= book.chapters} onClick={() => open(number + 1)}>{t('Next chapter')} <ArrowRight className="h-4 w-4" /></Button>
    </div>
  )

  return (
    <div className={`${page} max-w-4xl`}>
      <Link to={`/classes/${book.class}`} className="mb-3 inline-flex items-center gap-1 font-medium text-brand-600 hover:underline"><ArrowLeft className="h-4 w-4" /> {t('Class')} {book.class}</Link>
      <PageTitle title={book.title} lead={`${t(book.subject)} · ${book.language} · NCERT`} />
      {number === 0 ? (
        <div className="grid gap-2 sm:grid-cols-2">
          {Array.from({ length: book.chapters }, (_, i) => <button key={i} type="button" onClick={() => open(i + 1)} className="neon-card flex items-center justify-between p-4 text-left font-semibold text-slate-900">{t('Chapter {n}', { n: i + 1 })} <ArrowRight className="h-4 w-4 text-brand-600" /></button>)}
        </div>
      ) : (
        <>
          <div className="mb-3 max-w-60"><Select aria-label={t('Chapter')} value={number} onChange={(e) => open(Number(e.target.value))}><option value={0}>{t('All chapters')}</option>{Array.from({ length: book.chapters }, (_, i) => <option key={i} value={i + 1}>{t('Chapter {n}', { n: i + 1 })}</option>)}</Select></div>
          <Chapter key={`${code}-${number}`} book={book} number={number} />
          {steps}
        </>
      )}
      <p className="mt-8 text-sm text-slate-500">{t('Textbooks © NCERT, from ncert.nic.in.')} <a href={book.official_url} target="_blank" rel="noreferrer" className="underline">{t('Open on ncert.nic.in')}</a></p>
    </div>
  )
}
