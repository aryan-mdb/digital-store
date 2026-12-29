import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { hi, pa } from './translations'

const KEY = 'studyhub_lang'
const DICTIONARIES = { hi, pa }
const I18nContext = createContext(null)

/**
 * English text is the key: t('Mock tests') returns the Hindi or Punjabi
 * version when there is one, and the English otherwise. To translate more
 * of the site, wrap the text in t() and add it to translations.js. Changing
 * parts go in braces: t('{n} questions', { n: 5 }).
 */
export function I18nProvider({ children }) {
  const [lang, setLang] = useState(() => localStorage.getItem(KEY) || 'en')

  useEffect(() => {
    document.documentElement.lang = lang
    localStorage.setItem(KEY, lang)
  }, [lang])

  const t = useCallback((text, values) => {
    const found = DICTIONARIES[lang]?.[text] ?? text
    return values ? found.replace(/\{(\w+)\}/g, (_, key) => values[key]) : found
  }, [lang])
  const value = useMemo(() => ({ lang, setLang, t }), [lang, t])

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export const useI18n = () => useContext(I18nContext)
