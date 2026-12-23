import { effectScope, nextTick } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import type { FacturaEmitida } from '@/services/facturacion.api'
import { useFacturacion } from '../Facturacion/useFacturacion'
import NuevaFacturaModal from '../Facturacion/NuevaFacturaModal.vue'
import FacturacionRecibo from '../Facturacion/FacturacionRecibo.vue'

const mocks = vi.hoisted(() => ({
  detalle: vi.fn(), sincronizarSri: vi.fn(), historial: vi.fn(), facturables: vi.fn(),
  configuracion: vi.fn(), generar: vi.fn(), emitir: vi.fn(), preview: vi.fn(), notify: vi.fn(),
}))
vi.mock('@/services/facturacion.api', async (original) => ({
  ...(await original<typeof import('@/services/facturacion.api')>()), facturacionApi: mocks,
}))
vi.mock('@/services/facturaLibre.api', () => ({ facturaLibreApi: mocks }))
vi.mock('@/stores/toast.store', () => ({ useToastStore: () => ({ showNotification: mocks.notify }) }))

const emitida: FacturaEmitida = {
  facturaId: 'f1', numeroFactura: '001-001-000000001', estadoSri: 'autorizado', autorizacionSri: '001',
  pdfUrl: '', xmlUrl: '', mensajeSri: '', totalGeneral: 12.5, clienteNombre: 'Cliente', estadoCorreo: 'fallido',
}
const tarifas = { fleteLb: 10, arancelLb: 1, iva: 0.15, ivaPorcentaje: 15 }
const cliente = { _id: 'c1', nombreOficial: 'Cliente', codigoCasillero: 'CB01', email: '' }
const seleccion = [{
  _id: 'p1', pesoLb: 1, wr: 'WR001', sh: '', contenido: 'Caja', trackingOriginal: '',
  consigneeNombre: 'Cliente', consigneeLimpio: 'Cliente', estado: 'importado', masterClienteId: cliente,
}]

beforeEach(() => {
  vi.useFakeTimers()
  vi.resetAllMocks()
  mocks.configuracion.mockResolvedValue({ tarifas })
  mocks.facturables.mockResolvedValue({ paquetes: [], tarifas })
  mocks.historial.mockResolvedValue([])
  mocks.generar.mockResolvedValue({ factura: emitida })
  mocks.emitir.mockResolvedValue({ factura: emitida })
})
afterEach(() => vi.useRealTimers())

describe('El comprobante y su seguimiento', () => {
  it('conserva la respuesta aunque el historial y el detalle fallen, y solo consulta por GET con límite', async () => {
    mocks.historial.mockRejectedValue(new Error('Sin historial'))
    mocks.detalle.mockRejectedValue(new Error('Sin conexión'))
    const scope = effectScope()
    const f = scope.run(() => useFacturacion())!
    f.filtroHistorial.value = 'anterior'
    f.filtroSri.value = 'rechazadas'
    f.registrarEmitida(emitida)
    await f.abrirFactura('f1')
    await vi.advanceTimersByTimeAsync(240000)
    expect(f.lastFactura.value).toEqual(emitida)
    expect(f.filtroHistorial.value).toBe('')
    expect(f.filtroSri.value).toBe('todas')
    expect(f.vista.value).toBe('facturadas')
    expect(mocks.detalle).toHaveBeenCalledTimes(6)
    expect(mocks.sincronizarSri).not.toHaveBeenCalled()
    expect(mocks.generar).not.toHaveBeenCalled()
    expect(mocks.emitir).not.toHaveBeenCalled()
    scope.stop()
  })

  it('actualiza enlaces y correo, conserva la autorización y termina las consultas automáticas', async () => {
    const scope = effectScope()
    const f = scope.run(() => useFacturacion())!
    f.registrarEmitida({ ...emitida, estadoCorreo: 'pendiente' })
    mocks.detalle.mockResolvedValue({ ...emitida, estadoCorreo: 'enviado', pdfUrl: '/ride', xmlUrl: '/xml' })
    await nextTick()
    await vi.advanceTimersByTimeAsync(200000)
    expect(mocks.detalle).toHaveBeenCalledTimes(1)
    expect(f.lastFactura.value).toMatchObject({ pdfUrl: '/ride', xmlUrl: '/xml', estadoCorreo: 'enviado' })
    mocks.sincronizarSri.mockResolvedValue({ ...emitida, estadoSri: 'enviado', estadoCorreo: undefined })
    await f.actualizarSriDe('f1')
    expect(f.lastFactura.value).toMatchObject({ estadoSri: 'autorizado', pdfUrl: '/ride', estadoCorreo: 'enviado' })
    scope.stop()
  })

  it('permite recuperar documentos faltantes de una factura autorizada y abrirla para reenviar el correo', async () => {
    const vista = mount(FacturacionRecibo, { props: { factura: emitida, sincronizando: false } })
    expect(vista.text()).toContain('sin emitir otra factura')
    await vista.get('[data-test="actualizar-documentos"]').trigger('click')
    await vista.get('[data-test="detalle-recibo"]').trigger('click')
    expect(vista.emitted('sri')).toHaveLength(1)
    expect(vista.emitted('detalle')).toHaveLength(1)
    await vista.setProps({ factura: { ...emitida, estadoCorreo: 'enviado', pdfUrl: '/ride', xmlUrl: '/xml' } })
    expect(vista.find('[data-test="actualizar-documentos"]').exists()).toBe(false)
    expect(vista.text()).toContain('El proveedor aceptó el correo')
    vista.unmount()
  })

  it.each([true, false])('usa el correo del perfil de facturación y respeta notificar=%s', async (notificar) => {
    mocks.preview.mockResolvedValue({
      cliente: { ...cliente, email: 'perfil@example.invalid', cedulaRuc: '0000000001' },
      perfilId: 'principal', faltantes: [], listo: true, totales: { total: 12.5 },
    })
    const vista = mount(NuevaFacturaModal, {
      props: { tarifas, seleccion, open: false },
      global: { stubs: {
        AppModal: { template: '<div><slot /><slot name="footer" /></div>' },
        AppConfirmModal: { props: ['open'], template: '<button v-if="open" data-test="si" @click="$emit(\'confirm\')">Sí</button>' },
        DatosFacturacionModal: true, TarifasInvoice: true, ClienteNuevoModal: true,
      } },
    })
    await vista.setProps({ open: true })
    await flushPromises()
    const form = vista.get('form#nueva-factura')
    await form.trigger('submit')
    await flushPromises()
    const aviso = vista.get('[data-test="nf-notificar"]')
    expect((aviso.element as HTMLInputElement).checked).toBe(true)
    expect(vista.text()).toContain('perfil@example.invalid')
    if (!notificar) await aviso.setValue(false)
    await form.trigger('submit')
    await vista.get('[data-test="si"]').trigger('click')
    await flushPromises()
    expect(mocks.emitir).toHaveBeenCalledWith(expect.objectContaining({ notificar }))
    expect(vista.emitted('emitida')).toEqual([[emitida]])
    vista.unmount()
  })
})

describe('Seguimiento automático de facturas firmadas', () => {
  const firmada = { ...emitida, estadoSri: 'firmado' as const, autorizacionSri: '' }
  const autorizada = { ...emitida, pdfUrl: '/ride', xmlUrl: '/xml' }

  it('el comprobante, la lista y el detalle comparten una única consulta por factura', async () => {
    const scope = effectScope()
    const f = scope.run(() => useFacturacion())!
    mocks.historial.mockResolvedValue([{ ...firmada, _id: 'f1' }])
    mocks.detalle.mockResolvedValue({ ...firmada, _id: 'f1' })
    mocks.sincronizarSri.mockResolvedValue(autorizada)
    f.registrarEmitida(firmada)
    await f.abrirFactura('f1')
    await vi.advanceTimersByTimeAsync(125000)
    expect(f.lastFactura.value?.estadoSri).toBe('autorizado')
    expect(f.facturaAbierta.value?.pdfUrl).toBe('/ride')
    expect(f.facturas.value[0]?.xmlUrl).toBe('/xml')
    expect(mocks.sincronizarSri).toHaveBeenCalledTimes(1)
    expect(mocks.historial).toHaveBeenCalledTimes(2)
    expect(mocks.emitir).not.toHaveBeenCalled()
    expect(mocks.generar).not.toHaveBeenCalled()
    scope.stop()
  })

  it('actualiza facturas anteriores al mostrar el historial y respeta los filtros', async () => {
    const scope = effectScope()
    const f = scope.run(() => useFacturacion())!
    f.filtroHistorial.value = 'WR123'
    f.filtroSri.value = 'proceso'
    mocks.historial.mockResolvedValue([{ ...firmada, _id: 'vieja' }])
    await f.cargarHistorial()
    await vi.advanceTimersByTimeAsync(20000)
    expect(mocks.historial).toHaveBeenCalledTimes(2)
    f.vista.value = 'facturadas'
    mocks.historial.mockResolvedValue([{ ...autorizada, _id: 'vieja' }])
    await vi.advanceTimersByTimeAsync(65000)
    expect(mocks.historial).toHaveBeenCalledTimes(3)
    expect(mocks.historial).toHaveBeenLastCalledWith('WR123')
    expect(mocks.sincronizarSri).not.toHaveBeenCalled()
    expect(f.facturas.value[0]?.estadoSri).toBe('autorizado')
    expect(f.facturasFiltradas.value).toHaveLength(0)
    expect(f.filtroSri.value).toBe('proceso')
    scope.stop()
  })

  it('pausa en segundo plano, limita las consultas de Contífico y no deja un correo pendiente indefinidamente', async () => {
    const scope = effectScope()
    const f = scope.run(() => useFacturacion())!
    const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)
    try {
      const enviada = { ...firmada, estadoCorreo: 'pendiente' as const, estadoSri: 'enviado' as const }
      mocks.sincronizarSri.mockResolvedValue(enviada)
      mocks.historial.mockResolvedValue([{ ...enviada, _id: 'f1' }])
      f.registrarEmitida(enviada)
      await vi.advanceTimersByTimeAsync(150000)
      expect(mocks.sincronizarSri).not.toHaveBeenCalled()
      expect(mocks.historial).toHaveBeenCalledTimes(2)
      hidden.mockReturnValue(false)
      document.dispatchEvent(new Event('visibilitychange'))
      await vi.advanceTimersByTimeAsync(125000)
      expect(mocks.sincronizarSri).toHaveBeenCalledTimes(5)
      expect(f.lastFactura.value?.estadoCorreo).toBe('sin_confirmar')
      scope.stop()
      await vi.advanceTimersByTimeAsync(65000)
      expect(mocks.historial).toHaveBeenCalledTimes(2)
      expect(mocks.sincronizarSri).toHaveBeenCalledTimes(5)
    } finally {
      hidden.mockRestore()
      scope.stop()
    }
  })

  it('no duplica la consulta durante una revisión manual lenta', async () => {
    const scope = effectScope()
    const f = scope.run(() => useFacturacion())!
    f.registrarEmitida(firmada)
    let completar!: (valor: FacturaEmitida) => void
    mocks.sincronizarSri.mockImplementation(() => new Promise<FacturaEmitida>((resolve) => { completar = resolve }))
    const manual = f.actualizarSriDe('f1')
    await vi.advanceTimersByTimeAsync(10000)
    expect(mocks.sincronizarSri).toHaveBeenCalledTimes(1)
    completar(autorizada)
    await manual
    await vi.advanceTimersByTimeAsync(190000)
    expect(mocks.sincronizarSri).toHaveBeenCalledTimes(1)
    scope.stop()
  })
})
