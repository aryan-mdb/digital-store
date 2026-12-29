import { Bell, Home, LogOut, Menu } from 'lucide-react'
import { useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import clsx from 'clsx'
import BrandLogo from '../ui/BrandLogo'
import ThemeToggle, { iconButton, LanguageSelect } from '../ui/ThemeToggle'
import { useI18n } from '../../i18n'
import useUnread from '../../hooks/useUnread'
import Avatar from '../study/Avatar'

/**
 * Shared shell for both the user dashboard and the admin panel — a
 * collapsible sidebar of `sections` + a top bar with the signed-in user.
 *
 * sections: Array<{ title?: string, items: Array<{ to, label, icon }> }>
 */
export default function DashboardShell({ sections, brandLabel, children }) {
  const { user, logout } = useAuth()
  const { t } = useI18n()
  const unread = useUnread()
  const navigate = useNavigate()
  const [mobileOpen, setMobileOpen] = useState(false)

  const handleLogout = async () => {
    await logout()
    navigate('/login')
  }

  const SidebarContent = (
    <div className="flex h-full flex-col">
      <Link
        to="/"
        onClick={() => setMobileOpen(false)}
        className="block px-5 pb-3 pt-4"
        title="Go to the website"
      >
        <BrandLogo />
        <span className="mt-1 block text-sm text-slate-500">{brandLabel}</span>
      </Link>

      <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-2">
        {sections.map((section, idx) => (
          <div key={idx}>
            {section.title && (
              <p className="mb-2 px-2 text-sm font-semibold text-slate-500">
                {section.title}
              </p>
            )}
            <div className="space-y-1">
              {section.items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    clsx(
                      'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                      isActive
                        ? 'bg-brand-50 text-brand-700'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    )
                  }
                >
                  <item.icon className="h-4 w-4" />
                  {t(item.label)}
                  {item.badge && unread[item.badge] > 0 && <span className="ml-auto rounded-full bg-brand-500 px-2 text-xs font-semibold leading-5 text-white">{unread[item.badge]}</span>}
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </nav>

      <div className="space-y-1 border-t border-slate-200 px-3 py-4">
        <Link
          to="/"
          onClick={() => setMobileOpen(false)}
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900"
        >
          <Home className="h-4 w-4" /> {t('Home')}
        </Link>
        <button
          onClick={handleLogout}
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900"
        >
          <LogOut className="h-4 w-4" /> {t('Log out')}
        </button>
      </div>
    </div>
  )

  return (
    <div className="flex min-h-screen bg-slate-50">
      <aside className="bg-white sticky top-0 hidden h-screen w-60 border-r border-slate-200 shrink-0 lg:block">{SidebarContent}</aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="bg-white w-64">{SidebarContent}</div>
          <div className="flex-1 bg-black/50" onClick={() => setMobileOpen(false)} />
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 sm:px-6">
          <button aria-label="Open menu" className="rounded-lg p-1.5 hover:bg-slate-100 lg:hidden" onClick={() => setMobileOpen(true)}>
            <Menu className="h-5 w-5" />
          </button>
          <div className="flex-1" />
          <div className="flex items-center gap-1">
            <LanguageSelect />
            <ThemeToggle />
            <Link to="/dashboard/notifications" className={iconButton} aria-label={`Notifications, ${unread.notifications} unread`}>
              <Bell className="h-5 w-5" />
              {unread.notifications > 0 && <span className="absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full border-2 border-[var(--card)] bg-[#c5322a]" />}
            </Link>
            <span className="ml-2 hidden max-w-40 truncate text-sm font-medium text-slate-900 sm:block">{user?.name}</span>
            <Avatar user={user} className="ml-2" />
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6">{children}</main>
      </div>
    </div>
  )
}
