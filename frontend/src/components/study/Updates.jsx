import { CalendarClock, ExternalLink } from 'lucide-react'
import { useEffect, useState } from 'react'
import useLoad from '../../hooks/useLoad'
import { useI18n } from '../../i18n'
import { studyApi } from '../../services/studyService'

export const KINDS = [['', 'All'], ['answer_key', 'Answer key'], ['result', 'Result'], ['admit_card', 'Admit card'], ['exam_date', 'Exam date'], ['recruitment', 'Application form'], ['syllabus', 'Syllabus'], ['notice', 'Notice']]
const NAMES = { ...Object.fromEntries(KINDS), schedule: 'Exam date' }
const LOOK = {
  answer_key: 'bg-emerald-50 text-emerald-700', result: 'bg-blue-50 text-blue-700', admit_card: 'bg-amber-50 text-amber-700', exam_date: 'bg-red-50 text-red-700',
  recruitment: 'bg-brand-50 text-brand-700', syllabus: 'bg-slate-100 text-slate-700', notice: 'bg-slate-100 text-slate-700',
}
const LOCALE = { en: 'en-IN', hi: 'hi-IN' }
const local = (day) => new Date(`${day}T00:00:00`)
const daysTo = (day) => Math.round((local(day) - new Date(new Date().setHours(0, 0, 0, 0))) / 86400000)

// Chrome has no Punjabi dates of its own, so they are written here.
const PA_MONTHS = ['ਜਨਵਰੀ', 'ਫ਼ਰਵਰੀ', 'ਮਾਰਚ', 'ਅਪ੍ਰੈਲ', 'ਮਈ', 'ਜੂਨ', 'ਜੁਲਾਈ', 'ਅਗਸਤ', 'ਸਤੰਬਰ', 'ਅਕਤੂਬਰ', 'ਨਵੰਬਰ', 'ਦਸੰਬਰ']
const PA_UNITS = { minute: 'ਮਿੰਟ', hour: 'ਘੰਟੇ', day: 'ਦਿਨ' }
const paAgo = (n, unit) => (n === 0 ? (unit === 'day' ? 'ਅੱਜ' : 'ਹੁਣੇ') : n === 1 && unit === 'day' ? 'ਕੱਲ੍ਹ' : `${Math.abs(n)} ${PA_UNITS[unit]} ${n > 0 ? 'ਬਾਅਦ' : 'ਪਹਿਲਾਂ'}`)

export function useDates() {
  const { lang } = useI18n()
  const locale = LOCALE[lang]
  const relative = (n, unit) => (lang === 'pa' ? paAgo(n, unit) : new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }).format(n, unit))
  const month = (d) => (lang === 'pa' ? `${PA_MONTHS[d.getMonth()]} ${d.getFullYear()}` : d.toLocaleDateString(locale, { month: 'short', year: 'numeric' }))
  return {
    day: (d) => (lang === 'pa' ? `${local(d).getDate()} ${month(local(d))}` : local(d).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' })),
    month: (d) => month(new Date(d)),
    inDays: (d) => relative(daysTo(d), 'day'),
    since: (time) => {
      const min = Math.max(0, Math.round((Date.now() - new Date(time)) / 60000))
      return min < 60 ? relative(-min, 'minute') : min < 1440 ? relative(-Math.floor(min / 60), 'hour') : relative(-Math.floor(min / 1440), 'day')
    },
  }
}

/** Exam news that refreshes itself while the page is open. A failed refresh keeps what is already shown. */
export function useUpdates(params) {
  const key = JSON.stringify(params)
  const state = useLoad(() => studyApi.get('/updates', params), [key])
  const { setData } = state
  useEffect(() => {
    const refresh = () => { if (!document.hidden) studyApi.get('/updates', JSON.parse(key)).then(setData, () => {}) }
    const timer = setInterval(refresh, 60 * 1000)
    document.addEventListener('visibilitychange', refresh)
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', refresh) }
  }, [key, setData])
  return state
}

export function KindChips({ value, onChange }) {
  const { t } = useI18n()
  return (
    <div className="chips" role="group" aria-label={t('Exam updates')}>
      {KINDS.map(([k, name]) => <button key={k} type="button" aria-pressed={value === k} onClick={() => onChange(k)} className="chip">{t(name)}</button>)}
    </div>
  )
}

export function UpdateList({ items }) {
  const { t } = useI18n()
  const dates = useDates()
  if (!items.length) return <p className="rounded-2xl bg-white p-6 text-center text-slate-600">{t('Nothing of this kind has been published lately.')}</p>
  return (
    <ul className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white">
      {items.map((u) => {
        const fresh = u.published_on ? daysTo(u.published_on) >= -2 : false
        return (
          <li key={u.id}>
            <a href={u.url} target="_blank" rel="noreferrer" className="flex items-start gap-3 px-4 py-3 hover:bg-slate-50">
              <span className="min-w-0 flex-1">
                <span className="mb-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm"><span className={`rounded-md px-2 py-0.5 font-bold ${LOOK[u.kind] ?? LOOK.notice}`}>{t(NAMES[u.kind] ?? 'Notice')}</span><b className="text-slate-700">{u.board}</b><span className="text-slate-500">{u.published_on ? dates.day(u.published_on) : dates.month(u.found_at)}</span>{fresh && <b className="text-red-600">{t('New')}</b>}</span>
                <span className="line-clamp-3 font-medium leading-snug text-slate-900 [overflow-wrap:anywhere]">{u.title}</span>
                {u.apply_by && daysTo(u.apply_by) >= 0 && <span className="mt-1 block text-sm font-semibold text-amber-700">{t('Last date to apply: {date}', { date: dates.day(u.apply_by) })}</span>}
              </span>
              <ExternalLink className="mt-1 h-4 w-4 shrink-0 text-slate-400" aria-label={t('Opens the official site')} />
            </a>
          </li>
        )
      })}
    </ul>
  )
}

/** Papers that are coming up, nearest first, with the days left. */
export function ExamDates({ exams, limit = 6 }) {
  const { t } = useI18n()
  const dates = useDates()
  const [all, setAll] = useState(false)
  if (!exams.length) return null
  return (
    <section className="rounded-2xl bg-[#141a32] p-4 text-white sm:p-5">
      <h3 className="mb-3 flex items-center gap-2 text-lg font-bold"><CalendarClock className="h-5 w-5 text-[#ffe14d]" /> {t('Upcoming papers')}</h3>
      <ol className="space-y-2.5">
        {exams.slice(0, all ? undefined : limit).map((e) => (
          <li key={e.id}><a href={e.url} target="_blank" rel="noreferrer" className="group flex items-start gap-3">
            <span className="w-[5.5rem] shrink-0 rounded-lg bg-[#ffe14d] px-2 py-1 text-center text-sm font-bold leading-tight text-[#141a32]">{dates.day(e.event_on)}</span>
            <span className="min-w-0"><span className="line-clamp-2 font-medium leading-snug group-hover:underline">{e.title}</span><span className="text-sm text-white/75">{e.board} · {dates.inDays(e.event_on)}</span></span>
          </a></li>
        ))}
      </ol>
      {exams.length > limit && <button type="button" onClick={() => setAll(!all)} className="mt-3 font-semibold text-[#ffe14d] underline">{t(all ? 'Show less' : 'Show more')}</button>}
    </section>
  )
}

/** With one board chosen, the time is that board's own: the others say nothing about it. */
export function CheckedAt({ boards, board }) {
  const { t } = useI18n()
  const dates = useDates()
  const last = boards.filter((b) => !board || b.name === board).map((b) => b.checked_at).filter(Boolean).sort().at(-1)
  if (!last) return null
  return <p className="flex items-center gap-2 text-sm text-slate-600"><span className="h-2.5 w-2.5 rounded-full bg-[#12805c]" aria-hidden /> {t('Official sites checked {when}', { when: dates.since(last) })}</p>
}
