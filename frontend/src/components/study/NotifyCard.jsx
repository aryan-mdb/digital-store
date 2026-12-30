import { BellRing, Share, Smartphone } from 'lucide-react'
import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { useAuth } from '../../context/AuthContext'
import { useI18n } from '../../i18n'
import { apiErrorMessage } from '../../services/api'
import { studyApi } from '../../services/studyService'
import { isInstalled, pushState, turnOffPush, turnOnPush } from '../../utils/push'
import Button from '../ui/Button'

let installPrompt = null
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installPrompt = e; window.dispatchEvent(new Event('studyhub:install')) })

/** Switches phone or computer notifications on, and explains what to do where the browser needs help. */
export default function NotifyCard({ full = false }) {
  const { t } = useI18n()
  const { user } = useAuth()
  const [state, setState] = useState(pushState)
  const [busy, setBusy] = useState(false)
  const [canInstall, setCanInstall] = useState(!!installPrompt)
  useEffect(() => {
    const show = () => setCanInstall(!!installPrompt)
    window.addEventListener('studyhub:install', show)
    return () => window.removeEventListener('studyhub:install', show)
  }, [])

  const run = async (action) => {
    setBusy(true)
    try {
      setState(await action())
    } catch (e) {
      toast.error(e.response ? apiErrorMessage(e) : t('Could not connect to the notification service. Check your internet and try again, or use Chrome.'))
    }
    setBusy(false)
  }
  const test = async () => {
    setBusy(true)
    await studyApi.post('/push/test').then(() => toast.success(t('Sent. It appears in a few seconds.')), (e) => toast.error(apiErrorMessage(e)))
    setBusy(false)
  }
  const install = async () => { await installPrompt.prompt(); installPrompt = null; setCanInstall(false) }
  if ((state === 'on' && !full) || (state === 'none' && !full)) return null

  const text = {
    on: 'Notifications are on for this device.',
    off: user ? 'Get messages, answers, answer keys and exam dates on this device, even when the site is closed.' : 'Get answer keys, results and exam dates on this device, even when the site is closed.',
    blocked: 'Notifications are blocked. Tap the lock next to the web address, open Permissions and allow Notifications.',
    install: 'On iPhone: tap Share, then “Add to Home Screen”. Open StudyHub from the new icon and turn notifications on.',
    none: 'This browser cannot show notifications. Open the site in Chrome, Edge, Firefox or Safari.',
  }[state]

  return (
    <section className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-2xl bg-brand-50 p-4">
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-brand-500 text-white">{state === 'install' ? <Share className="h-5 w-5" /> : <BellRing className="h-5 w-5" />}</span>
      <p className="min-w-48 flex-1 text-slate-700">{t(busy && state === 'off' ? 'Connecting. This can take up to a minute. Keep this page open.' : text)}</p>
      <span className="flex flex-wrap gap-2">
        {state === 'off' && <Button loading={busy} onClick={() => run(() => turnOnPush(t('Notifications are on for this device.')))}>{t('Turn on')}</Button>}
        {state === 'on' && user && <Button size="sm" variant="secondary" loading={busy} onClick={test}>{t('Send a test')}</Button>}
        {state === 'on' && <Button size="sm" variant="secondary" disabled={busy} onClick={() => run(turnOffPush)}>{t('Turn off')}</Button>}
        {canInstall && !isInstalled() && <Button variant="secondary" size={state === 'on' ? 'sm' : 'md'} onClick={install}><Smartphone className="h-4 w-4" /> {t('Install app')}</Button>}
      </span>
    </section>
  )
}
