import { useEffect, useState } from 'react'

export interface Route {
  /** Partes de la ruta: "#/prueba/abc/envios" → ['prueba', 'abc', 'envios'] */
  parts: string[]
  query: URLSearchParams
}

export function parseHash(hash: string): Route {
  const h = hash.replace(/^#\/?/, '')
  const [path, qs = ''] = h.split('?')
  return { parts: path.split('/').filter(Boolean).map(decodeURIComponent), query: new URLSearchParams(qs) }
}

export function useRoute(): Route {
  const [route, setRoute] = useState(() => parseHash(location.hash))
  useEffect(() => {
    const on = () => {
      setRoute(parseHash(location.hash))
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  return route
}

export function go(path: string) {
  location.hash = path.startsWith('#') ? path : `#${path.startsWith('/') ? path : `/${path}`}`
}

export const href = (path: string) => `#${path.startsWith('/') ? path : `/${path}`}`
