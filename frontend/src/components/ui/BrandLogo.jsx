import clsx from 'clsx'
import { SITE } from '../../config/site'

/** A filled answer bubble with a highlighter tick, plus the name. */
export default function BrandLogo({ className }) {
  return (
    <span className={clsx('inline-flex items-center gap-2 font-display text-xl font-bold text-slate-900', className)}>
      <svg viewBox="0 0 32 32" className="h-7 w-7" aria-hidden>
        <circle cx="16" cy="16" r="15" fill="#2447d6" />
        <path d="M9 16.5l5 5 9-11" fill="none" stroke="#ffffff" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {SITE.name}
    </span>
  )
}
