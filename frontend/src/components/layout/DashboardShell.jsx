import clsx from 'clsx'
import { Home, LogOut } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { useAlerts } from '../../context/AlertsContext'
import { useAuth } from '../../context/AuthContext'
import { useI18n } from '../../i18n'
import Avatar from '../study/Avatar'
import BrandLogo from '../ui/BrandLogo'
import LanguageButtons from '../ui/LanguageButtons'
import ThemeToggle, { LanguageSelect } from '../ui/ThemeToggle'
import BottomNav from './BottomNav'
import HeaderIcons from './HeaderIcons'

const row = 'flex w-full items-center gap-3 rounded-xl px-3 py-2 font-semibold transition-colors'
const quiet = 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'

/**
 * Sidebar on computers, bottom bar on phones, for students and staff.
 * sections: Array<{ title?, items: Array<{ to, label, icon, end?, badge? }> }>
 * phoneItems: staff places for the bottom bar; students get the main one.
 */
export default function DashboardShell({ sections, brandLabel, phoneItems, children }) {
  const { user, logout } = useAuth()
  const { t } = useI18n()
  const alerts = useAlerts()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const show = useCallback(() => setOpen(true), [])
  const close = () => setOpen(false)
  useEffect(() => {
    if (!open) return undefined
    const esc = (e) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [open])

  const sidebar = (
    <div className="flex h-full flex-col">
      <Link to="/" onClick={close} className="block px-5 pb-2 pt-4"><BrandLogo /><span className="mt-0.5 block text-sm text-slate-500">{t(brandLabel)}</span></Link>
      <nav className="flex-1 space-y-4 overflow-y-auto px-3 py-2">
        {sections.map((section, i) => (
          <div key={i}>
            {section.title && <p className="mb-1 px-3 text-sm font-semibold text-slate-500">{t(section.title)}</p>}
            {section.items.map((item) => (
              <NavLink key={item.to} to={item.to} end={item.end} onClick={close} className={({ isActive }) => clsx(row, isActive ? 'bg-slate-100 text-slate-900' : quiet)}>
                <item.icon className="h-[1.15rem] w-[1.15rem] shrink-0" /> {t(item.label)}
                {item.badge && alerts[item.badge] > 0 && <span className="ml-auto rounded-full bg-[#c5322a] px-2 text-xs font-bold leading-5 text-white">{alerts[item.badge]}</span>}
              </NavLink>
            ))}
          </div>
        ))}
      </nav>
      <div className="border-t border-slate-200 px-3 py-3">
        <div className="mb-2 flex items-center lg:hidden"><LanguageButtons /><ThemeToggle /></div>
        <Link to="/" onClick={close} className={`${row} ${quiet}`}><Home className="h-[1.15rem] w-[1.15rem]" /> {t('Home')}</Link>
        <button type="button" onClick={() => logout().then(() => navigate('/login'))} className={`${row} ${quiet}`}><LogOut className="h-[1.15rem] w-[1.15rem]" /> {t('Log out')}</button>
      </div>
    </div>
  )

  return (
    <div className="flex min-h-screen bg-slate-50">
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 border-r border-slate-200 bg-white lg:block">{sidebar}</aside>
      {open && (
        <div className="fixed inset-0 z-50 flex justify-end lg:hidden" role="dialog" aria-modal="true" aria-label={t('Menu')}>
          <button type="button" className="flex-1 bg-black/50" onClick={close} aria-label={t('Close')} />
          <div className="w-72 max-w-[85vw] bg-white">{sidebar}</div>
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center border-b border-slate-200 bg-white px-4 sm:px-6">
          <Link to="/" className="lg:hidden" aria-label="AB Study Hub"><BrandLogo /></Link>
          <div className="ml-auto flex items-center">
            <span className="hidden lg:contents"><LanguageSelect /><ThemeToggle /></span>
            <HeaderIcons />
            <Link to={user?.role === 'admin' ? '/admin/settings' : '/dashboard/profile'} className="ml-2 flex items-center gap-2" aria-label={t('Profile')}><span className="hidden max-w-40 truncate font-semibold text-slate-900 sm:block">{user?.name}</span><Avatar user={user} /></Link>
          </div>
        </header>
        <main className="flex-1 p-4 pb-24 sm:p-6 sm:pb-24 lg:pb-6">{children}</main>
      </div>
      <BottomNav {...(phoneItems && { items: phoneItems, onMenu: show })} />
    </div>
  )
}
