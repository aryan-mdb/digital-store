import toast from 'react-hot-toast'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import OtpForm from '../../components/OtpForm'
import usePageMeta from '../../hooks/usePageMeta'
import { afterLogin, AuthPage } from './LoginPage'

export default function RegisterPage() {
  usePageMeta('Sign up', 'Create your free StudyHub account.')
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const referralCode = searchParams.get('ref') || ''
  return (
    <AuthPage title="Create your account" lead="Free tests and notes are ready as soon as you join." footer={<>Already have an account? <Link to="/login" state={location.state} className="font-medium text-brand-600 hover:underline">Log in</Link></>}>
      {referralCode && <p className="mb-4 text-brand-700">Invited with code {referralCode}</p>}
      <OtpForm purpose="register" referralCode={referralCode} onSuccess={(user) => {
        toast.success('Your account is ready')
        navigate(afterLogin(location, user), { replace: true })
      }} />
    </AuthPage>
  )
}
