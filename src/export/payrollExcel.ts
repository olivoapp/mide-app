import { periodLabel, type PayrollLine, type PayrollTotals } from '../lib/payroll'

const COLS: { key: keyof PayrollLine; label: string; money?: boolean }[] = [
  { key: 'name', label: 'Empleado' },
  { key: 'idNumber', label: 'Cédula' },
  { key: 'position', label: 'Cargo' },
  { key: 'days', label: 'Días' },
  { key: 'salary', label: 'Sueldo', money: true },
  { key: 'earned', label: 'Sueldo ganado', money: true },
  { key: 'ot50', label: 'Horas 50 %', money: true },
  { key: 'ot100', label: 'Horas 100 %', money: true },
  { key: 'commissions', label: 'Comisiones', money: true },
  { key: 'taxable', label: 'Total gravable', money: true },
  { key: 'd13', label: 'Décimo tercero', money: true },
  { key: 'd14', label: 'Décimo cuarto', money: true },
  { key: 'reserve', label: 'Fondos de reserva', money: true },
  { key: 'totalIncome', label: 'Total ingresos', money: true },
  { key: 'iessPersonal', label: 'IESS 9,45 %', money: true },
  { key: 'advances', label: 'Anticipos', money: true },
  { key: 'otherDeductions', label: 'Otros descuentos', money: true },
  { key: 'incomeTax', label: 'Impuesto a la renta', money: true },
  { key: 'totalDeductions', label: 'Total descuentos', money: true },
  { key: 'net', label: 'Neto a recibir', money: true },
  { key: 'iessEmployer', label: 'IESS patronal 12,15 %', money: true },
  { key: 'vacation', label: 'Provisión vacaciones', money: true },
  { key: 'employerCost', label: 'Costo empresa', money: true },
]

/** Descarga el rol de pagos del mes en Excel. */
export async function exportPayroll(org: string, ym: string, lines: PayrollLine[], totals: PayrollTotals) {
  const { default: ExcelJS } = await import('exceljs')
  const wb = new ExcelJS.Workbook()
  wb.creator = 'TALENT ASSESS'
  const ws = wb.addWorksheet('Rol de pagos')
  ws.addRow([`${org} · Rol de pagos de ${periodLabel(ym)}`]).font = { bold: true, size: 14 }
  ws.addRow(['Décimos y fondos de reserva: se suman a los ingresos solo si el empleado los cobra cada mes.']).font = { italic: true, color: { argb: 'FF666666' } }
  ws.addRow([])
  const head = ws.addRow(COLS.map((c) => c.label))
  head.font = { bold: true, color: { argb: 'FFFFFFFF' } }
  head.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF56652A' } }
  for (const l of lines) ws.addRow(COLS.map((c) => l[c.key] as string | number))
  const first = 5
  const last = first + lines.length - 1
  const sum = ws.addRow(COLS.map((c, i) => (i === 0 ? 'TOTAL' : c.money && lines.length ? { formula: `SUM(${ws.getColumn(i + 1).letter}${first}:${ws.getColumn(i + 1).letter}${last})` } : '')))
  sum.font = { bold: true }
  COLS.forEach((c, i) => {
    const col = ws.getColumn(i + 1)
    col.width = i === 0 ? 30 : c.money ? 15 : 12
    if (c.money) col.numFmt = '"$"#,##0.00'
  })
  ws.views = [{ state: 'frozen', ySplit: 4, xSplit: 1 }]

  const r = wb.addWorksheet('Resumen')
  r.columns = [{ width: 40 }, { width: 18 }]
  r.addRows([
    ['Empleados', totals.employees],
    ['Total ingresos', totals.totalIncome],
    ['Total descuentos', totals.totalDeductions],
    ['Neto a pagar', totals.net],
    ['IESS personal', totals.iessPersonal],
    ['IESS patronal', totals.iessEmployer],
    ['Planilla IESS (personal + patronal + fondos no pagados en rol)', totals.iessPayment],
    ['Costo total para la empresa', totals.employerCost],
  ])
  r.getColumn(1).font = { bold: true }
  r.getColumn(2).numFmt = '"$"#,##0.00'

  const buf = await wb.xlsx.writeBuffer()
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }))
  a.download = `rol-de-pagos-${ym}.xlsx`
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 5000)
}
