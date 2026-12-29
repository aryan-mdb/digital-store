import { Navigate, Outlet } from 'react-router-dom'
import FullPageSpinner from '../components/ui/FullPageSpinner'
import { useAuth } from '../context/AuthContext'
import { can } from '../layouts/AdminLayout'

const STAFF_HOME = [['products.manage', '/admin/products'], ['exams.manage', '/admin/exams'], ['moderation.manage', '/admin/reports']]

/** Staff pages. `need` is a permission, or 'admin'. The API enforces the same rules. */
export default function AdminRoute({ need = 'admin' }) {
  const { user, loading } = useAuth()

  if (loading && !user) return <FullPageSpinner />
  if (!user) return <Navigate to="/login" replace />
  if (!can(user, need)) {
    const home = STAFF_HOME.find(([p]) => can(user, p))
    return <Navigate to={home?.[1] ?? '/dashboard'} replace />
  }

  return <Outlet />
}
