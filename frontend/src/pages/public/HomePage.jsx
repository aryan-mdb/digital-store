import { ArrowRight } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import FeatureTiles from '../../components/layout/FeatureTiles'
import { pickFeatures } from '../../components/layout/menu'
import ProductCard from '../../components/ProductCard'
import { LoadError, Skeletons } from '../../components/study/bits'
import { AffairList, AffairsChecked, useAffairs } from '../../components/study/Affairs'
import ExamGrid from '../../components/study/ExamGrid'
import FindBox from '../../components/study/FindBox'
import JobSlides from '../../components/study/JobSlides'
import NotifyCard from '../../components/study/NotifyCard'
import { CheckedAt, ExamDates, KindChips, UpdateList, useUpdates } from '../../components/study/Updates'
import LanguageButtons from '../../components/ui/LanguageButtons'
import { useAuth } from '../../context/AuthContext'
import { EXAMS } from '../../data/syllabus'
import useLoad from '../../hooks/useLoad'
import usePageMeta from '../../hooks/usePageMeta'
import { useI18n } from '../../i18n'
import { studyApi } from '../../services/studyService'
import { ClassGrid } from '../study/ClassPages'
import { CourseGrid, usePick } from '../study/LearnPages'
import { DailyQuizCard } from '../study/TestsPages'

const wrap = 'mx-auto max-w-6xl px-4 sm:px-6'
const TILES = pickFeatures('learn', 'classes', 'tests', 'affairs', 'updates', 'doubts', 'chats', 'groups')

function Section({ title, to, children }) {
  const { t } = useI18n()
  return (
    <section className={`${wrap} py-7 sm:py-10`}>
      <div className="mb-4 flex items-baseline justify-between gap-4">
        <h2 className="text-[1.7rem] font-bold text-slate-900 sm:text-4xl">{t(title)}</h2>
        {to && <Link to={to} className="inline-flex shrink-0 items-center gap-1 font-semibold text-brand-600 hover:underline">{t('See all')} <ArrowRight className="h-4 w-4" /></Link>}
      </div>
      {children}
    </section>
  )
}

/** The newest from several boards, so one busy board does not fill the home page. */
const mix = (items) => { const count = {}; const some = items.filter((x) => (count[x.board] = (count[x.board] ?? 0) + 1) <= 2); return (some.length >= 5 ? some : items).slice(0, 5) }

function LiveUpdates() {
  const [kind, setKind] = useState('')
  const { data, error, reload } = useUpdates({ limit: 60, ...(kind && { kind }) })
  if (error) return <LoadError message={error} onRetry={reload} />
  return (
    <div className="grid items-start gap-4 lg:grid-cols-[1fr_360px] lg:gap-8">
      <div className="min-w-0 space-y-3">
        <KindChips value={kind} onChange={setKind} />
        {!data ? <Skeletons count={4} className="h-20" grid="grid gap-2" /> : <UpdateList items={mix(data.items)} />}
        {data && <CheckedAt boards={data.boards} />}
      </div>
      {data && <ExamDates exams={data.exams} limit={5} />}
    </div>
  )
}

function TodaysNews() {
  const { data, error, reload } = useAffairs({ limit: 5 })
  if (error) return <LoadError message={error} onRetry={reload} />
  if (!data) return <Skeletons count={4} className="h-16" grid="grid gap-2" />
  return <div className="max-w-4xl space-y-3"><AffairList items={data.items} /><AffairsChecked at={data.checked_at} /></div>
}

export default function HomePage() {
  usePageMeta('', 'Free lessons, NCERT books, mock tests and live exam updates in English, Hindi and Punjabi.')
  const { t } = useI18n()
  const { user } = useAuth()
  const pick = usePick()
  const { data, error, reload } = useLoad(() => Promise.all([studyApi.get('/products', { sort: 'discount', per_page: 4 }), studyApi.get('/categories', { per_page: 50 })]).then(([products, categories]) => ({ products: products.data, exams: categories.data.filter((c) => !/^class \d+$/i.test(c.name)) })), [])
  const exams = data?.exams ?? []
  const own = (name) => EXAMS.some((e) => e.title[0].startsWith(name)) // these have a syllabus page

  return (
    <>
      <div className={`${wrap} pt-2 sm:pt-3`}><JobSlides /></div>
      <section className={`${wrap} pb-6 pt-9 text-center sm:pb-9 sm:pt-16`}>
        <h1 className="mx-auto max-w-[20ch] text-[clamp(2rem,6vw,3.6rem)] font-bold leading-[1.05] text-slate-900">{user ? t('Hello, {name}. What will you study today?', { name: user.name.split(' ')[0] }) : t('Study for school and government exams, free')}</h1>
        <div className="mx-auto mt-6 max-w-2xl"><FindBox exams={exams} /></div>
        <div className="chips mt-4 sm:justify-center">
          {EXAMS.map((e) => <Link key={e.id} to={`/syllabus/${e.id}`} className="chip">{pick(e.title)}</Link>)}
          {exams.filter((c) => !own(c.name)).map((c) => <Link key={c.id} to={`/tests?category_id=${c.id}`} className="chip">{c.name}</Link>)}
        </div>
        <div className="mx-auto mt-8 max-w-4xl"><FeatureTiles items={TILES} className="grid-cols-4 sm:grid-cols-8" /></div>
      </section>

      <div className={`${wrap} space-y-3 pb-4`}><DailyQuizCard /><NotifyCard /></div>
      <Section title="Study by exam syllabus"><ExamGrid /></Section>
      <Section title="Current affairs" to="/current-affairs"><TodaysNews /></Section>
      <Section title="Live exam updates" to="/updates"><LiveUpdates /></Section>
      <Section title="Learn from basic to exam level" to="/learn"><div className="mb-4"><LanguageButtons /></div><CourseGrid /></Section>
      <Section title="Choose your class"><ClassGrid /></Section>
      {error ? <div className={`${wrap} py-6`}><LoadError message={error} onRetry={reload} /></div> : (
        <Section title={data?.products.some((p) => p.price > 0) ? 'Best offers' : 'Free notes and test series'} to="/products?sort=discount">
          {!data ? <Skeletons count={4} className="h-72" grid="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4" /> : <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">{data.products.map((p) => <ProductCard key={p.id} product={p} />)}</div>}
        </Section>
      )}
    </>
  )
}
