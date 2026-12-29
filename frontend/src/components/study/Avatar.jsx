import clsx from 'clsx'

export default function Avatar({ user, className, size = 'h-9 w-9 text-sm' }) {
  return (
    <span className={clsx('relative inline-grid shrink-0 place-items-center rounded-full bg-brand-50 font-semibold text-brand-700', size, className)}>
      {user?.avatar_url ? (
        <img src={user.avatar_url} alt="" className="h-full w-full rounded-full object-cover" />
      ) : (
        user?.name?.charAt(0).toUpperCase() || '?'
      )}
      {user?.online && <span title="Online" className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-[var(--card)] bg-[#12805c]" />}
    </span>
  )
}

export function UserName({ user }) {
  return (
    <span className="font-medium text-slate-900">
      {user?.name}
      {user?.badge && <span className="ml-1.5 rounded bg-brand-50 px-1.5 py-0.5 text-xs font-semibold capitalize text-brand-700">{user.badge}</span>}
    </span>
  )
}
