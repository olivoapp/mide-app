import { DEFAULT_SCALE, PERFORMANCE_SCALE, type Kind, type Question, type TestSettings } from './types'
import { clone } from './questions'

export interface Template {
  key: string
  kind: Kind
  title: string
  description: string
  summary: string
  questions: Question[]
  settings: TestSettings
}

const likert = (id: string, text: string, dimension: string, reverse = false): Question => ({
  id, type: 'likert', text, dimension, ...(reverse ? { reverse: true } : {}), required: true,
})

const choice = (id: string, text: string, options: string[], correct: number, points = 1): Question => ({
  id,
  type: 'single',
  text,
  required: true,
  points,
  options: options.map((t, i) => ({ id: `${id}${String.fromCharCode(97 + i)}`, text: t, ...(i === correct ? { correct: true } : {}) })),
})

/**
 * Personalidad: los 50 marcadores de los "Cinco Grandes" del IPIP (International
 * Personality Item Pool, ipip.ori.org), de dominio público. Traducción libre.
 */
const E = 'Extroversión', A = 'Amabilidad', C = 'Responsabilidad', N = 'Estabilidad emocional', O = 'Apertura e intelecto'
const bigFive: Question[] = [
  likert('p1', 'Soy el alma de las reuniones.', E),
  likert('p2', 'Siento poco interés por los demás.', A, true),
  likert('p3', 'Siempre estoy preparado.', C),
  likert('p4', 'Me estreso con facilidad.', N, true),
  likert('p5', 'Tengo un vocabulario amplio.', O),
  likert('p6', 'No hablo mucho.', E, true),
  likert('p7', 'Me interesan las personas.', A),
  likert('p8', 'Dejo mis cosas tiradas.', C, true),
  likert('p9', 'Estoy relajado la mayor parte del tiempo.', N),
  likert('p10', 'Me cuesta entender ideas abstractas.', O, true),
  likert('p11', 'Me siento cómodo con otras personas.', E),
  likert('p12', 'Ofendo a la gente.', A, true),
  likert('p13', 'Presto atención a los detalles.', C),
  likert('p14', 'Me preocupo por las cosas.', N, true),
  likert('p15', 'Tengo una imaginación viva.', O),
  likert('p16', 'Me quedo en segundo plano.', E, true),
  likert('p17', 'Me pongo en el lugar de los demás.', A),
  likert('p18', 'Hago un desorden de las cosas.', C, true),
  likert('p19', 'Rara vez me siento triste.', N),
  likert('p20', 'No me interesan las ideas abstractas.', O, true),
  likert('p21', 'Inicio conversaciones.', E),
  likert('p22', 'No me interesan los problemas de los demás.', A, true),
  likert('p23', 'Hago las tareas de inmediato.', C),
  likert('p24', 'Me perturbo con facilidad.', N, true),
  likert('p25', 'Tengo ideas excelentes.', O),
  likert('p26', 'Tengo poco que decir.', E, true),
  likert('p27', 'Tengo buen corazón.', A),
  likert('p28', 'A menudo olvido poner las cosas en su lugar.', C, true),
  likert('p29', 'Me molesto con facilidad.', N, true),
  likert('p30', 'No tengo buena imaginación.', O, true),
  likert('p31', 'Converso con mucha gente distinta en las reuniones.', E),
  likert('p32', 'En realidad no me interesan los demás.', A, true),
  likert('p33', 'Me gusta el orden.', C),
  likert('p34', 'Cambio mucho de humor.', N, true),
  likert('p35', 'Entiendo las cosas rápido.', O),
  likert('p36', 'No me gusta llamar la atención.', E, true),
  likert('p37', 'Me doy tiempo para los demás.', A),
  likert('p38', 'Evito mis obligaciones.', C, true),
  likert('p39', 'Tengo cambios de ánimo frecuentes.', N, true),
  likert('p40', 'Uso palabras difíciles.', O),
  likert('p41', 'No me molesta ser el centro de atención.', E),
  likert('p42', 'Siento las emociones de los demás.', A),
  likert('p43', 'Sigo un horario.', C),
  likert('p44', 'Me irrito con facilidad.', N, true),
  likert('p45', 'Dedico tiempo a reflexionar.', O),
  likert('p46', 'Soy callado con los desconocidos.', E, true),
  likert('p47', 'Hago que la gente se sienta a gusto.', A),
  likert('p48', 'Soy exigente en mi trabajo.', C),
  likert('p49', 'A menudo me siento triste.', N, true),
  likert('p50', 'Estoy lleno de ideas.', O),
]

/** Razonamiento: preguntas propias del proyecto (libres de uso). */
const reasoning: Question[] = [
  choice('r1', '¿Qué número sigue? 2, 4, 8, 16, …', ['18', '24', '32', '30'], 2),
  choice('r2', '¿Qué número sigue? 3, 6, 9, 12, …', ['14', '15', '16', '18'], 1),
  choice('r3', 'Un producto cuesta $40 y tiene 25 % de descuento. ¿Cuánto se paga?', ['$10', '$25', '$30', '$35'], 2),
  choice('r4', 'Si 3 cajeros atienden 60 clientes en una hora, ¿cuántos atienden 5 cajeros al mismo ritmo?', ['80', '90', '100', '120'], 2),
  choice('r5', 'Todos los supervisores tienen llave. Carlos tiene llave. Entonces…', ['Carlos es supervisor', 'Carlos no es supervisor', 'No se puede saber si Carlos es supervisor', 'Nadie más tiene llave'], 2),
  choice('r6', 'LIBRO es a LEER como CUCHARA es a…', ['Cocinar', 'Comer', 'Metal', 'Mesa'], 1),
  choice('r7', '¿Cuál no pertenece al grupo?', ['Martes', 'Jueves', 'Marzo', 'Sábado'], 2),
  choice('r8', 'Un pedido sale a las 9:45 y tarda 2 h 30 min. ¿A qué hora llega?', ['11:15', '12:15', '12:45', '11:45'], 1),
  choice('r9', 'Ana es mayor que Luis. Luis es mayor que Rosa. ¿Quién es la menor?', ['Ana', 'Luis', 'Rosa', 'No se puede saber'], 2),
  choice('r10', 'Si una caja trae 12 unidades, ¿cuántas cajas necesitas para 150 unidades?', ['12', '12,5', '13', '15'], 2),
  choice('r11', '¿Qué letra sigue? A, C, E, G, …', ['H', 'I', 'J', 'K'], 1),
  choice('r12', 'Vendiste $1.200 en la semana y la meta era $1.500. ¿Qué porcentaje de la meta cumpliste?', ['70 %', '75 %', '80 %', '85 %'], 2),
  choice('r13', 'Ordena de menor a mayor: 0,5 · 1/4 · 0,75. ¿Cuál queda en medio?', ['0,5', '1/4', '0,75', 'Son iguales'], 0),
  choice('r14', 'Si hoy es miércoles, ¿qué día será dentro de 10 días?', ['Viernes', 'Sábado', 'Domingo', 'Lunes'], 1),
  choice('r15', 'Un cliente paga con $50 una compra de $37,40. ¿Cuánto vuelto le das?', ['$12,60', '$13,60', '$12,40', '$13,40'], 0),
]

const customerService: Question[] = [
  choice('k1', 'Un cliente llega molesto por un error en su pedido. ¿Qué haces primero?', ['Explicarle que no fue tu culpa', 'Escucharlo sin interrumpir y disculparte', 'Llamar al supervisor de inmediato', 'Ofrecerle un descuento sin escucharlo'], 1),
  choice('k2', 'Si no sabes la respuesta a una pregunta del cliente, lo mejor es…', ['Inventar una respuesta para no quedar mal', 'Decirle que no sabes y ya', 'Decirle que lo averiguas y volver con la respuesta', 'Cambiar de tema'], 2),
  choice('k3', '¿Qué es lo más importante al cerrar una atención?', ['Confirmar que el problema quedó resuelto', 'Terminar rápido', 'Pedir una calificación de 5 estrellas', 'Ofrecer otro producto siempre'], 0),
  {
    id: 'k4', type: 'multi', text: '¿Cuáles son buenas prácticas al atender por WhatsApp? (Marca todas las correctas)', required: true, points: 2,
    options: [
      { id: 'k4a', text: 'Saludar y presentarse', correct: true },
      { id: 'k4b', text: 'Responder con audios largos', },
      { id: 'k4c', text: 'Confirmar los datos del pedido por escrito', correct: true },
      { id: 'k4d', text: 'Dejar el mensaje en visto hasta tener tiempo' },
    ],
  },
  choice('k5', 'Un cliente pide algo que va contra las políticas de la empresa. ¿Qué haces?', ['Se lo das para que no se moleste', 'Le explicas con amabilidad la política y le ofreces una alternativa', 'Le dices que no y lo ignoras', 'Le dices que vuelva otro día'], 1),
  { id: 'k6', type: 'text', text: 'Cuenta una vez que resolviste el problema de un cliente. ¿Qué hiciste?', required: false },
]

const comp = (id: string, text: string, dimension: string) => likert(id, text, dimension)
const performance: Question[] = [
  comp('d1', 'Cumple sus tareas a tiempo.', 'Responsabilidad'),
  comp('d2', 'Cumple las normas y procesos de la empresa.', 'Responsabilidad'),
  comp('d3', 'Su trabajo tiene pocos errores.', 'Calidad del trabajo'),
  comp('d4', 'Revisa su trabajo antes de entregarlo.', 'Calidad del trabajo'),
  comp('d5', 'Colabora con sus compañeros.', 'Trabajo en equipo'),
  comp('d6', 'Comparte información y ayuda cuando se lo piden.', 'Trabajo en equipo'),
  comp('d7', 'Se expresa con claridad y respeto.', 'Comunicación'),
  comp('d8', 'Escucha y acepta comentarios para mejorar.', 'Comunicación'),
  comp('d9', 'Propone mejoras y soluciones.', 'Iniciativa'),
  comp('d10', 'Resuelve problemas sin esperar a que le digan.', 'Iniciativa'),
  comp('d11', 'Atiende a los clientes (internos o externos) con amabilidad.', 'Servicio al cliente'),
  comp('d12', 'Da seguimiento hasta que el cliente queda satisfecho.', 'Servicio al cliente'),
  { id: 'd13', type: 'text', text: '¿Cuáles son sus principales fortalezas?', required: false },
  { id: 'd14', type: 'text', text: '¿En qué debería mejorar?', required: false },
]

const climate: Question[] = [
  likert('c1', 'Tengo claro qué se espera de mí en mi trabajo.', 'Claridad'),
  likert('c2', 'Tengo las herramientas y recursos para hacer bien mi trabajo.', 'Recursos'),
  likert('c3', 'Mi jefe me trata con respeto.', 'Liderazgo'),
  likert('c4', 'Mi jefe me da retroalimentación útil.', 'Liderazgo'),
  likert('c5', 'Me siento parte del equipo.', 'Compañerismo'),
  likert('c6', 'Hay buena comunicación entre las áreas.', 'Comunicación'),
  likert('c7', 'Me reconocen cuando hago un buen trabajo.', 'Reconocimiento'),
  likert('c8', 'Siento que puedo crecer en la empresa.', 'Desarrollo'),
  likert('c9', 'Mi carga de trabajo es razonable.', 'Bienestar'),
  likert('c10', 'Recomendaría esta empresa como un buen lugar para trabajar.', 'Compromiso'),
  { id: 'c11', type: 'text', text: '¿Qué es lo que más te gusta de trabajar aquí?', required: false },
  { id: 'c12', type: 'text', text: '¿Qué cambiarías para que sea un mejor lugar de trabajo?', required: false },
]

export const TEMPLATES: Template[] = [
  {
    key: 'personalidad',
    kind: 'seleccion',
    title: 'Personalidad (Cinco Grandes)',
    summary: '50 frases · 10 min · Extroversión, Amabilidad, Responsabilidad, Estabilidad emocional y Apertura.',
    description: 'Cuestionario de personalidad basado en el IPIP (dominio público). No hay respuestas buenas ni malas.',
    questions: bigFive,
    settings: {
      intro: 'Lee cada frase y marca qué tanto te describe hoy, no como te gustaría ser. No hay respuestas buenas ni malas: responde con sinceridad.',
      scaleLabels: ['Nada', 'Poco', 'Más o menos', 'Bastante', 'Totalmente'],
    },
  },
  {
    key: 'razonamiento',
    kind: 'seleccion',
    title: 'Razonamiento lógico y numérico',
    summary: '15 preguntas · 20 min · series, porcentajes, lógica y cálculo del día a día.',
    description: 'Mide la capacidad de resolver problemas sencillos de lógica y números.',
    questions: reasoning,
    settings: { timeLimitMin: 20, passScore: 60, shuffle: true, intro: 'Tienes 20 minutos. Puedes usar papel y lápiz, no calculadora.' },
  },
  {
    key: 'servicio',
    kind: 'conocimiento',
    title: 'Atención al cliente',
    summary: '6 preguntas · situaciones reales de servicio. Ejemplo para crear tus propios exámenes.',
    description: 'Situaciones de atención al cliente en tienda y por WhatsApp.',
    questions: customerService,
    settings: { timeLimitMin: 15, passScore: 70 },
  },
  {
    key: 'desempeno',
    kind: 'desempeno',
    title: 'Evaluación de desempeño',
    summary: '12 competencias + 2 comentarios · para jefe, compañeros y autoevaluación (360°).',
    description: 'Evaluación de competencias: responsabilidad, calidad, equipo, comunicación, iniciativa y servicio.',
    questions: performance,
    settings: { scaleLabels: PERFORMANCE_SCALE, intro: 'Califica lo que has visto en los últimos meses, con ejemplos concretos en mente.' },
  },
  {
    key: 'clima',
    kind: 'encuesta',
    title: 'Clima laboral',
    summary: '10 preguntas + 2 abiertas · anónima.',
    description: 'Encuesta anónima de clima laboral.',
    questions: climate,
    settings: { anonymous: true, scaleLabels: DEFAULT_SCALE, intro: 'Esta encuesta es anónima: nadie sabrá qué respondiste. Tu sinceridad nos ayuda a mejorar.' },
  },
]

/** Copia con ids nuevos para que cada prueba sea independiente. */
export function fromTemplate(t: Template): Pick<Template, 'kind' | 'title' | 'description' | 'questions' | 'settings'> {
  return {
    kind: t.kind,
    title: t.title,
    description: t.description,
    questions: clone(t.questions),
    settings: clone(t.settings),
  }
}
