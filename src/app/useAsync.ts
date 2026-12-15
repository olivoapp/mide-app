import { useCallback, useEffect, useRef, useState } from 'react'
import { friendlyError } from '../cloud/errors'

/** Carga datos y da { data, error, loading, reload }. Recarga si cambian las dependencias. */
export function useAsync<T>(fn: () => Promise<T>, deps: unknown[]) {
  const [state, setState] = useState<{ data: T | undefined; error: string; loading: boolean }>({ data: undefined, error: '', loading: true })
  const fnRef = useRef(fn)
  useEffect(() => {
    fnRef.current = fn
  })
  const seq = useRef(0)
  const reload = useCallback(async () => {
    const my = ++seq.current
    setState((s) => ({ ...s, loading: true }))
    try {
      const data = await fnRef.current()
      if (my === seq.current) setState({ data, error: '', loading: false })
    } catch (e) {
      if (my === seq.current) setState((s) => ({ ...s, error: friendlyError(e), loading: false }))
    }
  }, [])
  useEffect(() => {
    void reload()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
  return { ...state, reload }
}
