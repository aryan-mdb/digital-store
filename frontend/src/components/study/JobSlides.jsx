import { ArrowRight, CalendarClock, ChevronLeft, ChevronRight, ExternalLink, Pause, Play } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import useLoad from '../../hooks/useLoad'
import { useI18n } from '../../i18n'
import { studyApi } from '../../services/studyService'
import { daysTo, useDates } from './Updates'

/** One job. The words about dates come from the dates themselves, so they stay right from day to day. */
export function JobSlide({ job }) {
  const { t, lang } = useI18n()
  const dates = useDates()
  const say = (words) => words?.[lang] || words?.en || ''
  const { is_official: official, apply_from: from, last_date: last } = job
  const waiting = from && daysTo(from) > 0
  const open = official && last && !waiting
  const badge = !official ? ['Expected', 'bg-amber-100 text-amber-700'] : open ? ['Applications open', 'bg-emerald-100 text-emerald-700'] : ['Coming soon', 'bg-white text-brand-600']
  const facts = [
    waiting && t(official ? 'Form opens on {date}' : 'Form expected from {date}', { date: dates.day(from) }),
    last && `${t(official ? 'Last date to apply: {date}' : 'Expected last date: {date}', { date: dates.day(last) })}${open ? ` (${dates.inDays(last)})` : ''}`,
  ].filter(Boolean)
  return (
    <article className="flex h-full flex-col overflow-hidden rounded-2xl border border-brand-100 bg-brand-50 sm:flex-row sm:items-stretch">
      <div className="flex min-w-0 flex-1 flex-col items-start p-5 sm:p-8">
        <span className={`rounded-full px-3 py-1 text-sm font-bold ${badge[1]}`}>{t(badge[0])}</span>
        <h2 className="mt-2.5 text-[1.45rem] font-bold leading-tight text-slate-900 [overflow-wrap:anywhere] sm:text-3xl">{say(job.texts.title)}</h2>
        {say(job.texts.note) && <p className="mt-1.5 max-w-[60ch] text-slate-700">{say(job.texts.note)}</p>}
        {facts.map((f) => <p key={f} className="mt-2 flex items-start gap-2 font-semibold text-slate-900"><CalendarClock className="mt-0.5 h-5 w-5 shrink-0 text-brand-600" aria-hidden /> {f}</p>)}
        <div className="mt-auto flex flex-wrap gap-x-5 gap-y-2 pt-4">
          {job.prepare_link && <Link to={job.prepare_link} className="inline-flex min-h-11 items-center gap-2 rounded-[10px] bg-brand-500 px-5 font-semibold text-white hover:bg-brand-600">{t('Start preparing')} <ArrowRight className="h-4 w-4" /></Link>}
          <a href={job.button_link} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-2 font-semibold text-brand-600 underline">{t(open ? 'Apply on the official website' : 'Official website')} <ExternalLink className="h-4 w-4" /></a>
        </div>
      </div>
      {(job.image_url || job.posts) && (
        <div className="order-first flex shrink-0 items-center justify-center sm:order-none sm:w-[34%]">
          {job.image_url ? <img src={job.image_url} alt="" className="h-36 w-full object-cover sm:h-full sm:max-h-80" />
            : <p className="w-full px-5 pt-5 text-slate-700 sm:px-6 sm:pt-0 sm:text-center"><b className="font-display text-4xl font-bold text-brand-600 sm:block sm:text-6xl">{job.posts.toLocaleString('en-IN')}</b> <span className="text-lg">{t('posts')}</span></p>}
        </div>
      )}
      {job.image_url && job.posts && <p className="sr-only">{job.posts} {t('posts')}</p>}
    </article>
  )
}

export default function JobSlides() {
  const { t } = useI18n()
  const { data, error } = useLoad(() => studyApi.get('/sliders'), [])
  const track = useRef(null)
  const [at, setAt] = useState(0)
  const [moving, setMoving] = useState(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [held, setHeld] = useState(false)
  const count = data?.length ?? 0
  const go = (n) => { const el = track.current; el?.scrollTo({ left: ((n + count) % count) * el.clientWidth, behavior: 'smooth' }) }

  useEffect(() => {
    if (!moving || held || count < 2) return undefined
    const timer = setTimeout(() => { const el = track.current; if (!document.hidden && el) el.scrollTo({ left: ((at + 1) % count) * el.clientWidth, behavior: 'smooth' }) }, 6000)
    return () => clearTimeout(timer)
  }, [moving, held, count, at])

  if (error || data?.length === 0) return null
  if (!data) return <div className="h-64 animate-pulse rounded-2xl bg-slate-100" aria-hidden />
  const round = 'grid h-10 w-10 place-items-center rounded-full border border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
  return (
    <section aria-label={t('Government jobs')} onMouseEnter={() => setHeld(true)} onMouseLeave={() => setHeld(false)} onFocus={() => setHeld(true)} onBlur={() => setHeld(false)} onTouchStart={() => setMoving(false)}>
      <div ref={track} onScroll={(e) => setAt(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))} className="flex snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {data.map((job, i) => <div key={job.id} className="w-full shrink-0 snap-start" inert={i !== at}><JobSlide job={job} /></div>)}
      </div>
      {count > 1 && (
        <div className="mt-2 flex items-center justify-between">
          <div className="flex">{data.map((job, i) => <button key={job.id} type="button" aria-label={t('Slide {n}', { n: i + 1 })} aria-current={i === at} onClick={() => go(i)} className="grid h-10 w-8 place-items-center"><span className={`h-2.5 rounded-full ${i === at ? 'w-6 bg-brand-500' : 'w-2.5 bg-slate-300'}`} /></button>)}</div>
          <div className="flex gap-2">
            <button type="button" className={round} aria-label={t(moving ? 'Stop sliding' : 'Slide by itself')} onClick={() => setMoving(!moving)}>{moving ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}</button>
            <button type="button" className={round} aria-label={t('Previous')} onClick={() => go(at - 1)}><ChevronLeft className="h-5 w-5" /></button>
            <button type="button" className={round} aria-label={t('Next')} onClick={() => go(at + 1)}><ChevronRight className="h-5 w-5" /></button>
          </div>
        </div>
      )}
    </section>
  )
}
