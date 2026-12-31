import { Bookmark, ChevronLeft, ChevronRight, Clock, CloudOff, Grid3x3 } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import { Link, useParams } from 'react-router-dom'
import { duration, LoadError, page } from '../../components/study/bits'
import RichText from '../../components/study/RichText'
import BrandLogo from '../../components/ui/BrandLogo'
import Button from '../../components/ui/Button'
import ConfirmDialog from '../../components/ui/ConfirmDialog'
import FullPageSpinner from '../../components/ui/FullPageSpinner'
import useLoad from '../../hooks/useLoad'
import usePageMeta from '../../hooks/usePageMeta'
import { LANGUAGES } from '../../config/site'
import { useI18n } from '../../i18n'
import { apiErrorMessage } from '../../services/api'
import { studyApi } from '../../services/studyService'

const OPTION_TYPES = ['single', 'multiple', 'true_false', 'assertion', 'match']

/** The question in the chosen language. Anything not translated stays in English; option keys never change, so answers carry over. */
function inLanguage(q, lang) {
  const tr = q.translations?.[lang]
  if (!tr) return { ...q, lang: 'en' }
  return {
    ...q, lang, body: tr.body ?? q.body, passage: tr.passage ?? q.passage, explanation: tr.explanation ?? q.explanation,
    options: q.options.map((o) => ({ ...o, text: tr.options?.[o.key] ?? o.text })),
    correct: tr.answers?.length ? tr.answers : q.correct,
  }
}

function LanguageSwitch({ questions }) {
  const { lang, setLang, t } = useI18n()
  const codes = Object.keys(LANGUAGES).filter((code) => code === 'en' || questions.some((q) => q.translations?.[code]))
  if (codes.length < 2) return null
  return (
    <div role="group" aria-label={t('Question language')} className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
      {codes.map((code) => <button key={code} type="button" lang={code} aria-pressed={lang === code} onClick={() => setLang(code)} className={`min-h-9 rounded-md px-3 font-medium ${lang === code ? 'bg-brand-500 text-white' : 'text-slate-600 hover:bg-slate-100'}`}>{LANGUAGES[code]}</button>)}
    </div>
  )
}

export default function AttemptPage() {
  const { id } = useParams()
  const { data, error, reload } = useLoad(() => studyApi.get(`/attempts/${id}`), [id])
  usePageMeta(data?.exam.title)

  if (error) return <div className={page}><LoadError message={error} onRetry={reload} /></div>
  if (!data) return <FullPageSpinner />
  return data.status === 'running' ? <Paper key={data.id} attempt={data} onDone={reload} /> : <Result attempt={data} />
}

// Answers the server has not confirmed yet, kept in the browser so a reload or crash cannot lose them.
const backupKey = (id) => `studyhub_attempt_${id}`
function readBackup(id) {
  try {
    return JSON.parse(localStorage.getItem(backupKey(id))) ?? {}
  } catch {
    return {}
  }
}

function Paper({ attempt, onDone }) {
  const { lang, t } = useI18n()
  const [backup] = useState(() => readBackup(attempt.id))
  const [answers, setAnswers] = useState(() => Object.fromEntries(attempt.questions.map((q) => [q.id, backup[q.id] ?? { answer: q.answer ?? [], marked: q.marked, seconds: q.seconds }])))
  const [index, setIndex] = useState(0)
  const [visited, setVisited] = useState(() => new Set([attempt.questions[0].id]))
  const [left, setLeft] = useState(attempt.seconds_left)
  const [offline, setOffline] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [palette, setPalette] = useState(false)
  const endsAt = useRef(Date.now() + attempt.seconds_left * 1000)
  const dirty = useRef(new Set(attempt.questions.map((q) => q.id).filter((id) => backup[id])))
  const state = useRef(answers)
  state.current = answers
  const saving = useRef(null)
  const shownAt = useRef(Date.now())
  const finished = useRef(false)
  const q = inLanguage(attempt.questions[index], lang)
  const mine = answers[q.id]

  const keepBackup = useCallback(() => {
    try {
      if (dirty.current.size) localStorage.setItem(backupKey(attempt.id), JSON.stringify(Object.fromEntries([...dirty.current].map((id) => [id, state.current[id]]))))
      else localStorage.removeItem(backupKey(attempt.id))
    } catch {
      // storage is full or blocked; the server copy still works
    }
  }, [attempt.id])

  // Send changed answers until none are left. Failures stay queued and are retried, so a dropped connection loses nothing.
  const flush = useCallback(() => {
    if (saving.current) return saving.current
    if (!dirty.current.size) return Promise.resolve()
    const run = async () => {
      while (dirty.current.size) {
        const id = [...dirty.current].at(-1) // newest first
        const a = state.current[id]
        try {
          const res = await studyApi.put(`/attempts/${attempt.id}/answer`, { question_id: id, answer: a.answer.filter((x) => String(x).trim() !== ''), marked: a.marked, seconds: Math.round(a.seconds) })
          if (state.current[id] === a) dirty.current.delete(id) // unless it changed while saving
          keepBackup()
          endsAt.current = Date.now() + res.seconds_left * 1000
          setOffline(false)
        } catch (e) {
          if (e.response?.status === 422 && e.response.data?.errors?.attempt) {
            dirty.current.clear()
            keepBackup()
            if (!finished.current) {
              finished.current = true
              toast(e.response.data.errors.attempt[0])
              onDone()
            }
            return
          }
          setOffline(true)
          return
        }
      }
    }
    saving.current = run().finally(() => {
      saving.current = null
    })
    return saving.current
  }, [attempt.id, keepBackup, onDone])

  const change = (patch) => {
    const spent = (Date.now() - shownAt.current) / 1000
    shownAt.current = Date.now()
    const next = { ...state.current, [q.id]: { ...state.current[q.id], ...patch, seconds: state.current[q.id].seconds + spent } }
    state.current = next
    setAnswers(next)
    dirty.current.delete(q.id)
    dirty.current.add(q.id)
    keepBackup()
  }

  const submit = useCallback(async () => {
    if (finished.current) return
    setSubmitting(true)
    await flush()
    if (dirty.current.size) await flush()
    if (finished.current) return
    try {
      if (dirty.current.size && endsAt.current > Date.now()) throw new Error('offline')
      await studyApi.post(`/attempts/${attempt.id}/submit`)
      finished.current = true
      dirty.current.clear()
      keepBackup()
      onDone()
    } catch (e) {
      toast.error(e.message === 'offline' ? t('Some answers are not saved yet. Check your connection and submit again.') : apiErrorMessage(e))
      setSubmitting(false)
      setConfirm(false)
    }
  }, [attempt.id, flush, keepBackup, onDone, t])

  useEffect(() => {
    const timer = setInterval(() => {
      const seconds = Math.max(0, Math.ceil((endsAt.current - Date.now()) / 1000))
      setLeft(seconds)
      if (seconds === 0 && !finished.current) submit()
    }, 1000)
    const saver = setInterval(() => dirty.current.size && flush(), 1500)
    return () => {
      clearInterval(timer)
      clearInterval(saver)
      dirty.current.size && flush()
    }
  }, [flush, submit])

  const go = (n) => {
    if (n < 0 || n >= attempt.questions.length) return
    change({}) // records the time spent here
    setIndex(n)
    setVisited((v) => new Set(v).add(attempt.questions[n].id))
    setPalette(false)
    window.scrollTo({ top: 0 })
  }
  const pick = (key) => {
    if (q.type === 'multiple') change({ answer: mine.answer.includes(key) ? mine.answer.filter((k) => k !== key) : [...mine.answer, key] })
    else change({ answer: [key] })
    flush()
  }

  const answered = (id) => answers[id].answer.some((x) => String(x).trim() !== '')
  const count = attempt.questions.filter((x) => answered(x.id)).length

  return (
    <div className="min-h-screen pb-24">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-3 px-4 sm:px-6">
          <span className="hidden md:block"><BrandLogo /></span>
          <h1 className="min-w-0 flex-1 truncate text-lg font-bold text-slate-900 md:text-center">{attempt.exam.title}</h1>
          {offline && <span className="inline-flex items-center gap-1 text-sm text-amber-700"><CloudOff className="h-4 w-4" /> {t('Saving…')}</span>}
          <span role="timer" className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 font-display text-lg font-bold tabular-nums ${left <= 60 ? 'bg-red-50 text-red-700' : 'bg-slate-100 text-slate-900'}`}><Clock className="h-4 w-4" /> {duration(left)}</span>
        </div>
      </header>

      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[1fr_280px]">
        <main>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <p className="text-slate-500">{t('Question {n} of {total}', { n: index + 1, total: attempt.questions.length })} · {t(q.subject)}{q.type === 'multiple' && ` · ${t('more than one answer')}`}{q.source && ` · ${t(q.source)}`}</p>
            <LanguageSwitch questions={attempt.questions} />
          </div>
          {q.lang !== lang && <p className="mb-2 text-sm text-slate-500">{t('This question comes in one language only.')}</p>}
          <div lang={q.lang}>
          {q.passage && <div className="mt-3 rounded-xl border border-slate-200 bg-white p-4 text-slate-600"><RichText>{q.passage}</RichText></div>}
          <p className="mb-5 mt-2 text-xl font-semibold leading-snug text-slate-900"><RichText>{q.body}</RichText></p>
          {OPTION_TYPES.includes(q.type) ? (
            <div className="grid gap-2.5" role={q.type === 'multiple' ? 'group' : 'radiogroup'} aria-label={t('Options')}>
              {q.options.map((o, i) => {
                const on = mine.answer.includes(o.key)
                return (
                  <button key={o.key} type="button" role={q.type === 'multiple' ? 'checkbox' : 'radio'} aria-checked={on} onClick={() => pick(o.key)} className={`omr-option ${on ? 'is-on' : ''}`}>
                    <span className={`bubble ${on ? 'bubble-on' : ''}`}>{'ABCDEF'[i]}</span><RichText>{o.text}</RichText>
                  </button>
                )
              })}
            </div>
          ) : (
            <input aria-label={t('Your answer')} autoComplete="off" inputMode={q.type === 'numerical' ? 'decimal' : 'text'} placeholder={t(q.type === 'numerical' ? 'Type a number' : 'Type your answer')} maxLength={200} value={mine.answer[0] ?? ''} onChange={(e) => change({ answer: [e.target.value] })} className="w-full max-w-sm rounded-xl border border-slate-300 bg-white px-4 py-3 text-lg placeholder-slate-400" />
          )}
          </div>
          {answered(q.id) && <button type="button" onClick={() => change({ answer: [] })} className="mt-3 text-slate-500 underline hover:text-slate-900">{t('Clear answer')}</button>}
        </main>

        <aside className={`${palette ? 'block' : 'hidden'} lg:block`}>
          <div className="rounded-xl border border-slate-200 bg-white p-4 lg:sticky lg:top-20">
            <p className="mb-3 text-slate-600">{t('{n} answered, {left} left', { n: count, left: attempt.questions.length - count })}</p>
            <div className="grid grid-cols-6 gap-2 lg:grid-cols-5">
              {attempt.questions.map((x, i) => (
                <button key={x.id} type="button" onClick={() => go(i)} aria-label={`Question ${i + 1}${answered(x.id) ? ', answered' : ''}${answers[x.id].marked ? ', marked' : ''}`} aria-current={i === index}
                  className={`bubble relative h-10 w-10 ${answered(x.id) ? 'bubble-on' : visited.has(x.id) ? 'border-[#c5322a]' : ''} ${i === index ? 'outline outline-2 outline-offset-2 outline-[var(--brand-text)]' : ''}`}>
                  {i + 1}
                  {answers[x.id].marked && <span className="absolute -right-1 -top-1 h-3.5 w-3.5 rounded-full border-2 border-[var(--card)] bg-[#f0b400]" />}
                </button>
              ))}
            </div>
            <p className="mt-3 text-sm text-slate-500">{t('Filled: answered. Red ring: seen, not answered. Yellow dot: marked.')}</p>
            <Button className="mt-4 w-full" onClick={() => setConfirm(true)}>{t('Submit test')}</Button>
          </div>
        </aside>
      </div>

      <footer className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center gap-1 px-3 py-3 sm:gap-2 sm:px-6">
          <Button variant="secondary" disabled={index === 0} onClick={() => go(index - 1)}><ChevronLeft className="h-4 w-4" /> <span className="hidden sm:inline">{t('Previous')}</span></Button>
          <Button variant="ghost" aria-pressed={mine.marked} onClick={() => change({ marked: !mine.marked })}><Bookmark className={`h-4 w-4 ${mine.marked ? 'fill-[#f0b400] text-[#f0b400]' : ''}`} /> <span className="sr-only sm:not-sr-only">{t(mine.marked ? 'Marked' : 'Mark')}</span></Button>
          <Button variant="ghost" className="lg:hidden" aria-expanded={palette} onClick={() => setPalette(!palette)}><Grid3x3 className="h-4 w-4" /> {count}/{attempt.questions.length}</Button>
          <span className="flex-1" />
          {index < attempt.questions.length - 1 ? <Button onClick={() => go(index + 1)}>{t('Next')} <ChevronRight className="h-4 w-4" /></Button> : <Button onClick={() => setConfirm(true)}>{t('Submit test')}</Button>}
        </div>
      </footer>

      <ConfirmDialog open={confirm} onClose={() => setConfirm(false)} onConfirm={submit} loading={submitting} title={t('Submit this test?')} confirmLabel={t('Submit test')} cancelLabel={t('Cancel')}
        message={[t('You answered {n} of {total} questions.', { n: count, total: attempt.questions.length }), attempt.questions.some((x) => answers[x.id].marked) && t('Some are still marked.'), t('You cannot change answers after submitting.')].filter(Boolean).join(' ')} />
    </div>
  )
}

function Result({ attempt }) {
  const { lang, t } = useI18n()
  const { result: r, exam } = attempt
  const questions = attempt.questions.map((q) => inLanguage(q, lang))
  const [filter, setFilter] = useState('all')
  const shown = questions.map((q, i) => ({ ...q, n: i + 1 })).filter((q) => filter === 'all' || (filter === 'wrong' ? q.is_correct === false : filter === 'right' ? q.is_correct : q.is_correct == null))

  return (
    <div className={page}>
      <Link to="/dashboard/tests" className="text-brand-600 hover:underline">{t('My tests')}</Link>
      <h1 className="mt-1 text-3xl font-bold text-slate-900">{exam.title}</h1>
      <div className="mt-5 grid gap-6 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 lg:grid-cols-[auto_1fr]">
        <div className="lg:border-r lg:border-slate-200 lg:pr-8">
          <p className="text-slate-500">{t('Your score')}</p>
          <p className="font-display text-6xl font-extrabold text-slate-900">{r.score}<span className="text-2xl font-bold text-slate-500"> / {r.max_score}</span></p>
        </div>
        <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          {[['Right', r.correct], ['Wrong', r.wrong], ['Skipped', r.skipped], ['Accuracy', r.accuracy == null ? '–' : `${r.accuracy}%`], ['Time taken', duration(r.seconds_taken)], ['Rank', t('{rank} of {total}', { rank: r.rank, total: r.participants })]].map(([k, v]) => <div key={k}><dt className="text-slate-500">{t(k)}</dt><dd className="font-display text-xl font-bold text-slate-900">{v}</dd></div>)}
          {r.percentile != null && <div><dt className="text-slate-500">{t('Percentile')}</dt><dd className="font-display text-xl font-bold text-slate-900">{r.percentile}</dd></div>}
        </dl>
      </div>

      {r.subjects.length > 1 && (
        <section className="mt-8">
          <h2 className="mb-3 text-xl font-bold text-slate-900">{t('By subject')}</h2>
          <ul className="grid gap-3">
            {r.subjects.map((s) => (
              <li key={s.subject} className="grid gap-1 sm:grid-cols-[200px_1fr_auto] sm:items-center sm:gap-4">
                <span className="font-medium text-slate-900">{t(s.subject)}</span>
                <span className="flex h-3 overflow-hidden rounded-full bg-slate-200" role="img" aria-label={`${s.correct} right and ${s.wrong} wrong out of ${s.total}`}><span className="bg-[#12805c]" style={{ width: `${(s.correct / s.total) * 100}%` }} /><span className="border-l-2 border-[var(--page)] bg-[#c5322a]" style={{ width: `${(s.wrong / s.total) * 100}%` }} /></span>
                <span className="text-slate-600">{t('{right} right, {wrong} wrong of {total}', { right: s.correct, wrong: s.wrong, total: s.total })} · {duration(s.seconds)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-8">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3"><h2 className="text-xl font-bold text-slate-900">{t('Solutions')}</h2><LanguageSwitch questions={questions} /></div>
          <div className="flex flex-wrap gap-1">{[['all', 'All'], ['wrong', 'Wrong'], ['skipped', 'Skipped'], ['right', 'Right']].map(([k, v]) => <button key={k} type="button" aria-pressed={filter === k} onClick={() => setFilter(k)} className={`rounded-full px-4 py-1.5 font-medium ${filter === k ? 'bg-brand-500 text-white' : 'text-slate-600 hover:bg-slate-100'}`}>{t(v)}</button>)}</div>
        </div>
        {shown.length === 0 && <p className="text-slate-500">{t('No questions in this group.')}</p>}
        <ol className="space-y-4">
          {shown.map((q) => (
            <li key={q.id} lang={q.lang} className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
              <p className="mb-1 text-slate-500">{t('Question {n}', { n: q.n })} · {q.is_correct == null ? t('Skipped') : q.is_correct ? <b className="text-emerald-700">{t('Right')}, +{q.marks}</b> : <b className="text-red-700">{t('Wrong')}{q.marks < 0 && `, −${Math.abs(q.marks)}`}</b>}</p>
              {q.passage && <p className="mb-2 text-slate-600"><RichText>{q.passage}</RichText></p>}
              <p className="mb-3 text-lg font-semibold text-slate-900"><RichText>{q.body}</RichText></p>
              {OPTION_TYPES.includes(q.type) ? (
                <div className="grid gap-2">
                  {q.options.map((o, i) => {
                    const ok = q.correct.includes(o.key)
                    const chosen = q.answer?.includes(o.key)
                    const look = ok ? 'ok' : chosen ? 'bad' : ''
                    return <div key={o.key} className={`omr-option ${look && `is-${look}`}`}><span className={`bubble ${look && `bubble-${look}`}`}>{'ABCDEF'[i]}</span><span><RichText>{o.text}</RichText>{chosen && <i className="ml-2 text-sm text-slate-500">{t('your answer')}</i>}</span></div>
                  })}
                </div>
              ) : <p className="text-slate-700">{t('Correct answer')}: <b className="text-emerald-700">{q.correct[0]}</b>{q.answer && <> · {t('You wrote')}: <b className="text-slate-900">{q.answer[0]}</b></>}</p>}
              {q.explanation && <p className="mt-3 border-t border-slate-200 pt-3 text-slate-600"><RichText>{q.explanation}</RichText></p>}
            </li>
          ))}
        </ol>
      </section>
    </div>
  )
}
