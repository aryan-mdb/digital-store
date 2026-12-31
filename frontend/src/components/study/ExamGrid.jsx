import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { EXAMS } from '../../data/syllabus'
import { useI18n } from '../../i18n'
import { usePick } from '../../pages/study/LearnPages'

export default function ExamGrid() {
  const { t } = useI18n()
  const pick = usePick()
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {EXAMS.map((e) => (
        <Link key={e.id} to={`/syllabus/${e.id}`} className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 hover:border-slate-300 sm:p-5">
          <span className="text-4xl" aria-hidden>{e.icon}</span>
          <span className="min-w-0 flex-1"><b className="block font-display text-xl leading-tight text-slate-900">{pick(e.title)}</b><span className="text-slate-500">{t('Syllabus, notes, PDF, quiz and mock tests')}</span></span>
          <ArrowRight className="h-5 w-5 shrink-0 text-brand-600" />
        </Link>
      ))}
    </div>
  )
}
