import { Captions, ChevronLeft, ChevronRight, Maximize, Pause, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useI18n } from '../../i18n'

const SPEECH = { en: 'en-IN', hi: 'hi-IN', pa: 'pa-IN' }
const WORDS = {
  en: { '×': ' times ', '÷': ' divided by ', '=': ' equals ', '−': ' minus ', '+': ' plus ', '%': ' percent ', '√': ' root of ', '→': ', ', '²': ' squared', '³': ' cubed' },
  hi: { '×': ' गुणा ', '÷': ' भाग ', '=': ' बराबर ', '−': ' घटा ', '+': ' जोड़ ', '%': ' प्रतिशत ', '√': ' वर्गमूल ', '→': ', ', '²': ' का वर्ग', '³': ' का घन' },
  pa: { '×': ' ਗੁਣਾ ', '÷': ' ਭਾਗ ', '=': ' ਬਰਾਬਰ ', '−': ' ਘਟਾਓ ', '+': ' ਜੋੜ ', '%': ' ਪ੍ਰਤੀਸ਼ਤ ', '√': ' ਵਰਗਮੂਲ ', '→': ', ', '²': ' ਦਾ ਵਰਗ', '³': ' ਦਾ ਘਣ' },
}
const spoken = (text, lang) => text.replace(/[×÷=−+%√→²³]/g, (c) => WORDS[lang][c]).replace(/[✓✗"“”]/g, ' ')
const synth = typeof window !== 'undefined' ? window.speechSynthesis : null
const findVoice = (lang) => {
  const all = synth?.getVoices() ?? []
  const like = (code) => all.find((v) => v.lang.replace('_', '-').toLowerCase().startsWith(code))
  return like(SPEECH[lang].toLowerCase()) ?? like(lang)
}

/**
 * Plays a lesson like a video: each line appears as it is read aloud by the
 * device's own voice. Without a voice for the language, lines are timed instead.
 */
export default function LessonPlayer({ lesson, color, pick, onEnd }) {
  const { t, lang } = useI18n()
  const steps = useMemo(() => lesson.slides.flatMap((s, slide) => [
    { slide, kind: 'h', text: pick(s.h) },
    ...s.l.map((l, i) => ({ slide, kind: 'l', i, text: pick(l) })),
    ...(s.x ?? []).map((x, i) => ({ slide, kind: 'x', i, text: pick(x) })),
    ...(s.k ? [{ slide, kind: 'k', text: pick(s.k) }] : []),
  ]), [lesson, pick])
  const [at, setAt] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [started, setStarted] = useState(false)
  const [sound, setSound] = useState(true)
  const [speed, setSpeed] = useState(1)
  const [voice, setVoice] = useState(() => findVoice(lang))
  const box = useRef(null)
  const screen = useRef(null)
  const done = at >= steps.length - 1 && started && !playing

  useEffect(() => {
    const load = () => setVoice(findVoice(lang))
    load()
    synth?.addEventListener?.('voiceschanged', load)
    return () => synth?.removeEventListener?.('voiceschanged', load)
  }, [lang])

  const next = useCallback(() => {
    if (at < steps.length - 1) return setAt(at + 1)
    setPlaying(false)
    onEnd?.()
  }, [at, steps.length, onEnd])

  useEffect(() => {
    if (!playing) return undefined
    const { text, kind } = steps[at]
    const reading = (Math.max(1400, text.length * 75) + (kind === 'h' ? 300 : 500)) / speed
    let live = true
    let gap
    const go = () => { if (live) { live = false; gap = setTimeout(next, 350 / speed) } }
    let limit
    if (sound && voice) {
      synth.cancel()
      const say = new SpeechSynthesisUtterance(spoken(text, lang))
      say.voice = voice
      say.lang = voice.lang
      say.rate = 0.95 * speed
      say.onend = go
      say.onerror = (e) => { if (!['canceled', 'interrupted'].includes(e.error)) limit = setTimeout(go, reading) }
      synth.speak(say)
      limit = setTimeout(go, reading * 2.5 + 3000) // some browsers never report the end
    } else {
      limit = setTimeout(go, reading)
    }
    return () => { live = false; clearTimeout(limit); clearTimeout(gap); synth?.cancel() }
  }, [playing, at, steps, next, sound, voice, lang, speed])

  // Only the slide scrolls, never the page: the student may be reading the notes below.
  useEffect(() => { screen.current.scrollTop = steps[at].kind === 'h' ? 0 : screen.current.scrollHeight }, [at, steps])

  const current = steps[at]
  const slide = lesson.slides[current.slide]
  const visible = steps.slice(0, at + 1).filter((s) => s.slide === current.slide && s.kind !== 'h')
  const play = () => { setStarted(true); if (done) setAt(0); setPlaying(!playing); if (!playing) box.current.scrollIntoView({ block: 'nearest' }) }
  const jump = (by) => {
    const target = Math.min(lesson.slides.length - 1, Math.max(0, current.slide + by))
    setStarted(true)
    setAt(steps.findIndex((s) => s.slide === target))
  }
  const key = (e) => {
    if (e.target !== e.currentTarget) return
    const run = { ' ': play, ArrowRight: () => jump(1), ArrowLeft: () => jump(-1) }[e.key]
    if (run) { e.preventDefault(); run() }
  }
  const control = 'grid h-10 w-10 shrink-0 place-items-center rounded-lg text-white hover:bg-white/15 disabled:opacity-40'

  return (
    <div ref={box} tabIndex={0} onKeyDown={key} role="group" aria-label={`${t('Video lesson')}: ${pick(lesson.title)}`} className="lesson-stage relative flex flex-col overflow-hidden rounded-[14px] text-white" style={{ backgroundColor: color }}>
      <div ref={screen} className="relative min-h-0 flex-1 overflow-y-auto p-5 sm:p-8 lg:px-12">
        <div className="flex items-start gap-4">
          <span key={current.slide} aria-hidden className="lesson-pop shrink-0 text-5xl sm:text-7xl lg:text-8xl">{slide.a}</span>
          <h2 className="pt-1 text-2xl font-extrabold leading-tight sm:text-4xl lg:text-5xl">{pick(slide.h)}</h2>
        </div>
        <div className="mt-5 space-y-3">
          {visible.map((s, i) => (
            <p key={`${s.kind}${i}`} className={`lesson-line text-lg leading-relaxed sm:text-2xl ${s.kind === 'x' ? 'w-fit max-w-full rounded-lg bg-white px-4 py-2 font-display font-bold text-[#141a32]' : s.kind === 'k' ? 'rounded-lg bg-[#ffe14d] px-4 py-2 font-semibold text-[#141a32]' : ''}`}>{s.text}</p>
          ))}
        </div>
      </div>
      {!playing && !visible.length && at === 0 && (
        <button type="button" onClick={play} className="absolute inset-x-0 bottom-16 mx-auto flex w-fit items-center gap-2 rounded-full bg-[#ffe14d] px-6 py-3 text-lg font-bold text-[#141a32] hover:bg-[#ffd21f]"><Play className="h-6 w-6 fill-current" /> {t('Watch the lesson')}</button>
      )}
      <div className="bg-black/30 px-2 pb-1">
        <div className="h-1 bg-white/25"><div className="h-full bg-[#ffe14d]" style={{ width: `${(at / Math.max(1, steps.length - 1)) * 100}%` }} /></div>
        <div className="flex items-center gap-0.5 pt-1">
          <button type="button" className={control} onClick={play} aria-label={t(playing ? 'Pause' : 'Play')}>{playing ? <Pause className="h-5 w-5" /> : done ? <RotateCcw className="h-5 w-5" /> : <Play className="h-5 w-5" />}</button>
          <button type="button" className={control} onClick={() => jump(-1)} disabled={current.slide === 0} aria-label={t('Previous')}><ChevronLeft className="h-5 w-5" /></button>
          <button type="button" className={control} onClick={() => jump(1)} disabled={current.slide === lesson.slides.length - 1} aria-label={t('Next')}><ChevronRight className="h-5 w-5" /></button>
          <span className="px-1 text-sm">{current.slide + 1}/{lesson.slides.length}</span>
          <span className="flex-1" />
          <button type="button" className={`${control} text-sm font-bold`} onClick={() => setSpeed({ 1: 1.25, 1.25: 1.5, 1.5: 0.75, 0.75: 1 }[speed])} aria-label={t('Speed')}>{speed}×</button>
          <button type="button" className={control} onClick={() => setSound(!sound)} disabled={!voice} aria-label={t(sound ? 'Sound off' : 'Sound on')}>{sound && voice ? <Volume2 className="h-5 w-5" /> : <VolumeX className="h-5 w-5" />}</button>
          {document.fullscreenEnabled && <button type="button" className={control} onClick={() => (document.fullscreenElement ? document.exitFullscreen() : box.current.requestFullscreen())} aria-label={t('Full screen')}><Maximize className="h-5 w-5" /></button>}
        </div>
      </div>
      {!voice && <p className="flex items-center gap-2 bg-black/45 px-4 py-2 text-sm"><Captions className="h-4 w-4 shrink-0" /> {t('This device has no voice for this language, so the lesson plays with text only.')}</p>}
    </div>
  )
}
