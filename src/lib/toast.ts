type Listener = (msg: { id: number; text: string; tone: 'ok' | 'error' }) => void
const listeners = new Set<Listener>()
let n = 0

export function toast(text: string, tone: 'ok' | 'error' = 'ok') {
  const m = { id: ++n, text, tone }
  listeners.forEach((l) => l(m))
}

export function onToast(l: Listener): () => void {
  listeners.add(l)
  return () => void listeners.delete(l)
}
