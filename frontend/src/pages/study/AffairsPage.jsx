import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { AffairList, AffairsChecked, TOPICS, useAffairs } from '../../components/study/Affairs'
import { LoadError, page, PageTitle, Skeletons } from '../../components/study/bits'
import { useDates } from '../../components/study/Updates'
import Button from '../../components/ui/Button'
import { Input, Select } from '../../components/ui/Input'
import usePageMeta from '../../hooks/usePageMeta'
import { useI18n } from '../../i18n'

const STEP = 60
const link = 'font-medium text-brand-600 underline'

export default function AffairsPage() {
  usePageMeta('Current affairs', 'One year of current affairs for government exams, as short headlines, updated every day.')
  const { t, lang } = useI18n()
  const dates = useDates()
  const [params, setParams] = useSearchParams()
  const month = params.get('month') ?? ''
  const topic = params.get('topic') ?? ''
  const [words, setWords] = useState('')
  const [search, setSearch] = useState('')
  const [limit, setLimit] = useState(STEP)
  useEffect(() => { const wait = setTimeout(() => setSearch(words.trim()), 350); return () => clearTimeout(wait) }, [words])
  useEffect(() => setLimit(STEP), [month, topic, search])
  const main = topic === 'main'
  const { data, error, loading, reload } = useAffairs({ limit, ...(month && { month }), ...(main ? { main: 1 } : topic && { topic }), ...(search && { search }) })
  const set = (key, value) => { const next = new URLSearchParams(params); value ? next.set(key, value) : next.delete(key); setParams(next, { replace: true }) }

  return (
    <div className={page}>
      <PageTitle title={t('Current affairs')} lead={t('One year of news for government exams, as short headlines. New headlines are added by themselves.')} />
      <div className="max-w-4xl space-y-4">
        <div className="chips" role="group" aria-label={t('Topic')}>
          {[['', 'All'], ['main', 'Most important'], ...Object.entries(TOPICS)].map(([k, name]) => <button key={k} type="button" aria-pressed={topic === k} onClick={() => set('topic', k)} className="chip">{t(name)}</button>)}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="w-44"><Select aria-label={t('Month')} value={month} onChange={(e) => set('month', e.target.value)}><option value="">{t('All months')}</option>{(data?.months ?? (month ? [{ month }] : [])).map((m) => <option key={m.month} value={m.month}>{dates.month(`${m.month}-01`)}</option>)}</Select></div>
          <div className="min-w-40 flex-1 sm:max-w-xs"><Input type="search" aria-label={t('Search current affairs')} placeholder={t('Search current affairs')} maxLength={80} value={words} onChange={(e) => setWords(e.target.value)} /></div>
          <AffairsChecked at={data?.checked_at} />
        </div>
        {error ? <LoadError message={error} onRetry={reload} /> : !data ? <Skeletons className="h-20" grid="grid gap-2" /> : (
          <div aria-busy={loading} className={loading ? 'opacity-60' : ''}>
            {data.items.length ? <AffairList items={data.items} /> : <p className="rounded-2xl bg-slate-50 p-6 text-center text-slate-600">{t('No headline found. Choose another month or topic.')}</p>}
            {data.items.length >= limit && limit < 500 && <Button variant="secondary" className="mt-4" loading={loading} onClick={() => setLimit(Math.min(500, limit + STEP))}>{t('Show more')}</Button>}
          </div>
        )}
        <p className="text-sm text-slate-500">
          {lang !== 'en' && <>{t('The most important news is in your language. News from Wikipedia is in English.')} </>}
          {t('Sources:')} <a className={link} href="https://www.pib.gov.in" target="_blank" rel="noreferrer">Press Information Bureau (PIB)</a>, <a className={link} href="https://en.wikipedia.org/wiki/Portal:Current_events" target="_blank" rel="noreferrer">Wikipedia</a> (<a className={link} href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer">CC BY-SA 4.0</a>, {t('shortened')}).
        </p>
      </div>
    </div>
  )
}
