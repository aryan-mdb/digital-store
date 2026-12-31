import { Home, LayoutGrid, ListChecks, MessageCircle, PlayCircle } from 'lucide-react'
import { useCallback, useState } from 'react'
import { NavLink, useMatch } from 'react-router-dom'
import { useAlerts } from '../../context/AlertsContext'
import { useI18n } from '../../i18n'
import CountBadge from '../ui/CountBadge'
import AppMenu from './AppMenu'

const STUDENT = [['/', 'Home', Home], ['/learn', 'Learn', PlayCircle], ['/tests', 'Tests', ListChecks], ['/dashboard/messages', 'Chat', MessageCircle, 'chats']]

/** Four places and the full menu, within thumb reach on phones. Staff pass their own places and menu. */
export default function BottomNav({ items = STUDENT, onMenu }) {
  const { t } = useI18n()
  const alerts = useAlerts()
  const [open, setOpen] = useState(false)
  const chatting = useMatch('/dashboard/messages/:id') // an open chat needs the whole screen
  const close = useCallback(() => setOpen(false), [])
  const cell = 'flex min-h-[3.75rem] flex-col items-center justify-center gap-0.5 px-1 text-xs font-semibold'
  if (chatting) return null
  return (
    <>
      <nav aria-label={t('Main')} className="bottom-nav fixed inset-x-0 bottom-0 z-40 grid border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] lg:hidden" style={{ gridTemplateColumns: `repeat(${items.length + 1}, minmax(0, 1fr))` }}>
        {items.map(([to, label, Icon, badge]) => (
          <NavLink key={to} to={to} end={to === '/' || to === '/admin'} className={({ isActive }) => `${cell} ${isActive ? 'is-active text-slate-900' : 'text-slate-600'}`}>
            <span className="pill relative grid h-7 w-14 place-items-center rounded-full"><Icon className="h-[1.35rem] w-[1.35rem]" /><CountBadge n={badge && alerts[badge]} className="right-1 -top-1" /></span> <span className="max-w-full truncate">{t(label)}</span>
          </NavLink>
        ))}
        <button type="button" onClick={onMenu ?? (() => setOpen(true))} aria-haspopup="dialog" className={`${cell} text-slate-600`}><span className="grid h-7 place-items-center"><LayoutGrid className="h-[1.35rem] w-[1.35rem]" /></span> {t('Menu')}</button>
      </nav>
      {!onMenu && <AppMenu open={open} onClose={close} />}
    </>
  )
}
