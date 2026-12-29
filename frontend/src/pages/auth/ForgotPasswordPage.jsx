import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { Link, useNavigate } from 'react-router-dom'
import PasswordInput from '../../components/PasswordInput'
import Button from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { useAuth } from '../../context/AuthContext'
import usePageMeta from '../../hooks/usePageMeta'
import { useI18n } from '../../i18n'
import { apiErrorMessage } from '../../services/api'
import { authService } from '../../services/authService'
import { AuthPage } from './LoginPage'

export default function ForgotPasswordPage() {
  usePageMeta('Reset password')
  const { resetPassword } = useAuth()
  const { t } = useI18n()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [challenge, setChallenge] = useState(null)
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')
  const [wait, setWait] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!wait) return
    const timer = setTimeout(() => setWait(wait - 1), 1000)
    return () => clearTimeout(timer)
  }, [wait])

  const attempt = async (fn) => {
    setBusy(true)
    setError('')
    try {
      await fn()
    } catch (failure) {
      setError(apiErrorMessage(failure))
      setWait((w) => Number(failure.response?.headers?.['retry-after']) || w)
    } finally {
      setBusy(false)
    }
  }
  const send = () => attempt(async () => {
    const { data } = await authService.sendResetCode({ email })
    setChallenge(data.challenge_id)
    setCode('')
    setWait(data.resend_after)
  })
  const save = () => attempt(async () => {
    const user = await resetPassword({ challenge_id: challenge, code, password, password_confirmation: password })
    toast.success(t('Password changed. Other devices were signed out.'))
    navigate(user.role === 'admin' ? '/admin' : '/dashboard', { replace: true })
  })

  return (
    <AuthPage title={t('Reset your password')} lead={t('We email you a code. Enter it with a new password.')} footer={<Link to="/login" className="font-medium text-brand-600 hover:underline">{t('Back to log in')}</Link>}>
      <form onSubmit={(e) => { e.preventDefault(); challenge ? save() : send() }} className="space-y-4 rounded-xl border border-slate-200 bg-white p-6">
        <Input label={t('Email')} type="email" autoComplete="email" required disabled={!!challenge} value={email} onChange={(e) => setEmail(e.target.value)} />
        {challenge && <>
          <Input label={t('6-digit code')} inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} />
          <PasswordInput label={t('New password')} autoComplete="new-password" required minLength={8} maxLength={200} value={password} onChange={(e) => setPassword(e.target.value)} />
        </>}
        {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-red-700">{error}</p>}
        <Button type="submit" className="w-full" loading={busy} disabled={!challenge && wait > 0}>{challenge ? t('Change password') : wait ? t('Send code in {n}s', { n: wait }) : t('Send code')}</Button>
        {challenge && <div className="flex justify-between gap-3">
          <button type="button" disabled={busy || wait > 0} className="text-brand-600 disabled:text-slate-500" onClick={send}>{wait ? t('Send again in {n}s', { n: wait }) : t('Send again')}</button>
          <button type="button" disabled={busy} className="text-slate-600" onClick={() => { setChallenge(null); setError('') }}>{t('Change email')}</button>
        </div>}
      </form>
    </AuthPage>
  )
}
