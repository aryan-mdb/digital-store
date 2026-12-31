import { Check, Copy, Tag } from 'lucide-react'
import { useState } from 'react'
import toast from 'react-hot-toast'
import useLoad from '../hooks/useLoad'
import { useI18n } from '../i18n'
import { studyApi } from '../services/studyService'
import { formatCurrency } from '../utils/format'

const inr = (n) => formatCurrency(n, 'INR')

/** The newest coupon that staff chose to advertise. Nothing shows when there is none. */
export default function OfferBar() {
  const { t } = useI18n()
  const { data } = useLoad(() => studyApi.get('/offers'), [])
  const [copied, setCopied] = useState(false)
  const offer = data?.[0]
  if (!offer) return null
  const copy = () => navigator.clipboard.writeText(offer.code).then(() => { setCopied(true); toast.success(t('Code copied. Use it in your cart.')) }).catch(() => toast(offer.code))
  const amount = offer.type === 'percent' ? `${offer.value}%` : inr(offer.value)

  return (
    <div className="border-b border-slate-200 bg-brand-50 text-slate-800">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-x-3 gap-y-1 px-4 py-2 text-center">
        <span className="inline-flex items-center gap-2 font-semibold"><Tag className="hidden h-4 w-4 sm:block" /> {t('{amount} off your order', { amount })}</span>
        <span className="text-sm">{[offer.max_discount && t('up to {x}', { x: inr(offer.max_discount) }), offer.min_amount > 0 && t('on {x} or more', { x: inr(offer.min_amount) })].filter(Boolean).join(', ')}</span>
        <button type="button" onClick={copy} aria-label={`${t('Copy code')} ${offer.code}`} className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-brand-500 text-brand-600 px-2.5 py-0.5 font-bold">{offer.code} {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}</button>
      </div>
    </div>
  )
}
