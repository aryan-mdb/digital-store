import { ArrowBigUp, BadgeCheck, Bell, BellOff, CheckCircle2, ImagePlus, MessageSquare } from 'lucide-react'
import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import Avatar, { UserName } from '../../components/study/Avatar'
import { ago, LoadError, page as pageClass, PageTitle, Skeletons, Tabs, Tag } from '../../components/study/bits'
import ReportButton from '../../components/study/ReportButton'
import RichText from '../../components/study/RichText'
import Button from '../../components/ui/Button'
import EmptyState from '../../components/ui/EmptyState'
import { Input, Select, Textarea } from '../../components/ui/Input'
import Modal from '../../components/ui/Modal'
import Pagination from '../../components/ui/Pagination'
import { useAuth } from '../../context/AuthContext'
import useLoad from '../../hooks/useLoad'
import usePageMeta from '../../hooks/usePageMeta'
import { useI18n } from '../../i18n'
import { apiErrorMessage } from '../../services/api'
import { studyApi, toForm } from '../../services/studyService'

export function DoubtsPage() {
  usePageMeta('Doubts', 'Ask exam questions and get answers from students and teachers.')
  const { t } = useI18n()
  const { user } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [params, setParams] = useSearchParams()
  const [search, setSearch] = useState(params.get('search') || '')
  const [asking, setAsking] = useState(false)
  const { data, error, loading, reload } = useLoad(() => studyApi.get('/doubts', Object.fromEntries(params)), [params.toString(), user?.id])
  const categories = useLoad(() => studyApi.get('/categories', { per_page: 50 }), [])
  const update = (key, value) => {
    const next = new URLSearchParams(params)
    value ? next.set(key, value) : next.delete(key)
    if (key !== 'page') next.delete('page')
    setParams(next)
  }
  const filters = [['', 'Latest'], ['trending', 'Trending'], ['unanswered', 'Unanswered'], ['solved', 'Solved'], ...(user ? [['mine', 'Mine'], ['following', 'Following']] : [])]

  return (
    <div className={pageClass}>
      <PageTitle title={t('Doubts')} lead="Stuck on a question? Ask here. Teachers can mark an answer as verified."
        action={<Button onClick={() => (user ? setAsking(true) : navigate('/login', { state: { from: location } }))}>{t('Ask a question')}</Button>} />
      <div className="mb-5 grid gap-3">
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); update('search', search.trim()) }}>
          <input aria-label="Search doubts" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search questions" className="min-w-0 flex-1 rounded-[10px] border border-slate-300 bg-white px-3 py-2 placeholder-slate-400" />
          <Button type="submit" variant="secondary">{t('Search')}</Button>
        </form>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Tabs value={params.get('filter') || ''} onChange={(f) => update('filter', f)} items={filters} />
          <div className="w-44"><Select aria-label="Exam" value={params.get('category_id') || ''} onChange={(e) => update('category_id', e.target.value)}><option value="">All exams</option>{categories.data?.data.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></div>
        </div>
      </div>
      {error ? <LoadError message={error} onRetry={reload} /> : loading ? <Skeletons className="h-24" grid="grid gap-3" /> : data.data.length === 0 ? <EmptyState icon={MessageSquare} title="No questions here yet" message="Ask the first one. A clear title gets answers faster." /> : (
        <>
          <ul className="divide-y divide-slate-100 rounded-[14px] border border-slate-200 bg-white">
            {data.data.map((d) => (
              <li key={d.id}>
                <Link to={`/doubts/${d.id}`} className="grid grid-cols-[1fr_auto] gap-4 p-4 hover:bg-slate-50">
                  <span className="min-w-0">
                    <b className="block text-lg leading-snug text-slate-900"><RichText>{d.title}</RichText></b>
                    <span className="text-slate-500">{d.user.name} · {ago(d.created_at)}{d.category && ` · ${d.category}`}{d.subject && ` · ${d.subject}`}</span>
                  </span>
                  <span className="text-right text-slate-600">
                    {d.solved ? <span className="inline-flex items-center gap-1 font-semibold text-emerald-700"><CheckCircle2 className="h-4 w-4" /> Solved</span> : <span>{d.answers_count} {d.answers_count === 1 ? 'answer' : 'answers'}</span>}
                    <span className="block">{d.votes_count} {d.votes_count === 1 ? 'vote' : 'votes'}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <Pagination meta={data} onPageChange={(p) => update('page', String(p))} />
        </>
      )}
      {asking && <AskModal categories={categories.data?.data ?? []} onClose={() => setAsking(false)} />}
    </div>
  )
}

function AskModal({ categories, onClose }) {
  const navigate = useNavigate()
  const [form, setForm] = useState({ title: '', body: '', category_id: '', subject: '', topic: '', tags: '', image: null })
  const [similar, setSimilar] = useState([])
  const [busy, setBusy] = useState(false)
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value })

  useEffect(() => {
    const timer = setTimeout(() => (form.title.length > 9 ? studyApi.get('/doubts/similar', { title: form.title }).then(setSimilar).catch(() => {}) : setSimilar([])), 500)
    return () => clearTimeout(timer)
  }, [form.title])

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    try {
      const { id } = await studyApi.post('/doubts', toForm({ ...form, category_id: form.category_id || null, subject: form.subject || null, topic: form.topic || null, tags: form.tags.split(',').map((x) => x.trim()).filter(Boolean) }))
      toast.success('Question posted')
      navigate(`/doubts/${id}`)
    } catch (err) {
      toast.error(apiErrorMessage(err))
      setBusy(false)
    }
  }

  return (
    <Modal open onClose={onClose} title="Ask a question" size="lg" footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" form="ask" loading={busy}>Post question</Button></>}>
      <form id="ask" onSubmit={submit} className="space-y-4">
        <Input label="Your question in one line" required minLength={10} maxLength={250} value={form.title} onChange={set('title')} placeholder="How do I find the last digit of 7^95?" />
        {similar.length > 0 && <div className="rounded-lg bg-amber-50 p-3 text-amber-700"><p className="font-semibold">Already asked?</p><ul>{similar.map((s) => <li key={s.id}><Link className="underline" to={`/doubts/${s.id}`}>{s.title}</Link> ({s.answers_count} answers)</li>)}</ul></div>}
        <Textarea label="What have you tried? Write formulas between $ signs, like $x^2$." required rows={5} maxLength={8000} value={form.body} onChange={set('body')} />
        <div className="grid gap-4 sm:grid-cols-3">
          <Select label="Exam" value={form.category_id} onChange={set('category_id')}><option value="">Any</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>
          <Input label="Subject" maxLength={120} value={form.subject} onChange={set('subject')} />
          <Input label="Topic" maxLength={160} value={form.topic} onChange={set('topic')} />
        </div>
        <Input label="Tags, separated by commas" value={form.tags} onChange={set('tags')} />
        <label className="flex cursor-pointer items-center gap-2 text-slate-600"><ImagePlus className="h-5 w-5" /> {form.image ? form.image.name : 'Add a photo of the question'}<input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => setForm({ ...form, image: e.target.files[0] ?? null })} /></label>
      </form>
    </Modal>
  )
}

export function DoubtPage() {
  const { id } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const { data: d, error, reload, setData } = useLoad(() => studyApi.get(`/doubts/${id}`), [id, user?.id])
  const [body, setBody] = useState('')
  const [busy, setBusy] = useState(false)
  usePageMeta(d?.title)

  if (error) return <div className={pageClass}><LoadError message={error} onRetry={reload} /></div>
  if (!d) return <div className={pageClass}><Skeletons count={3} grid="grid gap-4" /></div>

  const act = async (run, refresh = true) => {
    if (!user) return navigate('/login', { state: { from: location } })
    try {
      const res = await run()
      if (refresh) await reload()
      return res
    } catch (e) {
      toast.error(apiErrorMessage(e))
    }
  }
  const vote = (type, target) => act(async () => {
    const res = await studyApi.post('/doubts/vote', { type, id: target.id })
    const patch = { voted: res.voted, votes_count: res.count }
    setData((s) => (type === 'doubt' ? { ...s, ...patch } : { ...s, answers: s.answers.map((a) => (a.id === target.id ? { ...a, ...patch } : a)) }))
  }, false)
  const answer = async (e) => {
    e.preventDefault()
    setBusy(true)
    await act(async () => {
      await studyApi.post(`/doubts/${d.id}/answers`, { body })
      setBody('')
    })
    setBusy(false)
  }
  const canVerify = user?.permissions?.includes('doubts.verify')

  return (
    <div className={`${pageClass} max-w-4xl!`}>
      <Link to="/doubts" className="text-brand-600 hover:underline">All doubts</Link>
      <article className="mt-2 flex gap-4">
        <VoteButton item={d} disabled={d.is_mine} onClick={() => vote('doubt', d)} />
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl"><RichText>{d.title}</RichText></h1>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-slate-500"><Avatar user={d.user} size="h-7 w-7 text-xs" /> <UserName user={d.user} /> {ago(d.created_at)} · {d.views} views</p>
          <div className="mt-4 text-lg text-slate-700"><RichText>{d.body}</RichText></div>
          {d.image_url && <a href={d.image_url} target="_blank" rel="noreferrer"><img src={d.image_url} alt="Attached to the question" className="mt-4 max-h-96 rounded-xl border border-slate-200" /></a>}
          <div className="mt-4 flex flex-wrap gap-1.5">{[d.category, d.subject, d.topic, ...d.tags].filter(Boolean).map((x) => <Tag key={x}>{x}</Tag>)}</div>
          <div className="mt-4 flex flex-wrap items-center gap-4 text-sm">
            <button type="button" className="inline-flex items-center gap-1 text-slate-500 hover:text-slate-900" onClick={() => act(async () => { const r = await studyApi.post(`/doubts/${d.id}/follow`); setData((s) => ({ ...s, following: r.following })) }, false)}>{d.following ? <BellOff className="h-3.5 w-3.5" /> : <Bell className="h-3.5 w-3.5" />} {d.following ? 'Stop following' : 'Follow'}</button>
            {d.is_mine ? <button type="button" className="text-red-600 hover:underline" onClick={() => window.confirm('Delete this question and its answers?') && act(async () => { await studyApi.del(`/doubts/${d.id}`); navigate('/doubts') }, false)}>Delete</button> : user && <ReportButton type="doubt" id={d.id} />}
          </div>
        </div>
      </article>

      <h2 className="mb-3 mt-10 text-xl font-bold text-slate-900">{d.answers.length} {d.answers.length === 1 ? 'answer' : 'answers'}</h2>
      <ul className="space-y-4">
        {d.answers.map((a) => (
          <li key={a.id} className={`flex gap-4 rounded-xl border bg-white p-4 ${a.accepted ? 'border-[#12805c]' : 'border-slate-200'}`}>
            <VoteButton item={a} disabled={a.is_mine} onClick={() => vote('answer', a)} />
            <div className="min-w-0 flex-1">
              <p className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="inline-flex items-center gap-2"><Avatar user={a.user} size="h-7 w-7 text-xs" /> <UserName user={a.user} /></span><span className="text-slate-500">{ago(a.created_at)}</span>
                {a.accepted && <span className="inline-flex items-center gap-1 font-semibold text-emerald-700"><CheckCircle2 className="h-4 w-4" /> Accepted</span>}
                {a.verified_by && <span className="inline-flex items-center gap-1 font-semibold text-brand-700"><BadgeCheck className="h-4 w-4" /> Verified by {a.verified_by}</span>}
              </p>
              <div className="text-slate-700"><RichText>{a.body}</RichText></div>
              {a.comments.length > 0 && <ul className="mt-3 space-y-1 border-l-2 border-slate-200 pl-3 text-slate-600">{a.comments.map((c) => <li key={c.id}><RichText>{c.body}</RichText> <span className="text-slate-500">({c.by})</span></li>)}</ul>}
              <div className="mt-3 flex flex-wrap items-center gap-4 text-sm">
                {d.is_mine && <button type="button" className="font-semibold text-emerald-700 hover:underline" onClick={() => act(() => studyApi.post(`/answers/${a.id}/accept`))}>{a.accepted ? 'Undo accept' : 'Accept answer'}</button>}
                {canVerify && <button type="button" className="font-semibold text-brand-700 hover:underline" onClick={() => act(() => studyApi.post(`/answers/${a.id}/verify`))}>{a.verified_by ? 'Remove verification' : 'Verify answer'}</button>}
                {user && <CommentBox onSend={(text) => act(() => studyApi.post(`/answers/${a.id}/comments`, { body: text }))} />}
                {a.is_mine ? <button type="button" className="text-red-600 hover:underline" onClick={() => window.confirm('Delete your answer?') && act(() => studyApi.del(`/answers/${a.id}`))}>Delete</button> : user && <ReportButton type="answer" id={a.id} />}
              </div>
            </div>
          </li>
        ))}
      </ul>

      {user ? (
        <form onSubmit={answer} className="mt-8 space-y-3">
          <Textarea label="Your answer" required rows={5} maxLength={8000} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Explain the steps, not only the result. Formulas go between $ signs." />
          <Button type="submit" loading={busy}>Post answer</Button>
        </form>
      ) : <p className="mt-8"><Link to="/login" state={{ from: location }} className="font-semibold text-brand-600 hover:underline">Log in</Link> to answer.</p>}
    </div>
  )
}

function VoteButton({ item, disabled, onClick }) {
  return (
    <button type="button" disabled={disabled} onClick={onClick} aria-pressed={!!item.voted} aria-label={`Upvote, ${item.votes_count} so far`} title={disabled ? 'You cannot vote for your own post' : 'Helpful'} className={`flex h-14 w-11 shrink-0 flex-col items-center justify-center rounded-lg border font-semibold ${item.voted ? 'border-brand-500 bg-brand-50 text-brand-700' : 'border-slate-200 text-slate-600 enabled:hover:bg-slate-100'}`}>
      <ArrowBigUp className={`h-5 w-5 ${item.voted ? 'fill-current' : ''}`} />{item.votes_count}
    </button>
  )
}

function CommentBox({ onSend }) {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  if (!open) return <button type="button" className="text-slate-500 hover:text-slate-900" onClick={() => setOpen(true)}>Comment</button>
  return (
    <form className="flex w-full gap-2" onSubmit={async (e) => { e.preventDefault(); await onSend(text); setText(''); setOpen(false) }}>
      <input autoFocus required maxLength={1500} aria-label="Comment" value={text} onChange={(e) => setText(e.target.value)} className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5" />
      <Button size="sm" type="submit">Send</Button>
    </form>
  )
}
