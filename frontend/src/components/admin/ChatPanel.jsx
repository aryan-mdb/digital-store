import { Copy, ExternalLink } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import { apiErrorMessage } from '../../services/api'
import Button from '../ui/Button'
import { Textarea } from '../ui/Input'

const box = 'rounded-2xl border border-slate-200 bg-white p-5'
const CHATS = [['ChatGPT', 'https://chatgpt.com/'], ['Gemini', 'https://gemini.google.com/app']]

/** Copy the request, paste it in a free chat app, bring the answer back. */
export default function ChatPanel({ text, send, onClose }) {
  const [answer, setAnswer] = useState('')
  const [busy, setBusy] = useState(false)
  const request = useRef(null)
  const panel = useRef(null)
  useEffect(() => { panel.current.scrollIntoView() }, [])
  const copy = () => navigator.clipboard.writeText(text).then(() => toast.success('Copied. Now paste it in the chat app.'), () => { request.current.select(); toast('Press and hold the text, then choose Copy.') })
  const check = async (e) => {
    e.preventDefault()
    setBusy(true)
    try {
      await send(answer)
    } catch (err) {
      toast.error(apiErrorMessage(err), { duration: 8000 })
      setBusy(false)
    }
  }
  return (
    <section ref={panel} className={`${box} scroll-mt-20 space-y-5`}>
      <div>
        <h2 className="mb-2 text-lg font-bold text-slate-900">1. Copy this request</h2>
        <textarea ref={request} readOnly rows={3} aria-label="Request" value={text} className="mb-2 w-full rounded-xl border border-slate-300 bg-slate-50 p-3 text-sm text-slate-600" />
        <Button onClick={copy}><Copy className="h-4 w-4" /> Copy request</Button>
      </div>
      <div>
        <h2 className="mb-2 text-lg font-bold text-slate-900">2. Paste it in a free chat app and send it</h2>
        <div className="flex flex-wrap gap-2">{CHATS.map(([name, url]) => <a key={name} href={url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-full border border-slate-300 bg-white px-5 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-100">Open {name} <ExternalLink className="h-4 w-4" /></a>)}</div>
      </div>
      <form onSubmit={check} className="space-y-2">
        <h2 className="text-lg font-bold text-slate-900">3. Copy its whole answer and paste it here</h2>
        <Textarea aria-label="Answer from the chat app" required rows={5} value={answer} onChange={(e) => setAnswer(e.target.value)} />
        <div className="flex flex-wrap gap-2"><Button type="submit" loading={busy}>Check the answer</Button><Button variant="secondary" onClick={onClose}>Close</Button></div>
      </form>
    </section>
  )
}
