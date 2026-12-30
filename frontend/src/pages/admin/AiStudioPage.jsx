import { AlertTriangle, BookOpen, Check, Copy, Download, ExternalLink, FileQuestion, Loader2, Trash2, Zap } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import { Link } from 'react-router-dom'
import Connections from '../../components/admin/Connections'
import { ago, LoadError, PageTitle, Skeletons } from '../../components/study/bits'
import Button from '../../components/ui/Button'
import { Input, Select, Textarea } from '../../components/ui/Input'
import LanguageButtons from '../../components/ui/LanguageButtons'
import useLoad from '../../hooks/useLoad'
import { useI18n } from '../../i18n'
import { apiErrorMessage } from '../../services/api'
import { lessonPdf, studyApi } from '../../services/studyService'
import { Notes, usePick } from '../study/LearnPages'

const box = 'rounded-2xl border border-slate-200 bg-white p-5'
// The first seven are the names in the PSSSB pattern: the daily quiz picks questions by these exact names.
const SUBJECTS = ['General Knowledge', 'Punjab History and Culture', 'Logical Reasoning', 'Numerical Ability', 'Punjabi', 'English', 'Computer (ICT)', 'Science', 'Mathematics', 'Quantitative Aptitude', 'Reasoning', 'Hindi', 'Current Affairs']
const LEVELS = { 1: 'Basic', 2: 'Medium', 3: 'Advanced' }
const DAILY = { off: 'Off', draft: 'Write and wait for my check', publish: 'Write and publish by itself' }

const CHATS = [['ChatGPT', 'https://chatgpt.com/'], ['Gemini', 'https://gemini.google.com/app']]
const useExams = () => useLoad(() => studyApi.get('/categories', { per_page: 50 }), []).data?.data ?? []
const ExamSelect = ({ exams, ...props }) => <Select label="Exam" {...props}><option value="">Any exam</option>{exams.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>

/** The site writes these itself, so they are ready at once and cost nothing. */
function Maker({ subjects, exams, onReady }) {
  const [q, setQ] = useState({ category_id: '', subject: subjects[0], count: 10 })
  const [busy, setBusy] = useState(false)
  const make = async (e) => {
    e.preventDefault()
    setBusy(true)
    await studyApi.post('/admin/ai/make', { ...q, category_id: q.category_id || null }).then((d) => onReady(d.id), (err) => toast.error(apiErrorMessage(err)))
    setBusy(false)
  }
  return (
    <form className={`${box} space-y-3`} onSubmit={make}>
      <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900"><Zap className="h-5 w-5 text-brand-600" /> Questions in one press</h2>
      <p className="text-slate-600">The site makes these itself, in three languages. No AI and no key.</p>
      <div className="grid gap-3 sm:grid-cols-3">
        <ExamSelect exams={exams} value={q.category_id} onChange={(e) => setQ({ ...q, category_id: e.target.value })} />
        <Select label="Subject" value={q.subject} onChange={(e) => setQ({ ...q, subject: e.target.value })}>{subjects.map((s) => <option key={s}>{s}</option>)}</Select>
        <Input label="How many (3 to 20)" type="number" min={3} max={20} required value={q.count} onChange={(e) => setQ({ ...q, count: Number(e.target.value) })} />
      </div>
      <Button type="submit" loading={busy}>Make questions</Button>
    </form>
  )
}

/** Copy the request, paste it in a free chat app, bring the answer back. */
function Chat({ kind, input, text, onReady, onClose }) {
  const [answer, setAnswer] = useState('')
  const [busy, setBusy] = useState(false)
  const request = useRef(null)
  const panel = useRef(null)
  useEffect(() => { panel.current.scrollIntoView() }, [])
  const copy = () => navigator.clipboard.writeText(text).then(() => toast.success('Copied. Now paste it in the chat app.'), () => { request.current.select(); toast('Press and hold the text, then choose Copy.') })
  const check = async (e) => {
    e.preventDefault()
    setBusy(true)
    try {
      onReady((await studyApi.post('/admin/ai/chat-answer', { ...input, kind, answer })).id)
    } catch (err) {
      toast.error(apiErrorMessage(err), { duration: 8000 })
      setBusy(false)
    }
  }
  return (
    <section ref={panel} className={`${box} scroll-mt-20 space-y-5`}>
      <div>
        <h2 className="mb-2 text-lg font-bold text-slate-900">1. Copy this request</h2>
        <textarea ref={request} readOnly rows={3} aria-label="Request" value={text} className="mb-2 w-full rounded-xl border border-slate-300 bg-slate-50 p-3 text-sm text-slate-600" />
        <Button onClick={copy}><Copy className="h-4 w-4" /> Copy request</Button>
      </div>
      <div>
        <h2 className="mb-2 text-lg font-bold text-slate-900">2. Paste it in a free chat app and send it</h2>
        <div className="flex flex-wrap gap-2">{CHATS.map(([name, url]) => <a key={name} href={url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-full border border-slate-300 bg-white px-5 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-100">Open {name} <ExternalLink className="h-4 w-4" /></a>)}</div>
      </div>
      <form onSubmit={check} className="space-y-2">
        <h2 className="text-lg font-bold text-slate-900">3. Copy its whole answer and paste it here</h2>
        <Textarea aria-label="Answer from the chat app" required rows={5} value={answer} onChange={(e) => setAnswer(e.target.value)} />
        <div className="flex flex-wrap gap-2"><Button type="submit" loading={busy}>Check the answer</Button><Button variant="secondary" onClick={onClose}>Close</Button></div>
      </form>
    </section>
  )
}

/** With a key the AI starts by itself. Without one, the same request goes through a chat app. */
function Forms({ ready, exams, onStart, onReady }) {
  const most = ready ? 20 : 10 // free chat apps cut long answers off
  const [q, setQ] = useState({ category_id: '', subject: SUBJECTS[0], topic: '', difficulty: 'medium', count: 10 })
  const [l, setL] = useState({ topic: '', subject: SUBJECTS[1], level: 1 })
  const [busy, setBusy] = useState('')
  const [chat, setChat] = useState(null)
  const start = async (e, kind, input) => {
    e.preventDefault()
    setBusy(kind)
    try {
      if (ready) {
        await studyApi.post(`/admin/ai/${kind === 'lesson' ? 'lessons' : kind}`, input)
        toast.success('The AI has started. You can leave this page.')
        onStart()
      } else {
        setChat({ kind, input, ...(await studyApi.post('/admin/ai/chat-request', { ...input, kind })) })
      }
    } catch (err) {
      toast.error(apiErrorMessage(err))
    }
    setBusy('')
  }
  return (
    <>
      <div className="grid gap-4 lg:grid-cols-2">
        <datalist id="subjects">{SUBJECTS.map((s) => <option key={s} value={s} />)}</datalist>
        <form className={`${box} space-y-3`} onSubmit={(e) => start(e, 'questions', { ...q, category_id: q.category_id || null, topic: q.topic || null })}>
          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900"><FileQuestion className="h-5 w-5 text-brand-600" /> Questions on any topic</h2>
          <ExamSelect exams={exams} value={q.category_id} onChange={(e) => setQ({ ...q, category_id: e.target.value })} />
          <Input label="Subject" list="subjects" required maxLength={120} value={q.subject} onChange={(e) => setQ({ ...q, subject: e.target.value })} />
          <Input label="Topic, if you want one" maxLength={160} placeholder="Rivers of India" value={q.topic} onChange={(e) => setQ({ ...q, topic: e.target.value })} />
          <div className="grid grid-cols-2 gap-3">
            <Select label="Difficulty" value={q.difficulty} onChange={(e) => setQ({ ...q, difficulty: e.target.value })}><option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option></Select>
            <Input label={`How many (3 to ${most})`} type="number" min={3} max={most} required value={q.count} onChange={(e) => setQ({ ...q, count: Number(e.target.value) })} />
          </div>
          <Button type="submit" loading={busy === 'questions'}>{ready ? 'Write questions' : 'Next'}</Button>
        </form>
        <form className={`${box} space-y-3`} onSubmit={(e) => start(e, 'lesson', l)}>
          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900"><BookOpen className="h-5 w-5 text-brand-600" /> New lesson and PDF</h2>
          <Input label="What should it teach?" required minLength={3} maxLength={200} placeholder="Festivals of Punjab" value={l.topic} onChange={(e) => setL({ ...l, topic: e.target.value })} />
          <Input label="Subject" list="subjects" required maxLength={120} value={l.subject} onChange={(e) => setL({ ...l, subject: e.target.value })} />
          <Select label="Level" value={l.level} onChange={(e) => setL({ ...l, level: Number(e.target.value) })}>{Object.entries(LEVELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
          <p className="text-slate-600">You get a lesson that plays, notes, a quiz and a PDF, in English, Hindi and Punjabi.</p>
          <Button type="submit" loading={busy === 'lesson'}>{ready ? 'Write lesson' : 'Next'}</Button>
        </form>
      </div>
      {chat && <Chat key={chat.text} {...chat} onReady={(id) => { setChat(null); onReady(id) }} onClose={() => setChat(null)} />}
    </>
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
  const { output, kind, input } = data
  const made = input.by === 'site'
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
      <p className="flex gap-2 rounded-xl bg-amber-50 p-3 text-amber-700"><AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" /> {made ? 'Look through the questions and remove any you do not want.' : 'The AI can make mistakes. Read the facts and answers, in each language, before students see them.'}{output.dropped > 0 && ` Unusable or doubtful questions already removed: ${output.dropped}.`}</p>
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
  const exams = useExams()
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
  const show = (id) => { reload(); setOpen(id) }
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
      <PageTitle title="AI studio" lead="Make questions, lessons and PDFs. You check them, then students get them." />
      <Maker subjects={data.makes} exams={exams} onReady={show} />
      <Forms ready={data.ready} exams={exams} onStart={reload} onReady={show} />
      {data.ready && (
        <section className={`${box} flex flex-wrap items-end justify-between gap-4`}>
          <div className="max-w-[55ch]"><h2 className="text-lg font-bold text-slate-900">New questions every day</h2><p className="text-slate-600">Each morning the AI writes questions for the exam that is running out first. This uses your AI credit daily.</p></div>
          <div className="w-full sm:w-72"><Select aria-label="New questions every day" value={data.daily} onChange={(e) => daily(e.target.value)}>{Object.entries(DAILY).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></div>
        </section>
      )}

      {open && <Draft key={open} id={open} onClose={() => setOpen(null)} onDone={() => { setOpen(null); reload() }} />}

      {data.drafts.length > 0 && (
        <section>
          <h2 className="mb-3 text-lg font-bold text-slate-900">Your drafts</h2>
          <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">
            {data.drafts.map((d) => (
              <li key={d.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                <span className="min-w-0 flex-1"><b className="block text-slate-900">{d.input.topic || d.input.subject}</b><span className="text-sm text-slate-600">{d.kind === 'questions' ? `${d.input.count} questions${d.input.difficulty ? `, ${d.input.difficulty}` : ''}` : `Lesson, ${LEVELS[d.input.level]}`} · {ago(d.created_at)}</span>{d.error && <span className="block text-sm text-red-600">{d.error}</span>}</span>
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

      {!data.ready && <details className={box}><summary className="cursor-pointer font-semibold text-slate-700">Optional: connect a paid AI key, so there is nothing to copy and paste</summary><div className="mt-4"><Connections only="ai" onChange={reload} /></div></details>}
    </div>
  )
}
