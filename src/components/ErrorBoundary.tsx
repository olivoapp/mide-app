import { Component, type ReactNode } from 'react'

/** Si una pantalla falla, muestra el error y un botón para recargar (en vez de quedar en blanco). */
export default class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null }
  static getDerivedStateFromError(error: Error) {
    return { error }
  }
  render() {
    const { error } = this.state
    if (!error) return this.props.children
    return (
      <div className="mx-auto max-w-md p-6 pt-[12vh]">
        <h1 className="font-display text-2xl font-semibold">Algo falló en esta pantalla</h1>
        <p className="mt-2 text-black/60">Vuelve a intentar. Si sigue pasando, manda una captura de esta pantalla.</p>
        <div className="mt-4 flex gap-2">
          <button className="rounded-xl bg-brand px-4 py-2.5 font-semibold text-white" onClick={() => location.reload()}>
            Volver a intentar
          </button>
          <button className="rounded-xl px-4 py-2.5 font-semibold text-brand ring-1 ring-black/10" onClick={() => ((location.hash = '#/'), location.reload())}>
            Ir al inicio
          </button>
        </div>
        <pre className="mt-6 text-[11px] whitespace-pre-wrap text-black/40">
          {error.message}
          {'\n'}
          {navigator.userAgent}
        </pre>
      </div>
    )
  }
}
