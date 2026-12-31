import { Bell, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { useNavigate } from 'react-router-dom'
import Avatar from '../../components/study/Avatar'
import { ago, LoadError, PageTitle, Skeletons } from '../../components/study/bits'
import NotifyCard from '../../components/study/NotifyCard'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import EmptyState from '../../components/ui/EmptyState'
import { Input, Select } from '../../components/ui/Input'
import { LANGUAGES } from '../../config/site'
import { useAuth } from '../../context/AuthContext'
import useLoad from '../../hooks/useLoad'
import { useI18n } from '../../i18n'
import { apiErrorMessage } from '../../services/api'
import { studyApi, toForm } from '../../services/studyService'
import { formatDate } from '../../utils/format'

const attempt = (run, done) => run().then((r) => { done && toast.success(done); return r ?? true }).catch((e) => { toast.error(apiErrorMessage(e)) })

export function NotificationsPage() {
  const navigate = useNavigate()
  const { data, error, reload } = useLoad(() => studyApi.get('/notifications'), [])
  const read = async (id) => {
    await studyApi.post('/notifications/read', id ? { id } : {}).catch(() => {})
    window.dispatchEvent(new Event('studyhub:notifications'))
  }
  if (error) return <LoadError message={error} onRetry={reload} />
  return (
    <div className="mx-auto max-w-3xl">
      <PageTitle title="Notifications" action={data?.unread > 0 && <Button variant="secondary" size="sm" onClick={() => read().then(reload)}>Mark all as read</Button>} />
      <div className="mb-4"><NotifyCard full /></div>
      {!data ? <Skeletons className="h-16" grid="grid gap-2" /> : data.items.length === 0 ? <EmptyState icon={Bell} title="Nothing new" message="Answers to your doubts, messages and payment updates will show here." /> : (
        <ul className="divide-y divide-slate-100 rounded-[14px] border border-slate-200 bg-white">
          {data.items.map((n) => <li key={n.id}><button type="button" onClick={() => { if (!n.read_at) read(n.id); n.link ? navigate(n.link) : reload() }} className="flex w-full gap-3 px-4 py-3 text-left hover:bg-slate-50"><span className={`mt-2 h-2.5 w-2.5 shrink-0 rounded-full ${n.read_at ? '' : 'bg-brand-500'}`} /><span className="min-w-0 flex-1"><b className="text-slate-900">{n.title}</b><span className="block truncate text-slate-600">{n.body}</span></span><span className="shrink-0 text-slate-500">{ago(n.created_at)}</span></button></li>)}
        </ul>
      )}
    </div>
  )
}

export function PlannerPage() {
  const { data, error, reload } = useLoad(() => studyApi.get('/study/tasks'), [])
  const [form, setForm] = useState({ title: '', due_on: '' })
  if (error) return <LoadError message={error} onRetry={reload} />
  const today = new Date().toLocaleDateString('en-CA')
  const add = async (e) => {
    e.preventDefault()
    if (await attempt(() => studyApi.post('/study/tasks', { title: form.title, due_on: form.due_on || null }))) { setForm({ ...form, title: '' }); reload() }
  }
  return (
    <div className="mx-auto max-w-3xl">
      <PageTitle title="Planner" lead="Finishing a task counts towards your streak." />
      <form onSubmit={add} className="mb-5 flex flex-wrap items-end gap-2"><div className="min-w-56 flex-1"><Input label="Task" required maxLength={200} placeholder="Revise time and work" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></div><Input label="Date" type="date" value={form.due_on} onChange={(e) => setForm({ ...form, due_on: e.target.value })} /><Button type="submit">Add</Button></form>
      {!data ? <Skeletons className="h-12" grid="grid gap-2" /> : data.length === 0 ? <EmptyState title="Plan your next study session" message="Small tasks work best: one topic, one test." /> : (
        <ul className="divide-y divide-slate-100 rounded-[14px] border border-slate-200 bg-white">
          {data.map((x) => <li key={x.id} className="flex items-center gap-3 px-4 py-2.5"><button type="button" role="checkbox" aria-checked={!!x.done_at} aria-label={x.title} onClick={() => attempt(() => studyApi.patch(`/study/tasks/${x.id}`)).then(reload)} className={`bubble ${x.done_at ? 'bubble-ok' : ''}`}>{x.done_at && '✓'}</button><span className={`flex-1 ${x.done_at ? 'text-slate-500 line-through' : 'text-slate-900'}`}>{x.title}</span>{x.due_on && <span className={!x.done_at && x.due_on < today ? 'text-red-700' : 'text-slate-500'}>{x.due_on === today ? 'Today' : formatDate(x.due_on)}</span>}<button type="button" aria-label={`Delete ${x.title}`} className="p-1.5 text-slate-500 hover:text-red-600" onClick={() => attempt(() => studyApi.del(`/study/tasks/${x.id}`)).then(reload)}><Trash2 className="h-4 w-4" /></button></li>)}
        </ul>
      )}
    </div>
  )
}

const PREFS = { message: 'Messages', community: 'Community announcements and requests', doubt: 'Answers to doubts', exam: 'Tests and quizzes', updates: 'Answer keys, results and exam dates', email: 'Email me when I am away and someone writes to me', email_updates: 'Email me new exam updates every morning' }

/** The AB Study Hub half of the profile page; name, email and password live in ProfilePage. */
export function StudyProfile() {
  const { user, refreshUser, logout } = useAuth()
  const { setLang } = useI18n()
  const navigate = useNavigate()
  const { data, reload, setData } = useLoad(() => studyApi.get('/study/profile'), [])
  const devices = useLoad(() => studyApi.get('/study/devices'), [])
  const blocks = useLoad(() => studyApi.get('/study/blocks'), [])
  const categories = useLoad(() => studyApi.get('/categories', { per_page: 50 }), [])
  const [interests, setInterests] = useState('')
  const [busy, setBusy] = useState(false)
  const [leaving, setLeaving] = useState({ confirm: '', password: '' })
  useEffect(() => { if (data) setInterests(data.interests.join(', ')) }, [data === null]) // eslint-disable-line
  if (!data) return <Skeletons count={2} grid="grid gap-4" />

  const set = (patch) => setData({ ...data, ...patch })
  const save = async (e) => {
    e.preventDefault()
    setBusy(true)
    const { avatar_url: _, ...body } = data
    if (await attempt(() => studyApi.put('/study/profile', { ...body, interests: interests.split(',').map((x) => x.trim()).filter(Boolean) }), 'Saved')) setLang(data.language)
    setBusy(false)
  }
  const check = (label, checked, onChange) => <label key={label} className="flex items-center gap-2.5 text-slate-700"><input type="checkbox" className="h-4 w-4 accent-[#0b6b4c]" checked={checked} onChange={(e) => onChange(e.target.checked)} /> {label}</label>
  const device = (name) => [/Edg/.test(name) ? 'Edge' : /Chrome/.test(name) ? 'Chrome' : /Firefox/.test(name) ? 'Firefox' : /Safari/.test(name) ? 'Safari' : name.slice(0, 40), /Android/.test(name) ? 'Android' : /iPhone|iPad/.test(name) ? 'iPhone or iPad' : /Windows/.test(name) ? 'Windows' : /Mac/.test(name) ? 'Mac' : ''].filter(Boolean).join(' on ')

  return (
    <>
      <Card className="p-6">
        <h2 className="mb-4 text-lg font-bold text-slate-900">Study profile</h2>
        <div className="mb-5 flex items-center gap-4"><Avatar user={{ ...user, avatar_url: data.avatar_url }} size="h-16 w-16 text-2xl" /><label className="cursor-pointer font-medium text-brand-600 hover:underline">Change photo<input type="file" className="sr-only" accept="image/jpeg,image/png,image/webp" onChange={(e) => e.target.files[0] && attempt(() => studyApi.post('/study/avatar', toForm({ avatar: e.target.files[0] })), 'Photo updated').then(() => { reload(); refreshUser() })} /></label></div>
        <form onSubmit={save} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Select label="Preparing for" value={data.target_exam ?? ''} onChange={(e) => set({ target_exam: e.target.value || null })}><option value="">Not decided</option>{categories.data?.data.map((c) => <option key={c.id}>{c.name}</option>)}</Select>
            <Select label="Language" value={data.language} onChange={(e) => set({ language: e.target.value })}>{Object.entries(LANGUAGES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
            <Input label="Qualification" maxLength={120} placeholder="B.Sc., second year" value={data.qualification ?? ''} onChange={(e) => set({ qualification: e.target.value })} />
            <Input label="Interests, separated by commas" value={interests} onChange={(e) => setInterests(e.target.value)} />
          </div>
          <fieldset className="space-y-2"><legend className="mb-1 font-semibold text-slate-900">Privacy</legend>{check('Let new people send me a message request', data.allow_messages, (v) => set({ allow_messages: v }))}{check('Show me on the leaderboard', data.show_on_leaderboard, (v) => set({ show_on_leaderboard: v }))}</fieldset>
          <fieldset className="space-y-2"><legend className="mb-1 font-semibold text-slate-900">Notify me about</legend>{Object.entries(PREFS).filter(([k]) => data.email_ready || !k.startsWith('email')).map(([k, label]) => check(label, data.notification_prefs[k], (v) => set({ notification_prefs: { ...data.notification_prefs, [k]: v } })))}</fieldset>
          <Button type="submit" loading={busy}>Save study profile</Button>
        </form>
      </Card>
      <Card className="p-6">
        <h2 className="mb-3 text-lg font-bold text-slate-900">Signed-in devices</h2>
        <ul className="divide-y divide-slate-100">{devices.data?.map((d) => <li key={d.id} className="flex items-center justify-between gap-3 py-2.5"><span><b className="text-slate-900">{device(d.name)}</b><span className="block text-slate-500">{d.current ? 'This device' : `Last used ${ago(d.last_used_at ?? d.created_at)}`}</span></span>{!d.current && <Button size="sm" variant="secondary" onClick={() => attempt(() => studyApi.del(`/study/devices/${d.id}`), 'Signed out').then(devices.reload)}>Sign out</Button>}</li>)}</ul>
      </Card>
      {blocks.data?.length > 0 && <Card className="p-6"><h2 className="mb-3 text-lg font-bold text-slate-900">Blocked people</h2><ul>{blocks.data.map((b) => <li key={b.id} className="flex items-center justify-between py-1.5"><span className="text-slate-900">{b.name}</span><Button size="sm" variant="secondary" onClick={() => attempt(() => studyApi.post(`/study/blocks/${b.id}`), 'Unblocked').then(blocks.reload)}>Unblock</Button></li>)}</ul></Card>}
      <Card className="p-6">
        <h2 className="mb-1 text-lg font-bold text-slate-900">Delete account</h2>
        <p className="mb-3 text-slate-600">This removes your details, notes and library for good. Type DELETE to confirm.</p>
        <form className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end" onSubmit={async (e) => { e.preventDefault(); if (await attempt(() => studyApi.post('/study/delete-account', leaving), 'Your account has been deleted')) { await logout(); navigate('/') } }}><Input label="Type DELETE" required pattern="DELETE" value={leaving.confirm} onChange={(e) => setLeaving({ ...leaving, confirm: e.target.value })} /><Input label="Password, if you set one" type="password" autoComplete="current-password" value={leaving.password} onChange={(e) => setLeaving({ ...leaving, password: e.target.value })} /><Button type="submit" variant="danger">Delete</Button></form>
      </Card>
    </>
  )
}
