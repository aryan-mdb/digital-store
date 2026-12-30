import { AlertTriangle, BookOpen, Check, Download, FileQuestion, Loader2, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import { Link } from 'react-router-dom'
import Connections from '../../components/admin/Connections'
import { ago, LoadError, PageTitle, Skeletons } from '../../components/study/bits'
import Button from '../../components/ui/Button'
import { Input, Select } from '../../components/ui/Input'
import LanguageButtons from '../../components/ui/LanguageButtons'
import useLoad from '../../hooks/useLoad'
import { useI18n } from '../../i18n'
import { apiErrorMessage } from '../../services/api'
import { lessonPdf, studyApi } from '../../services/studyService'
import { Notes, usePick } from '../study/LearnPages'

const box = 'rounded-2xl border border-slate-200 bg-white p-5'
const SUBJECTS = ['Reasoning', 'Quantitative Aptitude', 'General Awareness', 'English', 'Punjabi', 'Hindi', 'Punjab History and Culture', 'General Science', 'Computer', 'Current Affairs']
const LEVELS = { 1: 'Basic', 2: 'Medium', 3: 'Advanced' }
const DAILY = { off: 'Off', draft: 'Write and wait for my check', publish: 'Write and publish by itself' }

function Forms({ onStart }) {
  const categories = useLoad(() => studyApi.get('/categories', { per_page: 50 }), []).data?.data ?? []
  const [q, setQ] = useState({ category_id: '', subject: SUBJECTS[0], topic: '', difficulty: 'medium', count: 10 })
  const [l, setL] = useState({ topic: '', subject: SUBJECTS[6], level: 1 })
  const [busy, setBusy] = useState('')
  const start = async (e, kind, body) => {
    e.preventDefault()
    setBusy(kind)
    try {
      await studyApi.post(`/admin/ai/${kind}`, body)
      toast.success('The AI has started. You can leave this page.')
      onStart()
    } catch (err) {
      toast.error(apiErrorMessage(err))
    }
    setBusy('')
  }
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <datalist id="subjects">{SUBJECTS.map((s) => <option key={s} value={s} />)}</datalist>
      <form className={`${box} space-y-3`} onSubmit={(e) => start(e, 'questions', { ...q, category_id: q.category_id || null, topic: q.topic || null })}>
        <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900"><FileQuestion className="h-5 w-5 text-brand-600" /> New questions</h2>
        <Select label="Exam" value={q.category_id} onChange={(e) => setQ({ ...q, category_id: e.target.value })}><option value="">Any exam</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>
        <Input label="Subject" list="subjects" required maxLength={120} value={q.subject} onChange={(e) => setQ({ ...q, subject: e.target.value })} />
        <Input label="Topic, if you want one" maxLength={160} placeholder="Percentage" value={q.topic} onChange={(e) => setQ({ ...q, topic: e.target.value })} />
        <div className="grid grid-cols-2 gap-3">
          <Select label="Difficulty" value={q.difficulty} onChange={(e) => setQ({ ...q, difficulty: e.target.value })}><option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option></Select>
          <Input label="How many (3 to 20)" type="number" min={3} max={20} required value={q.count} onChange={(e) => setQ({ ...q, count: Number(e.target.value) })} />
        </div>
        <Button type="submit" loading={busy === 'questions'}>Write questions</Button>
      </form>
      <form className={`${box} space-y-3`} onSubmit={(e) => start(e, 'lessons', l)}>
        <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900"><BookOpen className="h-5 w-5 text-brand-600" /> New lesson and PDF</h2>
        <Input label="What should it teach?" required minLength={3} maxLength={200} placeholder="Festivals of Punjab" value={l.topic} onChange={(e) => setL({ ...l, topic: e.target.value })} />
        <Input label="Subject" list="subjects" required maxLength={120} value={l.subject} onChange={(e) => setL({ ...l, subject: e.target.value })} />
        <Select label="Level" value={l.level} onChange={(e) => setL({ ...l, level: Number(e.target.value) })}>{Object.entries(LEVELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
        <p className="text-slate-600">You get a lesson that plays, notes, a quiz and a PDF, in English, Hindi and Punjabi.</p>
        <Button type="submit" loading={busy === 'lessons'}>Write lesson</Button>
      </form>
    </div>
  )
}

function Draft({ id, onDone, onClose }) {
  const { lang } = useI18n()
  const pick = usePick()
  const { data, error, reload } = useLoad(() => studyApi.get(`/admin/ai/drafts/${id}`), [id])
  const [off, setOff] = useState([])
  const [busy, setBusy] = useState(false)
  const panel = useRef(null)
  const loaded = !!data
  useEffect(() => { if (loaded) panel.current.scrollIntoView() }, [loaded])
  if (error) return <LoadError message={error} onRetry={reload} />
  if (!data) return <Skeletons count={2} grid="grid gap-3" />
  const { output, kind } = data
  const questions = output?.questions
  const keep = questions?.map((_, i) => i).filter((i) => !off.includes(i))
  const publish = async () => {
    setBusy(true)
    try {
      const res = await studyApi.post(`/admin/ai/drafts/${id}/publish`, questions ? { only: keep } : {})
      toast.success(questions ? `${res.saved} questions added to the question bank` : 'The lesson is live')
      onDone()
    } catch (e) {
      toast.error(apiErrorMessage(e))
      setBusy(false)
    }
  }
  return (
    <section ref={panel} className={`${box} scroll-mt-20 space-y-4`}>
      <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg font-bold text-slate-900">Check before publishing</h2><LanguageButtons /></div>
      <p className="flex gap-2 rounded-xl bg-amber-50 p-3 text-amber-700"><AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" /> The AI can make mistakes. Read the facts and answers, in each language, before students see them.{output.dropped > 0 && ` Doubtful questions already removed: ${output.dropped}.`}</p>
      {kind === 'questions' ? (
        <ol className="space-y-3">
          {questions.map((q, i) => (
            <li key={i} className={`rounded-xl border border-slate-200 p-4 ${off.includes(i) ? 'opacity-50' : ''}`}>
              <label className="flex cursor-pointer gap-3"><input type="checkbox" className="mt-1.5 h-4 w-4 shrink-0 accent-[#2447d6]" checked={!off.includes(i)} onChange={() => setOff(off.includes(i) ? off.filter((x) => x !== i) : [...off, i])} /><b className="text-slate-900">{i + 1}. {q.question[lang]}</b></label>
              <ul className="mt-2 grid gap-1 pl-7 sm:grid-cols-2">{q.options.map((o, j) => <li key={j} className={j === q.answer ? 'flex items-center gap-1 font-semibold text-emerald-700' : 'text-slate-700'}>{String.fromCharCode(65 + j)}. {o[lang]}{j === q.answer && <Check className="h-4 w-4" aria-label="Right answer" />}</li>)}</ul>
              <p className="mt-2 pl-7 text-slate-600">{q.explanation[lang]}</p>
            </li>
          ))}
        </ol>
      ) : (
        <div className="space-y-4">
          <h3 className="text-2xl font-bold text-slate-900">{pick(output.title)}</h3>
          <Notes lesson={output} />
          <ol className="space-y-3">{output.quiz.map(([question, options, correct, why], i) => <li key={i} className="rounded-xl border border-slate-200 p-4"><b className="text-slate-900">{i + 1}. {pick(question)}</b><ul className="mt-1">{options.map((o, j) => <li key={j} className={j === correct ? 'font-semibold text-emerald-700' : 'text-slate-700'}>{String.fromCharCode(65 + j)}. {pick(o)}</li>)}</ul><p className="mt-1 text-slate-600">{pick(why)}</p></li>)}</ol>
        </div>
      )}
      <div className="sticky bottom-16 -mx-5 -mb-5 flex flex-wrap gap-2 rounded-b-2xl border-t border-slate-200 bg-white p-4 lg:bottom-0">
        <Button loading={busy} disabled={questions && !keep.length} onClick={publish}>{questions ? `Add ${keep.length} questions` : 'Publish lesson'}</Button>
        <Button variant="secondary" onClick={onClose}>Close</Button>
      </div>
    </section>
  )
}

export default function AiStudioPage() {
  const { lang } = useI18n()
  const pick = usePick()
  const { data, error, reload, setData } = useLoad(() => studyApi.get('/admin/ai'), [])
  const [open, setOpen] = useState(null)
  const working = data?.drafts.some((d) => d.status === 'working')
  useEffect(() => {
    if (!working) return undefined
    const timer = setInterval(() => studyApi.get('/admin/ai').then(setData, () => {}), 5000)
    return () => clearInterval(timer)
  }, [working, setData])
  if (error) return <LoadError message={error} onRetry={reload} />
  if (!data) return <Skeletons count={3} grid="grid gap-4" />

  const remove = async (url, question) => {
    if (!window.confirm(question)) return
    await studyApi.del(url).catch((e) => toast.error(apiErrorMessage(e)))
    reload()
  }
  const daily = async (mode) => {
    try {
      setData({ ...data, ...(await studyApi.put('/admin/ai/daily', { mode })) })
      toast.success('Saved')
    } catch (e) {
      toast.error(apiErrorMessage(e))
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <PageTitle title="AI studio" lead="Tell the AI what you need. It writes, you check, students get it." />
      {!data.ready ? <Connections only="ai" onChange={reload} /> : (
        <>
          <Forms onStart={reload} />
          <section className={`${box} flex flex-wrap items-end justify-between gap-4`}>
            <div className="max-w-[55ch]"><h2 className="text-lg font-bold text-slate-900">New questions every day</h2><p className="text-slate-600">Each morning the AI writes questions for the exam that is running out first. This uses your AI credit daily.</p></div>
            <div className="w-full sm:w-72"><Select aria-label="New questions every day" value={data.daily} onChange={(e) => daily(e.target.value)}>{Object.entries(DAILY).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></div>
          </section>
        </>
      )}

      {open && <Draft key={open} id={open} onClose={() => setOpen(null)} onDone={() => { setOpen(null); reload() }} />}

      {data.drafts.length > 0 && (
        <section>
          <h2 className="mb-3 text-lg font-bold text-slate-900">Written by the AI</h2>
          <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">
            {data.drafts.map((d) => (
              <li key={d.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                <span className="min-w-0 flex-1"><b className="block text-slate-900">{d.input.topic || d.input.subject}</b><span className="text-sm text-slate-600">{d.kind === 'questions' ? `${d.input.count} questions, ${d.input.difficulty}` : `Lesson, ${LEVELS[d.input.level]}`} · {ago(d.created_at)}</span>{d.error && <span className="block text-sm text-red-600">{d.error}</span>}</span>
                {d.status === 'working' && <span role="status" className="flex items-center gap-2 text-slate-600"><Loader2 className="h-4 w-4 animate-spin" /> Writing, about a few minutes</span>}
                {d.status === 'ready' && <Button size="sm" onClick={() => setOpen(d.id)}>Check it</Button>}
                {d.status === 'published' && <span className="font-semibold text-emerald-700">Published</span>}
                {d.status === 'failed' && <span className="font-semibold text-red-600">Did not finish</span>}
                {d.status !== 'working' && <button type="button" className="p-2 text-slate-500 hover:text-red-600" aria-label="Delete" onClick={() => { if (open === d.id) setOpen(null); remove(`/admin/ai/drafts/${d.id}`, 'Delete this? Anything already published stays.') }}><Trash2 className="h-4 w-4" /></button>}
              </li>
            ))}
          </ul>
        </section>
      )}

      {data.lessons.length > 0 && (
        <section>
          <h2 className="mb-3 text-lg font-bold text-slate-900">Your lessons on the site</h2>
          <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">
            {data.lessons.map((l) => <li key={l.id} className="flex items-center gap-2 px-4 py-3"><Link to={`/lessons/${l.slug}`} className="min-w-0 flex-1 font-semibold text-slate-900 hover:underline">{pick(l.title)}<span className="block text-sm font-normal text-slate-600">{l.subject}, {LEVELS[l.level]}</span></Link><a href={lessonPdf(l.slug, lang)} className="p-2 text-slate-600 hover:text-slate-900" aria-label="PDF"><Download className="h-5 w-5" /></a><button type="button" className="p-2 text-slate-500 hover:text-red-600" aria-label="Delete" onClick={() => remove(`/admin/lessons/${l.id}`, 'Remove this lesson from the site?')}><Trash2 className="h-4 w-4" /></button></li>)}
          </ul>
        </section>
      )}
    </div>
  )
}
