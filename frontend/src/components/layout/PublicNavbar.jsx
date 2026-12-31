import { LogOut } from 'lucide-react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useI18n } from '../../i18n'
import BrandLogo from '../ui/BrandLogo'
import Button from '../ui/Button'
import ThemeToggle, { iconButton, LanguageSelect } from '../ui/ThemeToggle'
import HeaderIcons from './HeaderIcons'

const links = [['/learn', 'Learn'], ['/classes', 'Classes'], ['/tests', 'Tests'], ['/current-affairs', 'Current affairs'], ['/updates', 'Exam updates'], ['/products', 'Notes'], ['/doubts', 'Doubts'], ['/communities', 'Groups']]

export default function PublicNavbar() {
  const { user, logout } = useAuth()
  const { t } = useI18n()
  const navigate = useNavigate()
  const isAdmin = user?.role === 'admin'

  return (
    <header className="sticky top-0 z-40 bg-white">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-2 px-4 sm:px-6 lg:h-16">
        <Link to="/" aria-label="AB Study Hub" className="mr-2 shrink-0"><BrandLogo /></Link>
        <nav className="hidden flex-1 items-center lg:flex">
          {links.map(([to, label]) => <NavLink key={to} to={to} className={({ isActive }) => `${to === '/communities' ? 'max-xl:hidden' : ''} whitespace-nowrap rounded-full px-2 py-1.5 xl:px-3 font-semibold transition-colors ${isActive ? 'bg-slate-100 text-slate-900' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'}`}>{t(label)}</NavLink>)}
        </nav>
        <div className="ml-auto flex shrink-0 items-center">
          <span className="hidden lg:contents"><LanguageSelect /><ThemeToggle /></span>
          <HeaderIcons />
          <div className="ml-2 hidden items-center gap-1 lg:flex">
            {user ? (
              <>
                <Button size="sm" onClick={() => navigate(isAdmin ? '/admin' : '/dashboard')}>{t(isAdmin ? 'Staff panel' : 'My study')}</Button>
                <button type="button" className={`${iconButton} max-xl:hidden`} onClick={() => logout().then(() => navigate('/'))} aria-label={t('Log out')}><LogOut className="h-5 w-5" /></button>
              </>
            ) : <Button size="sm" onClick={() => navigate('/login')}>{t('Log in')}</Button>}
          </div>
        </div>
      </div>
    </header>
  )
}
