import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { hi, pa } from './translations'

const KEY = 'studyhub_lang'
const DICTIONARIES = { hi, pa }
const translate = (lang) => (text, values) => {
  const found = DICTIONARIES[lang]?.[text] ?? text
  return values ? found.replace(/\{(\w+)\}/g, (_, key) => values[key]) : found
}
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

  const value = useMemo(() => ({ lang, setLang, t: translate(lang) }), [lang])

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

/** Shows its children in one fixed language, whatever the reader has chosen. */
export function InLanguage({ lang, children }) {
  const value = useMemo(() => ({ lang, setLang: () => {}, t: translate(lang) }), [lang])
  return <I18nContext.Provider value={value}><div lang={lang}>{children}</div></I18nContext.Provider>
}

export const useI18n = () => useContext(I18nContext)
