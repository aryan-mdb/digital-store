import { ArrowRight, BookOpen, ListChecks, MessageCircleQuestion, Search } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import ProductCard from '../../components/ProductCard'
import { LoadError, Skeletons } from '../../components/study/bits'
import useLoad from '../../hooks/useLoad'
import usePageMeta from '../../hooks/usePageMeta'
import { useI18n } from '../../i18n'
import { studyApi } from '../../services/studyService'
import { ClassGrid } from '../study/ClassPages'
import { CourseGrid, LanguageButtons } from '../study/LearnPages'
import { DailyQuizCard } from '../study/TestsPages'

function Section({ title, to, children }) {
  const { t } = useI18n()
  return (
    <section className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
      <div className="mb-4 flex items-baseline justify-between gap-4">
        <h2 className="text-2xl font-bold text-slate-900">{t(title)}</h2>
        {to && <Link to={to} className="inline-flex shrink-0 items-center gap-1 font-medium text-brand-600 hover:underline">{t('See all')} <ArrowRight className="h-4 w-4" /></Link>}
      </div>
      {children}
    </section>
  )
}

export default function HomePage() {
  usePageMeta('', 'Free NCERT books for classes 1 to 12, notes, mock tests and a daily quiz for competitive exams.')
  const { t } = useI18n()
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const { data, error, reload } = useLoad(() => Promise.all([studyApi.get('/products', { sort: 'discount', per_page: 8 }), studyApi.get('/categories', { per_page: 50 })]).then(([products, categories]) => ({ products: products.data, exams: categories.data.filter((c) => !/^class \d+$/i.test(c.name)) })), [])

  return (
    <>
      <section className="bg-[#1b2f8f] text-white">
        <div className="mx-auto max-w-6xl px-4 py-9 sm:px-6 sm:py-14">
          <h1 className="max-w-[20ch] text-[clamp(2rem,5vw,3.25rem)] font-extrabold leading-[1.12]">{t('Books, notes and tests in one place')}</h1>
          <p className="mt-3 max-w-[52ch] text-lg text-white/90">{t('Free NCERT books for classes 1 to 12, and practice for competitive exams.')}</p>
          <form className="mt-6 flex max-w-xl gap-2" onSubmit={(e) => { e.preventDefault(); navigate(`/products${search.trim() ? `?search=${encodeURIComponent(search.trim())}` : ''}`) }}>
            <span className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-500" />
              <input aria-label={t('Search notes and test series')} placeholder={t('Search notes and test series')} value={search} onChange={(e) => setSearch(e.target.value)} className="h-12 w-full rounded-[10px] border border-transparent bg-white pl-10 pr-3 placeholder-slate-400" />
            </span>
            <button type="submit" className="h-12 rounded-[10px] bg-[#ffe14d] px-5 font-bold text-[#141a32] hover:bg-[#ffd21f]">{t('Search')}</button>
          </form>
        </div>
      </section>

      <Section title="Learn from basic to exam level" to="/learn"><div className="mb-4"><LanguageButtons /></div><CourseGrid /></Section>
      <Section title="Choose your class"><ClassGrid /></Section>

      {error ? <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6"><LoadError message={error} onRetry={reload} /></div> : (
        <>
          <Section title={data?.products.some((p) => p.price > 0) ? 'Best offers' : 'Free notes and test series'} to="/products?sort=discount">
            {!data ? <Skeletons count={4} className="h-72" grid="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4" /> : <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">{data.products.map((p) => <ProductCard key={p.id} product={p} />)}</div>}
          </Section>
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
        </>
      )}

      <div className="mx-auto max-w-6xl px-4 py-4 sm:px-6"><DailyQuizCard /></div>

      <Section title="Free to use">
        <div className="grid gap-3 md:grid-cols-3">
          {[[BookOpen, 'NCERT books', 'Read every chapter here, in English, Hindi or Punjabi where NCERT has it.', '/classes'], [ListChecks, 'Mock tests', 'Timed like the real paper, with solutions.', '/tests'], [MessageCircleQuestion, 'Doubts', 'Post a question and get answers from others.', '/doubts']].map(([Icon, title, text, to]) => (
            <Link key={to} to={to} className="neon-card flex gap-4 p-5"><Icon className="h-7 w-7 shrink-0 text-brand-600" /><span><b className="block font-display text-lg text-slate-900">{t(title)}</b><span className="text-slate-600">{t(text)}</span></span></Link>
          ))}
        </div>
      </Section>
    </>
  )
}
