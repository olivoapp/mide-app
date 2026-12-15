import { dimensionsOf } from '../lib/questions'
import { answerText, byEvaluated, questionStats, ranking, summarize } from '../lib/reports'
import { DEFAULT_SCALE, KIND_LABEL, type ResponseRow, type Test } from '../lib/types'

/** Descarga un Excel con el resumen, el ranking, todas las respuestas y las estadísticas por pregunta. */
export async function exportExcel(test: Test, responses: ResponseRow[], org: string) {
  const { default: ExcelJS } = await import('exceljs')
  const wb = new ExcelJS.Workbook()
  wb.creator = 'TALENT ASSESS'
  const dims = dimensionsOf(test.questions)
  const scale = test.settings.scaleLabels?.length === 5 ? test.settings.scaleLabels : DEFAULT_SCALE
  const anon = !!test.settings.anonymous
  const header = (ws: import('exceljs').Worksheet) => {
    const r = ws.getRow(1)
    r.font = { bold: true, color: { argb: 'FFFFFFFF' } }
    r.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF56652A' } }
    ws.views = [{ state: 'frozen', ySplit: 1 }]
  }

  // Resumen
  const s = summarize(responses)
  const res = wb.addWorksheet('Resumen')
  res.columns = [{ width: 32 }, { width: 50 }]
  res.addRows([
    ['Empresa', org],
    ['Prueba', test.title],
    ['Tipo', KIND_LABEL[test.kind]],
    ['Respuestas', s.count],
    ['Puntaje promedio (0-100)', s.average ?? ''],
    ['Aprobaron (%)', s.passRate ?? ''],
    ['Nota mínima', test.settings.passScore ?? ''],
    ['Minutos promedio', s.avgMinutes ?? ''],
    ['Terminaron fuera de tiempo', s.late],
    ['Exportado', new Date().toLocaleString('es-EC')],
  ])
  res.getColumn(1).font = { bold: true }

  // Ranking / desempeño
  if (test.kind === 'desempeno') {
    const ws = wb.addWorksheet('Por persona')
    ws.columns = [
      { header: 'Evaluado', width: 28 },
      { header: 'Evaluaciones', width: 13 },
      { header: 'Promedio', width: 11 },
      { header: 'Sin autoevaluación', width: 18 },
      { header: 'Autoevaluación', width: 15 },
      ...dims.map((d) => ({ header: d, width: 16 })),
    ]
    for (const p of byEvaluated(responses, test)) ws.addRow([p.name, p.count, p.overall, p.others, p.self, ...dims.map((d) => p.dimensions[d] ?? null)])
    header(ws)
  } else if (test.kind !== 'encuesta') {
    const ws = wb.addWorksheet('Ranking')
    ws.columns = [
      { header: 'Puesto', width: 8 },
      { header: 'Nombre', width: 28 },
      { header: 'Correo', width: 28 },
      { header: 'Cargo o proceso', width: 22 },
      { header: 'Puntaje', width: 10 },
      { header: 'Resultado', width: 12 },
      ...dims.map((d) => ({ header: d, width: 16 })),
      { header: 'Minutos', width: 10 },
      { header: 'Fuera de tiempo', width: 15 },
      { header: 'Fecha', width: 20 },
    ]
    for (const { position, response: r } of ranking(responses))
      ws.addRow([
        position,
        r.respondent_name,
        r.respondent_email ?? '',
        r.grp,
        r.score?.overall,
        r.score?.passed == null ? '' : r.score.passed ? 'Aprobó' : 'No aprobó',
        ...dims.map((d) => r.score?.dimensions?.[d]?.pct ?? null),
        r.duration_sec != null ? Math.round(r.duration_sec / 6) / 10 : null,
        r.late ? 'Sí' : '',
        new Date(r.created_at),
      ])
    header(ws)
  }

  // Todas las respuestas
  const all = wb.addWorksheet('Respuestas')
  all.columns = [
    ...(anon ? [] : [{ header: 'Nombre', width: 26 }]),
    ...(test.kind === 'desempeno' ? [{ header: 'Evaluado', width: 24 }, { header: 'Relación', width: 18 }] : []),
    { header: 'Puntaje', width: 10 },
    ...test.questions.map((q, i) => ({ header: `${i + 1}. ${q.text}`.slice(0, 120), width: q.type === 'text' ? 40 : 22 })),
    { header: 'Fecha', width: 20 },
  ]
  for (const r of responses)
    all.addRow([
      ...(anon ? [] : [r.respondent_name]),
      ...(test.kind === 'desempeno' ? [r.evaluated_name, r.relation] : []),
      r.score?.overall,
      ...test.questions.map((q) => answerText(q, r.answers?.[q.id], scale)),
      new Date(r.created_at),
    ])
  header(all)

  // Por pregunta
  const pq = wb.addWorksheet('Por pregunta')
  pq.columns = [{ header: 'Pregunta', width: 60 }, { header: 'Respuestas', width: 12 }, { header: 'Resultado', width: 70 }]
  for (const st of questionStats(test.questions, responses)) {
    let detail: string
    if (st.kind === 'options')
      detail = [
        st.correctRate != null ? `Acertaron ${st.correctRate} %` : '',
        ...st.counts.map((c) => `${c.correct ? '✓ ' : ''}${c.text}: ${c.count}`),
      ].filter(Boolean).join(' · ')
    else if (st.kind === 'likert') detail = `Promedio ${st.average ?? '—'} · ` + st.counts.map((c, i) => `${i + 1}: ${c}`).join(' · ')
    else detail = st.answers.join(' | ').slice(0, 30000)
    pq.addRow([st.question.text, st.total, detail])
  }
  header(pq)

  const buf = await wb.xlsx.writeBuffer()
  const blob = new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = `${test.title.replace(/[\\/:*?"<>|]+/g, ' ').trim() || 'TALENT ASSESS'} - resultados.xlsx`
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}
