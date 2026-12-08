import { describe, expect, it } from 'vitest'
import { saldoPendiente } from './saldo'

describe('saldoPendiente', () => {
  it('descuenta la reserva y lo pagado', () => {
    expect(saldoPendiente({ valorTotal: 100, valorReserva: 30, valorPagado: 20 })).toBe(50)
  })

  it('sin abonos, la reserva ya cuenta como pagada', () => {
    expect(saldoPendiente({ valorTotal: 94.65, valorReserva: 40.1 })).toBe(54.55)
  })

  it('nunca es negativo', () => {
    expect(saldoPendiente({ valorTotal: 50, valorReserva: 30, valorPagado: 40 })).toBe(0)
  })
})
