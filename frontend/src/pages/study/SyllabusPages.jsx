import { ArrowLeft, ArrowRight, CheckCircle2, Download, ListChecks, Newspaper } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { LinkButton, LoadError, page, PageTitle, Skeletons } from '../../components/study/bits'
import LanguageButtons from '../../components/ui/LanguageButtons'
import { COURSES } from '../../data/learn'
import { EXAMS, sectionLessons } from '../../data/syllabus'
import useLoad from '../../hooks/useLoad'
import usePageMeta from '../../hooks/usePageMeta'
import { InLanguage, useI18n } from '../../i18n'
import { studyApi } from '../../services/studyService'
import { Book, readDone, usePick } from './LearnPages'
import { useStartTest } from './TestsPages'

/** Every lesson of the exam by its key ("course/lesson"), or undefined while the courses load. */
function useLessons(exam) {
  const [state, setState] = useState({})
  useEffect(() => {
    if (!exam) return
    let live = true
    const ids = new Set(exam.sections.flatMap(sectionLessons).map((k) => k.split('/')[0]))
    Promise.all(COURSES.filter((c) => ids.has(c.id)).map((c) => c.load())).then(
      (all) => live && setState({ id: exam.id, lessons: Object.fromEntries(all.flatMap(({ default: c }) => c.lessons.map((l) => [`${c.id}/${l.id}`, l]))) }),
      () => live && setState({ id: exam.id, error: true }),
    )
    return () => { live = false }
  }, [exam])
  return state.id === exam?.id ? state : {}
}

function Pattern({ exam }) {
  const { t } = useI18n()
  const pick = usePick()
  return (
    <>
      <div className="grid gap-4 md:grid-cols-2">
        {exam.papers.map((p, i) => (
          <table key={i} className="w-full self-start text-left text-slate-700">
            <caption className="mb-1 text-left text-lg font-bold text-slate-900">{pick(p.name)} · {t('{n} min', { n: p.minutes })}</caption>
            <thead><tr className="border-b border-slate-300 text-sm text-slate-500"><th scope="col" className="py-1.5 font-medium">{t('Subject')}</th><th scope="col" className="py-1.5 text-right font-medium">{t('Questions')}</th></tr></thead>
            <tbody>
              {p.parts.map(([name, n], j) => <tr key={j} className="border-b border-slate-200"><td className="py-1.5 pr-3">{pick(name)}</td><td className="py-1.5 text-right font-semibold">{n}</td></tr>)}
              {p.parts.length > 1 && <tr className="font-bold text-slate-900"><td className="py-1.5">{t('Total')}</td><td className="py-1.5 text-right">{p.parts.reduce((sum, [, n]) => sum + n, 0)}</td></tr>}
            </tbody>
          </table>
        ))}
      </div>
      <p className="mt-3 font-medium text-slate-800">{pick(exam.marking)}</p>
      <p className="mt-1 text-slate-600">{t('Current affairs change every day, so they are not in the book or the tests. Read them on the Current affairs page.')} <Link to="/current-affairs" className="font-medium text-brand-600 underline">{t('Current affairs')}</Link></p>
      <p className="mt-1 text-slate-500">{pick(exam.note)} <a href={exam.source} target="_blank" rel="noreferrer" className="font-medium text-brand-600 underline">{t('Official website')}</a></p>
    </>
  )
}

function Tests({ examId }) {
  const { t } = useI18n()
  const [start, busy] = useStartTest()
  const { data, error, reload } = useLoad(async () => {
    const category = (await studyApi.get('/categories', { per_page: 50 })).data.find((c) => c.slug === examId)
    if (!category) return { category: null }
    const [full, subject, daily] = await Promise.all([studyApi.get('/exams', { category_id: category.id, kind: 'full' }), studyApi.get('/exams', { category_id: category.id, kind: 'subject' }), studyApi.get('/daily-quiz', { category_id: category.id })])
    return { category, daily, tests: [...full.data, ...subject.data].reverse() }
  }, [examId])
  if (error) return <LoadError message={error} onRetry={reload} />
  if (!data) return <Skeletons count={4} className="h-16" grid="grid gap-3 sm:grid-cols-2" />
  if (!data.category) return <p className="text-slate-500">{t('No tests here yet')}</p>
  const rows = (kind) => data.tests.filter((x) => (x.kind === 'full') === (kind === 'full'))
  return (
    <div className="space-y-5">
      {data.daily && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4">
          <span><b className="block text-lg text-slate-900">{t('Daily quiz')}</b><span className="text-slate-500">{t('{n} questions, {min} minutes. One attempt today.', { n: data.daily.questions_count, min: data.daily.duration_minutes })}</span></span>
          {data.daily.attempt?.status === 'submitted' ? <LinkButton to={`/attempts/${data.daily.attempt.id}`} variant="secondary">{t('See your answers')}</LinkButton>
            : <button type="button" disabled={busy} onClick={() => start(data.daily.id)} className="rounded-full bg-brand-500 px-5 py-2.5 font-semibold text-white disabled:opacity-60">{t('Start quiz')}</button>}
        </div>
      )}
      {[['full', 'Full mocks'], ['subject', 'By subject']].map(([kind, label]) => rows(kind).length > 0 && (
        <div key={kind}>
          <h3 className="mb-2 text-lg font-bold text-slate-900">{t(label)}</h3>
          <ul className="grid gap-2.5 sm:grid-cols-2">
            {rows(kind).map((x) => (
              <li key={x.id}><Link to={`/tests/${x.slug}`} className="neon-card flex items-center gap-3 p-3.5"><ListChecks className="h-5 w-5 shrink-0 text-brand-600" /><span className="min-w-0 flex-1"><b className="block text-slate-900">{x.title}</b><span className="text-sm text-slate-500">{t('{n} questions', { n: x.questions_count })} · {t('{n} min', { n: x.duration_minutes })}</span></span><ArrowRight className="h-4 w-4 shrink-0 text-brand-600" /></Link></li>
            ))}
          </ul>
        </div>
      ))}
      <Link to={`/tests?category_id=${data.category.id}`} className="inline-flex items-center gap-1 font-semibold text-brand-600 hover:underline">{t('See all')} <ArrowRight className="h-4 w-4" /></Link>
    </div>
  )
}

export function SyllabusPage() {
  const { exam: id } = useParams()
  const { t, lang } = useI18n()
  const pick = usePick()
  const exam = EXAMS.find((e) => e.id === id)
  const { lessons, error } = useLessons(exam)
  usePageMeta(exam && `${pick(exam.title)}: ${t('Syllabus')}`)
  if (!exam || error) return <div className={page}><LoadError message={t('This course could not be opened.')} /></div>
  const done = readDone()
  const all = [...new Set(exam.sections.flatMap(sectionLessons))]
  const heading = 'mb-3 mt-9 text-2xl font-bold text-slate-900'

  return (
    <div className={`${page} max-w-4xl`}>
      <Link to="/learn" className="mb-3 inline-flex items-center gap-1 font-medium text-brand-600 hover:underline"><ArrowLeft className="h-4 w-4" /> {t('Learn')}</Link>
      <PageTitle title={`${exam.icon} ${pick(exam.title)}`} lead={pick(exam.about)} action={<LanguageButtons />} />
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <a href={`/notes/${exam.id}-${lang}.pdf`} download className="inline-flex items-center gap-2 rounded-full bg-brand-500 px-5 py-3 font-semibold text-white hover:bg-brand-600"><Download className="h-5 w-5" /> {t('Download the full book (PDF)')}</a>
        <a href="#tests" className="font-semibold text-brand-600 underline">{t('Go to quiz and mock tests')}</a>
        <span className="text-slate-600">{t('{a} of {b} lessons done', { a: all.filter((k) => done.includes(k)).length, b: all.length })}</span>
      </div>

      <h2 className={heading}>{t('Exam pattern')}</h2>
      <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6"><Pattern exam={exam} /></section>

      <h2 className={heading}>{t('Syllabus, topic by topic')}</h2>
      {!lessons ? <Skeletons count={5} className="h-16" grid="grid gap-3" /> : (
        <div className="space-y-3">
          {exam.sections.map((s, i) => {
            const keys = sectionLessons(s)
            return (
              <details key={i} open={i === 0} className="group rounded-2xl border border-slate-200 bg-white">
                <summary className="flex cursor-pointer items-center justify-between gap-3 p-4 sm:px-6"><b className="font-display text-lg text-slate-900 sm:text-xl">{pick(s.title)}</b><span className="shrink-0 text-slate-500">{keys.filter((k) => done.includes(k)).length}/{keys.length}</span></summary>
                <ol className="space-y-4 border-t border-slate-200 p-4 sm:px-6">
                  {s.topics.map(([name, ...links], j) => (
                    <li key={j}>
                      <h3 className="font-semibold text-slate-900">{j + 1}. {pick(name)}</h3>
                      <ul className="mt-1.5 flex flex-wrap gap-2">
                        {links.map((k) => (
                          <li key={k}>
                            {k.startsWith('/') ? <Link to={k} className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-slate-300 px-3 py-1.5 text-slate-800 hover:border-brand-500"><Newspaper className="h-4 w-4 text-brand-600" /> {t('Exam updates')}</Link>
                              : <Link to={`/learn/${k}`} className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-slate-300 px-3 py-1.5 text-slate-800 hover:border-brand-500">{done.includes(k) && <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-label={t('Done')} />}{pick(lessons[k].title)}</Link>}
                          </li>
                        ))}
                      </ul>
                    </li>
                  ))}
                </ol>
              </details>
            )
          })}
        </div>
      )}
      <p className="mt-3 text-slate-600">{t('Each lesson has notes, examples and a short quiz.')}</p>

      <h2 id="tests" className={`${heading} scroll-mt-24`}>{t('Quiz and mock tests')}</h2>
      <Tests examId={exam.id} />
    </div>
  )
}

/** The whole syllabus as one book, for scripts/make-notes-pdf.mjs. */
export function SyllabusPrintPage() {
  const [params] = useSearchParams()
  const { exam: id } = useParams()
  const exam = EXAMS.find((e) => e.id === id)
  const { lessons } = useLessons(exam)
  if (!lessons) return null
  const book = { ...exam, lessons: exam.sections.flatMap((s) => sectionLessons(s).map((k, i) => ({ ...lessons[k], ...(i === 0 && { part: s.title }) }))) }
  return <InLanguage lang={params.get('lang') ?? 'en'}><Book course={book}><PatternPage exam={exam} /></Book></InLanguage>
}

function PatternPage({ exam }) {
  const { t } = useI18n()
  return <section className="print-lesson"><h2 className="mb-4 text-3xl font-extrabold text-slate-900">{t('Exam pattern')}</h2><Pattern exam={exam} /></section>
}
