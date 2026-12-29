import { Flag } from 'lucide-react'
import { useState } from 'react'
import toast from 'react-hot-toast'
import { apiErrorMessage } from '../../services/api'
import { studyApi } from '../../services/studyService'
import Button from '../ui/Button'
import { Select, Textarea } from '../ui/Input'
import Modal from '../ui/Modal'

const REASONS = { spam: 'Spam', abuse: 'Abuse or bullying', incorrect: 'Wrong information', inappropriate: 'Not suitable for students', copyright: 'Shares copyrighted material', other: 'Something else' }

export default function ReportButton({ type, id, label = 'Report' }) {
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({ reason: 'spam', details: '' })
  const [busy, setBusy] = useState(false)

  const send = async () => {
    setBusy(true)
    try {
      await studyApi.post('/reports', { type, id, ...form })
      toast.success('Reported. A moderator will review it.')
      setOpen(false)
    } catch (e) {
      toast.error(apiErrorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-900">
        <Flag className="h-3.5 w-3.5" /> {label}
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title="Report to moderators" size="sm" footer={<><Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button><Button onClick={send} loading={busy}>Send report</Button></>}>
        <div className="space-y-4">
          <Select label="What is wrong?" value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })}>
            {Object.entries(REASONS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </Select>
          <Textarea label="Details (optional)" rows={3} maxLength={1000} value={form.details} onChange={(e) => setForm({ ...form, details: e.target.value })} />
        </div>
      </Modal>
    </>
  )
}
