import { useEffect } from 'react'
import useLoad from '../../hooks/useLoad'
import { useI18n } from '../../i18n'
import { studyApi } from '../../services/studyService'
import { useDates } from './Updates'

export const TOPICS = { national: 'India', world: 'World', economy: 'Economy', science: 'Science and technology', defence: 'Defence', sports: 'Sports', awards: 'Awards', people: 'People and posts', environment: 'Environment', schemes: 'Schemes' }
const SOURCES = { own: 'AB Study Hub', wiki: 'Wikipedia', pib: 'PIB' }

/** Current affairs in the reader's language. They refresh while the page is open; a failed refresh keeps what is shown. */
export function useAffairs(params) {
  const { lang } = useI18n()
  const key = JSON.stringify({ lang, ...params })
  const state = useLoad(() => studyApi.get('/affairs', JSON.parse(key)), [key])
  const { setData } = state
  useEffect(() => {
    let open = true
    const timer = setInterval(() => { if (!document.hidden) studyApi.get('/affairs', JSON.parse(key)).then((d) => open && setData(d), () => {}) }, 5 * 60 * 1000)
    return () => { open = false; clearInterval(timer) }
  }, [key, setData])
  return state
}

/** Headlines under their date. */
export function AffairList({ items }) {
  const { t, lang } = useI18n()
  const dates = useDates()
  const days = []
  for (const a of items) days.at(-1)?.date === a.date ? days.at(-1).items.push(a) : days.push({ date: a.date, items: [a] })
  return (
    <ol className="divide-y divide-slate-200 border-y border-slate-200">
      {days.map((d) => (
        <li key={d.date} className="py-4 sm:grid sm:grid-cols-[8.5rem_1fr] sm:gap-4">
          <time dateTime={d.date} className="mb-2 block font-bold text-brand-600">{dates.day(d.date)}</time>
          <ul className="space-y-4">
            {d.items.map((a) => (
              <li key={a.id}>
                <p lang={a.source === 'wiki' ? 'en' : lang} className={`leading-snug text-slate-900 [overflow-wrap:anywhere] ${a.source === 'own' ? 'text-lg font-semibold' : ''}`}>{a.title}</p>
                <p className="mt-1 text-sm text-slate-500">{t(TOPICS[a.topic] ?? 'India')} · <a href={a.url} target="_blank" rel="noreferrer" className="underline hover:text-slate-900">{a.source === 'own' ? t('Read more') : SOURCES[a.source]}</a></p>
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ol>
  )
}

export function AffairsChecked({ at }) {
  const { t } = useI18n()
  const dates = useDates()
  return at ? <p className="flex items-center gap-2 text-sm text-slate-600"><span className="h-2.5 w-2.5 rounded-full bg-[#12805c]" aria-hidden /> {t('News checked {when}', { when: dates.since(at) })}</p> : null
}
