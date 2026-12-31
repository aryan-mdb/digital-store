import { ArrowLeft, ArrowRight, CheckCircle2, Download, Lightbulb } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { LinkButton, LoadError, page, PageTitle, Skeletons } from '../../components/study/bits'
import LessonPlayer from '../../components/study/LessonPlayer'
import ExamGrid from '../../components/study/ExamGrid'
import LanguageButtons from '../../components/ui/LanguageButtons'
import { COURSES } from '../../data/learn'
import useLoad from '../../hooks/useLoad'
import usePageMeta from '../../hooks/usePageMeta'
import { InLanguage, useI18n } from '../../i18n'
import { lessonPdf, studyApi } from '../../services/studyService'

const LEVELS = { 1: 'Basic', 2: 'Medium', 3: 'Advanced' }
const DONE = 'studyhub_lessons_done'
export const readDone = () => { try { return JSON.parse(localStorage.getItem(DONE)) ?? [] } catch { return [] } }
const markDone = (key) => { const all = readDone(); if (!all.includes(key)) localStorage.setItem(DONE, JSON.stringify([...all, key])) }

/** Picks the reader's language from [English, Hindi, Punjabi]. A plain string is the same in all three. */
export function usePick() {
  const { lang } = useI18n()
  return useCallback((x) => (typeof x === 'string' ? x : x[{ en: 0, hi: 1, pa: 2 }[lang] ?? 0]), [lang])
}

function useCourse(id) {
  const [state, setState] = useState({})
  useEffect(() => {
    const found = COURSES.find((c) => c.id === id)
    if (!found) return setState({ id, error: true })
    let live = true
    found.load().then((m) => live && setState({ id, course: m.default }), () => live && setState({ id, error: true }))
    return () => { live = false }
  }, [id])
  return state.id === id ? state : {}
}

// What stands on each cover: a small piece of what the course teaches.
const COVERS = { 'maths-tricks': '×11', 'indian-history': '1857', punjab: '5 ਆਬ', 'vitamins-science': 'Vit C', reasoning: 'A→Z', polity: 'Art 21', english: 'a / an', 'maths-syllabus': 'π', 'reasoning-syllabus': '2, 4, ?', 'general-awareness': 'GK', geography: '82½°', science: 'H₂O', 'punjabi-language': 'ੳ ਅ', 'english-exam': 'Aa', computer: 'Ctrl' }

/** Courses as books: a row to slide on a phone, or all of them at once with full. */
export function CourseGrid({ full = false }) {
  const { t } = useI18n()
  const pick = usePick()
  const done = readDone()
  return (
    <div className={full ? 'grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 lg:grid-cols-5 lg:gap-x-4' : 'shelf'}>
      {(full ? COURSES : COURSES.slice(0, 10)).map((c, i) => {
        const finished = done.filter((k) => k.startsWith(`${c.id}/`)).length
        return (
          <Link key={c.id} to={`/learn/${c.id}`} className="block text-slate-900">
            <span className="cover" style={{ background: `var(--tint-${(i % 4) + 1})` }} aria-hidden>{COVERS[c.id] ?? c.icon}</span>
            <b className="mt-2.5 block font-display text-lg leading-tight">{pick(c.title)}</b><span className="text-sm text-slate-500">{finished ? t('{a} of {b} done', { a: finished, b: c.count }) : t('{n} lessons', { n: c.count })}</span>
          </Link>
        )
      })}
    </div>
  )
}

export function LearnPage() {
  usePageMeta('Learn', 'Free lessons in English, Hindi and Punjabi: maths tricks, history, Punjab, vitamins, reasoning, polity and grammar.')
  const { t } = useI18n()
  return (
    <div className={page}>
      <PageTitle title={t('Learn from basic to exam level')} lead={t('Watch, read, then test yourself. Every lesson is free.')} action={<LanguageButtons />} />
      <h2 className="mb-3 text-2xl font-bold text-slate-900">{t('Study by exam syllabus')}</h2>
      <ExamGrid />
      <h2 className="mb-3 mt-8 text-2xl font-bold text-slate-900">{t('All courses')}</h2>
      <CourseGrid full />
      <AddedLessons />
    </div>
  )
}

/** Lessons that staff made in the AI studio, newest first. */
function AddedLessons() {
  const { t } = useI18n()
  const pick = usePick()
  const { data } = useLoad(() => studyApi.get('/lessons'), [])
  const done = readDone()
  if (!data?.length) return null
  return (
    <section className="mt-8">
      <h2 className="mb-3 text-2xl font-bold text-slate-900">{t('New lessons')}</h2>
      <ul className="grid gap-3 sm:grid-cols-2">
        {data.map((l) => <li key={l.id}><Link to={`/lessons/${l.slug}`} className="neon-card flex items-center gap-4 p-4"><span className="min-w-0 flex-1"><b className="block font-display text-lg leading-snug text-slate-900">{pick(l.title)}</b><span className="text-slate-500">{t(l.subject)} · {t(LEVELS[l.level])}</span></span>{done.includes(`new/${l.slug}`) ? <CheckCircle2 className="h-6 w-6 shrink-0 text-emerald-600" aria-label={t('Done')} /> : <ArrowRight className="h-5 w-5 shrink-0 text-brand-600" />}</Link></li>)}
      </ul>
    </section>
  )
}

export function AddedLessonPage() {
  const { slug } = useParams()
  const { t, lang } = useI18n()
  const pick = usePick()
  const { data: lesson, error, status, reload } = useLoad(() => studyApi.get(`/lessons/${slug}`), [slug])
  usePageMeta(lesson && pick(lesson.title))
  const finish = useCallback(() => markDone(`new/${slug}`), [slug])
  if (error) return <div className={page}><LoadError message={status === 404 ? t('This lesson does not exist.') : error} onRetry={reload} /></div>
  if (!lesson) return <div className={page}><Skeletons count={1} className="h-96" grid="" /></div>
  return (
    <article className={`${page} max-w-4xl`}>
      <Link to="/learn" className="mb-3 inline-flex items-center gap-1 font-medium text-brand-600 hover:underline"><ArrowLeft className="h-4 w-4" /> {t('All courses')}</Link>
      <PageTitle title={pick(lesson.title)} lead={`${t(lesson.subject)} · ${t(LEVELS[lesson.level])}`} action={<LanguageButtons />} />
      <LessonPlayer key={`${lesson.id}-${lang}`} lesson={lesson} pick={pick} onEnd={finish} />
      <a href={lessonPdf(lesson.slug, lang)} className="btn-ghost-neon mt-5"><Download className="h-4 w-4" /> {t('Download notes (PDF)')}</a>
      <h2 className="mb-3 mt-8 text-2xl font-bold text-slate-900">{t('Read the notes')}</h2>
      <div className="space-y-4"><Notes lesson={lesson} /></div>
      <Quiz key={lesson.id} quiz={lesson.quiz} onDone={finish} />
      <p className="mt-6 text-sm text-slate-500">{t('Written with AI and checked by our team. Found a mistake? Tell us on the contact page.')}</p>
    </article>
  )
}

export function CoursePage() {
  const { course: id } = useParams()
  const { t, lang } = useI18n()
  const pick = usePick()
  const { course, error } = useCourse(id)
  usePageMeta(course && pick(course.title))
  if (error) return <div className={page}><LoadError message={t('This course could not be opened.')} /></div>
  if (!course) return <div className={page}><Skeletons className="h-24" /></div>
  const done = readDone()
  return (
    <div className={`${page} max-w-4xl`}>
      <Link to="/learn" className="mb-3 inline-flex items-center gap-1 font-medium text-brand-600 hover:underline"><ArrowLeft className="h-4 w-4" /> {t('All courses')}</Link>
      <PageTitle title={`${course.icon} ${pick(course.title)}`} lead={pick(course.about)} action={<LanguageButtons />} />
      <a href={`/notes/${course.id}-${lang}.pdf`} download className="btn-ghost-neon mb-5 inline-flex items-center gap-2 rounded-full px-4 py-2.5"><Download className="h-4 w-4" /> {t('Download notes (PDF)')}</a>
      <ol className="space-y-2.5">
        {course.lessons.map((l, i) => (
          <li key={l.id}>
            <Link to={`/learn/${course.id}/${l.id}`} className="neon-card flex items-center gap-4 p-4">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl font-display text-lg font-bold bg-brand-50 text-brand-600">{i + 1}</span>
              <span className="min-w-0 flex-1"><b className="block font-display text-lg text-slate-900">{pick(l.title)}</b><span className="text-slate-500">{t(LEVELS[l.level])} · {t('{n} topics', { n: l.slides.length })}</span></span>
              {done.includes(`${course.id}/${l.id}`) ? <CheckCircle2 className="h-6 w-6 text-emerald-600" aria-label={t('Done')} /> : <ArrowRight className="h-5 w-5 text-brand-600" />}
            </Link>
          </li>
        ))}
      </ol>
    </div>
  )
}

/** The written notes of one lesson, on the page and in the PDF. */
export function Notes({ lesson }) {
  const { t } = useI18n()
  const pick = usePick()
  return lesson.slides.map((s, i) => (
    <section key={i} className="lesson-note rounded-[14px] border border-slate-200 bg-white p-4 sm:p-6">
      <h3 className="flex items-center gap-3 text-xl font-bold text-slate-900"><span className="text-3xl" aria-hidden>{s.a}</span> {pick(s.h)}</h3>
      <div className="mt-3 space-y-2.5 text-lg leading-relaxed text-slate-700">{s.l.map((l, j) => <p key={j}>{pick(l)}</p>)}</div>
      {s.x?.length > 0 && <div className="mt-4 rounded-lg bg-slate-100 p-4"><b className="mb-1 block text-sm text-slate-600">{t('Example')}</b>{s.x.map((x, j) => <p key={j} className="font-display text-lg font-semibold text-slate-900">{pick(x)}</p>)}</div>}
      {s.k && <p className="mt-4 flex gap-2.5 rounded-lg bg-amber-50 p-4 font-semibold text-slate-800"><Lightbulb className="mt-0.5 h-5 w-5 shrink-0" aria-hidden /> <span><span className="sr-only">{t('Remember')}: </span>{pick(s.k)}</span></p>}
    </section>
  ))
}

function Quiz({ quiz, onDone }) {
  const { t } = useI18n()
  const pick = usePick()
  const [answers, setAnswers] = useState({})
  const right = quiz.filter((q, i) => answers[i] === q[2]).length
  const answer = (i, j) => {
    const now = { ...answers, [i]: j }
    setAnswers(now)
    if (Object.keys(now).length === quiz.length) onDone()
  }
  return (
    <section className="mt-8">
      <h2 className="mb-3 text-2xl font-bold text-slate-900">{t('Check yourself')}</h2>
      <div className="space-y-4">
        {quiz.map(([question, options, correct, why], i) => (
          <fieldset key={i} className="rounded-[14px] border border-slate-200 bg-white p-4 sm:p-5">
            <legend className="float-left mb-3 w-full text-lg font-bold text-slate-900">{i + 1}. {pick(question)}</legend>
            <div className="clear-both grid gap-2 sm:grid-cols-2">
              {options.map((o, j) => {
                const open = answers[i] === undefined
                const look = open ? 'border-slate-300 hover:border-brand-500' : j === correct ? 'border-emerald-600 bg-emerald-50 text-emerald-700' : j === answers[i] ? 'border-rose-500 bg-rose-50 text-rose-700' : 'border-slate-200 opacity-70'
                return <button key={j} type="button" disabled={!open} onClick={() => answer(i, j)} className={`rounded-full border-2 px-4 py-2.5 text-left font-medium text-slate-900 ${look}`}>{String.fromCharCode(65 + j)}. {pick(o)}</button>
              })}
            </div>
            {answers[i] !== undefined && <p role="status" className="mt-3 text-slate-700"><b>{t(answers[i] === correct ? 'Correct.' : 'Not right.')}</b> {pick(why)}</p>}
          </fieldset>
        ))}
      </div>
      {Object.keys(answers).length === quiz.length && <p role="status" className="mt-4 flex flex-wrap items-center gap-3 text-lg font-bold text-slate-900">{t('You got {a} of {b}', { a: right, b: quiz.length })} <button type="button" onClick={() => setAnswers({})} className="font-medium text-brand-600 underline">{t('Try again')}</button></p>}
    </section>
  )
}

export function LessonPage() {
  const { course: id, lesson: lessonId } = useParams()
  const { t, lang } = useI18n()
  const pick = usePick()
  const { course, error } = useCourse(id)
  const at = course?.lessons.findIndex((l) => l.id === lessonId) ?? -1
  const lesson = course?.lessons[at]
  usePageMeta(lesson && `${pick(lesson.title)}, ${pick(course.title)}`)
  useEffect(() => { window.scrollTo({ top: 0 }) }, [lessonId]) // braces: new browsers return a promise here
  const finish = useCallback(() => markDone(`${id}/${lessonId}`), [id, lessonId])
  if (error || (course && !lesson)) return <div className={page}><LoadError message={t('This lesson does not exist.')} /></div>
  if (!course) return <div className={page}><Skeletons count={1} className="h-96" grid="" /></div>
  const before = course.lessons[at - 1]
  const after = course.lessons[at + 1]

  return (
    <article className={`${page} max-w-4xl`}>
      <Link to={`/learn/${course.id}`} className="mb-3 inline-flex items-center gap-1 font-medium text-brand-600 hover:underline"><ArrowLeft className="h-4 w-4" /> {pick(course.title)}</Link>
      <PageTitle title={`${at + 1}. ${pick(lesson.title)}`} action={<LanguageButtons />} />
      <LessonPlayer key={`${lesson.id}-${lang}`} lesson={lesson} pick={pick} onEnd={finish} />
      <h2 className="mb-3 mt-8 text-2xl font-bold text-slate-900">{t('Read the notes')}</h2>
      <div className="space-y-4"><Notes lesson={lesson} /></div>
      <Quiz key={lesson.id} quiz={lesson.quiz} onDone={finish} />
      <nav className="mt-8 flex flex-wrap justify-between gap-3" aria-label={t('Lessons')}>
        {before ? <LinkButton to={`/learn/${course.id}/${before.id}`} variant="secondary"><ArrowLeft className="h-4 w-4" /> {t('Previous')}</LinkButton> : <span />}
        {after ? <LinkButton to={`/learn/${course.id}/${after.id}`}>{pick(after.title)} <ArrowRight className="h-4 w-4" /></LinkButton> : <LinkButton to="/learn">{t('All courses')}</LinkButton>}
      </nav>
    </article>
  )
}

/** Plain pages that scripts/make-notes-pdf.mjs prints to PDF: ?lang=en, hi, pa or all. */
export function CoursePrintPage() {
  const [params] = useSearchParams()
  const { course } = useCourse(useParams().course)
  const wanted = params.get('lang') ?? 'en'
  if (!course) return null
  return (wanted === 'all' ? ['pa', 'hi', 'en'] : [wanted]).map((lang) => <InLanguage key={lang} lang={lang}><Book course={course} /></InLanguage>)
}

export function Book({ course, children }) {
  const { t } = useI18n()
  const pick = usePick()
  return (
    <div className="print-book">
      <header className="print-cover" style={course.lessons.length > 20 ? { padding: '8mm 18mm' } : undefined}>
        <span className="text-8xl">{course.icon}</span>
        <h1 className="mt-6 text-5xl font-extrabold leading-tight">{pick(course.title)}</h1>
        <p className="mt-4 text-2xl">{pick(course.about)}</p>
        <ol className={`list-decimal pl-6 ${course.lessons.length > 20 ? 'mt-6 columns-2 gap-10 text-sm leading-5' : 'mt-10 space-y-1.5 text-xl'}`}>{course.lessons.map((l, i) => <li key={`${i}-${l.id}`}>{pick(l.title)}</li>)}</ol>
        <p className="mt-5 text-lg font-bold">Aryan Bishnoi Study Hub</p>
      </header>
      {children}
      {course.lessons.map((l, i) => (
        <section key={`${i}-${l.id}`} className="print-lesson">
          {l.part && <p className="print-part mb-6 rounded-xl p-4 text-2xl font-bold text-slate-900">{pick(l.part)}</p>}
          <h2 className="mb-4 text-3xl font-extrabold text-slate-900">{i + 1}. {pick(l.title)}</h2>
          <div className="space-y-3"><Notes lesson={l} /></div>
          <div className="lesson-note mt-4">
            <h3 className="mb-2 text-xl font-bold text-slate-900">{t('Check yourself')}</h3>
            {l.quiz.map(([q, options], j) => <p key={j} className="mb-2 text-slate-800"><b>{j + 1}. {pick(q)}</b><br />{options.map((o, k) => `(${String.fromCharCode(65 + k)}) ${pick(o)}`).join('   ')}</p>)}
            <p className="text-slate-600">{t('Answers')}: {l.quiz.map((q, j) => `${j + 1}-${String.fromCharCode(65 + q[2])}`).join(', ')}</p>
          </div>
        </section>
      ))}
    </div>
  )
}
