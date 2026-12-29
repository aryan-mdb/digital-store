import { Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { Link, useNavigate } from 'react-router-dom'
import { Cover } from '../../components/ProductCard'
import { LinkButton, LoadError, PageTitle, Skeletons } from '../../components/study/bits'
import Button from '../../components/ui/Button'
import EmptyState from '../../components/ui/EmptyState'
import { useSiteSettings } from '../../context/SiteSettingsContext'
import useLoad from '../../hooks/useLoad'
import usePageMeta from '../../hooks/usePageMeta'
import { apiErrorMessage } from '../../services/api'
import { studyApi } from '../../services/studyService'
import { formatCurrency } from '../../utils/format'
import { payWithRazorpay } from '../../utils/razorpay'

const METHODS = [['razorpay', 'UPI, card or netbanking', 'Paid through Razorpay'], ['crypto', 'Crypto', 'USDT and other coins']]

export default function CartPage() {
  usePageMeta('Cart')
  const navigate = useNavigate()
  const { payment_methods: enabled, loaded } = useSiteSettings()
  const { data, error, reload, setData } = useLoad(() => studyApi.get('/cart'), [])
  const wallet = useLoad(() => studyApi.get('/wallet'), [])
  const [code, setCode] = useState('')
  const [coupon, setCoupon] = useState(null)
  const [useWallet, setUseWallet] = useState(false)
  const [method, setMethod] = useState('')
  const [busy, setBusy] = useState('')
  const methods = METHODS.filter(([key]) => enabled?.[key])

  useEffect(() => {
    if (!methods.some(([k]) => k === method)) setMethod(methods[0]?.[0] ?? '')
  }, [methods, method])

  if (error) return <LoadError message={error} onRetry={reload} />
  if (!data || !loaded) return <Skeletons count={3} className="h-24" grid="grid gap-3" />
  if (data.items.length === 0) return <><PageTitle title="Cart" /><EmptyState title="Your cart is empty" action={<LinkButton to="/products">Browse material</LinkButton>} /></>

  const currency = data.items[0].currency
  const money = (n) => formatCurrency(n, currency)
  const balance = wallet.data?.balance ?? 0
  const due = Math.max(0, data.subtotal - (coupon?.discount ?? 0))
  const fromWallet = useWallet ? Math.min(balance, due) : 0
  const total = Math.round((due - fromWallet) * 100) / 100

  const apply = async (e) => {
    e.preventDefault()
    setBusy('coupon')
    try {
      setCoupon(await studyApi.post('/coupons/quote', { code, product_ids: data.items.map((p) => p.id) }))
    } catch (err) {
      setCoupon(null)
      toast.error(apiErrorMessage(err))
    } finally {
      setBusy('')
    }
  }
  const remove = async (p) => {
    try {
      setData(await studyApi.del(`/cart/${p.id}`))
      setCoupon(null) // the discount depends on what is in the cart
    } catch (err) {
      toast.error(apiErrorMessage(err))
    }
  }
  const pay = async () => {
    setBusy('pay')
    try {
      const order = await studyApi.post('/orders', { product_ids: data.items.map((p) => p.id), coupon_code: coupon?.code, use_wallet: useWallet, payment_method: method || 'razorpay' })
      if (order.payment_status !== 'paid') {
        if (order.payment_method === 'crypto') return navigate(`/dashboard/payments/${order.id}`)
        try {
          const result = await payWithRazorpay(order.id)
          if (result.status !== 'paid') {
            toast('Payment not finished. You can pay from the order page.')
            return navigate(`/dashboard/orders/${order.id}`)
          }
        } catch (err) {
          toast.error(err.response ? apiErrorMessage(err) : err.message)
          return navigate(`/dashboard/orders/${order.id}`)
        }
      }
      toast.success('Done. It is in your library.')
      navigate('/dashboard/library')
    } catch (err) {
      toast.error(apiErrorMessage(err))
    } finally {
      setBusy('')
    }
  }

  return (
    <div className="mx-auto max-w-5xl">
      <PageTitle title="Cart" />
      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <ul className="divide-y divide-slate-100 self-start rounded-[14px] border border-slate-200 bg-white">
          {data.items.map((p) => (
            <li key={p.id} className="flex items-center gap-4 p-4">
              <Cover product={{ ...p, subject: '', name: '' }} className="h-14 w-14 rounded-lg" />
              <span className="min-w-0 flex-1"><Link to={`/products/${p.slug}`} className="font-semibold text-slate-900 hover:underline">{p.name}</Link><span className="block text-slate-500">{p.category?.name}</span></span>
              <b className="text-slate-900">{money(p.price)}</b>
              <button type="button" aria-label={`Remove ${p.name}`} onClick={() => remove(p)} className="p-2 text-slate-500 hover:text-red-600"><Trash2 className="h-4 w-4" /></button>
            </li>
          ))}
        </ul>
        <section className="space-y-5 self-start rounded-[14px] border border-slate-200 bg-white p-5">
          <form onSubmit={apply} className="flex gap-2"><input required aria-label="Coupon code" placeholder="Coupon code" value={code} onChange={(e) => setCode(e.target.value)} className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 uppercase placeholder-slate-400 placeholder:normal-case" /><Button type="submit" variant="secondary" loading={busy === 'coupon'}>Apply</Button></form>
          {balance > 0 && <label className="flex items-center gap-2 text-slate-700"><input type="checkbox" className="h-4 w-4 accent-[#2447d6]" checked={useWallet} onChange={(e) => setUseWallet(e.target.checked)} /> Use wallet balance ({money(balance)})</label>}
          <dl className="space-y-1.5 border-y border-slate-200 py-4 text-slate-600">
            <div className="flex justify-between"><dt>Subtotal</dt><dd>{money(data.subtotal)}</dd></div>
            {coupon && <div className="flex justify-between text-emerald-700"><dt>{coupon.code}</dt><dd>−{money(coupon.discount)}</dd></div>}
            {fromWallet > 0 && <div className="flex justify-between"><dt>Wallet</dt><dd>−{money(fromWallet)}</dd></div>}
            <div className="flex items-baseline justify-between pt-1 text-slate-900"><dt className="font-semibold">To pay</dt><dd className="font-display text-2xl font-bold">{money(total)}</dd></div>
          </dl>
          {total > 0 && (methods.length === 0 ? <p className="rounded-lg bg-amber-50 p-3 text-amber-700">Payments are switched off right now. Please try later or contact us.</p> : (
            <fieldset className="space-y-2"><legend className="mb-1 font-semibold text-slate-900">Pay with</legend>
              {methods.map(([key, title, note]) => <label key={key} className={`omr-option cursor-pointer ${method === key ? 'is-on' : ''}`}><input type="radio" name="method" className="sr-only" checked={method === key} onChange={() => setMethod(key)} /><span className={`bubble ${method === key ? 'bubble-on' : ''}`} aria-hidden /><span><b className="block text-slate-900">{title}</b><span className="text-slate-500">{note}</span></span></label>)}
            </fieldset>
          ))}
          <Button size="lg" className="w-full" loading={busy === 'pay'} disabled={total > 0 && !method} onClick={pay}>{total > 0 ? `Pay ${money(total)}` : 'Get it now'}</Button>
          <p className="text-sm text-slate-500">By paying you agree to the <Link to="/terms" className="underline">terms</Link> and <Link to="/refund-policy" className="underline">refund policy</Link>.</p>
        </section>
      </div>
    </div>
  )
}
