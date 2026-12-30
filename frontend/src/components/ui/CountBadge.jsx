export default function CountBadge({ n, className = '-right-1 -top-1' }) {
  if (!n) return null
  return <span className={`absolute grid h-5 min-w-5 place-items-center rounded-full border-2 border-[var(--card)] bg-[#c5322a] px-1 text-[0.7rem] font-bold leading-none text-white ${className}`}>{n > 99 ? '99+' : n}</span>
}
