import { BookOpen, FileText, Headphones, Layers, ListChecks, PlayCircle } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { PRODUCT_TYPES } from '../config/site'
import { useI18n } from '../i18n'
import { formatCurrency } from '../utils/format'
import { Rating } from './study/bits'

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

export function Cover({ product, className = '' }) {
  const [failed, setFailed] = useState(false)
  const Icon = ICONS[product.type] || FileText
  if (product.thumbnail_url && !failed) return <img src={product.thumbnail_url} alt="" loading="lazy" onError={() => setFailed(true)} className={`object-cover ${className}`} />
  return (
    <div className={`flex flex-col justify-between bg-brand-50 p-4 ${className}`} aria-hidden>
      <Icon className="h-6 w-6 text-brand-600" />
      <span className="font-display text-lg font-bold leading-tight text-brand-700">{product.subject || product.name}</span>
    </div>
  )
}

export default function ProductCard({ product }) {
  return (
    <Link to={`/products/${product.slug}`} className="neon-card group flex h-full flex-col overflow-hidden">
      <Cover product={product} className="h-32 w-full" />
      <div className="flex flex-1 flex-col gap-2 p-4">
        <p className="text-sm text-slate-500">
          {[product.category?.name ?? product.category, PRODUCT_TYPES[product.type]].filter((x) => typeof x === 'string').join(' · ')}
        </p>
        <h3 className="text-lg font-bold text-slate-900 group-hover:text-brand-500">{product.name}</h3>
        <p className="line-clamp-2 text-slate-500">{product.short_description}</p>
        <Rating value={product.rating} count={product.reviews_count} />
        <div className="mt-auto flex items-end justify-between gap-2 pt-2">
          <Price product={product} />
          {product.is_purchased && <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-sm font-semibold text-emerald-700">In your library</span>}
        </div>
      </div>
    </Link>
  )
}
