import { ArrowRight, CheckCircle2, Users } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import ProductCard from '../../components/ProductCard'
import { LinkButton, LoadError, Skeletons } from '../../components/study/bits'
import useLoad from '../../hooks/useLoad'
import usePageMeta from '../../hooks/usePageMeta'
import { useI18n } from '../../i18n'
import { studyApi } from '../../services/studyService'

const SAMPLE = {
  exam: 'SSC · Quantitative Aptitude',
  body: 'A price rises by 20% and then falls by 20%. What is the net change?',
  options: [['A', 'No change'], ['B', '2% decrease'], ['C', '4% decrease'], ['D', '4% increase']],
  correct: 'C',
  why: '1.2 × 0.8 = 0.96, so the price ends 4% lower. The fall is taken on the bigger number.',
}

function SampleQuestion() {
  const [picked, setPicked] = useState(null)
  const look = (key) => (!picked ? '' : key === SAMPLE.correct ? 'ok' : key === picked ? 'bad' : '')

  return (
    <section aria-label="Try a question" className="rounded-2xl border border-slate-200 bg-white p-5 shadow-[var(--lift)] sm:p-6">
      <p className="text-slate-500">{SAMPLE.exam}</p>
      <p className="mb-4 mt-1 text-lg font-semibold text-slate-900">{SAMPLE.body}</p>
      <div className="grid gap-2">
        {SAMPLE.options.map(([key, text]) => (
          <button key={key} type="button" disabled={!!picked} onClick={() => setPicked(key)} className={`omr-option ${look(key) && `is-${look(key)}`}`}>
            <span className={`bubble ${look(key) && `bubble-${look(key)}`}`}>{key}</span><span>{text}</span>
          </button>
        ))}
      </div>
      <div aria-live="polite" className="mt-4 min-h-12 text-slate-600">
        {picked ? <><b className={picked === SAMPLE.correct ? 'text-emerald-700' : 'text-red-700'}>{picked === SAMPLE.correct ? 'Correct.' : 'Not quite.'}</b> {SAMPLE.why}</> : 'Fill a bubble to check your answer.'}
      </div>
    </section>
  )
}

function Section({ title, to, children }) {
  const { t } = useI18n()
  return (
    <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="mb-4 flex items-baseline justify-between gap-4">
        <h2 className="text-2xl font-bold text-slate-900">{t(title)}</h2>
        <Link to={to} className="inline-flex shrink-0 items-center gap-1 font-medium text-brand-600 hover:underline">{t('See all')} <ArrowRight className="h-4 w-4" /></Link>
      </div>
      {children}
    </section>
  )
}

export default function HomePage() {
  usePageMeta('', 'Buy exam notes, take timed mock tests, get doubts solved and study with others.')
  const { t } = useI18n()
  const { data, error, reload } = useLoad(
    () => Promise.all([
      studyApi.get('/categories', { per_page: 12 }), studyApi.get('/products', { featured: 1, per_page: 4 }),
      studyApi.get('/exams', { free: 1 }), studyApi.get('/communities'),
    ]).then(([categories, products, exams, communities]) => ({ categories: categories.data, products: products.data, exams: exams.data.slice(0, 3), communities: communities.data.slice(0, 3) })), [])

  return (
    <>
      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-12 sm:px-6 lg:grid-cols-[1.1fr_1fr] lg:py-16">
          <div>
            <h1 className="text-[clamp(2.3rem,5.6vw,3.9rem)] font-extrabold leading-[1.08] text-slate-900">{t('Practise like it is')} <span className="marker">{t('exam day.')}</span></h1>
            <p className="mt-5 max-w-[48ch] text-lg text-slate-600">{t('Notes you can finish, timed tests that mark like the real paper, and people to ask when you are stuck.')}</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <LinkButton to="/tests">{t('Take a free test')}</LinkButton>
              <LinkButton to="/products" variant="secondary">{t('See study material')}</LinkButton>
            </div>
          </div>
          <SampleQuestion />
        </div>
      </section>

      {error ? <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6"><LoadError message={error} onRetry={reload} /></div> : (
        <>
          <Section title="Pick your exam" to="/categories">
            {!data ? <Skeletons className="h-20" /> : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {data.categories.map((c) => (
                  <Link key={c.id} to={`/products?category_id=${c.id}`} className="neon-card p-4">
                    <span className="font-display text-lg font-bold text-slate-900">{c.name}</span>
                    <span className="block text-slate-500">{c.description}</span>
                  </Link>
                ))}
              </div>
            )}
          </Section>
          <Section title="Free tests to start with" to="/tests">
            {!data ? <Skeletons count={3} className="h-28" /> : (
              <ul className="divide-y divide-slate-100 overflow-hidden rounded-[14px] border border-slate-200 bg-white">
                {data.exams.map((e) => (
                  <li key={e.id}>
                    <Link to={`/tests/${e.slug}`} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 p-4 hover:bg-slate-50">
                      <span className="font-semibold text-slate-900">{e.title}</span>
                      <span className="text-slate-500">{e.questions_count} questions · {e.duration_minutes} min · {e.category}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Section>
          <Section title="Notes and packs" to="/products">
            {!data ? <Skeletons count={4} className="h-72" grid="grid gap-4 sm:grid-cols-2 lg:grid-cols-4" /> : <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{data.products.map((p) => <ProductCard key={p.id} product={p} />)}</div>}
          </Section>
          {data?.communities.length > 0 && (
            <Section title="Communities" to="/communities">
              <div className="grid gap-4 lg:grid-cols-3">
                {data.communities.map((c) => (
                  <Link key={c.id} to={`/communities/${c.slug}`} className="neon-card p-4">
                    <span className="font-display text-lg font-bold text-slate-900">{c.name}</span>
                    <span className="mt-1 block text-slate-500">{c.description}</span>
                    <span className="mt-3 inline-flex items-center gap-1.5 text-slate-600"><Users className="h-4 w-4" /> {c.members_count} {c.members_count === 1 ? 'member' : 'members'}</span>
                  </Link>
                ))}
              </div>
            </Section>
          )}
        </>
      )}

      <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="grid gap-6 rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 md:grid-cols-3">
          {[['Marked fairly', 'The timer and marking run on our server, with negative marking where the exam has it.'], ['Yours to keep', 'Notes you buy stay in your library with your bookmarks and page saved.'], ['Safe to join', 'Nobody sees your phone or email, and you choose who can message you.']].map(([title, text]) => (
            <div key={title}>
              <h3 className="flex items-center gap-2 text-lg font-bold text-slate-900"><CheckCircle2 className="h-5 w-5 text-emerald-600" /> {title}</h3>
              <p className="mt-1 text-slate-600">{text}</p>
            </div>
          ))}
        </div>
      </section>
    </>
  )
}
