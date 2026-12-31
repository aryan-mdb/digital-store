import { BellRing, Share, Smartphone } from 'lucide-react'
import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { useLocation } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useI18n } from '../../i18n'
import { apiErrorMessage } from '../../services/api'
import { studyApi } from '../../services/studyService'
import { askLater, isInstalled, onPermissionChange, pushState, shouldAsk, turnOffPush, turnOnPush } from '../../utils/push'
import Button from '../ui/Button'
import Modal from '../ui/Modal'

let installPrompt = null
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installPrompt = e; window.dispatchEvent(new Event('studyhub:install')) })

const BLOCKED = 'Notifications are blocked. Tap the lock next to the web address, open Permissions and allow Notifications.'
const NONE = 'This browser cannot show notifications. If you opened AB Study Hub from WhatsApp, Instagram or Facebook, open it in Chrome instead.'
const INSTALL = 'On iPhone: tap Share, then “Add to Home Screen”. Open AB Study Hub from the new icon and turn notifications on.'
const ASKING = 'Tap Allow in the box your browser shows. No box? Tap the bell or lock next to the web address and allow Notifications.'
const CONNECTING = 'Connecting. This can take up to a minute. Keep this page open.'

/** The state of notifications on this device. `step` is the text to show while they are being switched on. */
function usePush() {
  const { t } = useI18n()
  const [state, setState] = useState(pushState)
  const [step, setStep] = useState('')
  const [busy, setBusy] = useState(false)
  // Another card, or the browser's own settings, may have changed it.
  useEffect(() => {
    const read = () => setState(pushState())
    const stop = onPermissionChange(read)
    window.addEventListener('studyhub:push-state', read)
    return () => { stop(); window.removeEventListener('studyhub:push-state', read) }
  }, [])
  const run = async (action) => {
    setBusy(true)
    try {
      setState(await action())
    } catch (e) {
      toast.error(e.response ? apiErrorMessage(e) : t('Could not connect to the notification service. Check your internet and try again, or use Chrome.'))
    }
    setBusy(false)
    setStep('')
    window.dispatchEvent(new Event('studyhub:push-state'))
  }
  const turnOn = () => {
    setStep(Notification.permission === 'default' ? ASKING : CONNECTING)
    return run(() => turnOnPush(t('Notifications are on for this device.'), () => setStep(CONNECTING)))
  }
  return { state, step, busy, setBusy, turnOn, turnOff: () => run(turnOffPush) }
}

/** Asks once when someone opens the site. Browsers show their own question only after a press, so this gives them something to press. */
export function NotifyPrompt() {
  const { t } = useI18n()
  const { pathname } = useLocation()
  const { state, step, busy, turnOn } = usePush()
  const [open, setOpen] = useState(false)
  const calm = /^\/($|updates|admin|dashboard)/.test(pathname) // never over a test, a lesson or a payment
  useEffect(() => {
    if (!calm || !shouldAsk()) return undefined
    const timer = setTimeout(() => setOpen(true), 1500)
    return () => clearTimeout(timer)
  }, [calm])
  const close = () => { askLater(); setOpen(false) }
  if (!open || !calm || state === 'on') return null
  return (
    <Modal open onClose={close} size="sm" title={t('Turn on notifications')}>
      <div className="space-y-4 text-center">
        <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-brand-500 text-white"><BellRing className="h-8 w-8" /></span>
        <p role="status" className="text-slate-700">{t(step || { off: 'Get answer keys, results and exam dates on this device, even when the site is closed.', blocked: BLOCKED, install: INSTALL, none: NONE }[state])}</p>
        {state === 'blocked' && <p className="text-sm text-slate-600">{t('Still nothing? Turn on notifications for the browser in your phone settings, under Apps. They never work in an incognito window.')}</p>}
        {state === 'off' && <Button className="w-full" size="lg" loading={busy} onClick={turnOn}>{t('Allow notifications')}</Button>}
        <button type="button" onClick={close} className="w-full py-2 font-semibold text-slate-600">{t(state === 'off' ? 'Later' : 'OK')}</button>
      </div>
    </Modal>
  )
}

/** Switches phone or computer notifications on, and explains what to do where the browser needs help. */
export default function NotifyCard({ full = false }) {
  const { t } = useI18n()
  const { user } = useAuth()
  const { state, step, busy, setBusy, turnOn, turnOff } = usePush()
  const [canInstall, setCanInstall] = useState(!!installPrompt)
  useEffect(() => {
    const show = () => setCanInstall(!!installPrompt)
    window.addEventListener('studyhub:install', show)
    return () => window.removeEventListener('studyhub:install', show)
  }, [])

  const test = async () => {
    setBusy(true)
    await studyApi.post('/push/test').then(() => toast.success(t('Sent. It appears in a few seconds.')), (e) => toast.error(apiErrorMessage(e)))
    setBusy(false)
  }
  const install = async () => { await installPrompt.prompt(); installPrompt = null; setCanInstall(false) }
  if (state === 'on' && !full) return null

  const text = {
    on: 'Notifications are on for this device.',
    off: user ? 'Get messages, answers, answer keys and exam dates on this device, even when the site is closed.' : 'Get answer keys, results and exam dates on this device, even when the site is closed.',
    blocked: BLOCKED,
    install: INSTALL,
    none: NONE,
  }[state]

  return (
    <section className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-[20px] bg-slate-100 p-4">
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-brand-500 text-white">{state === 'install' ? <Share className="h-5 w-5" /> : <BellRing className="h-5 w-5" />}</span>
      <p className="min-w-48 flex-1 text-slate-700">{t(step || text)}</p>
      <span className="flex flex-wrap gap-2">
        {state === 'off' && <Button loading={busy} onClick={turnOn}>{t('Turn on')}</Button>}
        {state === 'on' && user && <Button size="sm" variant="secondary" loading={busy} onClick={test}>{t('Send a test')}</Button>}
        {state === 'on' && <Button size="sm" variant="secondary" disabled={busy} onClick={turnOff}>{t('Turn off')}</Button>}
        {canInstall && !isInstalled() && <Button variant="secondary" size={state === 'on' ? 'sm' : 'md'} onClick={install}><Smartphone className="h-4 w-4" /> {t('Install app')}</Button>}
      </span>
    </section>
  )
}
