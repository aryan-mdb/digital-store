import { useEffect, useRef, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { useTheme } from '../context/ThemeContext'
import { useI18n } from '../i18n'
import { apiErrorMessage } from '../services/api'
import { siteService } from '../services/siteService'
import PasswordInput from './PasswordInput'
import Button from './ui/Button'

let script
const loadGoogle = () => (script ??= new Promise((resolve, reject) => {
  const el = document.createElement('script')
  el.src = 'https://accounts.google.com/gsi/client'
  el.async = true
  el.onload = () => resolve(window.google)
  el.onerror = () => { script = null; el.remove(); reject(new Error('blocked')) }
  document.head.appendChild(el)
}))

/** Google's own button. Shows nothing until GOOGLE_CLIENT_ID is set on the server. */
export default function GoogleSignIn({ referralCode, onSuccess }) {
  const { googleLogin } = useAuth()
  const { theme } = useTheme()
  const { t, lang } = useI18n()
  const [clientId, setClientId] = useState(null)
  const [error, setError] = useState('')
  const [credential, setCredential] = useState('') // kept while we ask for the existing password
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const box = useRef(null)
  const send = useRef(null)

  send.current = async (body) => {
    setBusy(true)
    setError('')
    try {
      onSuccess(await googleLogin({ referral_code: referralCode || undefined, ...body }))
    } catch (e) {
      if (e.response?.status === 409) setCredential(body.credential)
      else setError(apiErrorMessage(e))
      setBusy(false)
    }
  }

  useEffect(() => {
    siteService.settings().then(({ data }) => setClientId(data.google_client_id)).catch(() => {})
  }, [])

  useEffect(() => {
    if (!clientId || credential) return
    let live = true
    loadGoogle().then((google) => {
      if (!live || !box.current) return
      google.accounts.id.initialize({ client_id: clientId, callback: (r) => send.current({ credential: r.credential }) })
      box.current.replaceChildren()
      google.accounts.id.renderButton(box.current, { theme: theme === 'dark' ? 'filled_black' : 'outline', size: 'large', text: 'continue_with', locale: lang, width: Math.min(400, box.current.offsetWidth) })
    }).catch(() => live && setError(t('Google sign-in could not load. Check your connection or ad blocker.')))
    return () => { live = false }
  }, [clientId, credential, theme, lang, t])

  if (!clientId) return null
  if (credential) {
    return (
      <form onSubmit={(e) => { e.preventDefault(); send.current({ credential, password }) }} className="mb-5 space-y-3 rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="text-lg font-bold text-slate-900">{t('You already have an account')}</h2>
        <p className="text-slate-600">{t('Enter your AB Study Hub password once. After that, Google alone will log you in.')}</p>
        <PasswordInput label={t('Password')} autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        {error && <p role="alert" className="text-red-700">{error}</p>}
        <Button type="submit" className="w-full" loading={busy}>{t('Connect Google')}</Button>
        <button type="button" disabled={busy} className="block w-full text-center text-brand-600 hover:underline" onClick={() => send.current({ credential, replace_password: true })}>{t('I don’t know it. Remove the old password and continue')}</button>
      </form>
    )
  }
  return (
    <div className="mb-5">
      <div ref={box} className="flex min-h-11 justify-center [color-scheme:light]" aria-busy={busy} />
      {error && <p role="alert" className="mt-2 text-center text-red-700">{error}</p>}
      <p className="mt-5 flex items-center gap-3 text-slate-500 before:h-px before:flex-1 before:bg-slate-200 after:h-px after:flex-1 after:bg-slate-200">{t('or')}</p>
    </div>
  )
}
