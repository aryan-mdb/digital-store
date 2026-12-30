import { Link } from 'react-router-dom'
import { useAlerts } from '../../context/AlertsContext'
import { useI18n } from '../../i18n'
import CountBadge from '../ui/CountBadge'

/** App-style icons with names, four across on a phone. */
export default function FeatureTiles({ items, onGo, className = 'grid-cols-4 lg:grid-cols-6' }) {
  const { t } = useI18n()
  const alerts = useAlerts()
  return (
    <ul className={`grid gap-x-2 gap-y-4 ${className}`}>
      {items.map(({ to, label, icon: Icon, color, badge }) => (
        <li key={to}>
          <Link to={to} onClick={onGo} className="group flex flex-col items-center gap-1.5 text-center">
            <span className="relative grid h-14 w-14 place-items-center rounded-2xl text-white transition-transform group-hover:-translate-y-0.5 group-active:scale-95" style={{ backgroundColor: color }}><Icon className="h-6 w-6" aria-hidden /><CountBadge n={badge && alerts[badge]} /></span>
            <span className="text-[0.8rem] font-semibold leading-tight text-slate-800 sm:text-sm">{t(label)}</span>
          </Link>
        </li>
      ))}
    </ul>
  )
}
