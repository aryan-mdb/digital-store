import { useEffect, useRef } from 'react'

const BASE = 'https://cdnjs.cloudflare.com/ajax/libs/KaTeX/0.16.11'
let loading = null

function loadKatex() {
  if (window.katex) return Promise.resolve(window.katex)
  loading ??= new Promise((resolve, reject) => {
    const css = document.createElement('link')
    css.rel = 'stylesheet'
    css.href = `${BASE}/katex.min.css`
    document.head.appendChild(css)
    const script = document.createElement('script')
    script.src = `${BASE}/katex.min.js`
    script.onload = () => resolve(window.katex)
    script.onerror = () => {
      loading = null
      reject(new Error('Equations could not load'))
    }
    document.head.appendChild(script)
  })
  return loading
}

function Formula({ tex }) {
  const ref = useRef(null)
  useEffect(() => {
    let live = true
    loadKatex()
      .then((katex) => live && ref.current && katex.render(tex, ref.current, { throwOnError: false, trust: false }))
      .catch(() => {}) // the source text stays visible
    return () => {
      live = false
    }
  }, [tex])
  return <span ref={ref} key={tex}>{tex}</span>
}

/** User text as text (never HTML), with line breaks kept and $...$ drawn as equations. */
export default function RichText({ children, className = '' }) {
  const parts = String(children ?? '').split(/\$([^$\n]+)\$/)
  return (
    <span className={`whitespace-pre-line break-words ${className}`}>
      {parts.map((part, i) => (i % 2 ? <Formula key={`${i}-${part}`} tex={part} /> : part))}
    </span>
  )
}
