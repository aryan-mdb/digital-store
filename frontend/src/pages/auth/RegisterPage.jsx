import { useState } from 'react'
import toast from 'react-hot-toast'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import GoogleSignIn from '../../components/GoogleSignIn'
import PasswordInput from '../../components/PasswordInput'
import Button from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { useAuth } from '../../context/AuthContext'
import usePageMeta from '../../hooks/usePageMeta'
import { useI18n } from '../../i18n'
import { apiErrorMessage } from '../../services/api'
import { afterLogin, AuthPage } from './LoginPage'

export default function RegisterPage() {
  usePageMeta('Sign up', 'Create your free AB Study Hub account.')
  const { register } = useAuth()
  const { t } = useI18n()
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const referralCode = (searchParams.get('ref') || '').slice(0, 12)
  const [form, setForm] = useState({ name: '', email: '', password: '' })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const field = (key) => ({ value: form[key], onChange: (e) => setForm({ ...form, [key]: e.target.value }) })
  const done = (user) => {
    toast.success(t('Welcome to AB Study Hub'))
    navigate(afterLogin(location, user), { replace: true })
  }

  const submit = async (e) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    try {
      done(await register({ ...form, password_confirmation: form.password, referral_code: referralCode || undefined }))
    } catch (failure) {
      setError(apiErrorMessage(failure))
      setLoading(false)
    }
  }

  return (
    <AuthPage title={t('Create your account')} lead={t('Free tests and notes are ready as soon as you join.')} footer={<>{t('Already have an account?')} <Link to="/login" state={location.state} className="font-medium text-brand-600 hover:underline">{t('Log in')}</Link></>}>
      {referralCode && <p className="mb-4 text-brand-700">Invited with code {referralCode}</p>}
      <GoogleSignIn referralCode={referralCode} onSuccess={done} />
      <form onSubmit={submit} className="space-y-4 rounded-xl border border-slate-200 bg-white p-6">
        <Input label={t('Full name')} autoComplete="name" required maxLength={255} {...field('name')} />
        <Input label={t('Email')} type="email" autoComplete="email" placeholder="you@gmail.com" required {...field('email')} />
        <PasswordInput label={t('Password')} autoComplete="new-password" required minLength={8} maxLength={200} placeholder={t('At least 8 characters')} {...field('password')} />
        {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-red-700">{error}</p>}
        <Button type="submit" className="w-full" loading={loading}>{t('Create account')}</Button>
      </form>
    </AuthPage>
  )
}
