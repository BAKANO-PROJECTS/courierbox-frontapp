import { describe, expect, it } from 'vitest'
import type { Warehouse } from '@/services/paquetes.api'
import { destinatarioDe, piezasDe, sePuedeAnular, sePuedeFacturar, shipperDe, volumenDe } from '../warehouseFila'

const base = { estado: 'validado', facturaId: null, masterClienteId: { _id: 'c1', nombreOficial: 'ANA' }, consigneeLimpio: 'ana', origen: 'MIAMI' } as unknown as Warehouse
const pieza = (cantidad: number, volumen: number) => ({ cantidad, volumen }) as NonNullable<Warehouse['piezas']>[number]

describe('fila del listado de warehouses', () => {
  it('piezas y volumen salen de la tabla de piezas; importadas cuentan una y sin volumen', () => {
    expect(piezasDe(base)).toBe(1)
    expect(volumenDe(base)).toBeNull()
    const w = { ...base, piezas: [pieza(2, 1.234), pieza(1, 0.5)] } as Warehouse
    expect(piezasDe(w)).toBe(3)
    expect(volumenDe(w)).toBe(1.73)
  })

  it('shipper y destinatario con sus respaldos', () => {
    expect(shipperDe(base)).toBe('MIAMI')
    expect(shipperDe({ ...base, shipperId: { _id: 's', nombreOficial: 'AMAZON', codigoCasillero: '' } } as Warehouse)).toBe('AMAZON')
    expect(destinatarioDe(base)).toBe('ANA')
  })

  it('anular y facturar según factura y estado', () => {
    expect(sePuedeAnular(base)).toBe(true)
    expect(sePuedeFacturar(base)).toBe(true)
    const facturado = { ...base, estado: 'facturado', facturaId: { estado: 'emitida' } } as Warehouse
    expect(sePuedeAnular(facturado)).toBe(false)
    expect(sePuedeFacturar(facturado)).toBe(false)
    expect(sePuedeAnular({ ...base, estado: 'anulado' } as Warehouse)).toBe(false)
    expect(sePuedeFacturar({ ...base, masterClienteId: null } as Warehouse)).toBe(false)
  })
})
