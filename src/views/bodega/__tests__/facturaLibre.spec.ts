import { flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { LineaLibre } from '@/services/facturaLibre.api'

const mocks = vi.hoisted(() => ({ facturables: vi.fn(), preview: vi.fn(), emitir: vi.fn() }))
vi.mock('@/services/facturacion.api', () => ({ facturacionApi: { facturables: mocks.facturables } }))
vi.mock('@/services/facturaLibre.api', () => ({ facturaLibreApi: {
  preview: mocks.preview, emitir: mocks.emitir,
  asesores: vi.fn().mockResolvedValue([{ _id: 'a1', name: 'Ronny' }, { _id: 'a2', name: 'Fernando' }]),
  asesorCliente: vi.fn().mockResolvedValue('a1'),
} }))

import { calcularTotalesLibre, estaVencida, lineasDeFactura } from '../Facturacion/facturaLibre.calculo'
import { telefonoWhatsapp } from '../Facturacion/facturacion.ui'
import { useFacturaLibre } from '../Facturacion/useFacturaLibre'

const servicio: LineaLibre = { tipo: 'servicio', descripcion: 'Embalaje', cantidad: 2, precioUnitario: 5, gravaIva: true }
const item: LineaLibre = { tipo: 'item', descripcion: 'Trámite', cantidad: 1, precioUnitario: 12.5, gravaIva: false }
const seguro: LineaLibre = { tipo: 'seguro', descripcion: 'Seguro', cantidad: 1, precioUnitario: 4, gravaIva: true }
const base = { fleteLb: 3, arancelLb: 0.5 }

describe('calcularTotalesLibre (mismo resultado que el servidor)', () => {
  it('cajas + servicio + ítem sin IVA + seguro con 10 % de descuento', () => {
    const lineas = lineasDeFactura([{ pesoLb: 4 }, { pesoLb: 2 }], base, [servicio, item, seguro], 15)
    expect(calcularTotalesLibre(lineas, 10)).toEqual({ subtotal: 47.5, descuento: 4.75, baseIva: 28.8, baseCero: 13.95, iva: 4.32, total: 47.07 })
  })

  it('sólo servicios con descuento: 21.60, como el payload de Contifico', () => {
    expect(calcularTotalesLibre(lineasDeFactura([], base, [servicio, item], 15), 10)).toEqual({
      subtotal: 22.5, descuento: 2.25, baseIva: 9, baseCero: 11.25, iva: 1.35, total: 21.6,
    })
  })

  it('cajas de aliados con precio propio se agrupan por precio, como las líneas de Contifico', () => {
    const lineas = lineasDeFactura([{ pesoLb: 10 }, { pesoLb: 5, tarifa: { fleteLb: 5, arancelLb: 1 } }], { fleteLb: 6.5, arancelLb: 1.99 }, [], 15)
    expect(lineas).toEqual([
      { cantidad: 10, precio: 6.5, porcentajeIva: 15 },
      { cantidad: 5, precio: 5, porcentajeIva: 15 },
      { cantidad: 10, precio: 1.99, porcentajeIva: 0 },
      { cantidad: 5, precio: 1, porcentajeIva: 0 },
    ])
    // flete 65 + 25 = 90 → IVA 9.75 + 3.75; arancel 19.90 + 5
    expect(calcularTotalesLibre(lineas, 0)).toMatchObject({ subtotal: 114.9, iva: 13.5, total: 128.4, descuento: 0 })
  })

  it('subtotal − descuento = bases, al centavo, con montos raros', () => {
    const t = calcularTotalesLibre(lineasDeFactura([{ pesoLb: 3.37 }], { fleteLb: 6.5, arancelLb: 1.99 }, [{ ...servicio, cantidad: 3, precioUnitario: 7.33 }, { ...item, cantidad: 1.5, precioUnitario: 2.99 }], 15), 7.5)
    expect(Number((t.subtotal - t.descuento).toFixed(2))).toBe(Number((t.baseIva + t.baseCero).toFixed(2)))
    expect(t.total).toBe(Number((t.baseIva + t.baseCero + t.iva).toFixed(2)))
  })
})

describe('vencimiento y WhatsApp', () => {
  it('vencida = sin pagar después del vencimiento; las viejas sin vencimiento no', () => {
    const hoy = '2026-12-08'
    expect(estaVencida({ estado: 'pendiente', createdAt: '2026-12-07T15:00:00Z' }, hoy)).toBe(false)
    expect(estaVencida({ estado: 'pendiente', createdAt: '2026-12-07T15:00:00Z', fechaVencimiento: '2026-12-08T00:00:00.000Z' }, hoy)).toBe(false)
    expect(estaVencida({ estado: 'pagada', createdAt: '2026-11-01T15:00:00Z' }, hoy)).toBe(false)
    expect(estaVencida({ estado: 'verificando', createdAt: '2026-11-01T15:00:00Z', fechaVencimiento: '2026-12-01T00:00:00.000Z' }, hoy)).toBe(true)
  })

  it('celular ecuatoriano a formato wa.me', () => {
    expect(telefonoWhatsapp('099 525 4965')).toBe('593995254965')
    expect(telefonoWhatsapp('+593 99 525 4965')).toBe('593995254965')
    expect(telefonoWhatsapp('13478248937')).toBe('13478248937')
    expect(telefonoWhatsapp('')).toBe('')
  })
})

describe('useFacturaLibre', () => {
  const cliente = { _id: 'c1', nombreOficial: 'Diego', codigoCasillero: 'CB1' }
  beforeEach(() => {
    vi.setSystemTime(new Date('2026-12-30T18:00:00Z'))
    vi.clearAllMocks()
    mocks.facturables.mockResolvedValue({
      paquetes: [
        { _id: 'p1', pesoLb: 4, masterClienteId: { _id: 'c1' } },
        { _id: 'p2', pesoLb: 2, masterClienteId: { _id: 'c1' } },
        { _id: 'otro', pesoLb: 9, masterClienteId: { _id: 'c2' } },
      ],
    })
  })

  afterEach(() => vi.useRealTimers())

  it('exige asesor explícito y servicio por caja, con unidades para celulares y arancel por peso', async () => {
    vi.setSystemTime(new Date('2027-01-01T05:00:00Z'))
    const n = useFacturaLibre(() => ({ ...base, iva: 0.15, ivaPorcentaje: 15 }))
    n.cliente.value = cliente
    await flushPromises()
    n.toggleCaja('p1')
    n.toggleCaja('p2')
    const [p1, p2] = n.cajas.value
    n.ajustes.cambiarServicio(p1!, { servicio: 'sin_apuro' })
    expect(n.bloqueo.value).toContain('tipo de servicio')
    n.ajustes.cambiarServicio(p2!, { servicio: 'prioritario' })
    expect(n.bloqueo.value).toContain('mercadería')
    n.ajustes.cambiarServicio(p2!, { mercaderia: 'celulares' })
    n.ajustes.editar(p2!, 'fleteLb', '95')
    n.ajustes.editar(p2!, 'cantidad', '2')
    expect(n.asesor.asignado.value).toBe('a1')
    expect(n.bloqueo.value).toContain('asesor de la venta')
    n.asesor.asesorId.value = 'a2'
    expect(n.bloqueo.value).toBe('')
    expect(n.entrada()).toMatchObject({
      asesorId: 'a2',
      cargos: [
        { paqueteId: 'p1', servicio: 'sin_apuro', pesoLb: 4 },
        { paqueteId: 'p2', servicio: 'prioritario', mercaderia: 'celulares', cantidad: 2, pesoLb: 2 },
      ],
    })
    expect(n.totales.value).toMatchObject({ baseIva: 202, baseCero: 3, total: 235.3 })
  })

  it('totales en vivo con cajas, líneas escritas con coma, seguro y descuento', async () => {
    const n = useFacturaLibre(() => ({ ...base, iva: 0.15, ivaPorcentaje: 15 }))
    expect(n.bloqueo.value).toBe('Elige el cliente.')
    n.cliente.value = cliente
    await flushPromises()
    expect(n.cajas.value.map((p) => p._id)).toEqual(['p1', 'p2'])
    n.toggleCaja('p1')
    n.toggleCaja('p2')
    n.agregarLinea('servicio')
    n.agregarLinea('item')
    expect(n.bloqueo.value).toMatch(/Completa/)
    Object.assign(n.lineas.value[0]!, { descripcion: 'Embalaje', cantidad: '2', precioUnitario: '5' })
    Object.assign(n.lineas.value[1]!, { descripcion: 'Trámite', cantidad: '1', precioUnitario: '12,50', gravaIva: false })
    n.seguro.monto = '4'
    n.descuento.value = '10'
    expect(n.bloqueo.value).toBe('')
    expect(n.totales.value.total).toBe(47.07)
  })

  it('un descuento de 100 % o más bloquea', async () => {
    const n = useFacturaLibre(() => ({ ...base, iva: 0.15, ivaPorcentaje: 15 }))
    n.cliente.value = cliente
    await flushPromises()
    n.toggleCaja('p1')
    n.descuento.value = '100'
    expect(n.bloqueo.value).toMatch(/descuento/)
  })
})

it('aplica arancel por libra sin cobrarlo si no hay peso y permite editarlo', () => {
  const n = useFacturaLibre(() => ({ ...base, arancelLb: 2.5, iva: 0.15, ivaPorcentaje: 15 }))
  const [courier, arancel] = n.habitualesVisibles.value
  expect(n.libres.value).toEqual([])
  expect(arancel!.precioUnitario).toBe('2.50')
  Object.assign(courier!, { cantidad: '4', precioUnitario: '5' })
  expect(n.totales.value.baseCero).toBe(10)
  arancel!.precioUnitario = '2,75'
  expect(n.totales.value.baseCero).toBe(11)
  arancel!.cantidad = '2'
  expect(n.totales.value.baseCero).toBe(5.5)
  arancel!.activo = false
  expect(n.totales.value.baseCero).toBe(0)
})
