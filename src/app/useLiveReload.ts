import { useEffect } from 'react'

/** Vuelve a cargar cuando llega una respuesta nueva (aviso en vivo). */
export function useLiveReload(reload: () => void) {
  useEffect(() => {
    const on = () => reload()
    window.addEventListener('mide:response', on)
    return () => window.removeEventListener('mide:response', on)
  }, [reload])
}
