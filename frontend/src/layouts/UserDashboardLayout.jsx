import { PenTool } from 'lucide-react'
import { Outlet } from 'react-router-dom'
import DashboardShell from '../components/layout/DashboardShell'
import { pickFeatures } from '../components/layout/menu'
import { useAuth } from '../context/AuthContext'
import AdminLayout from './AdminLayout'

const sections = [
  { items: pickFeatures('home', 'learn', 'affairs', 'updates', 'library', 'myTests', 'planner') },
  { title: 'Talk to others', items: pickFeatures('chats', 'doubts', 'groups', 'bell') },
  { title: 'Your account', items: pickFeatures('cart', 'wishlist', 'orders', 'wallet', 'refer', 'profile') },
]

export default function UserDashboardLayout() {
  const { user } = useAuth()
  if (user?.role === 'admin') return <AdminLayout /> // admins share messages and notifications, inside their own menu
  const staff = user?.permissions?.length ? [{ items: [{ to: '/admin', label: 'Staff panel', icon: PenTool }] }] : []

  return (
    <DashboardShell sections={[...sections, ...staff]} brandLabel={user?.staff_roles?.[0] === 'teacher' ? 'Teacher account' : 'Student account'}>
      <Outlet />
    </DashboardShell>
  )
}
