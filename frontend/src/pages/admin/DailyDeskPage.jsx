import { ExternalLink, RefreshCw } from 'lucide-react'
import { useState } from 'react'
import toast from 'react-hot-toast'
import { Link } from 'react-router-dom'
import { ago, LoadError, PageTitle, Skeletons } from '../../components/study/bits'
import Button from '../../components/ui/Button'
import { useAuth } from '../../context/AuthContext'
import useLoad from '../../hooks/useLoad'
import { apiErrorMessage } from '../../services/api'
import { studyApi } from '../../services/studyService'

const LOW = 7 // days of unused questions
const NEW_FOR = 86400 * 1000

/** The first page staff open each day: today's quizzes, what is running out, and news from exam boards. */
export default function DailyDeskPage() {
  const { user } = useAuth()
  const { data, error, reload } = useLoad(() => studyApi.get('/admin/daily-desk'), [])
  const [busy, setBusy] = useState('')
  const act = async (key, fn, done) => {
    setBusy(key)
    try {
      const res = await fn()
      toast.success(done(res))
      await reload()
    } catch (e) {
      toast.error(apiErrorMessage(e))
    }
    setBusy('')
  }
  if (error) return <LoadError message={error} onRetry={reload} />
  if (!data) return <Skeletons count={4} className="h-32" grid="grid gap-4" />
  const { exams, updates } = data
  const low = exams.filter((e) => e.quiz && e.days_left < LOW)

  return (
    <div className="space-y-8">
      <PageTitle title="Daily desk" lead="Quizzes publish themselves at midnight. Check here for what needs new questions." />

      {low.length > 0 && <p role="status" className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-900">Running low on new questions: {low.map((e) => e.name).join(', ')}. Once they run out, older questions repeat. <Link to="/admin/questions" className="font-semibold underline">Add questions</Link> or <Link to="/admin/ai" className="font-semibold underline">let the AI write them</Link>.</p>}

      <section>
        <h2 className="mb-3 text-lg font-bold text-slate-900">Today’s quizzes</h2>
        <div className="grid gap-4 lg:grid-cols-2">
          {exams.map((e) => (
            <article key={e.id} className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <h3 className="text-lg font-bold text-slate-900">{e.name}</h3>
                <span className={e.quiz ? 'font-semibold text-emerald-700' : 'font-semibold text-amber-700'}>{e.quiz ? `Live, ${e.quiz.questions_count} questions` : 'Needs at least 5 questions'}</span>
              </div>
              <p className="text-slate-600">{e.questions} questions in the daily pool. {e.quiz && (e.days_left > 0 ? `New ones last ${e.days_left} more ${e.days_left === 1 ? 'day' : 'days'}.` : 'New ones have run out, so older questions repeat.')}</p>
              {e.pattern && (
                <>
                  <table className="mt-4 w-full text-left text-sm">
                    <thead><tr className="text-slate-500"><th className="py-1 font-medium">Subject</th><th className="py-1 text-right font-medium">In the paper</th><th className="py-1 text-right font-medium">A day</th><th className="py-1 text-right font-medium">Unused</th></tr></thead>
                    <tbody className="divide-y divide-slate-100">
                      {e.subjects.map((s) => <tr key={s.subject} className="text-slate-700"><td className="py-1.5">{s.subject}</td><td className="py-1.5 text-right">{e.pattern.subjects[s.subject]}</td><td className="py-1.5 text-right">{s.a_day}</td><td className={`py-1.5 text-right ${!s.automatic && s.days_left < LOW ? 'font-semibold text-amber-700' : ''}`}>{s.automatic ? 'Made daily' : s.unused}</td></tr>)}
                    </tbody>
                  </table>
                  <div className="mt-4 flex flex-wrap items-center gap-4">
                    {user?.role === 'admin' && <Button size="sm" loading={busy === `mock-${e.id}`} disabled={!!busy} onClick={() => act(`mock-${e.id}`, () => studyApi.post(`/admin/categories/${e.id}/pattern-mock`), (r) => `${r.title} saved as a draft in Tests`)}>Make a full mock</Button>}
                    <a href={e.pattern.source_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-medium text-brand-600 hover:underline">Official pattern <ExternalLink className="h-4 w-4" /></a>
                  </div>
                </>
              )}
            </article>
          ))}
        </div>
      </section>

      <section>
        <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900">News from exam boards</h2>
            {updates.boards.map((b) => <p key={b.name} className="text-slate-600"><a href={b.url} target="_blank" rel="noreferrer" className="font-medium text-brand-600 hover:underline">{b.name}</a>: {b.checked_at ? `checked ${ago(b.checked_at)}` : 'its website did not answer. Open it directly for now.'}</p>)}
          </div>
          <Button size="sm" variant="secondary" loading={busy === 'news'} disabled={!!busy} onClick={() => act('news', () => studyApi.get('/admin/daily-desk', { refresh: 1 }), () => 'Checking now. New items appear in a minute.')}><RefreshCw className="h-4 w-4" /> Check now</Button>
        </div>
        {updates.items.length > 0 && (
          <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
            {updates.items.map((u) => (
              <li key={u.id} className="px-4 py-3">
                <a href={u.url} target="_blank" rel="noreferrer" className="font-medium text-slate-900 hover:underline">{u.title}</a>
                <span className="block text-sm text-slate-500">{u.board} · found {ago(u.found_at)}{Date.now() - new Date(u.found_at) < NEW_FOR && <b className="ml-2 text-emerald-700">New</b>}</span>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3 text-sm text-slate-500">Links open the board’s own file. Get the board’s written permission before uploading its papers or PDFs here. New updates reach the home page and followers by themselves.</p>
      </section>
    </div>
  )
}
