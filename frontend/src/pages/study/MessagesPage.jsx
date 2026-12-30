import { Archive, ArrowLeft, Bell, BellOff, FileText, MessageCircle, Paperclip, Pin, Reply, Search, Send, SmilePlus, X } from 'lucide-react'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import { Link, useNavigate, useParams } from 'react-router-dom'
import Avatar from '../../components/study/Avatar'
import { refreshAlerts } from '../../context/AlertsContext'
import { ago } from '../../components/study/bits'
import NotifyCard from '../../components/study/NotifyCard'
import ReportButton from '../../components/study/ReportButton'
import RichText from '../../components/study/RichText'
import Button from '../../components/ui/Button'
import EmptyState from '../../components/ui/EmptyState'
import FullPageSpinner from '../../components/ui/FullPageSpinner'
import usePageMeta from '../../hooks/usePageMeta'
import { apiErrorMessage } from '../../services/api'
import { saveBlob, studyApi, toForm } from '../../services/studyService'

const EMOJI = ['👍', '❤️', '😂', '🎉', '🙏', '💡']
const ACTIVE_MS = 3000
const HIDDEN_MS = 20000

/** Runs fn repeatedly, never overlapping, and slower while the tab is hidden. */
function usePoll(fn, activeMs) {
  const latest = useRef(fn)
  latest.current = fn
  useEffect(() => {
    let timer
    let live = true
    const tick = async () => {
      await latest.current().catch(() => {})
      if (live) timer = setTimeout(tick, document.hidden ? HIDDEN_MS : activeMs)
    }
    timer = setTimeout(tick, activeMs)
    const wake = () => {
      if (!document.hidden) {
        clearTimeout(timer)
        tick()
      }
    }
    document.addEventListener('visibilitychange', wake)
    window.addEventListener('online', wake)
    return () => {
      live = false
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', wake)
      window.removeEventListener('online', wake)
    }
  }, [activeMs])
}

export default function MessagesPage() {
  usePageMeta('Messages')
  const { id } = useParams()
  const navigate = useNavigate()
  const [chats, setChats] = useState(null)
  const [archived, setArchived] = useState(false)
  const [term, setTerm] = useState('')
  const [people, setPeople] = useState([])
  const load = useCallback(() => studyApi.get('/conversations').then(setChats), [])

  useEffect(() => {
    load().catch((e) => { setChats([]); toast.error(apiErrorMessage(e)) })
  }, [load, id])
  usePoll(load, 8000)
  useEffect(() => {
    const timer = setTimeout(() => (term.trim().length > 1 ? studyApi.get('/conversations/people', { search: term.trim() }).then(setPeople).catch(() => {}) : setPeople([])), 350)
    return () => clearTimeout(timer)
  }, [term])

  if (!chats) return <FullPageSpinner />
  const current = chats.find((c) => String(c.id) === id)
  const shown = chats.filter((c) => c.archived === archived && c.title?.toLowerCase().includes(term.toLowerCase()))
  const open = async (person) => {
    try {
      const { id: chat } = await studyApi.post('/conversations', { user_id: person.id })
      setTerm('')
      navigate(`/dashboard/messages/${chat}`)
    } catch (e) {
      toast.error(apiErrorMessage(e))
    }
  }

  return (
    <div className={`-mx-4 -mb-24 -mt-4 grid overflow-hidden bg-white sm:-mx-6 sm:-mt-6 md:grid-cols-[300px_1fr] lg:m-0 lg:h-[calc(100dvh-6.5rem)] lg:rounded-2xl lg:border lg:border-slate-200 ${id ? 'h-[calc(100dvh-3.5rem)]' : 'h-[calc(100dvh-7.25rem-env(safe-area-inset-bottom))]'}`}>
      <aside className={`${id ? 'hidden md:flex' : 'flex'} min-h-0 flex-col border-r border-slate-200`}>
        <div className="space-y-2 border-b border-slate-200 p-3">
          <div className="flex items-center justify-between"><h1 className="text-xl font-bold text-slate-900">Messages</h1><button type="button" className="text-sm text-brand-600 hover:underline" onClick={() => setArchived(!archived)}>{archived ? 'Back to inbox' : 'Archived'}</button></div>
          <input aria-label="Search chats and people" placeholder="Search chats and people" value={term} onChange={(e) => setTerm(e.target.value)} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 placeholder-slate-400" />
          <NotifyCard />
        </div>
        <ul className="min-h-0 flex-1 overflow-y-auto">
          {shown.map((c) => (
            <li key={c.id}>
              <Link to={`/dashboard/messages/${c.id}`} className={`flex items-center gap-3 px-3 py-3 ${String(c.id) === id ? 'bg-brand-50' : 'hover:bg-slate-50'}`}>
                <Avatar user={c.peer ?? { name: c.title }} />
                <span className="min-w-0 flex-1"><span className="flex justify-between gap-2"><b className="truncate text-slate-900">{c.title}</b>{c.last && <span className="shrink-0 text-sm text-slate-500">{ago(c.last.at)}</span>}</span>
                  <span className="block truncate text-slate-500">{c.status === 'pending' ? (c.requested_by_me ? 'Request sent' : 'Wants to chat') : c.last ? `${c.last.by}: ${c.last.text}` : 'No messages yet'}</span></span>
                {c.muted ? <BellOff className="h-4 w-4 text-slate-400" /> : c.unread > 0 && <span className="rounded-full bg-brand-500 px-2 text-sm font-semibold text-white">{c.unread}</span>}
              </Link>
            </li>
          ))}
          {people.length > 0 && <li className="px-3 pb-1 pt-3 text-sm font-semibold text-slate-500">People in your communities</li>}
          {people.map((p) => <li key={`p${p.id}`}><button type="button" onClick={() => open(p)} className="flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-slate-50"><Avatar user={p} /><b className="text-slate-900">{p.name}</b></button></li>)}
          {shown.length === 0 && people.length === 0 && <li className="p-6 text-center text-slate-500">{term ? 'No match. You can message people who share a community with you.' : archived ? 'Nothing archived.' : <>No chats yet. <Link to="/communities" className="text-brand-600 underline">Join a community</Link> to start.</>}</li>}
        </ul>
      </aside>
      {id ? <Chat key={id} id={id} chat={current} onChange={load} /> : <div className="hidden place-items-center md:grid"><EmptyState icon={MessageCircle} title="Choose a chat" /></div>}
    </div>
  )
}

function Chat({ id, chat, onChange }) {
  const [messages, setMessages] = useState(null)
  const [info, setInfo] = useState({ typing: [], has_more: false, status: 'active', peer_read_id: null })
  const [error, setError] = useState('')
  const [text, setText] = useState('')
  const [file, setFile] = useState(null)
  const [reply, setReply] = useState(null)
  const [editing, setEditing] = useState(null)
  const [busy, setBusy] = useState(false)
  const [find, setFind] = useState(null)
  const [results, setResults] = useState(null)
  const since = useRef(null)
  const list = useRef(null)
  const stick = useRef(true)
  const typedAt = useRef(0)
  const url = `/conversations/${id}/messages`

  const merge = useCallback((rows) => setMessages((old) => [...new Map([...(old ?? []), ...rows].map((m) => [m.id, m])).values()].sort((a, b) => a.id - b.id)), [])
  const sync = useCallback(async () => {
    const d = await studyApi.get(url, since.current ? { since: since.current } : {})
    const first = !since.current
    since.current = d.server_time
    if (d.messages.length || first) merge(d.messages)
    setInfo((i) => ({ typing: d.typing, status: d.status, peer_read_id: d.peer_read_id, has_more: first ? d.has_more : i.has_more }))
    setError('')
    if (first || d.messages.length) refreshAlerts()
    if (first) onChange()
  }, [url, merge, onChange])

  useEffect(() => {
    sync().catch((e) => setError(e.response?.status === 404 ? 'This chat is not available to you.' : apiErrorMessage(e)))
  }, [sync])
  usePoll(sync, ACTIVE_MS)
  useLayoutEffect(() => {
    if (stick.current && list.current) list.current.scrollTop = list.current.scrollHeight
  }, [messages])

  const older = async () => {
    const box = list.current
    const height = box.scrollHeight
    stick.current = false
    const d = await studyApi.get(url, { before: messages[0].id }).catch((e) => toast.error(apiErrorMessage(e)))
    if (!d?.messages) return
    merge(d.messages)
    setInfo((i) => ({ ...i, has_more: d.has_more }))
    requestAnimationFrame(() => { box.scrollTop = box.scrollHeight - height })
  }
  const act = async (run) => {
    try {
      const m = await run()
      if (m?.id) merge([m])
      return m ?? true
    } catch (e) {
      toast.error(apiErrorMessage(e))
    }
  }
  const send = async (e) => {
    e.preventDefault()
    if (busy || (!text.trim() && !file)) return
    setBusy(true)
    stick.current = true
    const ok = await act(() => (editing ? studyApi.put(`/messages/${editing.id}`, { body: text }) : studyApi.post(url, file ? toForm({ body: text || null, attachment: file, reply_to_id: reply?.id }) : { body: text, reply_to_id: reply?.id })))
    if (ok) {
      setText('')
      setFile(null)
      setReply(null)
      setEditing(null)
      onChange()
    }
    setBusy(false)
  }
  const type = (value) => {
    setText(value)
    if (Date.now() - typedAt.current > 4000 && value) {
      typedAt.current = Date.now()
      studyApi.post(`/conversations/${id}/typing`).catch(() => {})
    }
  }
  const respond = async (accept) => {
    await act(() => studyApi.post(`/conversations/${id}/respond`, { accept }))
    setInfo((i) => ({ ...i, status: accept ? 'active' : 'declined' }))
    onChange()
  }
  const setting = async (patch) => { await act(() => studyApi.patch(`/conversations/${id}`, patch)); onChange() }

  if (error && !messages) return <div className="grid place-items-center p-6"><EmptyState title={error} action={<Link to="/dashboard/messages" className="text-brand-600 underline">Back to messages</Link>} /></div>
  const incoming = info.status === 'pending' && chat && !chat.requested_by_me
  const waiting = info.status === 'pending' && chat?.requested_by_me && messages?.length > 0
  const icon = 'grid h-9 w-9 place-items-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900'
  const pinned = messages?.filter((m) => m.pinned).at(-1)

  return (
    <section className="flex min-h-0 min-w-0 flex-col" aria-label={chat?.title}>
      <header className="flex items-center gap-2 border-b border-slate-200 px-3 py-2">
        <Link to="/dashboard/messages" className={`${icon} md:hidden`} aria-label="Back"><ArrowLeft className="h-5 w-5" /></Link>
        <Avatar user={chat?.peer ?? { name: chat?.title }} />
        <div className="min-w-0 flex-1"><b className="block truncate text-slate-900">{chat?.community_slug ? <Link to={`/communities/${chat.community_slug}`} className="hover:underline">{chat.title}</Link> : chat?.title}</b><span className="block h-5 truncate text-sm text-slate-500" aria-live="polite">{info.typing.length ? `${info.typing.join(', ')} typing…` : chat?.peer?.online ? 'Online' : ''}</span></div>
        <button type="button" className={icon} aria-label="Search in chat" onClick={() => { setFind(find === null ? '' : null); setResults(null) }}><Search className="h-4 w-4" /></button>
        <button type="button" className={icon} aria-label={chat?.muted ? 'Unmute' : 'Mute'} onClick={() => setting({ muted: !chat?.muted })}>{chat?.muted ? <BellOff className="h-4 w-4" /> : <Bell className="h-4 w-4" />}</button>
        <button type="button" className={icon} aria-label={chat?.archived ? 'Move to inbox' : 'Archive'} onClick={() => setting({ archived: !chat?.archived })}><Archive className={`h-4 w-4 ${chat?.archived ? 'text-brand-600' : ''}`} /></button>
        {chat?.peer?.id && <button type="button" className="px-2 text-sm text-red-600 hover:underline" onClick={() => window.confirm(`Block or unblock ${chat.peer.name}?`) && act(async () => { const r = await studyApi.post(`/study/blocks/${chat.peer.id}`); toast.success(r.blocked ? 'Blocked. They cannot message you.' : 'Unblocked') })}>Block</button>}
      </header>
      {find !== null && <form className="flex gap-2 border-b border-slate-200 p-2" onSubmit={async (e) => { e.preventDefault(); const d = await act(() => studyApi.get(url, { search: find })); d?.messages && setResults(d.messages) }}><input autoFocus required aria-label="Find in chat" placeholder="Find in this chat" value={find} onChange={(e) => setFind(e.target.value)} className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1" /><Button size="sm" type="submit">Find</Button></form>}
      {results && <ul className="max-h-48 overflow-y-auto border-b border-slate-200 bg-slate-50 p-3">{results.length ? results.map((m) => <li key={m.id} className="py-1 text-slate-600"><b className="text-slate-900">{m.user.name}</b> {m.body} <span className="text-sm">({ago(m.created_at)})</span></li>) : <li className="text-slate-500">Nothing found.</li>}</ul>}
      {pinned && <p className="flex items-center gap-2 border-b border-slate-200 bg-amber-50 px-4 py-1.5 text-amber-700"><Pin className="h-4 w-4 shrink-0" /> <span className="truncate">{pinned.body || pinned.attachment?.name}</span></p>}

      <div ref={list} onScroll={(e) => { const b = e.currentTarget; stick.current = b.scrollHeight - b.scrollTop - b.clientHeight < 80 }} className="min-h-0 flex-1 space-y-1 overflow-y-auto px-3 py-4" role="log">
        {!messages ? <FullPageSpinner /> : <>
          {info.has_more && <div className="text-center"><Button size="sm" variant="secondary" onClick={older}>Show older messages</Button></div>}
          {messages.length === 0 && <p className="py-10 text-center text-slate-500">Say hello. Keep phone numbers and addresses private.</p>}
          {messages.map((m, i) => <Bubble key={m.id} m={m} first={messages[i - 1]?.user.id !== m.user.id} group={chat?.type === 'community'} read={info.peer_read_id >= m.id} act={act} onReply={() => { setReply(m); setEditing(null) }} onEdit={() => { setEditing(m); setReply(null); setText(m.body) }} />)}
        </>}
      </div>

      {!messages ? null : incoming ? <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 p-4"><span className="text-slate-700">{chat.title} wants to chat with you.</span><span className="flex gap-2"><Button size="sm" onClick={() => respond(true)}>Accept</Button><Button size="sm" variant="secondary" onClick={() => respond(false)}>Decline</Button></span></div>
        : waiting ? <p className="border-t border-slate-200 p-4 text-slate-500">You can write more once {chat.title} accepts your request.</p>
          : info.status === 'declined' ? <p className="border-t border-slate-200 p-4 text-slate-500">This chat request was declined.</p> : (
            <form onSubmit={send} className="border-t border-slate-200 p-3">
              {(reply || editing || file) && <p className="mb-2 flex items-center gap-2 rounded-lg bg-slate-100 px-3 py-1.5 text-slate-600"><span className="min-w-0 flex-1 truncate">{editing ? 'Editing your message' : reply ? `Replying to ${reply.user.name}: ${reply.body ?? 'attachment'}` : `Attached: ${file.name}`}</span><button type="button" aria-label="Cancel" onClick={() => { setReply(null); setFile(null); if (editing) setText(''); setEditing(null) }}><X className="h-4 w-4" /></button></p>}
              <div className="flex items-end gap-2">
                <label className={`${icon} h-10 w-10 cursor-pointer`} title="Attach a photo or PDF, up to 4 MB"><Paperclip className="h-5 w-5" /><input type="file" className="sr-only" aria-label="Attach a photo or PDF" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={(e) => { const f = e.target.files[0]; e.target.value = ''; if (f?.size > 4 * 1024 * 1024) return toast.error('Attachments can be up to 4 MB'); setFile(f ?? null) }} /></label>
                <textarea aria-label="Message" placeholder="Write a message" rows={1} maxLength={4000} value={text} onChange={(e) => type(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && send(e)} className="max-h-32 min-h-10 min-w-0 flex-1 resize-none rounded-lg border border-slate-300 bg-white px-3 py-2 placeholder-slate-400 [field-sizing:content]" />
                <Button type="submit" loading={busy} aria-label="Send" className="h-10"><Send className="h-4 w-4" /></Button>
              </div>
            </form>
          )}
    </section>
  )
}

function Bubble({ m, first, group, read, act, onReply, onEdit }) {
  const [menu, setMenu] = useState(false)
  if (m.removed) return <p className={`text-slate-400 italic ${m.mine ? 'text-right' : group ? 'pl-10' : ''}`}>Message removed</p>
  const editable = m.mine && m.body && Date.now() - new Date(m.created_at) < 15 * 60000
  const link = 'text-sm text-slate-500 hover:text-slate-900'

  return (
    <div className={`group flex gap-2 ${m.mine ? 'justify-end' : ''} ${first ? 'pt-3' : ''}`}>
      {!m.mine && group && <span className="w-8 shrink-0">{first && <Avatar user={m.user} size="h-8 w-8 text-xs" />}</span>}
      <div className={`flex max-w-[min(34rem,82%)] flex-col ${m.mine ? 'items-end' : 'items-start'}`}>
        {first && !m.mine && group && <span className="mb-0.5 text-sm font-semibold text-slate-700">{m.user.name}</span>}
        <div className={`rounded-2xl px-3.5 py-2 ${m.mine ? 'bg-brand-500 text-white' : 'bg-slate-100 text-slate-900'}`}>
          {m.reply_to && <p className={`mb-1 border-l-2 pl-2 text-sm ${m.mine ? 'border-white/60 text-white/85' : 'border-slate-300 text-slate-600'}`}><b>{m.reply_to.by}</b> <span className="line-clamp-2">{m.reply_to.body}</span></p>}
          {m.attachment && <Attachment message={m} />}
          {m.body && <RichText>{m.body}</RichText>}
        </div>
        {m.reactions.length > 0 && <div className="mt-1 flex gap-1">{m.reactions.map((r) => <button key={r.emoji} type="button" aria-label={`${r.emoji} ${r.count}`} aria-pressed={r.mine} onClick={() => act(() => studyApi.post(`/messages/${m.id}/react`, { emoji: r.emoji }))} className={`rounded-full border px-2 text-sm ${r.mine ? 'border-brand-500 bg-brand-50 text-slate-900' : 'border-slate-200 text-slate-700'}`}>{r.emoji} {r.count}</button>)}</div>}
        <div className="flex flex-wrap items-center gap-x-3 text-sm text-slate-500">
          <span>{new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}{m.edited_at && ', edited'}{m.mine && !group && (read ? ' · Read' : ' · Sent')}</span>
          <button type="button" className={`${link} -m-1 p-1 ${menu ? '' : 'md:opacity-0 md:focus:opacity-100 md:group-hover:opacity-100'}`} aria-expanded={menu} aria-label="Message actions" onClick={() => setMenu(!menu)}><SmilePlus className="h-4 w-4" /></button>
          {menu && <>
            {EMOJI.map((e) => <button key={e} type="button" aria-label={`React ${e}`} onClick={() => { act(() => studyApi.post(`/messages/${m.id}/react`, { emoji: e })); setMenu(false) }}>{e}</button>)}
            <button type="button" className={link} onClick={() => { onReply(); setMenu(false) }}><Reply className="inline h-3.5 w-3.5" /> Reply</button>
            {editable && <button type="button" className={link} onClick={() => { onEdit(); setMenu(false) }}>Edit</button>}
            <button type="button" className={link} onClick={() => { act(() => studyApi.patch(`/messages/${m.id}/pin`)); setMenu(false) }}>{m.pinned ? 'Unpin' : 'Pin'}</button>
            <button type="button" className={link} onClick={() => { act(() => studyApi.del(`/messages/${m.id}`)); setMenu(false) }}>Remove</button>
            {!m.mine && <ReportButton type="message" id={m.id} />}
          </>}
        </div>
      </div>
    </div>
  )
}

function Attachment({ message: m }) {
  const isImage = m.attachment.mime.startsWith('image/')
  const [src, setSrc] = useState(null)
  useEffect(() => {
    if (!isImage) return
    let objectUrl
    let live = true
    studyApi.blob(`/messages/${m.id}/attachment`).then((b) => { if (live) setSrc((objectUrl = URL.createObjectURL(b))) }).catch(() => {})
    return () => {
      live = false
      objectUrl && URL.revokeObjectURL(objectUrl)
    }
  }, [m.id, isImage])
  if (isImage) return src ? <a href={src} target="_blank" rel="noreferrer"><img src={src} alt={m.attachment.name} className="mb-1 max-h-72 rounded-lg" /></a> : <span className="mb-1 block h-32 w-48 animate-pulse rounded-lg bg-black/10" />
  return <button type="button" className="mb-1 inline-flex items-center gap-2 underline" onClick={() => studyApi.blob(`/messages/${m.id}/attachment`).then((b) => saveBlob(b, m.attachment.name)).catch((e) => toast.error(apiErrorMessage(e)))}><FileText className="h-4 w-4" /> {m.attachment.name}</button>
}
