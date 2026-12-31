import { ArrowRight, Search } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import FeatureTiles from '../../components/layout/FeatureTiles'
import { pickFeatures } from '../../components/layout/menu'
import ProductCard from '../../components/ProductCard'
import { LoadError, Skeletons } from '../../components/study/bits'
import ExamGrid from '../../components/study/ExamGrid'
import JobSlides from '../../components/study/JobSlides'
import NotifyCard from '../../components/study/NotifyCard'
import { CheckedAt, ExamDates, KindChips, UpdateList, useUpdates } from '../../components/study/Updates'
import LanguageButtons from '../../components/ui/LanguageButtons'
import { useAuth } from '../../context/AuthContext'
import useLoad from '../../hooks/useLoad'
import usePageMeta from '../../hooks/usePageMeta'
import { useI18n } from '../../i18n'
import { studyApi } from '../../services/studyService'
import { ClassGrid } from '../study/ClassPages'
import { CourseGrid } from '../study/LearnPages'
import { DailyQuizCard } from '../study/TestsPages'

const wrap = 'mx-auto max-w-6xl px-4 sm:px-6'
const TILES = pickFeatures('learn', 'classes', 'tests', 'updates', 'doubts', 'chats', 'groups', 'material', 'library', 'cart', 'leaders', 'planner')

function Section({ title, to, children }) {
  const { t } = useI18n()
  return (
    <section className={`${wrap} py-5 sm:py-7`}>
      <div className="mb-3 flex items-baseline justify-between gap-4">
        <h2 className="text-[1.4rem] font-bold text-slate-900 sm:text-2xl">{t(title)}</h2>
        {to && <Link to={to} className="inline-flex shrink-0 items-center gap-1 font-semibold text-brand-600 hover:underline">{t('See all')} <ArrowRight className="h-4 w-4" /></Link>}
      </div>
      {children}
    </section>
  )
}

/** The newest from several boards, so one busy board does not fill the home page. */
const mix = (items) => { const count = {}; const some = items.filter((x) => (count[x.board] = (count[x.board] ?? 0) + 1) <= 2); return (some.length >= 6 ? some : items).slice(0, 6) }

function LiveUpdates() {
  const [kind, setKind] = useState('')
  const { data, error, reload } = useUpdates({ limit: 60, ...(kind && { kind }) })
  if (error) return <LoadError message={error} onRetry={reload} />
  return (
    <div className="grid items-start gap-4 lg:grid-cols-[1fr_340px]">
      <div className="min-w-0 space-y-3">
        <KindChips value={kind} onChange={setKind} />
        {!data ? <Skeletons count={4} className="h-20" grid="grid gap-2" /> : <UpdateList items={mix(data.items)} />}
        {data && <CheckedAt boards={data.boards} />}
      </div>
      {data && <ExamDates exams={data.exams} limit={5} />}
    </div>
  )
}

export default function HomePage() {
  usePageMeta('', 'Free lessons, NCERT books, mock tests and live exam updates in English, Hindi and Punjabi.')
  const { t } = useI18n()
  const { user } = useAuth()
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const { data, error, reload } = useLoad(() => Promise.all([studyApi.get('/products', { sort: 'discount', per_page: 8 }), studyApi.get('/categories', { per_page: 50 })]).then(([products, categories]) => ({ products: products.data, exams: categories.data.filter((c) => !/^class \d+$/i.test(c.name)) })), [])
  const tiles = user?.role === 'admin' ? TILES.filter((x) => !x.to.startsWith('/dashboard') || x.badge === 'chats') : TILES

  return (
    <>
      <div className={`${wrap} pt-4 sm:pt-6`}><JobSlides /></div>
      <section className="pb-5 pt-6 sm:pb-7 sm:pt-9">
        <div className={wrap}>
          <h1 className="max-w-[22ch] text-[clamp(1.75rem,5vw,3rem)] font-bold leading-[1.15] text-slate-900">{user ? t('Hello, {name}. What will you study today?', { name: user.name.split(' ')[0] }) : t('Study for school and government exams, free')}</h1>
          <form className="mt-4 flex max-w-xl gap-2" onSubmit={(e) => { e.preventDefault(); navigate(`/products${search.trim() ? `?search=${encodeURIComponent(search.trim())}` : ''}`) }}>
            <span className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-500" />
              <input aria-label={t('Search notes and test series')} placeholder={t('Search notes and test series')} value={search} onChange={(e) => setSearch(e.target.value)} className="h-12 w-full rounded-xl border border-slate-300 bg-white pl-10 pr-3 placeholder-slate-400" />
            </span>
            <button type="submit" className="h-12 rounded-xl bg-brand-500 px-5 font-semibold text-white hover:bg-brand-600">{t('Search')}</button>
          </form>
        </div>
      </section>

      <div className={wrap}><div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6"><FeatureTiles items={tiles} /></div></div>

      <Section title="Live exam updates" to="/updates"><LiveUpdates /></Section>
      <div className={`${wrap} space-y-4 py-2`}><NotifyCard /><DailyQuizCard /></div>
      <Section title="Study by exam syllabus"><ExamGrid /></Section>
      <Section title="Learn from basic to exam level" to="/learn"><div className="mb-3"><LanguageButtons /></div><CourseGrid /></Section>
      <Section title="Choose your class"><ClassGrid /></Section>

      {error ? <div className={`${wrap} py-6`}><LoadError message={error} onRetry={reload} /></div> : (
        <>
          <Section title="Competitive exams" to="/categories">
            {!data ? <Skeletons className="h-16" /> : (
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
                {data.exams.map((c) => (
                  <Link key={c.id} to={`/tests?category_id=${c.id}`} className="neon-card p-4">
                    <span className="block font-display text-lg font-bold text-slate-900">{c.name}</span>
                    <span className="hidden text-slate-500 sm:block">{c.description}</span>
                  </Link>
                ))}
              </div>
            )}
          </Section>
          <Section title={data?.products.some((p) => p.price > 0) ? 'Best offers' : 'Free notes and test series'} to="/products?sort=discount">
            {!data ? <Skeletons count={4} className="h-72" grid="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4" /> : <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">{data.products.map((p) => <ProductCard key={p.id} product={p} />)}</div>}
          </Section>
        </>
      )}
    </>
  )
}
