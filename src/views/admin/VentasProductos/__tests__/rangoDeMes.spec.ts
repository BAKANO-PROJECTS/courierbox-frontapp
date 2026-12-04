import { describe, expect, it } from 'vitest'
import { rangoDeMes } from '../useVentasProductos'

describe('rangoDeMes', () => {
  it('da el primer y el último día del mes, bisiestos incluidos', () => {
    expect(rangoDeMes('2026-12')).toEqual({ desde: '2026-12-01', hasta: '2026-12-31' })
    expect(rangoDeMes('2028-02')).toEqual({ desde: '2028-02-01', hasta: '2028-02-29' })
    expect(rangoDeMes('2026-04')).toEqual({ desde: '2026-04-01', hasta: '2026-04-30' })
  })
})
