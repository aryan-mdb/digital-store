import { useEffect, useRef, useState } from 'react'
import { apiErrorMessage } from '../../services/api'
import { loadPdfJs } from '../../utils/pdfjs'
import FullPageSpinner from '../ui/FullPageSpinner'

/** pdf.js 3.x can run code hidden in fonts unless eval is off, so it always is. */
export async function openPdf(blob) {
  const pdfjs = await loadPdfJs()
  return pdfjs.getDocument({ data: await blob.arrayBuffer(), isEvalSupported: false }).promise
}

export function PdfPage({ pdf, number, zoom = 1 }) {
  const box = useRef(null)
  const canvas = useRef(null)
  const [boxWidth, setBoxWidth] = useState(0)

  // Fit the page again when the space changes, such as when the notes panel opens or a phone is turned.
  useEffect(() => {
    let timer
    const watcher = new ResizeObserver(([entry]) => {
      clearTimeout(timer)
      timer = setTimeout(() => setBoxWidth(Math.round(entry.contentRect.width)), 80)
    })
    watcher.observe(box.current)
    return () => {
      clearTimeout(timer)
      watcher.disconnect()
    }
  }, [])

  useEffect(() => {
    if (!boxWidth) return
    let task
    let live = true
    ;(async () => {
      const page = await pdf.getPage(number)
      if (!live || !canvas.current) return
      const ratio = window.devicePixelRatio || 1
      const width = Math.min(boxWidth, 860)
      const viewport = page.getViewport({ scale: (width / page.getViewport({ scale: 1 }).width) * zoom * ratio })
      canvas.current.width = viewport.width
      canvas.current.height = viewport.height
      canvas.current.style.width = `${viewport.width / ratio}px`
      task = page.render({ canvasContext: canvas.current.getContext('2d'), viewport })
      await task.promise.catch(() => {}) // cancelled when the page changes
    })()
    return () => {
      live = false
      task?.cancel()
    }
  }, [pdf, number, zoom, boxWidth])

  return (
    <div ref={box} className="overflow-x-auto">
      <canvas ref={canvas} role="img" aria-label={`Page ${number}`} className="mx-auto block max-w-none rounded-md border border-slate-200" onContextMenu={(e) => e.preventDefault()} />
    </div>
  )
}

/** Every page of a short PDF, stacked. */
export default function PdfPages({ load }) {
  const [pdf, setPdf] = useState(null)
  const [error, setError] = useState('')
  const loader = useRef(load)

  useEffect(() => {
    let live = true
    loader.current().then(openPdf).then((doc) => live && setPdf(doc)).catch((e) => live && setError(e.response ? apiErrorMessage(e) : e.message))
    return () => {
      live = false
    }
  }, [])

  if (error) return <p className="text-red-700">{error}</p>
  if (!pdf) return <FullPageSpinner />
  return <div className="grid gap-4">{Array.from({ length: pdf.numPages }, (_, i) => <PdfPage key={i} pdf={pdf} number={i + 1} />)}</div>
}
