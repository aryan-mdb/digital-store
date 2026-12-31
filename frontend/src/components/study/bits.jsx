import clsx from 'clsx'
import { Star } from 'lucide-react'
import { Link } from 'react-router-dom'
import Button from '../ui/Button'

export const page = 'mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10'

export function PageTitle({ title, lead, action }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-[clamp(1.6rem,3.4vw,2.25rem)] font-bold text-slate-900">{title}</h1>
        {lead && <p className="mt-1 max-w-[65ch] text-slate-500">{lead}</p>}
      </div>
      {action}
    </div>
  )
}

export function Skeletons({ count = 6, className = 'h-40', grid = 'grid gap-4 sm:grid-cols-2 lg:grid-cols-3' }) {
  return <div className={grid} aria-busy="true" aria-label="Loading">{Array.from({ length: count }, (_, i) => <div key={i} className={`animate-pulse rounded-[14px] bg-slate-100 ${className}`} />)}</div>
}

export function LoadError({ message, onRetry }) {
  return (
    <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-red-50 p-4 text-red-700">
      <span>{message}</span>
      {onRetry && <Button size="sm" variant="secondary" onClick={onRetry}>Try again</Button>}
    </div>
  )
}

export function Tabs({ value, onChange, items }) {
  return (
    <div className="scrollbar-thin -mx-1 flex gap-1 overflow-x-auto px-1 pb-1" role="tablist">
      {items.map(([key, label]) => (
        <button key={key} type="button" role="tab" aria-selected={value === key} onClick={() => onChange(key)}
          className={clsx('shrink-0 rounded-full px-4 py-1.5 text-[0.95rem] font-medium transition-colors', value === key ? 'bg-brand-500 text-white' : 'text-slate-600 hover:bg-slate-100')}>
          {label}
        </button>
      ))}
    </div>
  )
}

export function Rating({ value, count }) {
  if (!count) return null
  return (
    <span className="inline-flex items-center gap-1 text-sm text-slate-600">
      <Star className="h-4 w-4 fill-[#f0b400] text-[#f0b400]" aria-hidden /> <b className="text-slate-900">{value}</b> ({count})
    </span>
  )
}

export function Tag({ children }) {
  return <span className="rounded-md bg-slate-100 px-2 py-0.5 text-sm text-slate-700">{children}</span>
}

export function LinkButton({ to, variant = 'primary', className, state, children }) {
  const look = variant === 'primary' ? 'btn-neon' : 'btn-ghost-neon'
  return <Link to={to} state={state} className={clsx(look, className)}>{children}</Link>
}

export function duration(seconds) {
  const s = Math.max(0, Math.round(seconds))
  const h = Math.floor(s / 3600)
  const mm = String(Math.floor((s % 3600) / 60)).padStart(h ? 2 : 1, '0')
  return `${h ? `${h}:` : ''}${mm}:${String(s % 60).padStart(2, '0')}`
}

export function ago(value) {
  const s = (Date.now() - new Date(value)) / 1000
  if (s < 60) return 'just now'
  for (const [size, unit] of [[86400 * 30, 'mo'], [86400, 'd'], [3600, 'h'], [60, 'min']]) if (s >= size) return `${Math.floor(s / size)} ${unit} ago`
}
