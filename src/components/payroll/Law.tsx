import type { ReactNode } from 'react'
import { fmtMoney } from '../../lib/format'
import { sbuFor } from '../../lib/payroll'
import { Card } from '../ui'

const year = new Date().getFullYear()
const { sbu, year: sbuYear } = sbuFor(year)

const CALENDAR: { when: string; what: string }[] = [
  { when: 'Cada mes, hasta el 15', what: 'Pago de aportes al IESS (personal 9,45 % + patronal 12,15 %) y fondos de reserva que no se pagan en el rol.' },
  { when: '15 de marzo', what: 'Décimo cuarto sueldo en Costa y Galápagos (período del 1 de marzo al 28 de febrero).' },
  { when: '15 de abril', what: 'Pago de utilidades (15 %) a los trabajadores.' },
  { when: '15 de agosto', what: 'Décimo cuarto sueldo en Sierra y Amazonía (período del 1 de agosto al 31 de julio).' },
  { when: '24 de diciembre', what: 'Décimo tercero sueldo (período del 1 de diciembre al 30 de noviembre).' },
  { when: 'Al contratar', what: 'Afiliar al IESS desde el primer día y registrar el contrato en el Sistema Único de Trabajo (SUT).' },
  { when: 'Al salir alguien', what: 'Aviso de salida al IESS y acta de finiquito en el SUT.' },
]

const RULES: { title: string; body: ReactNode; art: string }[] = [
  { title: 'Salario básico unificado', body: <>El sueldo mínimo para jornada completa es {fmtMoney(sbu)} en {sbuYear}. Medio tiempo: proporcional.</>, art: 'Acuerdo MDT-2025-195' },
  { title: 'Jornada', body: 'Máximo 8 horas diarias y 40 a la semana. Sábado y domingo son días de descanso.', art: 'Arts. 47 y 50' },
  { title: 'Horas suplementarias', body: 'Después de la jornada, hasta las 24:00. Se pagan con 50 % de recargo. Máximo 4 al día y 12 a la semana.', art: 'Art. 55' },
  { title: 'Horas extraordinarias', body: 'De 24:00 a 06:00, fines de semana y feriados. Se pagan con 100 % de recargo.', art: 'Art. 55' },
  { title: 'Jornada nocturna', body: 'Entre las 19:00 y las 06:00: misma remuneración más 25 % de recargo.', art: 'Art. 49' },
  { title: 'Valor de la hora', body: 'Sueldo mensual ÷ 240 horas.', art: 'Art. 55' },
  { title: 'Aportes al IESS', body: 'Personal 9,45 % (se descuenta del rol). Patronal 11,15 % + 0,5 % IECE + 0,5 % SECAP = 12,15 % (lo paga la empresa).', art: 'Ley de Seguridad Social' },
  { title: 'Fondos de reserva', body: '8,33 % de lo ganado, desde el mes 13 de trabajo. Se pagan en el rol o se depositan en el IESS, según pida el trabajador.', art: 'Ley de Seguridad Social, art. 196 CT' },
  { title: 'Décimo tercero', body: 'Lo ganado en el año ÷ 12. Se puede pagar cada mes si el trabajador lo pide por escrito.', art: 'Art. 111' },
  { title: 'Décimo cuarto', body: <>Un salario básico ({fmtMoney(sbu)}) al año, proporcional a lo trabajado. También se puede pagar cada mes.</>, art: 'Art. 113' },
  { title: 'Vacaciones', body: '15 días al año. Desde el sexto año, un día más por año, hasta 15 adicionales. Valor: 1/24 de lo ganado.', art: 'Arts. 69 y 71' },
  { title: 'Período de prueba', body: 'Máximo 90 días, solo en el primer contrato. Cualquiera de las partes puede terminarlo sin indemnización.', art: 'Art. 15' },
  { title: 'Despido intempestivo', body: 'Hasta 3 años de servicio: 3 sueldos. Más de 3 años: un sueldo por año (la fracción cuenta como año), máximo 25. Más el 25 % por año del desahucio.', art: 'Arts. 188 y 185' },
  { title: 'Desahucio', body: 'Al renunciar con aviso de 15 días o por mutuo acuerdo: 25 % del último sueldo por cada año completo.', art: 'Art. 185' },
  { title: 'Utilidades', body: '15 % de la utilidad: 10 % por días trabajados y 5 % por días × cargas familiares.', art: 'Art. 97' },
  { title: 'Maternidad y paternidad', body: 'Maternidad: 12 semanas con sueldo. Paternidad: 10 días (más en casos especiales). Lactancia: jornada de 6 horas durante 12 meses después del parto.', art: 'Arts. 152 y 155' },
]

export default function Law() {
  return (
    <div className="space-y-6">
      <div className="grid gap-4 lg:grid-cols-[1fr_1.3fr]">
        <Card className="bg-ink text-white ring-0">
          <div className="text-xs font-semibold tracking-widest text-white/50 uppercase">Datos clave {sbuYear}</div>
          <dl className="mt-4 grid grid-cols-2 gap-4">
            {[
              ['Salario básico', fmtMoney(sbu)],
              ['IESS personal', '9,45 %'],
              ['IESS patronal', '12,15 %'],
              ['Fondos de reserva', '8,33 %'],
              ['Hora normal', 'sueldo ÷ 240'],
              ['Utilidades', '15 %'],
            ].map(([k, v]) => (
              <div key={k}>
                <dt className="text-xs text-white/60">{k}</dt>
                <dd className="text-xl font-extrabold">{v}</dd>
              </div>
            ))}
          </dl>
        </Card>
        <Card>
          <h2 className="mb-3 font-bold">Calendario de pagos</h2>
          <ul className="space-y-3">
            {CALENDAR.map((c) => (
              <li key={c.when} className="flex gap-3 text-sm">
                <span className="mt-1.5 size-2 shrink-0 rounded-full bg-accent" />
                <span>
                  <b>{c.when}.</b> <span className="text-black/70">{c.what}</span>
                </span>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {RULES.map((r) => (
          <Card key={r.title} className="p-4">
            <div className="flex items-baseline justify-between gap-3">
              <h3 className="font-bold">{r.title}</h3>
              <span className="shrink-0 text-[11px] font-semibold text-brand">{r.art}</span>
            </div>
            <p className="mt-1 text-sm text-black/70">{r.body}</p>
          </Card>
        ))}
      </div>

      <p className="text-xs leading-relaxed text-black/50">
        Código del Trabajo y Ley de Seguridad Social de Ecuador, revisado en diciembre de 2026. Las leyes cambian: confirma con el Ministerio del Trabajo, el IESS o tu contador. {sbuYear === 2026 && ' Para 2027 ya se anunció un básico de $500, pero falta el acuerdo ministerial: la app lo usará cuando salga oficialmente.'}
      </p>
    </div>
  )
}
