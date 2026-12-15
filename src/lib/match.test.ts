import { expect, it } from 'vitest'
import { checkRequirements } from './match'

it('compara el CV con la vacante', () => {
  const r = checkRequirements(
    { experience_years: 2, education_level: 'Tercer nivel (grado)', skills: ['Excel', 'SAP'] },
    {
      experience: [{ id: '1', position: 'Asistente', company: 'X', start: '2023-01', end: '', current: true, description: 'Uso de Excel' }],
      education: [{ id: '1', level: 'Tecnólogo', title: 'Contabilidad', institution: 'I', status: 'Graduado', year: '' }],
    },
    new Date(2026, 11, 1),
  )
  expect(r).toMatchObject({ experienceOk: true, educationOk: false, skills: { found: ['Excel'], missing: ['SAP'] }, met: 2, total: 4 })
  expect(checkRequirements({ experience_years: 0, education_level: '', skills: [] }, {}).total).toBe(0)
})
