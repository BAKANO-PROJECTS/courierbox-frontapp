import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { nextTick } from 'vue'
import type { PagoFactura } from '@/services/pagos_factura.api'
import { construirQuery, filtrosVacios, hayFiltros, revisarReparto, totalSeleccion } from '../pagos.utils'

const m = vi.hoisted(() => ({ listar: vi.fn(), verificarVarios: vi.fn(), toast: vi.fn() }))
vi.mock('@/services/pagos_factura.api', () => ({ pagosFacturaApi: { listar: m.listar, verificarVarios: m.verificarVarios } }))
vi.mock('@/services/cuentas_bancarias.api', () => ({ cuentasBancariasAPI: { list: vi.fn().mockResolvedValue([]) } }))
vi.mock('@/services/admin.api', () => ({ adminApi: { getUsers: vi.fn().mockResolvedValue({ users: [] }) } }))
vi.mock('@/stores/toast.store', () => ({ useToastStore: () => ({ showNotification: m.toast }) }))

import { usePagos } from '../usePagos'

const pago = (id: string, monto: number) => ({ _id: id, numero: `PAGO-${id}`, monto }) as PagoFactura

describe('pagos.utils', () => {
  it('construirQuery manda sólo los filtros con valor e ignora búsquedas de una letra', () => {
    const f = { ...filtrosVacios(), q: 'a', tipo: 'efectivo', desde: '2026-12-01' }
    const params = new URLSearchParams(construirQuery('verificado', f, 2))
    expect(Object.fromEntries(params)).toEqual({ estado: 'verificado', page: '2', limit: '50', tipo: 'efectivo', desde: '2026-12-01' })
    expect(new URLSearchParams(construirQuery('por_verificar', { ...filtrosVacios(), q: ' PAGO-01 ' })).get('q')).toBe('PAGO-01')
  })

  it('hayFiltros sólo es verdadero con algún valor', () => {
    expect(hayFiltros(filtrosVacios())).toBe(false)
    expect(hayFiltros({ ...filtrosVacios(), agenteId: 'u1' })).toBe(true)
  })

  it('totalSeleccion suma sólo los elegidos, en centavos', () => {
    expect(totalSeleccion([pago('1', 0.1), pago('2', 0.2), pago('3', 5)], ['1', '2'])).toEqual({ count: 2, monto: 0.3 })
  })

  it('revisarReparto suma los montos y rechaza uno mayor al pendiente', () => {
    const facturas = [{ _id: 'a', numeroFactura: '001', saldo: 50 }, { _id: 'b', numeroFactura: '002', saldo: 20 }]
    expect(revisarReparto(facturas, { a: 50, b: 10 })).toEqual({ total: 60, error: '' })
    expect(revisarReparto(facturas, { a: 50.01 }).error).toMatch(/supera el pendiente/)
    expect(revisarReparto(facturas, {}).error).toMatch(/al menos una factura/)
  })
})

describe('usePagos', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.clearAllMocks()
    m.listar.mockResolvedValue({ pagos: [pago('1', 40), pago('2', 60)], page: 1, limit: 50, totales: { count: 2, monto: 100 } })
  })
  afterEach(() => vi.useRealTimers())

  it('carga los totales del servidor y la selección total', async () => {
    const p = usePagos()
    await p.cargar()
    expect(p.totales.value).toEqual({ count: 2, monto: 100 })
    p.alternarTodos()
    expect(p.todos.value).toBe(true)
    expect(p.seleccionados.value).toEqual({ count: 2, monto: 100 })
    p.alternar('1')
    expect(p.seleccionados.value).toEqual({ count: 1, monto: 60 })
  })

  it('espera a que se deje de escribir y vuelve a la página 1 al filtrar', async () => {
    const p = usePagos()
    p.page.value = 3
    await flushPromises()
    m.listar.mockClear()
    p.filtros.q = 'gar'
    p.filtros.q = 'garcia'
    await nextTick()
    vi.advanceTimersByTime(300)
    await flushPromises()
    expect(m.listar).toHaveBeenCalledTimes(1)
    const params = new URLSearchParams(m.listar.mock.calls[0]![0])
    expect(params.get('q')).toBe('garcia')
    expect(params.get('page')).toBe('1')
  })

  it('cambiar de pestaña limpia la selección y pide el nuevo estado', async () => {
    const p = usePagos()
    await p.cargar()
    p.alternar('1')
    p.estado.value = 'anulado'
    await flushPromises()
    expect(p.seleccion.value).toEqual([])
    expect(new URLSearchParams(m.listar.mock.calls.at(-1)![0]).get('estado')).toBe('anulado')
  })
})
