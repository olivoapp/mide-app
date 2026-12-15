import { describe, expect, it } from 'vitest'
import { blankProfile, educationRank, experienceYears, isCedula, matchedSkills, normalizeProfile, splitList, validateStep, type Profile } from './profile'

const exp = (start: string, end: string, current = false) => ({ id: start, position: 'X', company: 'Y', start, end, current, description: '' })

describe('profile', () => {
  it('valida cédulas ecuatorianas', () => {
    expect(isCedula('1710034065')).toBe(true)
    expect(isCedula('1710034066')).toBe(false)
    expect(isCedula('9910034065')).toBe(false)
    expect(isCedula('123')).toBe(false)
  })
  it('cuenta años de experiencia sin duplicar cruces', () => {
    const now = new Date(2026, 11, 15)
    expect(experienceYears({ experience: [exp('2020-01', '2021-12')] }, now)).toBe(2)
    expect(experienceYears({ experience: [exp('2020-01', '2021-12'), exp('2021-01', '2022-12')] }, now)).toBe(3)
    expect(experienceYears({ experience: [exp('2026-01', '', true)] }, now)).toBe(1)
    expect(experienceYears({ experience: [exp('mal', '')] }, now)).toBe(0)
  })
  it('nivel de estudios', () => {
    expect(educationRank({ education: [] })).toBe(-1)
    expect(educationRank({ education: [{ id: '1', level: 'Tercer nivel (grado)', title: 'Ing', institution: 'U', status: 'Graduado', year: '' }] })).toBe(4)
    expect(educationRank({ education: [{ id: '1', level: 'Tercer nivel (grado)', title: 'Ing', institution: 'U', status: 'En curso', year: '' }] })).toBe(3)
  })
  it('encuentra habilidades en todo el CV', () => {
    const p: Profile = { ...blankProfile(), skills: ['Excel avanzado'], courses: [{ id: '1', name: 'Contabilidad NIIF', institution: '', year: '', hours: '' }] }
    expect(matchedSkills(['excel', 'NIIF', 'SAP'], p)).toEqual({ found: ['excel', 'NIIF'], missing: ['SAP'] })
  })
  it('valida pasos', () => {
    const p = { ...blankProfile(), full_name: 'Ana', email: 'x', phone: '12', id_number: '1710034066' }
    expect(validateStep('datos', p)).toHaveLength(5)
    expect(validateStep('experiencia', { ...p, experience: [exp('2022-05', '2021-01')] })).toEqual(['Experiencia 1: la salida es antes del inicio.'])
    expect(validateStep('experiencia', { ...p, experience: [exp('2022-05', '', true)] })).toEqual([])
  })
  it('normaliza y separa listas', () => {
    expect(normalizeProfile({ skills: 'x' as unknown as string[] }).skills).toEqual([])
    expect(splitList('Excel, Word\nExcel; SAP ')).toEqual(['Excel', 'Word', 'SAP'])
  })
})
