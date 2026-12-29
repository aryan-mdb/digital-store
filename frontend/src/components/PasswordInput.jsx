import { Eye, EyeOff } from 'lucide-react'
import { useState } from 'react'
import { useI18n } from '../i18n'
import { Input } from './ui/Input'

/** Password box with a show/hide button, so a typing mistake can be seen. */
export default function PasswordInput(props) {
  const [shown, setShown] = useState(false)
  const { t } = useI18n()
  return (
    <div className="relative">
      <Input {...props} type={shown ? 'text' : 'password'} autoCapitalize="none" className="pr-11" />
      <button type="button" aria-label={t(shown ? 'Hide password' : 'Show password')} onClick={() => setShown(!shown)} className="absolute bottom-0 right-0 grid h-[38px] w-11 place-items-center text-slate-500 hover:text-slate-900">
        {shown ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  )
}
