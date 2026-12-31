import { ArrowDown, ArrowUp, Download, Plus, Trash2, Upload } from 'lucide-react'
import { useState } from 'react'
import toast from 'react-hot-toast'
import { Link } from 'react-router-dom'
import { LoadError, PageTitle, Skeletons } from '../../components/study/bits'
import RichText from '../../components/study/RichText'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import ConfirmDialog from '../../components/ui/ConfirmDialog'
import EmptyState from '../../components/ui/EmptyState'
import { Input, Select, Textarea } from '../../components/ui/Input'
import Modal from '../../components/ui/Modal'
import Pagination from '../../components/ui/Pagination'
import useLoad from '../../hooks/useLoad'
import { apiErrorMessage } from '../../services/api'
import { LANGUAGES } from '../../config/site'
import { saveBlob, studyApi, toForm } from '../../services/studyService'

const TYPES = { single: 'One correct option', multiple: 'Several correct options', true_false: 'True or false', numerical: 'Number', fill: 'Fill in the blank', assertion: 'Assertion and reason', match: 'Match the columns' }
const CHOICE = ['single', 'multiple', 'true_false', 'assertion', 'match']
const LEVELS = ['easy', 'medium', 'hard']
const KEYS = ['A', 'B', 'C', 'D', 'E', 'F']
const SAMPLE_CSV = `type,category,subject,topic,difficulty,question,option_a,option_b,option_c,option_d,correct,explanation,question_hi,option_a_hi,option_b_hi,option_c_hi,option_d_hi,explanation_hi,source
single,,General Knowledge,Geography,easy,Which is the largest ocean?,Atlantic,Pacific,Indian,Arctic,B,The Pacific covers about a third of the Earth.,सबसे बड़ा महासागर कौन-सा है?,अटलांटिक,प्रशांत,हिंद,आर्कटिक,प्रशांत महासागर पृथ्वी के लगभग एक-तिहाई भाग में फैला है।,Class notes
multiple,,Mathematics,Numbers,medium,Which of these are prime?,2,9,11,15,"A,C",9 and 15 are divisible by 3.,,,,,,,
numerical,,Mathematics,Percentage,easy,What is 15% of 200?,,,,,30,0.15 x 200 = 30,,,,,,,
`

const useCategories = () => useLoad(() => studyApi.get('/categories', { per_page: 100 }), []).data?.data ?? []
const run = (fn, done) => fn().then((r) => { done && toast.success(done); return r ?? true }).catch((e) => { toast.error(apiErrorMessage(e)) })

export function QuestionsPage() {
  const categories = useCategories()
  const [query, setQuery] = useState({ page: 1, search: '', type: '', category_id: '' })
  const [search, setSearch] = useState('')
  const { data, error, reload } = useLoad(() => studyApi.get('/admin/questions', query), [JSON.stringify(query)])
  const [editing, setEditing] = useState(null)
  const [removing, setRemoving] = useState(null)
  const [importing, setImporting] = useState(false)
  const filter = (key) => (e) => setQuery({ ...query, [key]: e.target.value, page: 1 })

  const upload = async (e) => {
    const file = e.target.files[0]
    e.target.value = ''
    if (!file) return
    setImporting(true)
    const res = await run(() => studyApi.post('/admin/questions/import', toForm({ file })))
    setImporting(false)
    if (res) { toast.success(`${res.imported} questions imported`); reload() }
  }

  return (
    <div className="space-y-4">
      <PageTitle title="Question bank" action={
        <div className="flex flex-wrap gap-2">
          <Button variant="ghost" onClick={() => saveBlob(new Blob(['\ufeff', SAMPLE_CSV], { type: 'text/csv' }), 'questions-sample.csv')}><Download className="h-4 w-4" /> Sample CSV</Button>
          <label className={`btn-ghost-neon cursor-pointer ${importing ? 'pointer-events-none opacity-60' : ''}`}><Upload className="h-4 w-4" /> {importing ? 'Importing…' : 'Import CSV'}<input type="file" accept=".csv,text/csv" className="sr-only" onChange={upload} /></label>
          <Button onClick={() => setEditing({})}><Plus className="h-4 w-4" /> Add question</Button>
        </div>} />
      <div className="grid gap-2 sm:grid-cols-[1fr_200px_200px]">
        <form onSubmit={(e) => { e.preventDefault(); setQuery({ ...query, search, page: 1 }) }}><Input aria-label="Search questions" placeholder="Search text or topic, then Enter" value={search} onChange={(e) => setSearch(e.target.value)} /></form>
        <Select aria-label="Type" value={query.type} onChange={filter('type')}><option value="">All types</option>{Object.entries(TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
        <Select aria-label="Exam" value={query.category_id} onChange={filter('category_id')}><option value="">All exams</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>
      </div>
      {error ? <LoadError message={error} onRetry={reload} /> : !data ? <Skeletons className="h-16" grid="grid gap-2" /> : data.data.length === 0 ? <EmptyState title="No questions found" message="Add one, or import a CSV file." /> : (
        <div className="rounded-xl border border-slate-200 bg-white">
          <ul className="divide-y divide-slate-100">
            {data.data.map((q) => (
              <li key={q.id} className="flex flex-wrap items-start gap-3 px-4 py-3">
                <span className="min-w-0 flex-1 basis-64"><span className="line-clamp-2 font-medium text-slate-900"><RichText>{q.body}</RichText></span><span className="text-slate-500">{[q.category?.name, q.subject, q.topic, TYPES[q.type], q.difficulty, q.source].filter(Boolean).join(' · ')}</span></span>
                <Button size="sm" variant="secondary" onClick={() => setEditing(q)}>Edit</Button>
                <Button size="sm" variant="ghost" aria-label="Delete question" onClick={() => setRemoving(q)}><Trash2 className="h-4 w-4" /></Button>
              </li>
            ))}
          </ul>
          <Pagination meta={data} onPageChange={(page) => setQuery({ ...query, page })} />
        </div>
      )}
      {editing && <QuestionForm question={editing} categories={categories} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload() }} />}
      <ConfirmDialog open={!!removing} danger title="Delete this question?" confirmLabel="Delete" message="It is taken out of every test. Results already given keep it." onClose={() => setRemoving(null)} onConfirm={async () => { await run(() => studyApi.del(`/admin/questions/${removing.id}`), 'Question deleted'); setRemoving(null); reload() }} />
    </div>
  )
}

function QuestionForm({ question: q, categories, onClose, onSaved }) {
  const [form, setForm] = useState({
    type: q.type ?? 'single', category_id: q.category_id ?? '', subject: q.subject ?? '', topic: q.topic ?? '', source: q.source ?? '', difficulty: q.difficulty ?? 'medium', passage: q.passage ?? '', body: q.body ?? '', explanation: q.explanation ?? '',
    options: q.options ?? KEYS.slice(0, 4).map((key) => ({ key, text: '' })), correct: q.correct ?? [], tolerance: q.tolerance ?? 0, in_daily_pool: q.in_daily_pool ?? true, translations: q.translations ?? {},
  })
  const [busy, setBusy] = useState(false)
  const set = (patch) => setForm((f) => ({ ...f, ...patch }))
  const field = (key) => ({ value: form[key], onChange: (e) => set({ [key]: e.target.value }) })
  const choice = CHOICE.includes(form.type)
  const translate = (code, patch) => set({ translations: { ...form.translations, [code]: { ...form.translations[code], ...patch } } })
  const changeType = (type) => {
    if (type === 'true_false') return set({ type, options: [{ key: 'A', text: 'True' }, { key: 'B', text: 'False' }], correct: [] })
    set({ type, correct: [], options: form.type === 'true_false' || !form.options?.length ? KEYS.slice(0, 4).map((key) => ({ key, text: '' })) : form.options })
  }
  const mark = (key) => set({ correct: form.type === 'multiple' ? (form.correct.includes(key) ? form.correct.filter((k) => k !== key) : [...form.correct, key]) : [key] })
  const submit = async (e) => {
    e.preventDefault()
    if (!form.correct.length) return toast.error('Mark the correct answer first')
    setBusy(true)
    const body = { ...form, category_id: form.category_id || null, topic: form.topic || null, source: form.source || null, passage: form.passage || null, explanation: form.explanation || null, options: choice ? form.options.filter((o) => o.text.trim()) : null, correct: form.correct.map((c) => String(c).trim()).filter(Boolean) }
    const ok = await run(() => (q.id ? studyApi.put(`/admin/questions/${q.id}`, body) : studyApi.post('/admin/questions', body)), 'Question saved')
    setBusy(false)
    ok && onSaved()
  }

  return (
    <Modal open size="lg" onClose={onClose} title={q.id ? 'Edit question' : 'Add question'} footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" form="question" loading={busy}>Save question</Button></>}>
      <form id="question" onSubmit={submit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Select label="Type" value={form.type} onChange={(e) => changeType(e.target.value)}>{Object.entries(TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
          <Select label="Exam" {...field('category_id')}><option value="">Any exam</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>
          <Input label="Subject" required maxLength={120} {...field('subject')} />
          <Input label="Topic" maxLength={160} {...field('topic')} />
          <Input label="Source (optional), shown to students" maxLength={160} placeholder="SSC CGL 2023" {...field('source')} />
        </div>
        <Textarea label="Passage or shared data (optional)" rows={2} {...field('passage')} />
        <Textarea label="Question. Write formulas between $ signs, like $x^2$." required rows={3} {...field('body')} />
        {form.body.includes('$') && <p className="rounded-lg bg-slate-100 p-3 text-slate-900"><RichText>{form.body}</RichText></p>}
        {choice ? (
          <fieldset className="space-y-2">
            <legend className="mb-1 text-sm font-medium text-slate-700">Options. Fill the bubble of {form.type === 'multiple' ? 'every correct answer' : 'the correct answer'}.</legend>
            {form.options.map((o, i) => (
              <div key={o.key} className="flex items-center gap-2">
                <button type="button" aria-pressed={form.correct.includes(o.key)} aria-label={`Option ${o.key} is correct`} onClick={() => mark(o.key)} className={`bubble ${form.correct.includes(o.key) ? 'bubble-ok' : ''}`}>{o.key}</button>
                <div className="flex-1"><Input aria-label={`Option ${o.key}`} required={i < 2} maxLength={1000} value={o.text} onChange={(e) => set({ options: form.options.map((x) => (x.key === o.key ? { ...x, text: e.target.value } : x)) })} /></div>
              </div>
            ))}
            {form.type !== 'true_false' && form.options.length < 6 && <button type="button" className="text-brand-600 hover:underline" onClick={() => set({ options: [...form.options, { key: KEYS.find((k) => !form.options.some((o) => o.key === k)), text: '' }] })}>Add an option</button>}
          </fieldset>
        ) : form.type === 'numerical' ? (
          <div className="grid gap-4 sm:grid-cols-2"><Input label="Correct number" type="number" step="any" required value={form.correct[0] ?? ''} onChange={(e) => set({ correct: [e.target.value] })} /><Input label="Accept answers within ±" type="number" step="any" min="0" {...field('tolerance')} /></div>
        ) : <Input label="Accepted answers, separated by |" required placeholder="New Delhi | Delhi" value={form.correct.join('|')} onChange={(e) => set({ correct: e.target.value.split('|') })} />}
        <Textarea label="Explanation, shown after the test" rows={3} {...field('explanation')} />
        {['hi', 'pa'].map((code) => {
          const tr = form.translations[code] ?? {}
          const text = (key) => ({ lang: code, value: tr[key] ?? '', onChange: (e) => translate(code, { [key]: e.target.value }) })
          return (
            <details key={code} className="rounded-lg border border-slate-200 p-3">
              <summary className="cursor-pointer font-medium text-slate-900">{LANGUAGES[code]} version {tr.body ? '(added)' : '(optional)'}</summary>
              <div className="mt-3 space-y-3">
                <Textarea label="Question" rows={2} maxLength={5000} {...text('body')} />
                {form.passage && <Textarea label="Passage" rows={2} {...text('passage')} />}
                {choice ? form.options.filter((o) => o.text.trim()).map((o) => <Input key={o.key} label={`${o.key}. ${o.text}`} lang={code} maxLength={1000} placeholder="Leave empty to show the English" value={tr.options?.[o.key] ?? ''} onChange={(e) => translate(code, { options: { ...tr.options, [o.key]: e.target.value } })} />)
                  : form.type === 'fill' && <Input label="Accepted answers in this language, separated by |" lang={code} value={(tr.answers ?? []).join('|')} onChange={(e) => translate(code, { answers: e.target.value.split('|') })} />}
                <Textarea label="Explanation" rows={2} {...text('explanation')} />
              </div>
            </details>
          )
        })}
        <div className="flex flex-wrap items-end gap-6">
          <Select label="Level" {...field('difficulty')}>{LEVELS.map((l) => <option key={l}>{l}</option>)}</Select>
          <label className="flex items-center gap-2 pb-2 text-slate-700"><input type="checkbox" className="h-4 w-4 accent-[#0b6b4c]" checked={form.in_daily_pool} onChange={(e) => set({ in_daily_pool: e.target.checked })} /> May appear in the daily quiz</label>
        </div>
      </form>
    </Modal>
  )
}

export function ExamsAdminPage() {
  const [page, setPage] = useState(1)
  const { data, error, reload } = useLoad(() => studyApi.get('/admin/exams', { page }), [page])
  const [editing, setEditing] = useState(null)
  const [removing, setRemoving] = useState(null)
  const open = async (id) => { const exam = await run(() => studyApi.get(`/admin/exams/${id}`)); exam && setEditing(exam) }

  return (
    <div className="space-y-4">
      <PageTitle title="Tests" action={<Button onClick={() => setEditing({ questions: [] })}><Plus className="h-4 w-4" /> New test</Button>} />
      {error ? <LoadError message={error} onRetry={reload} /> : !data ? <Skeletons className="h-16" grid="grid gap-2" /> : data.data.length === 0 ? <EmptyState title="No tests yet" message="Add questions to the bank first, then build a test from them." /> : (
        <div className="rounded-xl border border-slate-200 bg-white">
          <ul className="divide-y divide-slate-100">
            {data.data.map((e) => (
              <li key={e.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                <span className="min-w-0 flex-1 basis-64"><Link to={`/tests/${e.slug}`} className="font-medium text-slate-900 hover:underline">{e.title}</Link><span className="block text-slate-500">{[e.category?.name, `${e.questions_count} questions`, `${e.duration_minutes} min`, `${e.attempts_count} finished`, e.product ? `in ${e.product.name}` : 'free'].filter(Boolean).join(' · ')}</span></span>
                <Badge status={e.is_published ? 'published' : 'draft'} />
                <Button size="sm" variant="secondary" onClick={() => open(e.id)}>Edit</Button>
                <Button size="sm" variant="ghost" aria-label={`Delete ${e.title}`} onClick={() => setRemoving(e)}><Trash2 className="h-4 w-4" /></Button>
              </li>
            ))}
          </ul>
          <Pagination meta={data} onPageChange={setPage} />
        </div>
      )}
      {editing && <ExamForm exam={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload() }} />}
      <ConfirmDialog open={!!removing} danger title="Delete this test?" confirmLabel="Delete" message={`“${removing?.title}” will no longer be available to students.`} onClose={() => setRemoving(null)} onConfirm={async () => { await run(() => studyApi.del(`/admin/exams/${removing.id}`), 'Test deleted'); setRemoving(null); reload() }} />
    </div>
  )
}

// The API stores UTC; datetime-local inputs work in the browser's own time zone.
const toLocal = (iso) => (iso ? new Date(new Date(iso) - new Date(iso).getTimezoneOffset() * 60000).toISOString().slice(0, 16) : '')
const toIso = (local) => (local ? new Date(local).toISOString() : null)

function ExamForm({ exam: x, onClose, onSaved }) {
  const categories = useCategories()
  const products = useLoad(() => studyApi.get('/products', { manage: 1, per_page: 100 }), []).data?.data ?? []
  const [form, setForm] = useState({
    title: x.title ?? '', category_id: x.category_id ?? '', product_id: x.product_id ?? '', instructions: x.instructions ?? '', kind: x.kind ?? 'full', subject: x.subject ?? '', difficulty: x.difficulty ?? 'medium', duration_minutes: x.duration_minutes ?? 30,
    marks_correct: x.marks_correct ?? 1, marks_wrong: x.marks_wrong ?? 0, shuffle_questions: x.shuffle_questions ?? true, shuffle_options: x.shuffle_options ?? false, max_attempts: x.max_attempts ?? '', opens_at: toLocal(x.opens_at), closes_at: toLocal(x.closes_at), is_published: x.is_published ?? false,
  })
  const [picked, setPicked] = useState(x.questions)
  const [search, setSearch] = useState('')
  const [term, setTerm] = useState('')
  const [page, setPage] = useState(1)
  const [busy, setBusy] = useState(false)
  const bank = useLoad(() => studyApi.get('/admin/questions', { search: term, category_id: form.category_id || undefined, page, per_page: 20 }), [term, form.category_id, page])
  const set = (patch) => setForm((f) => ({ ...f, ...patch }))
  const field = (key) => ({ value: form[key], onChange: (e) => set({ [key]: e.target.value }) })
  const check = (key, label) => <label className="flex items-center gap-2 text-slate-700"><input type="checkbox" className="h-4 w-4 accent-[#0b6b4c]" checked={!!form[key]} onChange={(e) => set({ [key]: e.target.checked })} /> {label}</label>
  const available = bank.data?.data.filter((q) => !picked.some((p) => p.id === q.id)) ?? []
  const move = (i, by) => setPicked((list) => { const next = [...list]; const [q] = next.splice(i, 1); next.splice(i + by, 0, q); return next })
  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    const body = { ...form, category_id: form.category_id || null, product_id: form.product_id || null, max_attempts: form.max_attempts || null, opens_at: toIso(form.opens_at), closes_at: toIso(form.closes_at), question_ids: picked.map((q) => q.id) }
    const ok = await run(() => (x.id ? studyApi.put(`/admin/exams/${x.id}`, body) : studyApi.post('/admin/exams', body)), 'Test saved')
    setBusy(false)
    ok && onSaved()
  }

  return (
    <Modal open size="lg" onClose={onClose} title={x.id ? 'Edit test' : 'New test'} footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" form="exam" loading={busy}>Save test</Button></>}>
      <form id="exam" onSubmit={submit} className="space-y-4">
        <Input label="Title" required maxLength={200} {...field('title')} />
        <div className="grid gap-4 sm:grid-cols-3">
          <Select label="Exam" {...field('category_id')}><option value="">Any exam</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>
          <Select label="Kind" {...field('kind')}><option value="full">Full mock</option><option value="subject">By subject</option><option value="topic">By topic</option></Select>
          <Select label="Level" {...field('difficulty')}>{LEVELS.map((l) => <option key={l}>{l}</option>)}</Select>
          <Input label="Minutes" type="number" min="1" max="360" required {...field('duration_minutes')} />
          <Input label="Marks for a right answer" type="number" step="0.01" min="0.25" required {...field('marks_correct')} />
          <Input label="Marks lost for a wrong one" type="number" step="0.01" min="0" required {...field('marks_wrong')} />
          <Input label="Subject (optional)" maxLength={120} {...field('subject')} />
          <Input label="Attempts allowed" type="number" min="1" placeholder="No limit" {...field('max_attempts')} />
          <Select label="Who can take it" {...field('product_id')}><option value="">Everyone, free</option>{products.map((p) => <option key={p.id} value={p.id}>Buyers of {p.name}</option>)}</Select>
          <Input label="Opens (optional)" type="datetime-local" {...field('opens_at')} />
          <Input label="Closes (optional)" type="datetime-local" {...field('closes_at')} />
        </div>
        <Textarea label="Instructions" rows={3} {...field('instructions')} />
        <div className="flex flex-wrap gap-x-6 gap-y-2">{check('shuffle_questions', 'Shuffle questions')}{check('shuffle_options', 'Shuffle options')}{check('is_published', 'Published')}</div>
      </form>

      <h4 className="mb-2 mt-6 font-bold text-slate-900">Questions in this test ({picked.length})</h4>
      {picked.length === 0 ? <p className="text-slate-500">None yet. Add them from the bank below.</p> : <ol className="divide-y divide-slate-100 rounded-lg border border-slate-200">{picked.map((q, i) => <li key={q.id} className="flex items-center gap-1 px-3 py-1.5"><span className="w-7 text-slate-500">{i + 1}</span><span className="min-w-0 flex-1 truncate text-slate-900">{q.body}</span><button type="button" aria-label="Move up" disabled={i === 0} className="p-1 disabled:opacity-30" onClick={() => move(i, -1)}><ArrowUp className="h-4 w-4" /></button><button type="button" aria-label="Move down" disabled={i === picked.length - 1} className="p-1 disabled:opacity-30" onClick={() => move(i, 1)}><ArrowDown className="h-4 w-4" /></button><button type="button" aria-label="Take out" className="p-1 text-red-600" onClick={() => setPicked(picked.filter((p) => p.id !== q.id))}><Trash2 className="h-4 w-4" /></button></li>)}</ol>}

      <h4 className="mb-2 mt-6 font-bold text-slate-900">Add from the bank</h4>
      <form className="mb-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); setTerm(search); setPage(1) }}><div className="flex-1"><Input aria-label="Search the bank" placeholder="Search text or topic" value={search} onChange={(e) => setSearch(e.target.value)} /></div><Button type="submit" variant="secondary">Search</Button>{available.length > 0 && <Button variant="ghost" onClick={() => setPicked([...picked, ...available])}>Add all shown</Button>}</form>
      <ul className="divide-y divide-slate-100">{available.map((q) => <li key={q.id} className="flex items-center gap-3 py-1.5"><span className="min-w-0 flex-1 truncate text-slate-700">{q.body}</span><span className="shrink-0 text-sm text-slate-500">{q.subject}</span><Button size="sm" variant="secondary" onClick={() => setPicked([...picked, q])}>Add</Button></li>)}</ul>
      {bank.data && available.length === 0 && <p className="text-slate-500">No more questions here{form.category_id ? ' for this exam' : ''}.</p>}
      <Pagination meta={bank.data} onPageChange={setPage} />
    </Modal>
  )
}
