import { Bell, CalendarCheck, FileQuestion, Flag, FolderTree, GalleryHorizontal, Inbox, LayoutDashboard, ListChecks, MessageCircle, Package, Percent, ScrollText, Settings, ShoppingBag, Sparkles, TrendingUp, Users } from 'lucide-react'
import { Outlet } from 'react-router-dom'
import DashboardShell from '../components/layout/DashboardShell'
import { useAuth } from '../context/AuthContext'

const admin = 'admin'
const sections = [
  { items: [{ to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true, needs: admin }, { to: '/admin/revenue', label: 'Revenue', icon: TrendingUp, needs: admin }] },
  {
    title: 'Content',
    items: [
      { to: '/admin/ai', label: 'AI studio', icon: Sparkles, needs: admin },
      { to: '/admin/banners', label: 'Job banners', icon: GalleryHorizontal, needs: admin },
      { to: '/admin/daily', label: 'Daily desk', icon: CalendarCheck, needs: 'exams.manage' },
      { to: '/admin/products', label: 'Products', icon: Package, needs: 'products.manage' },
      { to: '/admin/categories', label: 'Exam categories', icon: FolderTree, needs: admin },
      { to: '/admin/questions', label: 'Question bank', icon: FileQuestion, needs: 'exams.manage' },
      { to: '/admin/exams', label: 'Tests', icon: ListChecks, needs: 'exams.manage' },
    ],
  },
  {
    title: 'Sales',
    items: [
      { to: '/admin/orders', label: 'Orders', icon: ShoppingBag, needs: admin },
      { to: '/admin/coupons', label: 'Coupons', icon: Percent, needs: admin },
    ],
  },
  {
    title: 'People',
    items: [
      { to: '/admin/users', label: 'Users and roles', icon: Users, needs: admin },
      { to: '/admin/reports', label: 'Reports', icon: Flag, needs: 'moderation.manage' },
      { to: '/admin/inbox', label: 'Contact inbox', icon: Inbox, needs: admin },
      { to: '/dashboard/messages', label: 'Messages', icon: MessageCircle, badge: 'chats' },
      { to: '/dashboard/notifications', label: 'Notifications', icon: Bell, badge: 'notifications' },
    ],
  },
  { title: 'System', items: [{ to: '/admin/audit', label: 'Audit log', icon: ScrollText, needs: admin }, { to: '/admin/settings', label: 'Settings', icon: Settings, needs: admin }] },
]

const PHONE = [['/admin', 'Dashboard', LayoutDashboard, null, admin], ['/admin/ai', 'AI studio', Sparkles, null, admin], ['/admin/daily', 'Daily desk', CalendarCheck, null, 'exams.manage'], ['/admin/products', 'Products', Package, null, 'products.manage'], ['/admin/reports', 'Reports', Flag, null, 'moderation.manage']]
const CHAT = ['/dashboard/messages', 'Chat', MessageCircle, 'chats']

export const can = (user, need) => !need || user?.role === 'admin' || (need !== admin && user?.permissions?.includes(need))

export default function AdminLayout() {
  const { user } = useAuth()
  const visible = sections.map((s) => ({ ...s, items: s.items.filter((i) => can(user, i.needs)) })).filter((s) => s.items.length)
  const phone = [...PHONE.filter((i) => can(user, i[4])).slice(0, 3), CHAT]
  const back = user?.role === 'admin' ? [] : [{ items: [{ to: '/dashboard', label: 'My study', icon: LayoutDashboard, end: true }] }]

  return (
    <DashboardShell phoneItems={phone} sections={[...visible, ...back]} brandLabel={user?.role === 'admin' ? 'Admin panel' : 'Staff panel'}>
      <Outlet />
    </DashboardShell>
  )
}
