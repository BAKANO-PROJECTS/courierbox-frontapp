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

it('calcula sobre el costo de venta y conserva la base de solo courier', () => {
  const g = { valorTotal: 200, costoVenta: 130, valorReserva: 30, valorPagado: 20 }
  expect(saldoPendiente(g)).toBe(80)
  expect(saldoPendiente({ ...g, cobrarValorTotal: true })).toBe(150)
  expect(saldoPendiente({ ...g, tipoServicio: 'logistica' })).toBe(150)
  expect(saldoPendiente({ ...g, costoVenta: 0 })).toBe(150)
})
