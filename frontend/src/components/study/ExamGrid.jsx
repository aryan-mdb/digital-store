import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { EXAMS } from '../../data/syllabus'
import { useI18n } from '../../i18n'
import { usePick } from '../../pages/study/LearnPages'
import Scene, { sceneFor } from './Scene'

export default function ExamGrid() {
  const { t } = useI18n()
  const pick = usePick()
  return (
    <div className="grid gap-3 sm:grid-cols-2 sm:gap-4">
      {EXAMS.map((e) => (
        <Link key={e.id} to={`/syllabus/${e.id}`} className="group block overflow-hidden rounded-[24px] bg-slate-100">
          <Scene kind={sceneFor(e.title[0])} className="block h-40 w-full bg-[var(--sky)] sm:h-52" />
          <span className="flex items-center gap-4 p-4 sm:p-5">
            <span className="min-w-0 flex-1"><b className="block font-display text-2xl leading-tight text-slate-900">{pick(e.title)}</b><span className="text-slate-500">{t('Syllabus, notes, PDF, quiz and mock tests')}</span></span>
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-brand-500 text-white transition-transform group-hover:translate-x-1"><ArrowRight className="h-5 w-5" /></span>
          </span>
        </Link>
      ))}
    </div>
  )
}
