import { CheckCircle2, KeyRound, Mail, Smartphone, Sparkles } from 'lucide-react'
import { useState } from 'react'
import toast from 'react-hot-toast'
import useLoad from '../../hooks/useLoad'
import { apiErrorMessage } from '../../services/api'
import { studyApi } from '../../services/studyService'
import { LoadError, Skeletons } from '../study/bits'
import Button from '../ui/Button'
import { Input } from '../ui/Input'

const link = 'font-semibold text-brand-600 underline'
const box = 'rounded-2xl border border-slate-200 bg-white p-5'

function Row({ icon: Icon, title, on, state, children }) {
  return (
    <section className={box}>
      <div className="mb-3 flex flex-wrap items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-full bg-brand-50 text-brand-700"><Icon className="h-5 w-5" /></span><h2 className="flex-1 text-lg font-bold text-slate-900">{title}</h2><span className={`flex items-center gap-1.5 font-semibold ${on ? 'text-emerald-700' : 'text-amber-700'}`}>{on && <CheckCircle2 className="h-4 w-4" />} {state}</span></div>
      {children}
    </section>
  )
}

/** Keys are typed here, checked by the server and stored encrypted. They are never shown again. */
export default function Connections({ only, onChange }) {
  const { data, error, reload, setData } = useLoad(() => studyApi.get('/admin/connections'), [])
  const [ai, setAi] = useState('')
  const [mail, setMail] = useState({ key: '', from: '', name: 'AB Study Hub' })
  const [busy, setBusy] = useState('')
  if (error) return <LoadError message={error} onRetry={reload} />
  if (!data) return <Skeletons count={only ? 1 : 3} grid="grid gap-4" />

  const run = async (key, call, done) => {
    setBusy(key)
    try {
      setData(await call())
      setAi('')
      setMail((m) => ({ ...m, key: '' }))
      toast.success(done)
      onChange?.()
    } catch (e) {
      toast.error(apiErrorMessage(e), { duration: 7000 })
    }
    setBusy('')
  }
  const remove = (name) => window.confirm('Remove this key from the site?') && run(name, () => studyApi.del(`/admin/connections/${name}`), 'Removed')

  return (
    <div className="space-y-4">
      {only !== 'mail' && (
        <Row icon={Sparkles} title="AI writer (Claude)" on={data.ai.connected} state={data.ai.connected ? 'Connected' : 'Optional'}>
          {data.ai.connected ? (
            data.ai.from_server ? <p className="text-slate-600">The key comes from the server settings.</p> : <Button size="sm" variant="secondary" disabled={!!busy} onClick={() => remove('ai')}>Remove key</Button>
          ) : (
            <form onSubmit={(e) => { e.preventDefault(); run('ai', () => studyApi.put('/admin/connections/ai', { key: ai }), 'AI is connected') }}>
              <ol className="mb-4 list-decimal space-y-1 pl-5 text-slate-700">
                <li>Open <a className={link} href="https://platform.claude.com/settings/keys" target="_blank" rel="noreferrer">platform.claude.com</a> and make an account.</li>
                <li>Add credit under Billing. The AI is paid for by use, straight to Anthropic.</li>
                <li>Create an API key, copy it and paste it here.</li>
              </ol>
              <div className="flex flex-wrap items-end gap-3"><div className="min-w-56 flex-1"><Input label="API key" type="password" autoComplete="off" required placeholder="sk-ant-…" value={ai} onChange={(e) => setAi(e.target.value)} /></div><Button type="submit" loading={busy === 'ai'}><KeyRound className="h-4 w-4" /> Check and save</Button></div>
            </form>
          )}
        </Row>
      )}
      {only !== 'ai' && (
        <Row icon={Mail} title="Email (Brevo)" on={data.mail.ready} state={data.mail.connected ? 'Connected' : data.mail.ready ? 'Using the server’s email' : 'Key needed'}>
          {data.mail.connected ? <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-slate-600">Sent from {data.mail.from}.</p><Button size="sm" variant="secondary" disabled={!!busy} onClick={() => remove('mail')}>Remove key</Button></div> : (
            <form onSubmit={(e) => { e.preventDefault(); run('mail', () => studyApi.put('/admin/connections/mail', mail), 'Email is connected. Check your inbox for the test email.') }}>
              <ol className="mb-4 list-decimal space-y-1 pl-5 text-slate-700">
                <li>Make a free account at <a className={link} href="https://www.brevo.com" target="_blank" rel="noreferrer">brevo.com</a>. The free plan sends 300 emails a day.</li>
                <li>Under Senders, add your email address and confirm it.</li>
                <li>Under SMTP and API, open API keys, create one and paste it here.</li>
              </ol>
              <div className="grid gap-3 sm:grid-cols-2">
                <Input label="API key" type="password" autoComplete="off" required placeholder="xkeysib-…" value={mail.key} onChange={(e) => setMail({ ...mail, key: e.target.value })} />
                <Input label="Send from (the confirmed address)" type="email" required value={mail.from} onChange={(e) => setMail({ ...mail, from: e.target.value })} />
                <Input label="Sender name" maxLength={80} value={mail.name} onChange={(e) => setMail({ ...mail, name: e.target.value })} />
                <div className="flex items-end"><Button type="submit" loading={busy === 'mail'}>Send a test and save</Button></div>
              </div>
            </form>
          )}
        </Row>
      )}
      {!only && <Row icon={Smartphone} title="Phone and computer notifications" on state="Working"><p className="text-slate-600">{data.push.devices === 0 ? 'No device has turned them on yet. Students switch them on from the home page.' : `${data.push.devices} ${data.push.devices === 1 ? 'device has' : 'devices have'} turned them on.`}</p></Row>}
    </div>
  )
}
