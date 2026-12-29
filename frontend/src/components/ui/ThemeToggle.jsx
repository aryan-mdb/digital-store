import { Languages, Moon, Sun } from 'lucide-react'
import { LANGUAGES } from '../../config/site'
import { useTheme } from '../../context/ThemeContext'
import { useI18n } from '../../i18n'

export const iconButton =
  'relative grid h-10 w-10 shrink-0 place-items-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900'

export default function ThemeToggle() {
  const { theme, toggleTheme } = useTheme()
  return (
    <button type="button" onClick={toggleTheme} className={iconButton} aria-label={theme === 'dark' ? 'Use light theme' : 'Use dark theme'}>
      {theme === 'dark' ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
    </button>
  )
}

export function LanguageSelect() {
  const { lang, setLang } = useI18n()
  return (
    <label className={iconButton} title="Language">
      <Languages className="h-5 w-5" aria-hidden />
      <select
        aria-label="Language"
        value={lang}
        onChange={(e) => setLang(e.target.value)}
        className="absolute inset-0 cursor-pointer opacity-0"
      >
        {Object.entries(LANGUAGES).map(([code, name]) => (
          <option key={code} value={code} style={{ color: '#141a32', background: '#fff' }}>{name}</option>
        ))}
      </select>
    </label>
  )
}
