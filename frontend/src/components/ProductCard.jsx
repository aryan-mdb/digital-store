import { BookOpen, FileText, Headphones, Layers, ListChecks, PlayCircle } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { PRODUCT_TYPES } from '../config/site'
import useBuy from '../hooks/useBuy'
import { useI18n } from '../i18n'
import { formatCurrency } from '../utils/format'
import { Rating } from './study/bits'
import Button from './ui/Button'

const ICONS = { test_series: ListChecks, question_bundle: ListChecks, video_course: PlayCircle, audio: Headphones, bundle: Layers, ebook: BookOpen }

export function Price({ product, large = false }) {
  const { t } = useI18n()
  const cut = product.original_price > product.price && !product.is_free
  return (
    <span className="flex flex-wrap items-baseline gap-x-2">
      <span className={`font-display font-bold text-slate-900 ${large ? 'text-4xl' : 'text-xl'}`}>{product.is_free ? t('Free') : formatCurrency(product.price, product.currency)}</span>
      {cut && <s className="text-slate-500">{formatCurrency(product.original_price, product.currency)}</s>}
      {cut && <span className="font-semibold text-emerald-700">{Math.round((1 - product.price / product.original_price) * 100)}% off</span>}
    </span>
  )
}

export function Cover({ product, className = '', small = false }) {
  const [failed, setFailed] = useState(false)
  const Icon = ICONS[product.type] || FileText
  if (product.thumbnail_url && !failed) return <img src={product.thumbnail_url} alt="" loading="lazy" onError={() => setFailed(true)} className={`object-cover ${className}`} />
  const name = product.category?.name ?? product.subject ?? ''
  const under = { en: 'English', hi: 'हिंदी', pa: 'ਪੰਜਾਬੀ' }[product.language] ?? product.subject
  return (
    <div className={`flex flex-col ${small ? 'items-center justify-center' : 'justify-between p-4'} text-slate-900 ${className}`} style={{ background: `var(--tint-${((product.category?.id ?? product.id ?? 0) % 4) + 1})` }} aria-hidden>
      <Icon className="h-5 w-5" />
      {!small && <span><b className="block font-display text-2xl font-bold leading-none">{name}</b>{under !== name && <span className="text-sm">{under}</span>}</span>}
    </div>
  )
}

export default function ProductCard({ product }) {
  const { t } = useI18n()
  const { busy, buy } = useBuy(product)
  const cut = !product.is_free && product.original_price > product.price ? Math.round((1 - product.price / product.original_price) * 100) : 0
  return (
    <article className="neon-card group relative flex h-full flex-col overflow-hidden">
      <Cover product={product} className="h-28 w-full sm:h-32" />
      {(cut > 0 || product.is_free) && <span className="absolute right-2 top-2 rounded-md bg-white px-2 py-0.5 text-sm font-semibold text-emerald-700">{product.is_free ? t('Free') : t('{n}% off', { n: cut })}</span>}
      <div className="flex flex-1 flex-col gap-1.5 p-3 sm:p-4">
        <p className="truncate text-sm text-slate-500">
          {[product.category?.name ?? product.category, PRODUCT_TYPES[product.type]].filter((x) => typeof x === 'string').join(' · ')}
        </p>
        <h3 className="font-bold leading-snug text-slate-900 sm:text-lg"><Link to={`/products/${product.slug}`} className="after:absolute after:inset-0 group-hover:text-brand-500">{product.name}</Link></h3>
        <Rating value={product.rating} count={product.reviews_count} />
        <div className="mt-auto space-y-2.5 pt-2">
          <p className="flex flex-wrap items-baseline gap-x-2"><b className="font-display text-xl text-slate-900">{product.is_free ? t('Free') : formatCurrency(product.price, product.currency)}</b>{cut > 0 && <s className="text-slate-500">{formatCurrency(product.original_price, product.currency)}</s>}</p>
          {product.is_purchased ? <Link to="/dashboard/library" className="relative z-10 block rounded-full bg-emerald-50 py-2 text-center text-sm font-semibold text-emerald-700">{t('Open in library')}</Link>
            : <Button className="relative z-10 w-full" loading={busy === 'buy'} onClick={buy}>{t(product.is_free ? 'Get it free' : 'Buy now')}</Button>}
        </div>
      </div>
    </article>
  )
}
