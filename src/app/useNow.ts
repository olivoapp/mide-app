import { useState } from 'react'

/** La hora al abrir la pantalla (fija mientras está abierta). */
export function useNow(): number {
  const [now] = useState(() => Date.now())
  return now
}
