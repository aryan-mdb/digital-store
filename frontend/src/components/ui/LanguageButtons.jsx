import { useI18n } from '../../i18n'

const LANGS = [['en', 'English'], ['hi', 'हिंदी'], ['pa', 'ਪੰਜਾਬੀ']]

export default function LanguageButtons({ wide = false }) {
  const { lang, setLang, t } = useI18n()
  return (
    <div role="group" aria-label={t('Language')} className={`rounded-xl border border-slate-300 bg-white p-1 ${wide ? 'grid grid-cols-3' : 'inline-flex'}`}>
      {LANGS.map(([code, name]) => <button key={code} type="button" lang={code} aria-pressed={lang === code} onClick={() => setLang(code)} className={`rounded-lg px-3 py-1.5 font-semibold ${lang === code ? 'bg-brand-500 text-white' : 'text-slate-700 hover:bg-slate-100'}`}>{name}</button>)}
    </div>
  )
}
