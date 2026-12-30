import { Bell, MessageCircle, ShoppingCart } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAlerts } from '../../context/AlertsContext'
import { useAuth } from '../../context/AuthContext'
import { useI18n } from '../../i18n'
import CountBadge from '../ui/CountBadge'
import { iconButton } from '../ui/ThemeToggle'

/** Chat, cart and notifications: always on screen, on every size. Visitors are asked to log in first. */
export default function HeaderIcons() {
  const { user } = useAuth()
  const { t } = useI18n()
  const alerts = useAlerts()
  const items = [['/dashboard/messages', 'Messages', MessageCircle, alerts.chats], ...(user?.role === 'admin' ? [] : [['/dashboard/cart', 'Cart', ShoppingCart, alerts.cart]]), [user ? '/dashboard/notifications' : '/updates', user ? 'Notifications' : 'Exam updates', Bell, alerts.notifications]]
  return items.map(([to, label, Icon, n]) => (
    <Link key={to} to={to} className={iconButton} aria-label={n ? `${t(label)}, ${n}` : t(label)} title={t(label)}><Icon className="h-[1.4rem] w-[1.4rem]" /><CountBadge n={n} className="right-0 top-0" /></Link>
  ))
}
