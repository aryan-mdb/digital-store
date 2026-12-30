import { Mail } from 'lucide-react'
import toast from 'react-hot-toast'
import { Link, useSearchParams } from 'react-router-dom'
import { LoadError, page, PageTitle, Skeletons } from '../../components/study/bits'
import NotifyCard from '../../components/study/NotifyCard'
import { CheckedAt, ExamDates, KindChips, UpdateList, useDates, useUpdates } from '../../components/study/Updates'
import { Select } from '../../components/ui/Input'
import { useAuth } from '../../context/AuthContext'
import useLoad from '../../hooks/useLoad'
import usePageMeta from '../../hooks/usePageMeta'
import { useI18n } from '../../i18n'
import { apiErrorMessage } from '../../services/api'
import { studyApi } from '../../services/studyService'

function MorningEmail() {
  const { t } = useI18n()
  const { data, setData } = useLoad(() => studyApi.get('/study/profile'), [])
  if (!data?.email_ready) return null
  const on = !!data.notification_prefs.email_updates
  const change = async () => {
    const prefs = { ...data.notification_prefs, email_updates: !on }
    try {
      await studyApi.put('/study/profile', { notification_prefs: prefs })
      setData({ ...data, notification_prefs: prefs })
    } catch (e) {
      toast.error(apiErrorMessage(e))
    }
  }
  return <label className="flex cursor-pointer items-center gap-3 rounded-2xl bg-white p-4 text-slate-800"><Mail className="h-5 w-5 shrink-0 text-brand-600" /><span className="flex-1">{t('Email me new updates every morning')}</span><input type="checkbox" checked={on} onChange={change} className="h-5 w-5 accent-[#2447d6]" /></label>
}

export default function UpdatesPage() {
  usePageMeta('Exam updates', 'Answer keys, results, admit cards and exam dates from the official websites.')
  const { t } = useI18n()
  const { user } = useAuth()
  const dates = useDates()
  const [params, setParams] = useSearchParams()
  const kind = params.get('kind') ?? ''
  const board = params.get('board') ?? ''
  const { data, error, reload } = useUpdates({ limit: 60, ...(kind && { kind }), ...(board && { board }) })
  const set = (key, value) => { const next = new URLSearchParams(params); value ? next.set(key, value) : next.delete(key); setParams(next, { replace: true }) }

  return (
    <div className={page}>
      <PageTitle title={t('Exam updates')} lead={t('Collected from the official websites. Always confirm on the official page before you act.')} />
      <div className="grid items-start gap-5 lg:grid-cols-[1fr_340px]">
        <div className="min-w-0 space-y-4">
          <NotifyCard />
          <KindChips value={kind} onChange={(k) => set('kind', k)} />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="w-44"><Select aria-label={t('Board')} value={board} onChange={(e) => set('board', e.target.value)}><option value="">{t('All boards')}</option>{(data?.boards ?? (board ? [{ name: board }] : [])).map((b) => <option key={b.name}>{b.name}</option>)}</Select></div>
            {data && <CheckedAt boards={data.boards} board={board} />}
          </div>
          {error ? <LoadError message={error} onRetry={reload} /> : !data ? <Skeletons className="h-20" grid="grid gap-2" /> : <UpdateList items={data.items} />}
        </div>
        <aside className="space-y-4 lg:sticky lg:top-20">
          {data && <ExamDates exams={data.exams} limit={8} />}
          {user && <MorningEmail />}
          {data && <section className="rounded-2xl bg-white p-4"><h2 className="mb-2 font-bold text-slate-900">{t('Official websites')}</h2><ul className="space-y-1.5">{data.boards.map((b) => <li key={b.name} className="flex justify-between gap-3"><a href={b.url} target="_blank" rel="noreferrer" className="font-medium text-brand-600 hover:underline">{b.name}</a><span className="text-sm text-slate-500">{b.checked_at ? dates.since(b.checked_at) : t('Not reached yet')}</span></li>)}</ul></section>}
          {!user && <p className="px-1 text-slate-600"><Link to="/register" className="font-semibold text-brand-600 underline">{t('Sign up free')}</Link></p>}
        </aside>
      </div>
    </div>
  )
}
