import { useCallback, useEffect, useRef, useState } from 'react'
import { apiErrorMessage } from '../services/api'

/**
 * Loads data and keeps { data, error, loading, reload, setData }. A response
 * that arrives after the inputs changed is dropped.
 */
export default function useLoad(load, deps) {
  const [state, setState] = useState({ data: null, error: '', status: null, loading: true })
  const latest = useRef(0)
  const loader = useRef(load)
  loader.current = load

  const reload = useCallback(() => {
    const run = ++latest.current
    setState((s) => ({ ...s, loading: true, error: '' }))
    return loader
      .current()
      .then((data) => run === latest.current && setState({ data, error: '', status: 200, loading: false }))
      .catch((err) => run === latest.current && setState({ data: null, error: apiErrorMessage(err), status: err.response?.status ?? 0, loading: false }))
  }, [])

  useEffect(() => {
    reload()
  }, deps) // eslint-disable-line

  const setData = useCallback((next) => setState((s) => ({ ...s, data: typeof next === 'function' ? next(s.data) : next })), [])
  return { ...state, reload, setData }
}
