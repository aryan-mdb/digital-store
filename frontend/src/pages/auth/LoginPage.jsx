import { useState } from 'react'
import toast from 'react-hot-toast'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import OtpForm from '../../components/OtpForm'
import Button from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { useAuth } from '../../context/AuthContext'
import usePageMeta from '../../hooks/usePageMeta'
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
  usePageMeta('Log in', 'Log in to your StudyHub account.')
  const { login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [form, setForm] = useState({ email: '', password: '' })
  const [loading, setLoading] = useState(false)
  const [useCode, setUseCode] = useState(false)
  const done = (user) => navigate(afterLogin(location, user), { replace: true })

  const submit = async (e) => {
    e.preventDefault()
    setLoading(true)
    try {
      done(await login(form))
    } catch (error) {
      toast.error(apiErrorMessage(error))
      setLoading(false)
    }
  }

  return (
    <AuthPage title="Log in" footer={<>New here? <Link to="/register" state={location.state} className="font-medium text-brand-600 hover:underline">Create an account</Link></>}>
      {useCode ? <OtpForm purpose="login" onSuccess={done} /> : (
        <form onSubmit={submit} className="space-y-4 rounded-xl border border-slate-200 bg-white p-6">
          <Input label="Email" type="email" autoComplete="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          <Input label="Password" type="password" autoComplete="current-password" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          <Button type="submit" className="w-full" loading={loading}>Log in</Button>
          <Link to="/forgot-password" className="block text-center text-brand-600 hover:underline">Forgot password?</Link>
        </form>
      )}
      <button type="button" onClick={() => setUseCode(!useCode)} className="mt-4 font-medium text-brand-600 hover:underline">{useCode ? 'Use email and password' : 'Log in with a one-time code'}</button>
    </AuthPage>
  )
}
