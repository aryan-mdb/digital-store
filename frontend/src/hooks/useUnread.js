import { useEffect, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { studyApi } from '../services/studyService'

const EVERY_MS = 30000

/** Unread notification count, refreshed twice a minute while the tab is visible. */
export default function useUnread() {
  const { user } = useAuth()
  const id = user?.id
  const [notifications, setNotifications] = useState(0)

  useEffect(() => {
    if (!id) return
    const load = () => {
      if (!document.hidden) studyApi.get('/notifications', { limit: 1 }).then((d) => setNotifications(d.unread)).catch(() => {})
    }
    load()
    const timer = setInterval(load, EVERY_MS)
    window.addEventListener('studyhub:notifications', load)
    return () => {
      clearInterval(timer)
      window.removeEventListener('studyhub:notifications', load)
    }
  }, [id])

  return { notifications: id ? notifications : 0 }
}
