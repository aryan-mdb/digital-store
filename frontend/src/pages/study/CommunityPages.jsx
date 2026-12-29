import { Copy, Globe, KeyRound, Lock, MessageCircle, MessageSquare, Pin, Users } from 'lucide-react'
import { useState } from 'react'
import toast from 'react-hot-toast'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import Avatar, { UserName } from '../../components/study/Avatar'
import { ago, LinkButton, LoadError, page as pageClass, PageTitle, Skeletons, Tabs } from '../../components/study/bits'
import ReportButton from '../../components/study/ReportButton'
import RichText from '../../components/study/RichText'
import Button from '../../components/ui/Button'
import ConfirmDialog from '../../components/ui/ConfirmDialog'
import EmptyState from '../../components/ui/EmptyState'
import { Input, Select, Textarea } from '../../components/ui/Input'
import Modal from '../../components/ui/Modal'
import Pagination from '../../components/ui/Pagination'
import { useAuth } from '../../context/AuthContext'
import useLoad from '../../hooks/useLoad'
import usePageMeta from '../../hooks/usePageMeta'
import { useI18n } from '../../i18n'
import { apiErrorMessage } from '../../services/api'
import { studyApi } from '../../services/studyService'

const VISIBILITY = { public: [Globe, 'Open to everyone'], private: [Lock, 'Approval needed'], invite: [KeyRound, 'Join code only'] }

function useAct() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  return async (run, done) => {
    if (!user) return navigate('/login', { state: { from: location } })
    try {
      const res = await run()
      done && toast.success(done)
      return res ?? true
    } catch (e) {
      toast.error(apiErrorMessage(e))
    }
  }
}

export function CommunitiesPage() {
  usePageMeta('Communities', 'Study groups for each exam.')
  const { t } = useI18n()
  const { user } = useAuth()
  const navigate = useNavigate()
  const act = useAct()
  const [query, setQuery] = useState({ page: 1, search: '', mine: '' })
  const [search, setSearch] = useState('')
  const [creating, setCreating] = useState(false)
  const [code, setCode] = useState('')
  const { data, error, loading, reload } = useLoad(() => studyApi.get('/communities', query), [JSON.stringify(query), user?.id])

  return (
    <div className={pageClass}>
      <PageTitle title={t('Communities')} lead="Study groups with a notice board and a group chat." action={<Button onClick={() => act(async () => setCreating(true))}>Start a community</Button>} />
      <div className="mb-6 flex flex-wrap items-center gap-3">
        {user && <Tabs value={query.mine} onChange={(mine) => setQuery({ ...query, mine, page: 1 })} items={[['', 'Discover'], ['1', 'Joined']]} />}
        <form className="flex min-w-56 flex-1 gap-2" onSubmit={(e) => { e.preventDefault(); setQuery({ ...query, search, page: 1 }) }}><input aria-label="Search communities" placeholder="Search by name" value={search} onChange={(e) => setSearch(e.target.value)} className="min-w-0 flex-1 rounded-[10px] border border-slate-300 bg-white px-3 py-2 placeholder-slate-400" /><Button type="submit" variant="secondary">{t('Search')}</Button></form>
        <form className="flex gap-2" onSubmit={async (e) => { e.preventDefault(); const r = await act(() => studyApi.post('/communities/join-by-code', { code }), 'You are in!'); r?.slug && navigate(`/communities/${r.slug}`) }}><input required aria-label="Join code" placeholder="Join code" maxLength={16} value={code} onChange={(e) => setCode(e.target.value)} className="w-32 rounded-[10px] border border-slate-300 bg-white px-3 py-2 uppercase placeholder-slate-400 placeholder:normal-case" /><Button type="submit" variant="secondary">Join</Button></form>
      </div>
      {error ? <LoadError message={error} onRetry={reload} /> : loading ? <Skeletons /> : data.data.length === 0 ? <EmptyState icon={Users} title={query.mine ? 'You have not joined a community yet' : 'No community found'} message="Start one for your exam or batch." /> : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {data.data.map((c) => {
              const [Icon, label] = VISIBILITY[c.visibility]
              return (
                <Link key={c.id} to={`/communities/${c.slug}`} className="neon-card flex flex-col p-5">
                  <span className="text-slate-500">{c.category || 'General'}</span>
                  <span className="font-display text-xl font-bold text-slate-900">{c.name}</span>
                  <span className="mt-1 line-clamp-2 flex-1 text-slate-600">{c.description}</span>
                  <span className="mt-4 flex flex-wrap gap-x-4 text-slate-500"><span className="inline-flex items-center gap-1"><Users className="h-4 w-4" /> {c.members_count}</span><span className="inline-flex items-center gap-1"><Icon className="h-4 w-4" /> {c.my_role ? 'Joined' : c.my_status === 'pending' ? 'Requested' : label}</span></span>
                </Link>
              )
            })}
          </div>
          <Pagination meta={data} onPageChange={(page) => setQuery({ ...query, page })} />
        </>
      )}
      {creating && <CommunityForm onClose={() => setCreating(false)} onSaved={(c) => navigate(`/communities/${c.slug}`)} />}
    </div>
  )
}

function CommunityForm({ community, onClose, onSaved }) {
  const act = useAct()
  const categories = useLoad(() => studyApi.get('/categories', { per_page: 50 }), [])
  const [form, setForm] = useState({ name: community?.name ?? '', description: community?.description ?? '', rules: community?.rules ?? '', visibility: community?.visibility ?? 'public', category_id: community?.category_id ?? '' })
  const [busy, setBusy] = useState(false)
  const field = (key) => ({ value: form[key] ?? '', onChange: (e) => setForm({ ...form, [key]: e.target.value }) })
  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    const body = { ...form, category_id: form.category_id || null }
    const saved = await act(() => (community ? studyApi.put(`/communities/${community.id}`, body) : studyApi.post('/communities', body)), 'Saved')
    setBusy(false)
    saved && onSaved(saved)
  }
  return (
    <Modal open onClose={onClose} title={community ? 'Edit community' : 'Start a community'} footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" form="community" loading={busy}>Save</Button></>}>
      <form id="community" onSubmit={submit} className="space-y-4">
        <Input label="Name" required minLength={3} maxLength={120} {...field('name')} />
        <Textarea label="What is it for?" rows={3} maxLength={2000} {...field('description')} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Select label="Who can join" {...field('visibility')}>{Object.entries(VISIBILITY).map(([k, [, v]]) => <option key={k} value={k}>{v}</option>)}</Select>
          <Select label="Exam" {...field('category_id')}><option value="">General</option>{categories.data?.data.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>
        </div>
        <Textarea label="Group rules" rows={3} maxLength={3000} {...field('rules')} />
      </form>
    </Modal>
  )
}

export function CommunityPage() {
  const { slug } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()
  const act = useAct()
  const { data: c, error, reload } = useLoad(() => studyApi.get(`/communities/${slug}`), [slug, user?.id])
  const [tab, setTab] = useState('posts')
  const [editing, setEditing] = useState(false)
  const [danger, setDanger] = useState(false)
  usePageMeta(c?.name, c?.description)

  if (error) return <div className={pageClass}><LoadError message={error} onRetry={reload} /></div>
  if (!c) return <div className={pageClass}><Skeletons count={2} grid="grid gap-4" /></div>
  const moderator = ['owner', 'moderator'].includes(c.my_role)
  const [Icon, label] = VISIBILITY[c.visibility]

  return (
    <div className={pageClass}>
      <PageTitle title={c.name} lead={c.description} action={
        <div className="flex flex-wrap gap-2">
          {c.my_role ? <LinkButton to={`/dashboard/messages/${c.conversation_id}`}><MessageCircle className="h-4 w-4" /> Open chat</LinkButton>
            : c.my_status === 'pending' ? <Button disabled variant="secondary">Request sent</Button>
              : c.my_status !== 'banned' && <Button onClick={async () => { await act(() => studyApi.post(`/communities/${c.id}/join`)); reload() }}>{c.visibility === 'private' ? 'Ask to join' : 'Join'}</Button>}
        </div>} />
      <div className="grid gap-8 lg:grid-cols-[1fr_280px]">
        <div className="min-w-0">
          {c.my_role ? (
            <>
              <Tabs value={tab} onChange={setTab} items={[['posts', 'Notice board'], ['members', `Members${c.pending_count ? ` (${c.pending_count} waiting)` : ''}`]]} />
              <div className="mt-4">{tab === 'posts' ? <Posts community={c} moderator={moderator} /> : <Members community={c} moderator={moderator} onChange={reload} />}</div>
            </>
          ) : <EmptyState icon={Lock} title="Join to see the notice board and chat" message={c.visibility === 'private' ? 'A moderator approves each request.' : 'It takes one tap.'} />}
        </div>
        <aside className="space-y-5">
          <p className="flex items-center gap-2 text-slate-600"><Icon className="h-4 w-4" /> {label}</p>
          <p className="flex items-center gap-2 text-slate-600"><Users className="h-4 w-4" /> {c.members_count} {c.members_count === 1 ? 'member' : 'members'}</p>
          <div><h2 className="mb-1 font-bold text-slate-900">Run by</h2><span className="flex items-center gap-2"><Avatar user={c.owner} /> <UserName user={c.owner} /></span></div>
          {c.rules && <div><h2 className="mb-1 font-bold text-slate-900">Rules</h2><p className="whitespace-pre-line text-slate-600">{c.rules}</p></div>}
          {c.join_code && <div><h2 className="mb-1 font-bold text-slate-900">Join code</h2><button type="button" onClick={() => navigator.clipboard.writeText(c.join_code).then(() => toast.success('Code copied'))} className="inline-flex items-center gap-2 rounded-lg bg-slate-100 px-3 py-1.5 font-display text-lg font-bold tracking-wider text-slate-900">{c.join_code} <Copy className="h-4 w-4" /></button></div>}
          <div className="flex flex-wrap gap-4">
            {c.my_role === 'owner' ? <><button type="button" className="text-brand-600 hover:underline" onClick={() => setEditing(true)}>Edit</button><button type="button" className="text-red-600 hover:underline" onClick={() => setDanger(true)}>Delete</button></>
              : c.my_role && <button type="button" className="text-slate-500 hover:underline" onClick={() => setDanger(true)}>Leave</button>}
            {user && c.my_role !== 'owner' && <ReportButton type="community" id={c.id} />}
          </div>
        </aside>
      </div>
      {editing && <CommunityForm community={c} onClose={() => setEditing(false)} onSaved={() => { setEditing(false); reload() }} />}
      <ConfirmDialog open={danger} danger onClose={() => setDanger(false)} title={c.my_role === 'owner' ? 'Delete this community?' : 'Leave this community?'} confirmLabel={c.my_role === 'owner' ? 'Delete' : 'Leave'}
        message={c.my_role === 'owner' ? 'Its posts and chat will no longer be available to anyone.' : 'You will lose access to its posts and chat.'}
        onConfirm={async () => { (await act(() => (c.my_role === 'owner' ? studyApi.del(`/communities/${c.id}`) : studyApi.post(`/communities/${c.id}/leave`)))) && navigate('/communities') }} />
    </div>
  )
}

function Posts({ community, moderator }) {
  const { user } = useAuth()
  const act = useAct()
  const [page, setPage] = useState(1)
  const { data, error, reload } = useLoad(() => studyApi.get(`/communities/${community.id}/posts`, { page }), [community.id, page])
  const [form, setForm] = useState(null)
  const [busy, setBusy] = useState(false)
  const blank = { kind: 'discussion', title: '', body: '' }
  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    if (await act(() => studyApi.post(`/communities/${community.id}/posts`, form), 'Posted')) { setForm(null); reload() }
    setBusy(false)
  }
  if (error) return <LoadError message={error} onRetry={reload} />

  return (
    <div className="space-y-4">
      {form ? (
        <form onSubmit={submit} className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
          <Select label="Type" value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })}><option value="discussion">Discussion</option><option value="resource">Resource you wrote or may share</option>{moderator && <option value="announcement">Announcement (tells every member)</option>}</Select>
          <Input label="Title" required maxLength={200} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          <Textarea label="Post" required rows={4} maxLength={8000} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} />
          <div className="flex gap-2"><Button type="submit" loading={busy}>Post</Button><Button variant="ghost" onClick={() => setForm(null)}>Cancel</Button></div>
        </form>
      ) : <Button variant="secondary" onClick={() => setForm(blank)}>Write a post</Button>}
      {!data ? <Skeletons count={3} className="h-28" grid="grid gap-3" /> : data.data.length === 0 ? <EmptyState icon={MessageSquare} title="Nothing posted yet" /> : data.data.map((p) => <Post key={p.id} post={p} moderator={moderator} mine={p.user.id === user?.id} act={act} reload={reload} />)}
      <Pagination meta={data} onPageChange={setPage} />
    </div>
  )
}

function Post({ post, moderator, mine, act, reload }) {
  const [thread, setThread] = useState(null)
  const [text, setText] = useState('')
  const toggle = () => (thread ? setThread(null) : act(async () => setThread(await studyApi.get(`/posts/${post.id}`))))
  return (
    <article className="rounded-xl border border-slate-200 bg-white p-4">
      <p className="flex flex-wrap items-center gap-2 text-slate-500"><Avatar user={post.user} size="h-7 w-7 text-xs" /> <UserName user={post.user} /> {ago(post.created_at)} {post.kind !== 'discussion' && <span className="neon-tag capitalize">{post.kind}</span>} {post.pinned && <Pin className="h-4 w-4 fill-current" aria-label="Pinned" />}</p>
      <h3 className="mt-2 text-lg font-bold text-slate-900">{post.title}</h3>
      <p className="mt-1 text-slate-600"><RichText>{post.body}</RichText></p>
      <div className="mt-3 flex flex-wrap items-center gap-4 text-sm">
        <button type="button" aria-expanded={!!thread} className="font-medium text-brand-600 hover:underline" onClick={toggle}>{thread?.comments_count ?? post.comments_count} comments</button>
        {moderator && <button type="button" className="text-slate-500 hover:text-slate-900" onClick={async () => { await act(() => studyApi.patch(`/posts/${post.id}/pin`)); reload() }}>{post.pinned ? 'Unpin' : 'Pin'}</button>}
        {(mine || moderator) && <button type="button" className="text-red-600 hover:underline" onClick={async () => window.confirm('Remove this post?') && (await act(() => studyApi.del(`/posts/${post.id}`), 'Post removed')) && reload()}>Remove</button>}
        {!mine && <ReportButton type="post" id={post.id} />}
      </div>
      {thread && (
        <div className="mt-3 space-y-3 border-t border-slate-200 pt-3">
          {thread.comments.map((c) => <p key={c.id} className="text-slate-600"><UserName user={c.user} /> <RichText>{c.body}</RichText></p>)}
          <form className="flex gap-2" onSubmit={async (e) => { e.preventDefault(); const next = await act(() => studyApi.post(`/posts/${post.id}/comments`, { body: text })); if (next) { setThread(next); setText('') } }}>
            <input required aria-label="Write a comment" placeholder="Write a comment" maxLength={3000} value={text} onChange={(e) => setText(e.target.value)} className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 placeholder-slate-400" /><Button size="sm" type="submit">Send</Button>
          </form>
        </div>
      )}
    </article>
  )
}

function Members({ community, moderator, onChange }) {
  const { user } = useAuth()
  const act = useAct()
  const navigate = useNavigate()
  const [page, setPage] = useState(1)
  const { data, error, reload } = useLoad(() => studyApi.get(`/communities/${community.id}/members`, { page }), [community.id, page])
  const manage = async (m, action) => {
    await act(() => studyApi.patch(`/communities/${community.id}/members/${m.id}`, { action }), 'Done')
    reload()
    onChange()
  }
  if (error) return <LoadError message={error} onRetry={reload} />
  if (!data) return <Skeletons className="h-14" grid="grid gap-2" />
  const owner = community.my_role === 'owner'

  return (
    <>
      <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
        {data.data.map((m) => (
          <li key={m.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
            <Avatar user={m.user} /><span className="flex-1"><UserName user={m.user} />{m.role !== 'member' && <span className="ml-2 text-slate-500">{m.role}</span>}{m.status !== 'active' && <span className="ml-2 text-amber-700">{m.status === 'pending' ? 'wants to join' : m.status}</span>}</span>
            <span className="flex flex-wrap gap-3 text-sm">
              {m.user.id !== user.id && m.status === 'active' && <button type="button" className="text-brand-600 hover:underline" onClick={async () => { const r = await act(() => studyApi.post('/conversations', { user_id: m.user.id })); r?.id && navigate(`/dashboard/messages/${r.id}`) }}>Message</button>}
              {moderator && m.role !== 'owner' && (m.status === 'pending' ? <><button type="button" className="font-semibold text-emerald-700" onClick={() => manage(m, 'approve')}>Approve</button><button type="button" className="text-red-600" onClick={() => manage(m, 'reject')}>Reject</button></>
                : m.status === 'banned' ? <button type="button" className="text-slate-600" onClick={() => manage(m, 'remove')}>Lift ban</button>
                  : <>{owner && <button type="button" className="text-slate-600" onClick={() => manage(m, m.role === 'moderator' ? 'make_member' : 'make_moderator')}>{m.role === 'moderator' ? 'Remove as moderator' : 'Make moderator'}</button>}{(owner || m.role === 'member') && <><button type="button" className="text-red-600" onClick={() => manage(m, 'remove')}>Remove</button><button type="button" className="text-red-600" onClick={() => manage(m, 'ban')}>Ban</button></>}</>)}
            </span>
          </li>
        ))}
      </ul>
      <Pagination meta={data} onPageChange={setPage} />
    </>
  )
}
