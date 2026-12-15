export type AppStatus = 'postulado' | 'en_evaluacion' | 'evaluado' | 'entrevista' | 'finalista' | 'contratado' | 'descartado'

export const APP_STATUS: Record<AppStatus, { label: string; tone: 'gray' | 'amber' | 'blue' | 'green' | 'red' }> = {
  postulado: { label: 'Postulado', tone: 'gray' },
  en_evaluacion: { label: 'En evaluación', tone: 'amber' },
  evaluado: { label: 'Evaluado', tone: 'blue' },
  entrevista: { label: 'Entrevista', tone: 'blue' },
  finalista: { label: 'Finalista', tone: 'green' },
  contratado: { label: 'Contratado', tone: 'green' },
  descartado: { label: 'Descartado', tone: 'red' },
}
export const APP_STATUS_ORDER = Object.keys(APP_STATUS) as AppStatus[]

export type VacancyStatus = 'borrador' | 'publicada' | 'cerrada'
export const VACANCY_STATUS: Record<VacancyStatus, { label: string; tone: 'gray' | 'green' | 'red' }> = {
  borrador: { label: 'Borrador', tone: 'gray' },
  publicada: { label: 'Publicada', tone: 'green' },
  cerrada: { label: 'Cerrada', tone: 'red' },
}

export const STAGE: Record<string, { label: string; text: string }> = {
  recibida: { label: 'Postulación recibida', text: 'Tu postulación llegó. El equipo la revisará pronto.' },
  evaluaciones: { label: 'Evaluaciones pendientes', text: 'Completa las evaluaciones de abajo para seguir en el proceso.' },
  revision: { label: 'En revisión', text: 'Terminaste. El equipo está revisando los resultados; te contactarán si avanzas.' },
  seleccionado: { label: '¡Seleccionado!', text: 'Felicitaciones: la empresa te escogió. Te contactarán con los siguientes pasos.' },
  finalizado: { label: 'Proceso finalizado', text: 'Gracias por postular. En esta ocasión el proceso terminó; tus datos pueden servir para otras vacantes.' },
}

export const MODALITIES = ['Presencial', 'Híbrido', 'Remoto']
export const CONTRACTS = ['Tiempo completo', 'Medio tiempo', 'Por proyecto', 'Pasantía']

export const EVENT_LABEL: Record<string, string> = {
  postulo: 'Postuló',
  estado: 'Cambio de estado',
  prueba: 'Terminó la evaluación',
  actualizo_cv: 'Actualizó su hoja de vida',
  nota: 'Nota',
}

export function eventText(kind: string, detail: string): string {
  if (kind === 'estado') {
    const [a, b] = detail.split('→') as [AppStatus, AppStatus]
    return `${APP_STATUS[a]?.label ?? a} → ${APP_STATUS[b]?.label ?? b}`
  }
  return detail ? `${EVENT_LABEL[kind] ?? kind}: ${detail}` : (EVENT_LABEL[kind] ?? kind)
}
