import { Search } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import ProductCard from '../../components/ProductCard'
import { LoadError, page as pageClass, PageTitle, Skeletons } from '../../components/study/bits'
import Button from '../../components/ui/Button'
import EmptyState from '../../components/ui/EmptyState'
import { Select } from '../../components/ui/Input'
import Pagination from '../../components/ui/Pagination'
import { LANGUAGES, PRODUCT_TYPES } from '../../config/site'
import useLoad from '../../hooks/useLoad'
import usePageMeta from '../../hooks/usePageMeta'
import { useI18n } from '../../i18n'
import { studyApi } from '../../services/studyService'

export default function ProductsPage() {
  usePageMeta('Study material', 'PDF notes, e-books, test series and complete packs.')
  const { t } = useI18n()
  const [params, setParams] = useSearchParams()
  const get = (key) => params.get(key) || ''
  const [search, setSearch] = useState(get('search'))
  const categories = useLoad(() => studyApi.get('/categories', { per_page: 50 }), [])
  const { data, error, loading, reload } = useLoad(() => studyApi.get('/products', { ...Object.fromEntries(params), per_page: 12 }), [params.toString()])

  useEffect(() => setSearch(params.get('search') || ''), [params])

  const update = (key, value) => {
    const next = new URLSearchParams(params)
    value ? next.set(key, value) : next.delete(key)
    if (key !== 'page') next.delete('page')
    setParams(next)
  }
  const filtered = [...params.keys()].some((k) => !['page', 'sort'].includes(k))

  return (
    <div className={pageClass}>
      <PageTitle title={get('free') ? 'Free resources' : t('Study material')} lead="Notes, e-books, test series and packs. Buy once and read in your library." />

      <form className="mb-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); update('search', search.trim()) }}>
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input aria-label="Search study material" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Try “polity” or “percentage”" className="w-full rounded-[10px] border border-slate-300 bg-white py-2 pl-9 pr-3 placeholder-slate-400" />
        </div>
        <Button type="submit">{t('Search')}</Button>
      </form>

      <div className="mb-6 grid grid-cols-2 gap-2 md:grid-cols-5">
        <Select aria-label="Exam" value={get('category_id')} onChange={(e) => update('category_id', e.target.value)}>
          <option value="">All exams</option>
          {categories.data?.data.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </Select>
        <Select aria-label="Type" value={get('type')} onChange={(e) => update('type', e.target.value)}>
          <option value="">All types</option>
          {Object.entries(PRODUCT_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </Select>
        <Select aria-label="Language" value={get('language')} onChange={(e) => update('language', e.target.value)}>
          <option value="">Any language</option>
          {Object.entries(LANGUAGES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </Select>
        <Select aria-label="Price" value={get('free')} onChange={(e) => update('free', e.target.value)}>
          <option value="">Free and paid</option>
          <option value="1">Free only</option>
        </Select>
        <Select aria-label="Sort by" value={get('sort') || 'newest'} onChange={(e) => update('sort', e.target.value)}>
          <option value="newest">Newest</option>
          <option value="discount">Biggest discount</option>
          <option value="popular">Most bought</option>
          <option value="rating">Best rated</option>
          <option value="price_asc">Price: low to high</option>
          <option value="price_desc">Price: high to low</option>
        </Select>
      </div>

      {error ? <LoadError message={error} onRetry={reload} /> : loading ? <Skeletons count={8} className="h-72" grid="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4" /> : data.data.length === 0 ? (
        <EmptyState title="Nothing matches these filters" message="Try another word, or clear the filters to see everything." action={filtered && <Button variant="secondary" onClick={() => setParams({})}>Clear filters</Button>} />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">{data.data.map((p) => <ProductCard key={p.id} product={p} />)}</div>
          <div className="mt-6"><Pagination meta={data} onPageChange={(p) => update('page', String(p))} /></div>
        </>
      )}
    </div>
  )
}
