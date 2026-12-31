import { Link } from 'react-router-dom'
import { LoadError, page, PageTitle, Skeletons } from '../../components/study/bits'
import useLoad from '../../hooks/useLoad'
import usePageMeta from '../../hooks/usePageMeta'
import { studyApi } from '../../services/studyService'

export default function CategoriesPage() {
  usePageMeta('Exams', 'Study material and mock tests by exam.')
  const { data, error, reload } = useLoad(() => studyApi.get('/categories', { per_page: 50 }), [])

  return (
    <div className={page}>
      <PageTitle title="Pick your exam" lead="Everything on AB Study Hub, grouped by the exam you are preparing for." />
      {error ? <LoadError message={error} onRetry={reload} /> : !data ? <Skeletons /> : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {data.data.map((c) => (
            <div key={c.id} className="neon-card flex flex-col p-5">
              {c.image_url && <img src={c.image_url} alt="" className="mb-3 h-28 w-full rounded-lg object-cover" />}
              <h2 className="text-xl font-bold text-slate-900">{c.name}</h2>
              <p className="mt-1 flex-1 text-slate-500">{c.description}</p>
              <p className="mt-4 flex flex-wrap gap-x-5 gap-y-1 font-medium">
                <Link className="text-brand-600 hover:underline" to={`/products?category_id=${c.id}`}>Material ({c.products_count})</Link>
                <Link className="text-brand-600 hover:underline" to={`/tests?category_id=${c.id}`}>Mock tests</Link>
                <Link className="text-brand-600 hover:underline" to={`/doubts?category_id=${c.id}`}>Doubts</Link>
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
