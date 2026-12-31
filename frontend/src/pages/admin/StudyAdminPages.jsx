import { Download, Plus } from 'lucide-react'
import { useState } from 'react'
import toast from 'react-hot-toast'
import { LoadError, PageTitle, Skeletons, Tabs } from '../../components/study/bits'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import ConfirmDialog from '../../components/ui/ConfirmDialog'
import EmptyState from '../../components/ui/EmptyState'
import { Input, Select } from '../../components/ui/Input'
import Modal from '../../components/ui/Modal'
import Pagination from '../../components/ui/Pagination'
import Table from '../../components/ui/Table'
import useLoad from '../../hooks/useLoad'
import { apiErrorMessage } from '../../services/api'
import { saveBlob, studyApi } from '../../services/studyService'
import { formatCurrency, formatDate, formatDateTime } from '../../utils/format'

const run = (fn, done) => fn().then((r) => { done && toast.success(done); return r ?? true }).catch((e) => { toast.error(apiErrorMessage(e)) })
const panel = 'rounded-xl border border-slate-200 bg-white'
const td = 'px-4 py-3 text-slate-700'
const inr = (n) => formatCurrency(n, 'INR')

export function CouponsPage() {
  const { data, error, reload } = useLoad(() => studyApi.get('/admin/coupons'), [])
  const [editing, setEditing] = useState(null)
  const [removing, setRemoving] = useState(null)
  return (
    <div className="space-y-4">
      <PageTitle title="Coupons" action={<Button onClick={() => setEditing({})}><Plus className="h-4 w-4" /> New coupon</Button>} />
      {error ? <LoadError message={error} onRetry={reload} /> : !data ? <Skeletons count={3} className="h-14" grid="grid gap-2" /> : data.length === 0 ? <EmptyState title="No coupons yet" /> : (
        <div className={panel}><Table columns={['Code', 'Discount', 'Minimum', 'Used', 'Ends', 'Status', '']}>
          {data.map((c) => <tr key={c.id}><td className={`${td} font-semibold`}>{c.code}</td><td className={td}>{c.type === 'percent' ? `${Number(c.value)}%${c.max_discount ? `, up to ${inr(c.max_discount)}` : ''}` : inr(c.value)}</td><td className={td}>{Number(c.min_amount) ? inr(c.min_amount) : 'None'}</td><td className={td}>{c.orders_count}{c.max_uses ? ` of ${c.max_uses}` : ''}</td><td className={td}>{c.expires_at ? formatDate(c.expires_at) : 'No end'}</td><td className={td}><Badge status={c.is_active ? 'active' : 'inactive'} /></td><td className={`${td} whitespace-nowrap text-right`}><Button size="sm" variant="secondary" onClick={() => setEditing(c)}>Edit</Button> <Button size="sm" variant="ghost" onClick={() => setRemoving(c)}>Delete</Button></td></tr>)}
        </Table></div>
      )}
      {editing && <CouponForm coupon={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload() }} />}
      <ConfirmDialog open={!!removing} danger title={`Delete ${removing?.code}?`} confirmLabel="Delete" message="Nobody will be able to use it again. Past orders keep their discount." onClose={() => setRemoving(null)} onConfirm={async () => { await run(() => studyApi.del(`/admin/coupons/${removing.id}`), 'Coupon deleted'); setRemoving(null); reload() }} />
    </div>
  )
}

function CouponForm({ coupon: c, onClose, onSaved }) {
  const [form, setForm] = useState({ code: c.code ?? '', type: c.type ?? 'percent', value: c.value ?? '', min_amount: c.min_amount ?? '', max_discount: c.max_discount ?? '', max_uses: c.max_uses ?? '', per_user_limit: c.per_user_limit ?? 1, starts_at: c.starts_at?.slice(0, 10) ?? '', expires_at: c.expires_at?.slice(0, 10) ?? '', is_active: c.is_active ?? true, show_on_site: c.show_on_site ?? false })
  const [busy, setBusy] = useState(false)
  const field = (key) => ({ value: form[key], onChange: (e) => setForm({ ...form, [key]: e.target.value }) })
  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    const body = Object.fromEntries(Object.entries(form).map(([k, v]) => [k, v === '' ? null : v]))
    if (body.expires_at) body.expires_at += ' 23:59:59'
    const ok = await run(() => (c.id ? studyApi.put(`/admin/coupons/${c.id}`, body) : studyApi.post('/admin/coupons', body)), 'Coupon saved')
    setBusy(false)
    ok && onSaved()
  }
  return (
    <Modal open onClose={onClose} title={c.id ? 'Edit coupon' : 'New coupon'} footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" form="coupon" loading={busy}>Save coupon</Button></>}>
      <form id="coupon" onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <Input label="Code" required maxLength={40} pattern="[A-Za-z0-9_\-]+" title="Letters, numbers, - and _" {...field('code')} />
        <Select label="Type" {...field('type')}><option value="percent">Percent off</option><option value="fixed">Rupees off</option></Select>
        <Input label={form.type === 'percent' ? 'Percent' : 'Rupees'} type="number" min="0.01" max={form.type === 'percent' ? 100 : undefined} step="0.01" required {...field('value')} />
        <Input label="Largest discount (₹)" type="number" min="1" placeholder="No limit" {...field('max_discount')} />
        <Input label="Minimum order (₹)" type="number" min="0" placeholder="None" {...field('min_amount')} />
        <Input label="Total uses" type="number" min="1" placeholder="No limit" {...field('max_uses')} />
        <Input label="Uses per student" type="number" min="1" required {...field('per_user_limit')} />
        <span />
        <Input label="Starts" type="date" {...field('starts_at')} />
        <Input label="Last day" type="date" {...field('expires_at')} />
        <label className="flex items-center gap-2 text-slate-700"><input type="checkbox" className="h-4 w-4 accent-[#0b6b4c]" checked={!!form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} /> Active</label>
        <label className="flex items-center gap-2 text-slate-700"><input type="checkbox" className="h-4 w-4 accent-[#0b6b4c]" checked={form.show_on_site} onChange={(e) => setForm({ ...form, show_on_site: e.target.checked })} /> Advertise at the top of the website</label>
      </form>
    </Modal>
  )
}

export function ReportsPage() {
  const [query, setQuery] = useState({ status: 'open', page: 1 })
  const { data, error, reload } = useLoad(() => studyApi.get('/admin/reports', query), [JSON.stringify(query)])
  const [pending, setPending] = useState(null)
  const act = async (id, action) => { await run(() => studyApi.post(`/admin/reports/${id}`, { action }), 'Report handled'); setPending(null); reload() }
  return (
    <div className="max-w-4xl space-y-4">
      <PageTitle title="Reports" lead="Posts, answers, messages and reviews that students flagged." />
      <Tabs value={query.status} onChange={(status) => setQuery({ status, page: 1 })} items={[['open', 'Open'], ['actioned', 'Acted on'], ['dismissed', 'Dismissed']]} />
      {error ? <LoadError message={error} onRetry={reload} /> : !data ? <Skeletons count={3} className="h-32" grid="grid gap-3" /> : data.data.length === 0 ? <EmptyState title="Nothing in this list" /> : data.data.map((r) => (
        <article key={r.id} className={`${panel} p-4`}>
          <p className="text-slate-500"><b className="capitalize text-slate-900">{r.reason}</b> · {r.type} by {r.author?.name ?? 'a deleted account'}{r.author?.status === 'blocked' && ' (blocked)'} · reported by {r.reporter ?? 'a deleted account'}, {formatDateTime(r.created_at)}</p>
          {r.details && <p className="mt-2 text-slate-700">Reporter: {r.details}</p>}
          <p className="mt-2 whitespace-pre-line rounded-lg bg-slate-100 p-3 text-slate-900">{r.content?.trim() || 'This content has been removed or was an attachment.'}</p>
          {r.status === 'open' && <div className="mt-3 flex flex-wrap gap-2"><Button size="sm" variant="secondary" onClick={() => act(r.id, 'dismiss')}>Nothing wrong</Button>{r.type !== 'user' && r.content !== null && <Button size="sm" variant="danger" onClick={() => setPending({ id: r.id, action: 'remove', title: 'Remove this content?', message: 'Nobody will see it any more.' })}>Remove content</Button>}{r.author && <Button size="sm" variant="ghost" onClick={() => setPending({ id: r.id, action: 'block_user', title: `Block ${r.author.name}?`, message: 'They are signed out and cannot log in until an admin unblocks them.' })}>Block author</Button>}</div>}
        </article>
      ))}
      <Pagination meta={data} onPageChange={(page) => setQuery({ ...query, page })} />
      <ConfirmDialog open={!!pending} danger title={pending?.title} message={pending?.message} confirmLabel="Confirm" onClose={() => setPending(null)} onConfirm={() => act(pending.id, pending.action)} />
    </div>
  )
}

export function InboxPage() {
  const [page, setPage] = useState(1)
  const { data, error, reload } = useLoad(() => studyApi.get('/admin/contact-messages', { page }), [page])
  return (
    <div className="max-w-4xl space-y-4">
      <PageTitle title="Contact inbox" lead="Messages from the contact page. Reply from your own email." />
      {error ? <LoadError message={error} onRetry={reload} /> : !data ? <Skeletons count={3} grid="grid gap-3" /> : data.data.length === 0 ? <EmptyState title="No messages" /> : data.data.map((m) => (
        <article key={m.id} className={`${panel} p-4 ${m.handled_at ? 'opacity-70' : ''}`}>
          <h2 className="text-lg font-bold text-slate-900">{m.subject}</h2>
          <p className="text-slate-500">{m.name}, <a className="text-brand-600 hover:underline" href={`mailto:${m.email}?subject=${encodeURIComponent(`Re: ${m.subject}`)}`}>{m.email}</a> · {formatDateTime(m.created_at)}</p>
          <p className="my-3 whitespace-pre-line text-slate-700">{m.body}</p>
          <Button size="sm" variant="secondary" onClick={() => run(() => studyApi.patch(`/admin/contact-messages/${m.id}`)).then(reload)}>{m.handled_at ? 'Reopen' : 'Mark as done'}</Button>
        </article>
      ))}
      <Pagination meta={data} onPageChange={setPage} />
    </div>
  )
}

const day = (offset) => { const d = new Date(); d.setDate(d.getDate() + offset); return d.toLocaleDateString('en-CA') }

export function RevenuePage() {
  const [range, setRange] = useState({ from: day(-29), to: day(0) })
  const { data: d, error, reload } = useLoad(() => studyApi.get('/admin/revenue', range), [range.from, range.to])
  const top = Math.max(1, ...(d?.days.map((x) => x.amount) ?? []))
  return (
    <div className="space-y-5">
      <PageTitle title="Revenue" action={<div className="flex flex-wrap items-end gap-2"><Input label="From" type="date" max={range.to} value={range.from} onChange={(e) => e.target.value && setRange({ ...range, from: e.target.value })} /><Input label="To" type="date" min={range.from} value={range.to} onChange={(e) => e.target.value && setRange({ ...range, to: e.target.value })} /><Button variant="secondary" onClick={() => studyApi.blob('/admin/revenue', { ...range, export: 'csv' }).then((b) => saveBlob(b, `revenue-${range.from}-to-${range.to}.csv`)).catch((e) => toast.error(apiErrorMessage(e)))}><Download className="h-4 w-4" /> CSV</Button></div>} />
      {error ? <LoadError message={error} onRetry={reload} /> : !d ? <Skeletons count={2} grid="grid gap-4" /> : (
        <>
          <dl className={`${panel} grid grid-cols-2 gap-5 p-5 md:grid-cols-5`}>{[['Net', inr(d.net)], ['Gross', inr(d.gross)], ['Refunded', inr(d.refunds)], ['Discounts given', inr(d.discounts)], ['Paid orders', d.orders]].map(([k, v]) => <div key={k}><dt className="text-slate-500">{k}</dt><dd className="font-display text-2xl font-bold text-slate-900">{v}</dd></div>)}</dl>
          <figure className={`${panel} p-5`}>
            <figcaption className="mb-4 font-bold text-slate-900">Paid per day <span className="font-normal text-slate-500">(highest {inr(Math.max(0, ...d.days.map((x) => x.amount)))})</span></figcaption>
            <div className="flex h-48 items-end gap-0.5 border-b border-slate-300" role="img" aria-label={`Daily revenue from ${d.from} to ${d.to}. Total ${inr(d.gross)}.`}>{d.days.map((x) => <span key={x.day} title={`${formatDate(x.day)}: ${inr(x.amount)}`} className="flex h-full min-w-px flex-1 items-end hover:bg-slate-100"><span className="w-full rounded-t bg-brand-500" style={{ height: `${(x.amount / top) * 100}%` }} /></span>)}</div>
            <div className="mt-1 flex justify-between text-sm text-slate-500"><span>{formatDate(d.from)}</span><span>{formatDate(d.to)}</span></div>
          </figure>
        </>
      )}
    </div>
  )
}

export function AuditPage() {
  const [page, setPage] = useState(1)
  const { data, error, reload } = useLoad(() => studyApi.get('/admin/audit-logs', { page }), [page])
  const sharing = useLoad(() => studyApi.get('/admin/sharing-signals'), [])
  return (
    <div className="space-y-6">
      <PageTitle title="Audit log" lead="Who changed prices, roles, coupons, refunds and reports." />
      {sharing.data?.length > 0 && <section className={`${panel} p-4`}><h2 className="font-bold text-slate-900">Accounts that may be shared</h2><p className="mb-2 text-slate-500">Opened paid files from 6 or more networks this week. Mobile data can cause this too, so ask before you act.</p><ul>{sharing.data.map((s) => <li key={s.id} className="py-1 text-slate-700"><b className="text-slate-900">{s.name}</b> {s.email}: {s.networks} networks, {s.opens} opens</li>)}</ul></section>}
      {error ? <LoadError message={error} onRetry={reload} /> : !data ? <Skeletons className="h-12" grid="grid gap-2" /> : data.data.length === 0 ? <EmptyState title="Nothing recorded yet" /> : (
        <div className={panel}><Table columns={['When', 'Who', 'Action', 'On', 'Details']}>{data.data.map((l) => <tr key={l.id}><td className={`${td} whitespace-nowrap`}>{formatDateTime(l.created_at)}</td><td className={td}>{l.user?.name ?? 'System'}</td><td className={td}>{l.action}</td><td className={td}>{l.subject}</td><td className={`${td} max-w-md break-words text-sm`}>{Object.entries(l.meta ?? {}).filter(([, v]) => v !== null && v !== '').map(([k, v]) => `${k.replaceAll('_', ' ')}: ${typeof v === 'object' ? JSON.stringify(v) : v}`).join(', ')}</td></tr>)}</Table><Pagination meta={data} onPageChange={setPage} /></div>
      )}
    </div>
  )
}
