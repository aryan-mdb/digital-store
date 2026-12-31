import { ArrowRight, Search } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { COURSES } from '../../data/learn'
import { EXAMS } from '../../data/syllabus'
import { useI18n } from '../../i18n'
import { usePick } from '../../pages/study/LearnPages'
import { FEATURES } from '../layout/menu'

/** One box to reach anything: exams, courses, classes and pages while typing, notes on Enter. */
export default function FindBox({ exams = [] }) {
  const { t } = useI18n()
  const pick = usePick()
  const navigate = useNavigate()
  const [text, setText] = useState('')
  const q = text.trim().toLowerCase()
  const notes = `/products${q ? `?search=${encodeURIComponent(text.trim())}` : ''}`
  const places = [
    ...EXAMS.map((e) => [`/syllabus/${e.id}`, pick(e.title), t('Syllabus'), e.title.join(' ')]),
    ...exams.map((c) => [`/tests?category_id=${c.id}`, c.name, t('Mock tests'), c.name]),
    ...COURSES.map((c) => [`/learn/${c.id}`, pick(c.title), t('Learn'), [c.title].flat().join(' ')]),
    ...Array.from({ length: 12 }, (_, i) => [`/classes/${i + 1}`, `${t('Class')} ${i + 1}`, 'NCERT', `class ${i + 1} ${t('Class')} ${i + 1}`]),
    ...Object.values(FEATURES).map((f) => [f.to, t(f.label), '', `${f.label} ${t(f.label)}`]),
  ]
  const found = q.length > 1 ? places.filter(([, , , words]) => q.split(/\s+/).every((w) => words.toLowerCase().includes(w))).slice(0, 6) : []
  return (
    <form role="search" className="relative" onSubmit={(e) => { e.preventDefault(); navigate(found[0]?.[0] ?? notes) }}>
      <div className="flex items-center rounded-full border border-slate-300 bg-white p-1.5 pl-5 shadow-[0_8px_30px_-12px_rgba(22,25,29,0.25)] focus-within:border-brand-500">
        <Search className="h-5 w-5 shrink-0 text-slate-500" aria-hidden />
        <input type="search" aria-label={t('Search exam, subject or class')} placeholder={t('Search exam, subject or class')} value={text} onChange={(e) => setText(e.target.value)} autoComplete="off" className="find-input h-12 min-w-0 flex-1 bg-transparent px-3 text-lg placeholder-slate-400" />
        <button type="submit" aria-label={t('Search')} className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-brand-500 text-white hover:bg-brand-600"><ArrowRight className="h-5 w-5" /></button>
      </div>
      {q.length > 1 && (
        <ul className="absolute inset-x-0 top-full z-20 mt-2 overflow-hidden rounded-[24px] border border-slate-200 bg-white p-2 text-left shadow-[0_24px_50px_-20px_rgba(22,25,29,0.35)]">
          {found.map(([to, name, kind]) => <li key={to}><Link to={to} className="flex min-h-11 items-center justify-between gap-3 rounded-2xl px-3 font-semibold text-slate-900 hover:bg-slate-100">{name}<span className="text-sm font-normal text-slate-500">{kind}</span></Link></li>)}
          <li><Link to={notes} className="flex min-h-11 items-center gap-3 rounded-2xl px-3 text-slate-700 hover:bg-slate-100"><Search className="h-4 w-4" /> {t('Find “{text}” in notes', { text: text.trim() })}</Link></li>
        </ul>
      )}
    </form>
  )
}
