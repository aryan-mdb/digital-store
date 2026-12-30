import { Bell, X } from 'lucide-react'
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import { useLocation, useNavigate } from 'react-router-dom'
import { studyApi } from '../services/studyService'
import { startWorker, syncPush } from '../utils/push'
import { useAuth } from './AuthContext'

const EVERY_MS = 15000
const NONE = { notifications: 0, chats: 0, cart: 0 }
const AlertsContext = createContext(NONE)

/** Counts for the badges, and a card at the top of the screen when something new arrives. */
export function AlertsProvider({ children }) {
  const { user, loading } = useAuth()
  const id = user?.id
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [counts, setCounts] = useState(NONE)
  const seen = useRef(null)
  const here = useRef(pathname)
  here.current = pathname

  const load = useCallback(async () => {
    if (!id || document.hidden) return
    const d = await studyApi.get('/notifications', { limit: 1 }).catch(() => null)
    if (!d) return
    setCounts({ notifications: d.unread, chats: d.chats, cart: d.cart })
    const last = d.items[0]
    const mark = last ? `${last.id}:${last.created_at}` : ''
    if (seen.current !== null && mark !== seen.current && last && !last.read_at && here.current !== last.link?.split('?')[0]) {
      toast.custom((card) => (
        <div role="status" className={`alert-card ${card.visible ? '' : 'is-leaving'}`}>
          <button type="button" className="flex min-w-0 flex-1 items-start gap-3 text-left" onClick={() => { toast.dismiss(card.id); studyApi.post('/notifications/read', { id: last.id }).then(load, () => {}); navigate(last.link || '/dashboard/notifications') }}>
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand-500 text-white"><Bell className="h-5 w-5" /></span>
            <span className="min-w-0"><b className="block truncate text-slate-900">{last.title}</b><span className="line-clamp-2 text-sm text-slate-600">{last.body}</span></span>
          </button>
          <button type="button" aria-label="Close" className="p-1 text-slate-500" onClick={() => toast.dismiss(card.id)}><X className="h-4 w-4" /></button>
        </div>
      ), { id: 'alert', duration: 7000, position: 'top-center' })
    }
    seen.current = mark
  }, [id, navigate])

  useEffect(() => {
    seen.current = null
    setCounts(NONE)
    if (!id) return undefined
    load()
    const timer = setInterval(load, EVERY_MS)
    document.addEventListener('visibilitychange', load)
    window.addEventListener('studyhub:notifications', load)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', load)
      window.removeEventListener('studyhub:notifications', load)
    }
  }, [id, load])

  useEffect(() => {
    if (!('serviceWorker' in navigator)) return undefined
    startWorker()
    const hear = (e) => {
      if (e.data?.type === 'studyhub:push') load()
      if (e.data?.type === 'studyhub:open' && /^\/(?!\/)/.test(e.data.link)) navigate(e.data.link)
    }
    navigator.serviceWorker.addEventListener('message', hear)
    return () => navigator.serviceWorker.removeEventListener('message', hear)
  }, [load, navigate])

  useEffect(() => { if (!loading) syncPush() }, [id, loading])

  return <AlertsContext.Provider value={counts}>{children}</AlertsContext.Provider>
}

export const useAlerts = () => useContext(AlertsContext)
export const refreshAlerts = () => window.dispatchEvent(new Event('studyhub:notifications'))
