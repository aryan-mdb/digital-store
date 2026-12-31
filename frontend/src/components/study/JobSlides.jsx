import { ArrowRight, CalendarClock, ChevronLeft, ChevronRight, ExternalLink, Pause, Play } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import useLoad from '../../hooks/useLoad'
import { useI18n } from '../../i18n'
import { studyApi } from '../../services/studyService'
import Scene, { sceneFor } from './Scene'
import { daysTo, useDates } from './Updates'

/** One job. The words about dates come from the dates themselves, so they stay right from day to day. */
export function JobSlide({ job }) {
  const { t, lang } = useI18n()
  const dates = useDates()
  const say = (words) => words?.[lang] || words?.en || ''
  const { is_official: official, apply_from: from, last_date: last } = job
  const waiting = from && daysTo(from) > 0
  const open = official && last && !waiting
  const badge = !official ? ['Expected', 'bg-white text-amber-700'] : open ? ['Applications open', 'bg-white text-emerald-700'] : ['Coming soon', 'bg-white text-slate-900']
  const facts = [
    waiting && t(official ? 'Form opens on {date}' : 'Form expected from {date}', { date: dates.day(from) }),
    last && `${t(official ? 'Last date to apply: {date}' : 'Expected last date: {date}', { date: dates.day(last) })}${open ? ` (${dates.inDays(last)})` : ''}`,
  ].filter(Boolean)
  return (
    <article className="relative flex h-full flex-col overflow-hidden rounded-[28px] bg-[var(--sky)] lg:min-h-[31rem]">
      <div className="relative z-10 flex flex-col items-start px-5 pt-5 lg:max-w-[58%] lg:px-10 lg:pt-9">
        <span className={`rounded-full px-3 py-1 text-sm font-bold ${badge[1]}`}>{t(badge[0])}</span>
        <h2 className="mt-3 text-[2.1rem] font-bold leading-[1.05] text-slate-900 [overflow-wrap:anywhere] lg:text-[2.9rem]">{say(job.texts.title).replace(/ (?=\p{L}(\s|$))/gu, '\u00a0')}</h2>
        {job.posts && <p className="mt-2 font-display text-xl text-slate-900 lg:text-2xl"><b className="text-[1.6rem] font-bold lg:text-3xl">{job.posts.toLocaleString('en-IN')}</b> {t('posts')}</p>}
        {say(job.texts.note) && <p className="mt-1.5 max-w-[48ch] text-slate-700">{say(job.texts.note)}</p>}
        {facts.length > 0 && <div className="mt-1.5 flex flex-wrap gap-x-5 gap-y-1.5">{facts.map((f) => <p key={f} className="flex items-start gap-2 font-semibold text-slate-900"><CalendarClock className="mt-0.5 h-5 w-5 shrink-0" aria-hidden /> {f}</p>)}</div>}
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 pt-4">
          {job.prepare_link && <Link to={job.prepare_link} className="inline-flex min-h-12 items-center gap-2 rounded-full bg-brand-500 px-6 font-semibold text-white hover:bg-brand-600">{t('Start preparing')} <ArrowRight className="h-4 w-4" /></Link>}
          <a href={job.button_link} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-2 font-semibold text-slate-900 underline underline-offset-4">{t(open ? 'Apply on the official website' : 'Official website')} <ExternalLink className="h-4 w-4" /></a>
        </div>
      </div>
      {job.image_url ? <img src={job.image_url} alt="" className="mt-5 h-48 w-full flex-1 object-cover lg:absolute lg:inset-y-0 lg:right-0 lg:mt-0 lg:h-full lg:w-[42%]" />
        : <Scene kind={sceneFor(job.texts.title.en)} className="mt-auto h-44 w-full sm:h-64 lg:absolute lg:inset-x-0 lg:bottom-0 lg:h-[84%]" />}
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
  if (!data) return <div className="h-[30rem] animate-pulse rounded-[28px] bg-[var(--sky)] lg:h-[31rem]" aria-hidden />
  const round = 'hidden sm:grid h-10 w-10 place-items-center rounded-full bg-slate-100 text-slate-900 hover:bg-slate-200'
  return (
    <section aria-label={t('Government jobs')} onMouseEnter={() => setHeld(true)} onMouseLeave={() => setHeld(false)} onFocus={() => setHeld(true)} onBlur={() => setHeld(false)} onTouchStart={() => setMoving(false)}>
      <div ref={track} onScroll={(e) => setAt(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))} className="flex snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {data.map((job, i) => <div key={job.id} className="w-full shrink-0 snap-start" inert={i !== at}><JobSlide job={job} /></div>)}
      </div>
      {count > 1 && (
        <div className="mt-2 flex items-center justify-between">
          <div className="flex">{data.map((job, i) => <button key={job.id} type="button" aria-label={t('Slide {n}', { n: i + 1 })} aria-current={i === at} onClick={() => go(i)} className="grid h-10 w-8 place-items-center"><span className={`h-2.5 rounded-full ${i === at ? 'w-6 bg-brand-500' : 'w-2.5 bg-[var(--line-strong)]'}`} /></button>)}</div>
          <div className="flex gap-2">
            <button type="button" className={round.replace('hidden sm:grid', 'grid')} aria-label={t(moving ? 'Stop sliding' : 'Slide by itself')} onClick={() => setMoving(!moving)}>{moving ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}</button>
            <button type="button" className={round} aria-label={t('Previous')} onClick={() => go(at - 1)}><ChevronLeft className="h-5 w-5" /></button>
            <button type="button" className={round} aria-label={t('Next')} onClick={() => go(at + 1)}><ChevronRight className="h-5 w-5" /></button>
          </div>
        </div>
      )}
    </section>
  )
}
