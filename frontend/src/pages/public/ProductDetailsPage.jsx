import { BookOpen, Clock, Download, Eye, FileText, Heart, Languages, ListChecks, Lock, User } from 'lucide-react'
import { useState } from 'react'
import toast from 'react-hot-toast'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import ProductCard, { Cover, Price } from '../../components/ProductCard'
import Avatar, { UserName } from '../../components/study/Avatar'
import { ago, LinkButton, LoadError, page, Rating, Skeletons, Tag } from '../../components/study/bits'
import PdfPages from '../../components/study/PdfPages'
import ReportButton from '../../components/study/ReportButton'
import Button from '../../components/ui/Button'
import { Textarea } from '../../components/ui/Input'
import Modal from '../../components/ui/Modal'
import { LANGUAGES, PRODUCT_TYPES } from '../../config/site'
import { useAuth } from '../../context/AuthContext'
import useLoad from '../../hooks/useLoad'
import usePageMeta from '../../hooks/usePageMeta'
import { useI18n } from '../../i18n'
import { apiErrorMessage } from '../../services/api'
import { studyApi } from '../../services/studyService'

export default function ProductDetailsPage() {
  const { slug } = useParams()
  const { user } = useAuth()
  const { t } = useI18n()
  const navigate = useNavigate()
  const location = useLocation()
  const { data: p, error, reload, setData } = useLoad(() => studyApi.get(`/products/${slug}`), [slug, user?.id])
  const [busy, setBusy] = useState('')
  const [preview, setPreview] = useState(false)
  usePageMeta(p?.seo_title || p?.name, p?.seo_description || p?.short_description)

  if (error) return <div className={page}><LoadError message={error} onRetry={reload} /></div>
  if (!p) return <div className={page}><Skeletons count={2} className="h-96" grid="grid gap-8 lg:grid-cols-2" /></div>

  const act = (key, run) => async () => {
    if (!user) return navigate('/login', { state: { from: location } })
    if (user.role === 'admin') return toast.error('Admin accounts cannot buy. Use a student account.')
    setBusy(key)
    try {
      await run()
    } catch (e) {
      toast.error(apiErrorMessage(e))
    } finally {
      setBusy('')
    }
  }
  const add = () => studyApi.post('/cart', { product_id: p.id })
  const buy = act('buy', async () => {
    if (p.is_physical) return navigate(`/checkout/${p.slug}`)
    if (p.is_free) {
      await studyApi.post('/orders', { product_id: p.id, payment_method: 'razorpay' })
      toast.success('Added to your library')
      return navigate('/dashboard/library')
    }
    await add()
    navigate('/dashboard/cart')
  })
  const wish = act('wish', async () => {
    const { saved } = await studyApi.post(`/wishlist/${p.id}`)
    setData((d) => ({ ...d, in_wishlist: saved }))
  })

  const facts = [
    [FileText, PRODUCT_TYPES[p.type]], [Languages, LANGUAGES[p.language]], [User, p.author_name],
    [Clock, p.access_days ? `${p.access_days} days of access` : !p.is_physical && 'Access does not expire'],
    p.has_file && (p.downloadable ? [Download, 'Read online or download'] : [Lock, 'Read online only']),
    p.exams_count > 0 && [ListChecks, `${p.exams_count} timed ${p.exams_count === 1 ? 'test' : 'tests'}`],
  ].filter((f) => f && f[1])

  return (
    <div className={page}>
      <div className="grid gap-8 lg:grid-cols-[1fr_1.15fr]">
        <div>
          <Cover product={p} className="aspect-[4/3] w-full rounded-2xl" />
          {p.preview_pages > 0 && <Button variant="secondary" className="mt-3 w-full" onClick={() => setPreview(true)}><Eye className="h-4 w-4" /> Read the first {p.preview_pages} {p.preview_pages === 1 ? 'page' : 'pages'} free</Button>}
        </div>
        <div>
          <p className="text-slate-500">{[p.category?.name, p.subject].filter(Boolean).join(' · ')}</p>
          <h1 className="mt-1 text-[clamp(1.8rem,4vw,2.6rem)] font-bold text-slate-900">{p.name}</h1>
          <div className="mt-2"><Rating value={p.rating} count={p.reviews_count} /></div>
          <p className="mt-3 max-w-[60ch] text-lg text-slate-600">{p.short_description}</p>
          <div className="mt-5"><Price product={p} large /></div>

          <div className="mt-5 flex flex-wrap gap-2">
            {p.is_purchased ? <LinkButton to="/dashboard/library"><BookOpen className="h-4 w-4" /> {t('Open in library')}</LinkButton> : (
              <>
                <Button size="lg" loading={busy === 'buy'} onClick={buy}>{t(p.is_free ? 'Get it free' : 'Buy now')}</Button>
                {!p.is_free && !p.is_physical && <Button size="lg" variant="secondary" loading={busy === 'cart'} onClick={act('cart', async () => { await add(); toast.success('Added to cart') })}>{t('Add to cart')}</Button>}
              </>
            )}
            <Button size="lg" variant="ghost" onClick={wish} aria-pressed={!!p.in_wishlist} aria-label={p.in_wishlist ? 'Remove from wishlist' : 'Save to wishlist'}><Heart className={`h-5 w-5 ${p.in_wishlist ? 'fill-current text-red-600' : ''}`} /></Button>
          </div>

          <ul className="mt-6 grid gap-2 border-t border-slate-200 pt-5 text-slate-600 sm:grid-cols-2">
            {facts.map(([Icon, text]) => <li key={text} className="flex items-center gap-2"><Icon className="h-4 w-4 shrink-0 text-brand-600" /> {text}</li>)}
          </ul>
          {p.tags.length > 0 && <div className="mt-4 flex flex-wrap gap-1.5">{p.tags.map((tag) => <Tag key={tag}>{tag}</Tag>)}</div>}
        </div>
      </div>

      <div className="mt-10 grid gap-8 lg:grid-cols-[1.6fr_1fr]">
        <div className="space-y-8">
          {p.description && p.description !== p.short_description && <section><h2 className="mb-2 text-xl font-bold text-slate-900">About this material</h2><p className="max-w-[70ch] whitespace-pre-line text-slate-600">{p.description}</p></section>}
          {p.includes?.length > 0 && (
            <section>
              <h2 className="mb-2 text-xl font-bold text-slate-900">What is in the pack</h2>
              <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
                {p.includes.map((i) => <li key={i.id}><Link to={`/products/${i.slug}`} className="flex justify-between gap-3 px-4 py-3 hover:bg-slate-50"><span className="font-medium text-slate-900">{i.name}</span><span className="text-slate-500">{PRODUCT_TYPES[i.type]}</span></Link></li>)}
              </ul>
            </section>
          )}
          {p.exams?.length > 0 && (
            <section>
              <h2 className="mb-2 text-xl font-bold text-slate-900">Tests in this series</h2>
              <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
                {p.exams.map((e) => <li key={e.id}><Link to={`/tests/${e.slug}`} className="flex justify-between gap-3 px-4 py-3 hover:bg-slate-50"><span className="font-medium text-slate-900">{e.title}</span><span className="text-slate-500">{e.questions_count} questions · {e.duration_minutes} min</span></Link></li>)}
              </ul>
            </section>
          )}
          <Reviews product={p} />
        </div>
      </div>

      {p.related?.length > 0 && (
        <section className="mt-10">
          <h2 className="mb-4 text-xl font-bold text-slate-900">More for {p.category?.name}</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{p.related.map((r) => <ProductCard key={r.id} product={r} />)}</div>
        </section>
      )}

      <Modal open={preview} onClose={() => setPreview(false)} title={`Preview: ${p.name}`} size="lg">
        {preview && <PdfPages load={() => studyApi.blob(`/products/${p.id}/preview`)} />}
      </Modal>
    </div>
  )
}

function Reviews({ product }) {
  const { data, reload } = useLoad(() => studyApi.get(`/products/${product.id}/reviews`), [product.id])
  const [form, setForm] = useState({ rating: 0, body: '' })
  const [busy, setBusy] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    if (!form.rating) return toast.error('Choose a rating first')
    setBusy(true)
    try {
      await studyApi.post(`/products/${product.id}/reviews`, form)
      toast.success('Thanks for your review')
      setForm({ rating: 0, body: '' })
      reload()
    } catch (err) {
      toast.error(apiErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section>
      <h2 className="mb-3 text-xl font-bold text-slate-900">Reviews</h2>
      {product.is_purchased && (
        <form onSubmit={submit} className="mb-5 space-y-3 rounded-xl border border-slate-200 bg-white p-4">
          <div role="radiogroup" aria-label="Your rating" className="flex gap-1.5">
            {[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" role="radio" aria-checked={form.rating === n} aria-label={`${n} out of 5`} onClick={() => setForm({ ...form, rating: n })} className={`bubble ${form.rating >= n ? 'bubble-on' : ''}`}>{n}</button>)}
          </div>
          <Textarea aria-label="Your review" rows={2} maxLength={2000} placeholder="What helped, and what was missing?" value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} />
          <Button size="sm" type="submit" loading={busy}>Post review</Button>
        </form>
      )}
      {data?.data.length === 0 && <p className="text-slate-500">No reviews yet. Only students who have this can review it.</p>}
      <ul className="space-y-4">
        {data?.data.map((r) => (
          <li key={r.id} className="flex gap-3">
            <Avatar user={r.user} />
            <div className="min-w-0">
              <p><UserName user={r.user} /> <span className="text-slate-500">· {r.rating}/5 · {ago(r.created_at)}</span></p>
              {r.body && <p className="whitespace-pre-line text-slate-600">{r.body}</p>}
              <ReportButton type="review" id={r.id} />
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
