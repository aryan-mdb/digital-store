import { Link, Outlet } from 'react-router-dom'
import BottomNav from '../components/layout/BottomNav'
import PublicNavbar from '../components/layout/PublicNavbar'
import OfferBar from '../components/OfferBar'
import BrandLogo from '../components/ui/BrandLogo'
import { useSiteSettings } from '../context/SiteSettingsContext'
import { useI18n } from '../i18n'
import { whatsappLink } from '../utils/whatsapp'

const columns = [
  ['Learn', [['/learn', 'Learn'], ['/classes', 'Classes 1 to 12'], ['/products', 'Study material'], ['/categories', 'Exams'], ['/tests', 'Mock tests'], ['/current-affairs', 'Current affairs'], ['/updates', 'Exam updates'], ['/products?free=1', 'Free resources']]],
  ['Together', [['/doubts', 'Doubts'], ['/communities', 'Communities'], ['/leaderboard', 'Leaderboard']]],
  ['AB Study Hub', [['/about', 'About us'], ['/faq', 'FAQs'], ['/contact', 'Contact us']]],
  ['Policies', [['/privacy', 'Privacy policy'], ['/terms', 'Terms and conditions'], ['/refund-policy', 'Refund policy']]],
]

export default function PublicLayout() {
  const { whatsapp } = useSiteSettings()
  const { t } = useI18n()

  return (
    <div className="flex min-h-screen flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-brand-500 focus:px-4 focus:py-2 focus:text-white">Skip to content</a>
      <OfferBar />
      <PublicNavbar />
      <main id="main" className="flex-1"><Outlet /></main>
      <footer className="mt-8 border-t border-slate-200 bg-white pb-20 lg:pb-0">
        <div className="mx-auto grid max-w-6xl grid-cols-2 gap-8 px-4 py-10 sm:px-6 md:grid-cols-[1.4fr_repeat(4,1fr)]">
          <div className="col-span-2 md:col-span-1">
            <BrandLogo />
            <p className="mt-2 max-w-[30ch] text-slate-500">{t('NCERT books, notes and tests for school and competitive exams.')}</p>
            {whatsapp?.enabled && <a className="mt-3 inline-block font-medium text-brand-600 hover:underline" href={whatsappLink(whatsapp.number, whatsapp.message)} target="_blank" rel="noreferrer">WhatsApp +{whatsapp.number}</a>}
          </div>
          {columns.map(([title, items]) => (
            <div key={title} className={['Learn', 'Together'].includes(title) ? 'hidden md:block' : ''}>
              <h2 className="mb-2 text-base font-bold text-slate-900">{t(title)}</h2>
              <ul className="space-y-1.5">{items.map(([to, label]) => <li key={to}><Link to={to} className="text-slate-600 hover:text-slate-900 hover:underline">{t(label)}</Link></li>)}</ul>
            </div>
          ))}
        </div>
        <p className="mx-auto max-w-6xl border-t border-slate-200 px-4 py-4 text-sm text-slate-500 sm:px-6">© {new Date().getFullYear()} Aryan Bishnoi Study Hub</p>
      </footer>
      <BottomNav />
    </div>
  )
}
