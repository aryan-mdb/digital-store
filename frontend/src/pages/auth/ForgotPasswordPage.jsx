import toast from 'react-hot-toast'
import { Link, useNavigate } from 'react-router-dom'
import OtpForm from '../../components/OtpForm'
import usePageMeta from '../../hooks/usePageMeta'
import { AuthPage } from './LoginPage'

export default function ForgotPasswordPage() {
  usePageMeta('Reset password')
  const navigate = useNavigate()
  return (
    <AuthPage title="Reset your password" lead="We send a code to your email or mobile. Enter it with a new password." footer={<Link to="/login" className="font-medium text-brand-600 hover:underline">Back to log in</Link>}>
      <OtpForm purpose="login" reset onSuccess={(user) => {
        toast.success('Password changed. Other devices were signed out.')
        navigate(user.role === 'admin' ? '/admin' : '/dashboard', { replace: true })
      }} />
    </AuthPage>
  )
}
