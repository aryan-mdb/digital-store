import { BookOpen, GraduationCap, Home, ListChecks, ShoppingBag } from 'lucide-react'
import { NavLink } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useI18n } from '../../i18n'

/** The five places students go most, within thumb reach on phones. */
export default function BottomNav() {
  const { user } = useAuth()
  const { t } = useI18n()
  const items = [['/', 'Home', Home], ['/classes', 'Classes', GraduationCap], ['/tests', 'Tests', ListChecks], ['/products', 'Shop', ShoppingBag], [user ? '/dashboard/library' : '/login', user ? 'Library' : 'Log in', BookOpen]]
  return (
    <nav aria-label={t('Main')} className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] lg:hidden">
      {items.map(([to, label, Icon]) => (
        <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => `flex min-h-14 flex-col items-center justify-center gap-0.5 px-1 text-xs font-medium ${isActive ? 'text-brand-600' : 'text-slate-600'}`}>
          <Icon className="h-5 w-5" /> <span className="max-w-full truncate">{t(label)}</span>
        </NavLink>
      ))}
    </nav>
  )
}
