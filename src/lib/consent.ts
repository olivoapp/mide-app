/** Aviso de privacidad para postulantes (Ley Orgánica de Protección de Datos Personales, Ecuador). */
export const CONSENT_VERSION = '2026-12'

export function consentText(org: string, contact?: string | null): string[] {
  return [
    `Responsable: ${org} trata tus datos para el proceso de selección al que postulas, usando la plataforma TALENT ASSESS.`,
    'Datos: los que escribes en este formulario, tu hoja de vida y los resultados de las evaluaciones que completes. Los resultados de evaluaciones son información sensible y solo los ve el equipo autorizado de la empresa.',
    'Finalidad: evaluar tu perfil para esta vacante y, si lo autorizas, para otras vacantes futuras de la misma empresa. No se venden ni se ceden a terceros, ni se usan para entrenar inteligencia artificial.',
    'Decisiones: ninguna decisión se toma solo de forma automática; el equipo de selección revisa cada caso.',
    'Conservación: tus datos se guardan mientras dure el proceso y hasta 2 años después, salvo que pidas borrarlos antes.',
    `Tus derechos: puedes ver, corregir o borrar tus datos en cualquier momento desde tu portal de candidato (el link que recibirás al postular)${contact ? `, o escribiendo a ${contact}` : ', o escribiendo a la empresa'}.`,
  ]
}
