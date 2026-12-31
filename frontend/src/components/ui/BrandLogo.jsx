import clsx from 'clsx'
import { SITE } from '../../config/site'

/** A tree growing out of an open book. The same drawing is in public/favicon.svg and the app icons. */
export function BrandMark({ className = 'h-9 w-9' }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <rect width="32" height="32" rx="8.5" fill="#0b6b4c" />
      <g fill="#ffdf6b"><circle cx="16" cy="8.6" r="4.6" /><circle cx="10.8" cy="12.6" r="4" /><circle cx="21.2" cy="12.6" r="4" /></g>
      <path d="M16 21.4V15.8" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" />
      <path d="M16 14.8V10.5M16 14.8l3-2.6M16 14.8l-3-2.6" fill="none" stroke="#0b6b4c" strokeWidth="1.3" strokeLinecap="round" />
      <path d="M15.2 26.6c-2.6-2-5.8-2.6-9.7-2.3v-5.5c4-.3 7.3.4 9.7 2.5zM16.8 26.6c2.6-2 5.8-2.6 9.7-2.3v-5.5c-4-.3-7.3.4-9.7 2.5z" fill="#ffffff" />
    </svg>
  )
}

/** The mark with the name on two lines. */
export default function BrandLogo({ className }) {
  return (
    <span className={clsx('inline-flex items-center gap-2.5 whitespace-nowrap font-display text-slate-900', className)}>
      <BrandMark />
      <span className="leading-none"><b className="block text-[1.12rem] font-bold leading-[1.05]">{SITE.words[0]}</b><span className="block text-[0.86rem] font-semibold leading-tight text-brand-600">{SITE.words[1]}</span></span>
    </span>
  )
}
