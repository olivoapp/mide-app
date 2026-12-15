/** Qué significa un puntaje alto o bajo en las dimensiones de las plantillas. */
const TEXTS: Record<string, { high: string; low: string }> = {
  Extroversión: {
    high: 'Sociable y con energía en grupo; le gusta conversar, conocer gente y tomar la palabra.',
    low: 'Reservado; prefiere trabajar en calma o en grupos pequeños y piensa antes de hablar.',
  },
  Amabilidad: {
    high: 'Cálido y colaborador; se preocupa por los demás y busca evitar conflictos.',
    low: 'Directo y competitivo; prioriza los resultados sobre quedar bien.',
  },
  Responsabilidad: {
    high: 'Ordenado y cumplido; planifica, presta atención a los detalles y termina lo que empieza.',
    low: 'Flexible y espontáneo; puede necesitar seguimiento con plazos y orden.',
  },
  'Estabilidad emocional': {
    high: 'Tranquilo bajo presión; se recupera rápido de los problemas.',
    low: 'Siente el estrés con más intensidad; le ayuda un ambiente claro y apoyo cercano.',
  },
  'Apertura e intelecto': {
    high: 'Curioso y creativo; le atraen las ideas nuevas y aprender.',
    low: 'Práctico y concreto; prefiere lo conocido y probado.',
  },
}

export function interpret(dimension: string, pct: number): string | null {
  const t = TEXTS[dimension]
  if (!t) return null
  if (pct >= 65) return t.high
  if (pct <= 35) return t.low
  return 'Término medio: se adapta según la situación.'
}
