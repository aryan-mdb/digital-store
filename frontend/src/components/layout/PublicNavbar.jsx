import { Bell, LogOut, Menu, ShoppingCart, X } from 'lucide-react'
import { useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import useUnread from '../../hooks/useUnread'
import { useI18n } from '../../i18n'
import BrandLogo from '../ui/BrandLogo'
import Button from '../ui/Button'
import ThemeToggle, { iconButton, LanguageSelect } from '../ui/ThemeToggle'

const links = [
  { to: '/learn', label: 'Learn' },
  { to: '/classes', label: 'Classes 1 to 12' },
  { to: '/products', label: 'Study material' },
  { to: '/tests', label: 'Mock tests' },
  { to: '/doubts', label: 'Doubts' },
  { to: '/communities', label: 'Communities' },
]

const linkClass = ({ isActive }) =>
  `whitespace-nowrap rounded-lg px-3 py-2 font-medium transition-colors ${isActive ? 'bg-brand-50 text-brand-700' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'}`

export default function PublicNavbar() {
  const { user, logout } = useAuth()
  const { t } = useI18n()
  const { notifications } = useUnread()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const close = () => setOpen(false)
  const signOut = () => logout().then(() => { close(); navigate('/') })
  const isAdmin = user?.role === 'admin'

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-2 px-4 sm:px-6">
        <Link to="/" onClick={close} aria-label="StudyHub home" className="mr-3"><BrandLogo /></Link>
        <nav className="hidden flex-1 items-center gap-0.5 lg:flex">
          {links.map((l) => <NavLink key={l.to} to={l.to} className={linkClass}>{t(l.label)}</NavLink>)}
        </nav>

        <div className="ml-auto flex items-center">
          <LanguageSelect />
          <ThemeToggle />
          {user && !isAdmin && <Link to="/dashboard/cart" className={iconButton} aria-label={t('Cart')}><ShoppingCart className="h-5 w-5" /></Link>}
          {user && (
            <Link to="/dashboard/notifications" className={iconButton} aria-label={`Notifications, ${notifications} unread`}>
              <Bell className="h-5 w-5" />
              {notifications > 0 && <span className="absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full border-2 border-[var(--card)] bg-[#c5322a]" />}
            </Link>
          )}
          <div className="ml-2 hidden items-center gap-2 lg:flex">
            {user ? (
              <>
                <Button size="sm" onClick={() => navigate(isAdmin ? '/admin' : '/dashboard')}>{t(isAdmin ? 'Staff panel' : 'My study')}</Button>
                <button type="button" className={iconButton} onClick={signOut} aria-label={t('Log out')}><LogOut className="h-5 w-5" /></button>
              </>
            ) : (
              <>
                <Button variant="ghost" size="sm" onClick={() => navigate('/login')}>{t('Log in')}</Button>
                <Button size="sm" onClick={() => navigate('/register')}>{t('Sign up free')}</Button>
              </>
            )}
          </div>
          <button type="button" className={`${iconButton} lg:hidden`} onClick={() => setOpen(!open)} aria-expanded={open} aria-label="Menu">
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {open && (
        <div className="border-t border-slate-200 bg-white px-4 pb-4 pt-2 lg:hidden">
          <nav className="flex flex-col">
            {links.map((l) => <NavLink key={l.to} to={l.to} className={linkClass} onClick={close}>{t(l.label)}</NavLink>)}
          </nav>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {user ? (
              <>
                <Button onClick={() => { close(); navigate(isAdmin ? '/admin' : '/dashboard') }}>{t(isAdmin ? 'Staff panel' : 'My study')}</Button>
                <Button variant="secondary" onClick={signOut}>{t('Log out')}</Button>
              </>
            ) : (
              <>
                <Button onClick={() => { close(); navigate('/register') }}>{t('Sign up free')}</Button>
                <Button variant="secondary" onClick={() => { close(); navigate('/login') }}>{t('Log in')}</Button>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  )
}
