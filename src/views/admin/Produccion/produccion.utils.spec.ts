import { describe, expect, it } from 'vitest'
import { rangoDe } from './produccion.utils'

describe('rangoDe', () => {
  const hoy = new Date(2027, 0, 15)
  it('mes anterior cruza el año', () => {
    expect(rangoDe('mesAnterior', hoy)).toEqual({ desde: '2026-12-01', hasta: '2026-12-31' })
  })
  it('este mes', () => {
    expect(rangoDe('mes', hoy)).toEqual({ desde: '2027-01-01', hasta: '2027-01-31' })
  })
  it('año completo y últimos 30 sin rango', () => {
    expect(rangoDe('anio', hoy)).toEqual({ desde: '2027-01-01', hasta: '2027-12-31' })
    expect(rangoDe('ultimos30', hoy)).toBeNull()
  })
})
