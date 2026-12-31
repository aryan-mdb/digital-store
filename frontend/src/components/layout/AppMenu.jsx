import { LogOut, Moon, PenTool, Sun, X } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useTheme } from '../../context/ThemeContext'
import { useI18n } from '../../i18n'
import Avatar from '../study/Avatar'
import LanguageButtons from '../ui/LanguageButtons'
import FeatureTiles from './FeatureTiles'
import { pickFeatures } from './menu'

const GROUPS = [
  ['Study', pickFeatures('learn', 'classes', 'tests', 'affairs', 'updates', 'quiz', 'material', 'library', 'planner')],
  ['Talk to others', pickFeatures('chats', 'groups', 'doubts', 'leaders')],
  ['Your account', pickFeatures('home', 'bell', 'cart', 'wishlist', 'orders', 'wallet', 'refer', 'profile')],
]

/** The full-screen phone menu: everything the site can do, one tap away. */
export default function AppMenu({ open, onClose }) {
  const { user, logout } = useAuth()
  const { theme, toggleTheme } = useTheme()
  const { t } = useI18n()
  const navigate = useNavigate()
  const box = useRef(null)
  // Staff with the admin role have no cart, library or wallet.
  const groups = user?.role !== 'admin' ? GROUPS : GROUPS.map(([title, items]) => [title, items.filter((x) => !x.to.startsWith('/dashboard') || ['chats', 'notifications'].includes(x.badge))]).filter(([, items]) => items.length)
  useEffect(() => {
    const el = box.current
    if (open && !el.open) el.showModal()
    if (!open && el.open) el.close()
  }, [open])

  return (
    <dialog ref={box} onClose={onClose} aria-label={t('Menu')} className="app-menu">
      {open && (
        <div className="mx-auto max-w-xl px-4 pb-10 pt-3">
          <div className="sticky top-0 z-10 -mx-4 flex items-center gap-3 bg-slate-50 px-4 py-2">
            {user ? <Link to={user.role === 'admin' ? '/admin' : '/dashboard/profile'} onClick={onClose} className="flex min-w-0 flex-1 items-center gap-3"><Avatar user={user} size="h-11 w-11" /><span className="min-w-0"><b className="block truncate text-slate-900">{user.name}</b><span className="block truncate text-sm text-slate-500">{user.email}</span></span></Link>
              : <b className="flex-1 font-display text-xl text-slate-900">{t('Menu')}</b>}
            <button type="button" onClick={onClose} aria-label={t('Close')} className="grid h-11 w-11 place-items-center rounded-full bg-white text-slate-700"><X className="h-5 w-5" /></button>
          </div>
          {!user && <div className="mt-3 grid grid-cols-2 gap-2"><Link to="/register" onClick={onClose} className="btn-neon">{t('Sign up free')}</Link><Link to="/login" onClick={onClose} className="btn-ghost-neon bg-white">{t('Log in')}</Link></div>}
          {groups.map(([title, items]) => (
            <section key={title} className="mt-4 rounded-2xl bg-white p-4">
              <h2 className="mb-3 font-bold text-slate-900">{t(title)}</h2>
              <FeatureTiles items={items} onGo={onClose} className="grid-cols-4" />
            </section>
          ))}
          <section className="mt-4 space-y-3 rounded-2xl bg-white p-4">
            <LanguageButtons wide />
            <button type="button" onClick={toggleTheme} className="flex w-full items-center gap-3 rounded-xl px-2 py-2.5 font-semibold text-slate-800 hover:bg-slate-100">{theme === 'dark' ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />} {t(theme === 'dark' ? 'Light colours' : 'Dark colours')}</button>
            {(user?.role === 'admin' || user?.permissions?.length > 0) && <Link to="/admin" onClick={onClose} className="flex items-center gap-3 rounded-xl px-2 py-2.5 font-semibold text-slate-800 hover:bg-slate-100"><PenTool className="h-5 w-5" /> {t('Staff panel')}</Link>}
            {user && <button type="button" onClick={() => logout().then(() => { onClose(); navigate('/') })} className="flex w-full items-center gap-3 rounded-xl px-2 py-2.5 font-semibold text-red-600 hover:bg-slate-100"><LogOut className="h-5 w-5" /> {t('Log out')}</button>}
          </section>
        </div>
      )}
    </dialog>
  )
}
