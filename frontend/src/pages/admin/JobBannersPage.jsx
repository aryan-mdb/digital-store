import { Copy, Pencil, Plus, Sparkles, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import ChatPanel from '../../components/admin/ChatPanel'
import { LoadError, PageTitle, Skeletons } from '../../components/study/bits'
import { JobSlide } from '../../components/study/JobSlides'
import { useDates } from '../../components/study/Updates'
import Button from '../../components/ui/Button'
import { Input, Select, Textarea } from '../../components/ui/Input'
import LanguageButtons from '../../components/ui/LanguageButtons'
import { EXAMS } from '../../data/syllabus'
import useLoad from '../../hooks/useLoad'
import { apiErrorMessage } from '../../services/api'
import { studyApi } from '../../services/studyService'

const box = 'rounded-2xl border border-slate-200 bg-white p-5'
const LANGS = [['en', 'English'], ['hi', 'Hindi'], ['pa', 'Punjabi']]
const EMPTY = { texts: { title: { en: '', hi: '', pa: '' }, note: { en: '', hi: '', pa: '' } }, posts: '', is_official: false, is_active: true, apply_from: '', last_date: '', show_until: '', button_link: '', prepare_link: '/learn', image_url: null }
const PAGES = [['', 'No button'], ...EXAMS.map((e) => [`/syllabus/${e.id}`, `${e.title[0]} syllabus`]), ['/learn', 'All lessons'], ['/tests', 'Mock tests'], ['/updates', 'Exam updates']]
const PICTURE = (title) => `Make a wide 16:9 picture for a job banner about "${title || 'a government job'}" in Punjab, India. Bright, simple and light, with a plain pale blue background. Show the workplace or tools of the job. No text, no numbers, no logos, no government emblem and no real person.`

/** The admin pastes the news and the AI fills the form below. */
function FromNews({ onFill }) {
  const [about, setAbout] = useState('')
  const [busy, setBusy] = useState(false)
  const [text, setText] = useState('')
  const ask = async (e) => {
    e.preventDefault()
    setBusy(true)
    try {
      const made = await studyApi.post('/admin/ai/banner', { about })
      if (made.banner) onFill(made.banner)
      else setText(made.text)
    } catch (err) {
      toast.error(apiErrorMessage(err))
    }
    setBusy(false)
  }
  return (
    <>
      <form onSubmit={ask} className={`${box} space-y-3`}>
        <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900"><Sparkles className="h-5 w-5 text-brand-600" /> Make a banner with AI</h2>
        <Textarea label="Paste the job news or notice here, or write the name of the job" required minLength={5} maxLength={20000} rows={4} placeholder="Punjab Police constable, about 5500 posts" value={about} onChange={(e) => setAbout(e.target.value)} />
        <Button type="submit" loading={busy}>Fill the banner</Button>
      </form>
      {text && <ChatPanel key={text} text={text} onClose={() => setText('')} send={async (answer) => { const { banner } = await studyApi.post('/admin/ai/banner-answer', { answer }); setText(''); onFill(banner) }} />}
    </>
  )
}

function Editor({ start, onDone, onClose }) {
  const [f, setF] = useState(start)
  const [file, setFile] = useState(null)
  const [busy, setBusy] = useState(false)
  const panel = useRef(null)
  useEffect(() => { panel.current.scrollIntoView() }, [])
  const picture = useMemo(() => file && URL.createObjectURL(file), [file])
  useEffect(() => () => { if (picture) URL.revokeObjectURL(picture) }, [picture])
  const set = (key) => (e) => setF({ ...f, [key]: e.target.value })
  const word = (part, lang) => (e) => setF({ ...f, texts: { ...f.texts, [part]: { ...f.texts[part], [lang]: e.target.value } } })
  const save = async (e) => {
    e.preventDefault()
    setBusy(true)
    const form = new FormData()
    for (const part of ['title', 'note']) for (const [l] of LANGS) form.append(`texts[${part}][${l}]`, f.texts[part][l] ?? '')
    for (const key of ['posts', 'apply_from', 'last_date', 'button_link', 'prepare_link']) form.append(key, f[key] ?? '')
    form.append('show_until', f.last_date ? '' : f.show_until ?? '')
    for (const key of ['is_official', 'is_active']) form.append(key, f[key] ? '1' : '0')
    if (file) form.append('image', file)
    else if (start.image_url && !f.image_url) form.append('remove_image', '1')
    try {
      await studyApi.post(f.id ? `/admin/sliders/${f.id}?_method=PUT` : '/admin/sliders', form)
      toast.success('The banner is saved')
      onDone()
    } catch (err) {
      toast.error(apiErrorMessage(err), { duration: 8000 })
      setBusy(false)
    }
  }
  const copyPicture = () => navigator.clipboard.writeText(PICTURE(f.texts.title.en)).then(() => toast.success('Copied. Paste it in ChatGPT or Gemini, then save the picture and add it here.'), () => toast.error('Could not copy'))
  return (
    <form ref={panel} onSubmit={save} className={`${box} scroll-mt-20 space-y-5`}>
      <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg font-bold text-slate-900">Check the banner</h2><LanguageButtons /></div>
      <JobSlide job={{ ...f, posts: Number(f.posts) || null, button_link: f.button_link || '#', image_url: picture || f.image_url }} />
      <p className="rounded-xl bg-amber-50 p-3 text-amber-700">Compare the posts and dates with the official notice. The AI can make mistakes.</p>
      {LANGS.map(([l, name]) => (
        <div key={l} className="grid gap-3 sm:grid-cols-2">
          <Input label={`Title in ${name}`} lang={l} required={l === 'en'} maxLength={120} value={f.texts.title[l] ?? ''} onChange={word('title', l)} />
          <Input label={`Short line in ${name}`} lang={l} maxLength={240} value={f.texts.note[l] ?? ''} onChange={word('note', l)} />
        </div>
      ))}
      <Select label="Is the official notice out?" value={f.is_official ? '1' : '0'} onChange={(e) => setF({ ...f, is_official: e.target.value === '1' })}><option value="0">No, it is expected or the dates can change</option><option value="1">Yes, I have seen it</option></Select>
      <div className="grid gap-3 sm:grid-cols-3">
        <Input label="Number of posts" type="number" min={1} value={f.posts ?? ''} onChange={set('posts')} />
        <Input label="Form opens on" type="date" value={f.apply_from ?? ''} onChange={set('apply_from')} />
        <Input label="Last date to apply" type="date" value={f.last_date ?? ''} onChange={set('last_date')} />
      </div>
      {f.last_date ? <p className="text-slate-600">The banner goes away by itself the day after the last date.</p>
        : <div className="sm:w-1/2"><Input label="No last date yet: show the banner until" type="date" required value={f.show_until ?? ''} onChange={set('show_until')} /></div>}
      <div className="grid gap-3 sm:grid-cols-2">
        <Input label="Official website" type="url" required maxLength={255} placeholder="https://www.punjabpolice.gov.in" value={f.button_link} onChange={set('button_link')} />
        <Select label="Start preparing button opens" value={f.prepare_link ?? ''} onChange={set('prepare_link')}>{PAGES.map(([to, name]) => <option key={to} value={to}>{name}</option>)}</Select>
      </div>
      <div className="space-y-2">
        <Input label="Picture, if you want one" type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => setFile(e.target.files[0] ?? null)} />
        <div className="flex flex-wrap gap-2">
          <Button type="button" size="sm" variant="secondary" onClick={copyPicture}><Copy className="h-4 w-4" /> Copy a picture request for AI</Button>
          {f.image_url && !file && <Button type="button" size="sm" variant="secondary" onClick={() => setF({ ...f, image_url: null })}>Remove picture</Button>}
        </div>
      </div>
      <div className="flex flex-wrap gap-2"><Button type="submit" loading={busy}>{f.id ? 'Save' : 'Show on home page'}</Button><Button type="button" variant="secondary" onClick={onClose}>Close</Button></div>
    </form>
  )
}

export default function JobBannersPage() {
  const dates = useDates()
  const { data, error, reload } = useLoad(() => studyApi.get('/admin/sliders'), [])
  const [edit, setEdit] = useState(null) // { key, start }
  if (error) return <LoadError message={error} onRetry={reload} />
  if (!data) return <Skeletons count={3} grid="grid gap-4" />
  const open = (start) => setEdit({ key: `${start.id ?? 'new'}-${Date.now()}`, start: { ...EMPTY, ...start } })
  const act = async (call) => { await call.catch((e) => toast.error(apiErrorMessage(e))); reload() }
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <PageTitle title="Job banners" lead="They slide at the top of the home page and go away by themselves when the date is over." action={<Button variant="secondary" onClick={() => open({})}><Plus className="h-4 w-4" /> Write it myself</Button>} />
      <FromNews onFill={open} />
      {edit && <Editor key={edit.key} start={edit.start} onClose={() => setEdit(null)} onDone={() => { setEdit(null); reload() }} />}
      <section>
        <h2 className="mb-3 text-lg font-bold text-slate-900">Your banners</h2>
        {!data.length ? <p className={`${box} text-slate-600`}>No banners yet.</p> : (
          <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">
            {data.map((b) => (
              <li key={b.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                <span className="min-w-0 flex-1 basis-60"><b className="block text-slate-900">{b.texts.title.en}</b><span className="text-sm text-slate-600">{b.over ? 'Date over, no longer shown' : b.is_active ? `On the home page until ${dates.day(b.show_until)}` : 'Hidden'}</span></span>
                {!b.over && <Button size="sm" variant="secondary" onClick={() => act(studyApi.patch(`/admin/sliders/${b.id}/toggle-status`))}>{b.is_active ? 'Hide' : 'Show'}</Button>}
                <button type="button" aria-label={`Change ${b.texts.title.en}`} className="p-2 text-slate-600 hover:text-slate-900" onClick={() => open(b)}><Pencil className="h-4 w-4" /></button>
                <button type="button" aria-label={`Delete ${b.texts.title.en}`} className="p-2 text-slate-500 hover:text-red-600" onClick={() => window.confirm('Delete this banner?') && act(studyApi.del(`/admin/sliders/${b.id}`))}><Trash2 className="h-4 w-4" /></button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
