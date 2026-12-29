import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'

/** Start each new page at the top; single-page navigation otherwise keeps the old scroll. */
export default function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [pathname])
  return null
}
