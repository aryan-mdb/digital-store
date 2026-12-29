import { Bell, BookOpen, CalendarCheck, Gift, Heart, LayoutDashboard, ListChecks, MessageCircle, PenTool, ShoppingBag, ShoppingCart, User, WalletCards } from 'lucide-react'
import { Outlet } from 'react-router-dom'
import DashboardShell from '../components/layout/DashboardShell'
import { useAuth } from '../context/AuthContext'
import AdminLayout from './AdminLayout'

const study = [
  { to: '/dashboard', label: 'My study', icon: LayoutDashboard, end: true },
  { to: '/dashboard/library', label: 'Library', icon: BookOpen },
  { to: '/dashboard/tests', label: 'My tests', icon: ListChecks },
  { to: '/dashboard/planner', label: 'Planner', icon: CalendarCheck },
  { to: '/dashboard/messages', label: 'Messages', icon: MessageCircle },
  { to: '/dashboard/notifications', label: 'Notifications', icon: Bell, badge: 'notifications' },
]
const account = [
  { to: '/dashboard/cart', label: 'Cart', icon: ShoppingCart },
  { to: '/dashboard/wishlist', label: 'Wishlist', icon: Heart },
  { to: '/dashboard/orders', label: 'Orders', icon: ShoppingBag },
  { to: '/dashboard/wallet', label: 'Wallet', icon: WalletCards },
  { to: '/dashboard/refer-earn', label: 'Refer & earn', icon: Gift },
  { to: '/dashboard/profile', label: 'Profile', icon: User },
]

export default function UserDashboardLayout() {
  const { user } = useAuth()
  if (user?.role === 'admin') return <AdminLayout /> // admins share messages and notifications, inside their own menu
  const staff = user?.permissions?.length ? [{ items: [{ to: '/admin', label: 'Staff panel', icon: PenTool }] }] : []

  return (
    <DashboardShell sections={[{ items: study }, { items: account }, ...staff]} brandLabel={user?.staff_roles?.[0] === 'teacher' ? 'Teacher account' : 'Student account'}>
      <Outlet />
    </DashboardShell>
  )
}
