import { Clock, Lock } from 'lucide-react'
import { useState } from 'react'
import toast from 'react-hot-toast'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { LinkButton, LoadError, page as pageClass, PageTitle, Skeletons, Tabs } from '../../components/study/bits'
import Button from '../../components/ui/Button'
import EmptyState from '../../components/ui/EmptyState'
import { Select } from '../../components/ui/Input'
import Pagination from '../../components/ui/Pagination'
import { useAuth } from '../../context/AuthContext'
import useLoad from '../../hooks/useLoad'
import usePageMeta from '../../hooks/usePageMeta'
import { useI18n } from '../../i18n'
import { apiErrorMessage } from '../../services/api'
import { studyApi } from '../../services/studyService'
import { formatCurrency, formatDateTime } from '../../utils/format'

export function useStartTest() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [busy, setBusy] = useState(false)
  const start = async (examId) => {
    if (!user) return navigate('/login', { state: { from: location } })
    setBusy(true)
    try {
      navigate(`/attempts/${(await studyApi.post(`/exams/${examId}/start`)).attempt_id}`)
    } catch (e) {
      toast.error(apiErrorMessage(e))
      setBusy(false)
    }
  }
  return [start, busy]
}

export function DailyQuizCard() {
  const { user } = useAuth()
  const { t } = useI18n()
  const [exam, setExam] = useState(() => localStorage.getItem('quiz_exam') || '')
  const { data } = useLoad(() => studyApi.get('/daily-quiz', exam ? { category_id: exam } : {}), [user?.id, exam])
  const categories = useLoad(() => studyApi.get('/categories', { per_page: 50 }), []).data?.data ?? []
  const choose = (id) => { localStorage.setItem('quiz_exam', id); setExam(id) }
  const [start, busy] = useStartTest()
  if (!data) return null
  const done = data.attempt?.status === 'submitted'
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 text-slate-800">
      <div>
        <div className="mb-1 flex flex-wrap items-center gap-3">
          <h2 className="text-xl font-bold">{t('Daily quiz')}</h2>
          <select aria-label={t('Pick your exam')} value={data.category_id ?? ''} onChange={(e) => choose(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-2 py-1 font-semibold text-slate-800">
            {!data.category_id && <option value="">{t('All exams')}</option>}
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
        <p>{done ? t('You scored {score} out of {max}. A new quiz opens at midnight.', { score: data.attempt.score, max: data.attempt.max_score }) : t('{n} questions, {min} minutes. One attempt today.', { n: data.questions_count, min: data.duration_minutes })}</p>
      </div>
      {done ? <Link to={`/attempts/${data.attempt.id}`} className="rounded-[10px] bg-brand-500 px-5 py-2.5 font-semibold text-white">{t('See your answers')}</Link>
        : <button type="button" disabled={busy} onClick={() => start(data.id)} className="rounded-[10px] bg-brand-500 px-5 py-2.5 font-semibold text-white disabled:opacity-60">{t('Start quiz')}</button>}
    </div>
  )
}

const KINDS = [['', 'All'], ['full', 'Full mocks'], ['subject', 'By subject'], ['topic', 'By topic']]

export function TestsPage() {
  usePageMeta('Mock tests', 'Timed mock tests with negative marking, solutions and rank.')
  const { t } = useI18n()
  const [params, setParams] = useSearchParams()
  const { user } = useAuth()
  const { data, error, loading, reload } = useLoad(() => studyApi.get('/exams', Object.fromEntries(params)), [params.toString(), user?.id])
  const categories = useLoad(() => studyApi.get('/categories', { per_page: 50 }), [])
  const update = (key, value) => {
    const next = new URLSearchParams(params)
    value ? next.set(key, value) : next.delete(key)
    if (key !== 'page') next.delete('page')
    setParams(next)
  }

  return (
    <div className={pageClass}>
      <PageTitle title={t('Mock tests')} lead={t('The clock runs on our server and wrong answers cost marks, as in the real exam.')} />
      <DailyQuizCard />
      <div className="my-6 flex flex-wrap items-center justify-between gap-3">
        <Tabs value={params.get('kind') || ''} onChange={(k) => update('kind', k)} items={KINDS.map(([k, v]) => [k, t(v)])} />
        <div className="w-44"><Select aria-label={t('Exams')} value={params.get('category_id') || ''} onChange={(e) => update('category_id', e.target.value)}><option value="">{t('All exams')}</option>{categories.data?.data.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></div>
      </div>
      {error ? <LoadError message={error} onRetry={reload} /> : loading ? <Skeletons /> : data.data.length === 0 ? <EmptyState title={t('No tests here yet')} message={t('Try another exam or type.')} /> : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {data.data.map((e) => (
              <Link key={e.id} to={`/tests/${e.slug}`} className="neon-card flex flex-col p-5">
                <span className="text-slate-500">{[e.category, e.subject].filter(Boolean).map((x) => t(x)).join(' · ')}</span>
                <span className="mt-1 font-display text-xl font-bold text-slate-900">{e.title}</span>
                <span className="mt-3 text-slate-600">{t('{n} questions', { n: e.questions_count })} · {t('{n} min', { n: e.duration_minutes })}</span>
                <span className="text-slate-600">{t('Right')} +{e.marks_correct}{e.marks_wrong > 0 && `, ${t('Wrong')} −${e.marks_wrong}`}</span>
                <span className="mt-4 font-semibold">{e.is_free ? <span className="text-emerald-700">{t('Free')}</span> : e.unlocked ? <span className="text-emerald-700">{t('Unlocked')}</span> : <span className="inline-flex items-center gap-1.5 text-slate-700"><Lock className="h-4 w-4" /> In {e.product?.name}</span>}</span>
              </Link>
            ))}
          </div>
          <Pagination meta={data} onPageChange={(p) => update('page', String(p))} />
        </>
      )}
    </div>
  )
}

export function TestDetailPage() {
  const { slug } = useParams()
  const { user } = useAuth()
  const { t } = useI18n()
  const { data: e, error, reload } = useLoad(() => studyApi.get(`/exams/${slug}`), [slug, user?.id])
  const [start, busy] = useStartTest()
  usePageMeta(e?.title)
  if (error) return <div className={pageClass}><LoadError message={error} onRetry={reload} /></div>
  if (!e) return <div className={pageClass}><Skeletons count={1} className="h-80" grid="" /></div>
  const running = e.attempts.find((a) => a.status === 'running')
  const spent = e.max_attempts && e.attempts.length >= e.max_attempts && !running

  return (
    <div className={pageClass}>
      <PageTitle title={e.title} lead={[e.category, e.subject, `${e.difficulty} level`].filter(Boolean).map((x) => t(x)).join(' · ')} />
      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
          <dl className="grid grid-cols-2 gap-4 border-b border-slate-200 pb-5 sm:grid-cols-4">
            {[['Questions', e.questions_count], ['Time', t('{n} min', { n: e.duration_minutes })], ['Right answer', `+${e.marks_correct}`], ['Wrong answer', e.marks_wrong > 0 ? `−${e.marks_wrong}` : t('No penalty')]].map(([k, v]) => <div key={k}><dt className="text-slate-500">{t(k)}</dt><dd className="font-display text-xl font-bold text-slate-900">{v}</dd></div>)}
          </dl>
          <h2 className="mb-2 mt-5 text-lg font-bold text-slate-900">{t('Before you start')}</h2>
          <p className="max-w-[65ch] whitespace-pre-line text-slate-600">{(e.instructions ?? '').split('\n').map((line) => t(line)).join('\n')}</p>
          <p className="mt-3 text-slate-600">{t('You can switch between English, Hindi and Punjabi at any time during the test.')}</p>
          {(e.opens_at || e.closes_at) && <p className="mt-3 text-slate-600">{e.opens_at && `Opens ${formatDateTime(e.opens_at)}. `}{e.closes_at && `Closes ${formatDateTime(e.closes_at)}.`}</p>}
          <div className="mt-6">
            {!e.unlocked ? <LinkButton to={`/products/${e.product.slug}`}><Lock className="h-4 w-4" /> Get {e.product.name} for {formatCurrency(e.product.price, e.product.currency)}</LinkButton>
              : <Button size="lg" loading={busy} disabled={!!spent} onClick={() => start(e.id)}>{t(running ? 'Resume test' : spent ? 'No attempts left' : 'Start test')}</Button>}
          </div>
        </section>
        <section>
          <h2 className="mb-2 text-lg font-bold text-slate-900">{t('Your attempts')}</h2>
          {e.attempts.length === 0 ? <p className="text-slate-500">{t(user ? 'None yet.' : 'Log in to save your scores.')}</p> : (
            <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
              {e.attempts.map((a) => <li key={a.id}><Link to={`/attempts/${a.id}`} className="flex items-center justify-between px-4 py-3 hover:bg-slate-50"><span className="text-slate-600">{formatDateTime(a.started_at)}</span><b className="text-slate-900">{a.status === 'running' ? <span className="inline-flex items-center gap-1"><Clock className="h-4 w-4" /> {t('Running')}</span> : `${a.score} / ${a.max_score}`}</b></Link></li>)}
            </ul>
          )}
        </section>
      </div>
    </div>
  )
}

export function MyTestsPage() {
  const [page, setPage] = useState(1)
  const { data, error, reload } = useLoad(() => studyApi.get('/attempts', { page }), [page])
  if (error) return <LoadError message={error} onRetry={reload} />
  return (
    <div className="max-w-4xl">
      <PageTitle title="My tests" action={<LinkButton to="/tests" variant="secondary">Find a test</LinkButton>} />
      {!data ? <Skeletons className="h-14" grid="grid gap-2" /> : data.data.length === 0 ? <EmptyState title="No tests taken yet" message="Your scores and solutions will be kept here." action={<LinkButton to="/tests">Take a free test</LinkButton>} /> : (
        <>
          <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
            {data.data.map((a) => (
              <li key={a.id}><Link to={`/attempts/${a.id}`} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 hover:bg-slate-50">
                <span><b className="block text-slate-900">{a.title}</b><span className="text-slate-500">{formatDateTime(a.started_at)}</span></span>
                {a.status === 'running' ? <b className="text-amber-700">Resume</b> : <span className="text-right"><b className="block text-slate-900">{a.score} / {a.max_score}</b><span className="text-slate-500">{a.correct} right, {a.wrong} wrong, {a.skipped} skipped</span></span>}
              </Link></li>
            ))}
          </ul>
          <Pagination meta={data} onPageChange={setPage} />
        </>
      )}
    </div>
  )
}

export function LeaderboardPage() {
  usePageMeta('Leaderboard')
  const { t } = useI18n()
  const { user } = useAuth()
  const [period, setPeriod] = useState('week')
  const { data, error, reload } = useLoad(() => studyApi.get('/leaderboard', { period }), [period, user?.id])
  return (
    <div className={pageClass}>
      <PageTitle title={t('Leaderboard')} lead="Points come from finished tests, the daily quiz, and answers other students found useful." />
      <Tabs value={period} onChange={setPeriod} items={[['week', 'This week'], ['month', 'This month'], ['all', 'All time']]} />
      <div className="mt-5 max-w-2xl">
        {error ? <LoadError message={error} onRetry={reload} /> : !data ? <Skeletons className="h-12" grid="grid gap-2" /> : data.top.length === 0 ? <EmptyState title="Nobody has scored yet" message="Finish the daily quiz to take the first place." action={<LinkButton to="/tests">Go to the quiz</LinkButton>} /> : (
          <>
            {data.me && <p className="mb-3 text-slate-600">You are number <b className="text-slate-900">{data.me.rank}</b> with <b className="text-slate-900">{data.me.xp}</b> points.</p>}
            <ol className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
              {data.top.map((r) => <li key={r.rank} className={`flex items-center gap-3 px-4 py-2.5 ${r.user.id === user?.id ? 'bg-brand-50' : ''}`}><span className={`bubble ${r.rank <= 3 ? 'bubble-on' : ''}`}>{r.rank}</span><span className="flex-1 font-medium text-slate-900">{r.user.name}</span><span className="font-semibold tabular-nums text-slate-700">{r.xp}</span></li>)}
            </ol>
          </>
        )}
      </div>
    </div>
  )
}
