import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import GoogleSignIn from '../../components/GoogleSignIn'
import PasswordInput from '../../components/PasswordInput'
import Button from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { useAuth } from '../../context/AuthContext'
import usePageMeta from '../../hooks/usePageMeta'
import { useI18n } from '../../i18n'
import { apiErrorMessage } from '../../services/api'

export function AuthPage({ title, lead, children, footer }) {
  return (
    <div className="mx-auto w-full max-w-md px-4 py-12">
      <h1 className="text-3xl font-bold text-slate-900">{title}</h1>
      {lead && <p className="mt-1 text-slate-500">{lead}</p>}
      <div className="mt-6">{children}</div>
      <p className="mt-5 text-slate-600">{footer}</p>
    </div>
  )
}

/** Where to go after signing in: the page that asked for it, or the right home. */
export const afterLogin = (location, user) => {
  const from = location.state?.from
  return from ? `${from.pathname}${from.search ?? ''}` : user.role === 'admin' ? '/admin' : '/dashboard'
}

export default function LoginPage() {
  usePageMeta('Log in', 'Log in to your AB Study Hub account.')
  const { login } = useAuth()
  const { t } = useI18n()
  const navigate = useNavigate()
  const location = useLocation()
  const [form, setForm] = useState({ email: '', password: '' })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const done = (user) => navigate(afterLogin(location, user), { replace: true })

  const submit = async (e) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    try {
      done(await login(form))
    } catch (failure) {
      setError(apiErrorMessage(failure))
      setLoading(false)
    }
  }

  return (
    <AuthPage title={t('Log in')} footer={<>{t('New here?')} <Link to="/register" state={location.state} className="font-medium text-brand-600 hover:underline">{t('Create an account')}</Link></>}>
      <GoogleSignIn onSuccess={done} />
      <form onSubmit={submit} className="space-y-4 rounded-xl border border-slate-200 bg-white p-6">
        <Input label={t('Email')} type="email" autoComplete="email" placeholder="you@gmail.com" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        <PasswordInput label={t('Password')} autoComplete="current-password" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
        {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-red-700">{error}</p>}
        <Button type="submit" className="w-full" loading={loading}>{t('Log in')}</Button>
        <Link to="/forgot-password" className="block text-center text-brand-600 hover:underline">{t('Forgot password?')}</Link>
      </form>
    </AuthPage>
  )
}
