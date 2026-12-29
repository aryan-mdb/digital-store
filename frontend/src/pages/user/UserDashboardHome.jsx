import { Flame } from 'lucide-react'
import { Link } from 'react-router-dom'
import ProductCard from '../../components/ProductCard'
import { LinkButton, LoadError, Skeletons } from '../../components/study/bits'
import { useAuth } from '../../context/AuthContext'
import useLoad from '../../hooks/useLoad'
import usePageMeta from '../../hooks/usePageMeta'
import { useI18n } from '../../i18n'
import { studyApi } from '../../services/studyService'
import { formatDate } from '../../utils/format'
import { DailyQuizCard } from '../study/TestsPages'

const box = 'rounded-[14px] border border-slate-200 bg-white p-5'

export default function UserDashboardHome() {
  usePageMeta('My study')
  const { user } = useAuth()
  const { t } = useI18n()
  const { data: d, error, reload } = useLoad(() => studyApi.get('/study/dashboard'), [])
  if (error) return <LoadError message={error} onRetry={reload} />
  if (!d) return <Skeletons className="h-44" />

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <h1 className="text-2xl font-bold text-slate-900">{user.name}</h1>
      <DailyQuizCard />
      <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <section className={box}>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <p className="flex items-center gap-2 font-display text-2xl font-bold text-slate-900"><Flame className={`h-7 w-7 ${d.streak ? 'fill-[#f08c00] text-[#f08c00]' : 'text-slate-400'}`} /> {d.streak} {t('day streak')}</p>
            <p className="text-slate-500">Last 4 weeks</p>
          </div>
          <div className="mt-4 grid grid-cols-[repeat(14,minmax(0,1fr))] gap-1.5" role="img" aria-label={`Studied on ${d.days.filter((x) => x.studied).length} of the last 28 days`}>
            {d.days.map((x) => <span key={x.day} title={`${formatDate(x.day)}${x.studied ? ': studied' : ''}`} className={`aspect-square rounded-full border-2 ${x.studied ? 'border-[#12805c] bg-[#12805c]' : 'border-slate-300'}`} />)}
          </div>
          <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-slate-200 pt-4 sm:grid-cols-4">
            {[['Points', d.xp, '/leaderboard'], ['Tests taken', d.tests_taken, '/dashboard/tests'], ['Accuracy', d.accuracy == null ? '–' : `${d.accuracy}%`, '/dashboard/tests'], ['Open doubts', d.open_doubts, '/doubts?filter=mine']].map(([k, v, to]) => <div key={k}><dt className="text-slate-500">{k}</dt><dd><Link to={to} className="font-display text-2xl font-bold text-slate-900 hover:underline">{v}</Link></dd></div>)}
          </dl>
        </section>
        <section className={box}>
          <h2 className="mb-3 text-lg font-bold text-slate-900">{t('Continue reading')}</h2>
          {d.reading.length === 0 ? <p className="text-slate-500">{d.library_count ? <>Open something from your <Link className="text-brand-600 underline" to="/dashboard/library">library</Link> and your page is kept here.</> : <>Your library is empty. Start with <Link className="text-brand-600 underline" to="/products?free=1">free resources</Link>.</>}</p> : (
            <ul className="space-y-4">{d.reading.map((r) => <li key={r.product_id}><Link to={`/dashboard/library/${r.product_id}`} className="group block"><span className="flex justify-between gap-3"><b className="text-slate-900 group-hover:underline">{r.name}</b><span className="shrink-0 text-slate-500">page {r.page} of {r.total_pages}</span></span><span className="mt-1.5 block h-2 overflow-hidden rounded-full bg-slate-200"><span className="block h-full bg-brand-500" style={{ width: `${(r.page / r.total_pages) * 100}%` }} /></span></Link></li>)}</ul>
          )}
        </section>
        <section className={box}>
          <h2 className="mb-3 text-lg font-bold text-slate-900">Recent tests</h2>
          {d.recent_attempts.length === 0 ? <LinkButton to="/tests" variant="secondary">{t('Take a free test')}</LinkButton> : <ul className="divide-y divide-slate-100">{d.recent_attempts.map((a) => <li key={a.id}><Link to={`/attempts/${a.id}`} className="flex justify-between gap-3 py-2 hover:underline"><span className="text-slate-900">{a.title}</span><b className="text-slate-900">{a.score} / {a.max_score}</b></Link></li>)}</ul>}
        </section>
        <section className={box}>
          <h2 className="mb-3 text-lg font-bold text-slate-900">To do</h2>
          {d.tasks.length === 0 ? <p className="text-slate-500">Nothing planned. <Link className="text-brand-600 underline" to="/dashboard/planner">Add a task</Link>.</p> : <ul className="space-y-1.5">{d.tasks.map((x) => <li key={x.id} className="flex justify-between gap-3 text-slate-700"><span>{x.title}</span>{x.due_on && <span className="shrink-0 text-slate-500">{formatDate(x.due_on)}</span>}</li>)}</ul>}
          <h2 className="mb-2 mt-5 text-lg font-bold text-slate-900">{t('Communities')}</h2>
          {d.communities.length === 0 ? <Link className="text-brand-600 underline" to="/communities">Find a study group</Link> : <ul className="space-y-1">{d.communities.map((c) => <li key={c.id}><Link className="text-slate-700 hover:underline" to={`/communities/${c.slug}`}>{c.name}</Link></li>)}</ul>}
        </section>
      </div>
      {d.recommended.length > 0 && <section><h2 className="mb-3 text-lg font-bold text-slate-900">You may want next</h2><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{d.recommended.map((p) => <ProductCard key={p.id} product={p} />)}</div></section>}
    </div>
  )
}
