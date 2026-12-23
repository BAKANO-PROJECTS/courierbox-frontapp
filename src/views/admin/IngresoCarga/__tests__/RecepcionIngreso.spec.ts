import { flushPromises, RouterLinkStub } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { confirmar, elegirArchivo, mountView, resultado } from './ingresoCargaVista'

const mocks = vi.hoisted(() => ({ post: vi.fn(), push: vi.fn(), notify: vi.fn() }))
vi.mock('vue-router', () => ({ useRouter: () => ({ push: mocks.push }) }))
vi.mock('@/services/httpBase', () => ({ default: class { post = mocks.post } }))
vi.mock('@/stores/toast.store', () => ({
  useToastStore: () => ({ showNotification: mocks.notify }),
}))

const input = '[data-test="recepcion-numero"]'
const guardar = '[data-test="confirmar"]'
const revisar = '[data-test="revisar-recepcion"]'
const enlace = '[data-test="ver-recepcion"]'

describe('Recepción del lote de carga', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.post.mockImplementation(async (url: string) => {
      const aplicado = url.includes('?aplicar=1')
      const filas = resultado().filas.map((f) => ({ ...f, paqueteId: aplicado ? f.wr : undefined }))
      return { data: resultado({ aplicado, filas }) }
    })
  })

  it('envía el número en el manifiesto y la confirmación, muestra el enlace y limpia el siguiente ingreso', async () => {
    const vista = mountView()
    await vista.get(input).setValue('  0012-a  ')
    await elegirArchivo(vista)
    const [ruta, form] = mocks.post.mock.calls[0]!
    expect(ruta).toBe('v1/etl/ingreso-carga')
    expect(form.get('recepcionNumero')).toBe('0012-A')
    await vista.get(guardar).trigger('click')
    expect(vista.get('[data-test="confirm-mensaje"]').text()).toContain('Recepción 0012-A')
    await vista.get('[data-test="confirm-si"]').trigger('click')
    await flushPromises()
    expect(mocks.post.mock.calls[1]![0]).toBe('v1/etl/ingreso-carga?aplicar=1')
    expect(mocks.post.mock.calls[1]![1].get('recepcionNumero')).toBe('0012-A')
    expect(vista.get(enlace).text()).toContain('0012-A')
    expect(vista.getComponent(RouterLinkStub).props('to')).toEqual({
      path: '/admin/recepciones', query: { numero: '0012-A' },
    })
    await vista.get('[data-test="nuevo-ingreso"]').trigger('click')
    expect((vista.get(input).element as HTMLInputElement).value).toBe('')
  })

  it('en bodega conserva la recepción para el lote manual y abre la facturación de bodega', async () => {
    const vista = mountView(true)
    await vista.get(input).setValue('0003')
    await vista.get('[data-test="abrir-manual"]').trigger('click')
    await vista.get('[data-test="m-wr"]').setValue('WR839943')
    await vista.get('[data-test="m-peso"]').setValue('8')
    await vista.get('[data-test="m-cliente"]').setValue('CLIENTE DE PRUEBA')
    await vista.get('[data-test="m-ver"]').trigger('click')
    await flushPromises()
    await confirmar(vista)
    expect(mocks.post.mock.calls.map(([ruta, body]) => [ruta, body.recepcionNumero])).toEqual([
      ['v1/etl/ingreso-carga/manual', '0003'],
      ['v1/etl/ingreso-carga/manual?aplicar=1', '0003'],
    ])
    expect(vista.find(enlace).exists()).toBe(false)
    expect(vista.text()).toContain('Recepción 0003')
    await vista.get('[data-test="facturar-WR874096"]').trigger('click')
    expect(mocks.push).toHaveBeenCalledWith({ path: '/bodega/facturacion', query: { q: 'CBX111111', sel: 'WR874096' } })
  })

  it('impide ingresar cajas manuales agregadas después de la última revisión', async () => {
    const vista = mountView()
    await vista.get(input).setValue('0004')
    for (const wr of ['WR839943', 'WR839944']) {
      await vista.get('[data-test="abrir-manual"]').trigger('click')
      await vista.get('[data-test="m-wr"]').setValue(wr)
      await vista.get('[data-test="m-peso"]').setValue('8')
      await vista.get('[data-test="m-cliente"]').setValue('CLIENTE DE PRUEBA')
      await vista.get('[data-test="m-agregar"]').trigger('submit')
      if (wr === 'WR839943') await vista.get('[data-test="m-ver"]').trigger('click')
      else await vista.get('[aria-label="Cerrar"]').trigger('click')
      await flushPromises()
    }
    expect(vista.find(guardar).exists()).toBe(false)
    await vista.get('[data-test="revisar-lote"]').trigger('click')
    await flushPromises()
    expect(mocks.post.mock.calls[1]![1].filas).toHaveLength(2)
    expect(vista.get(guardar).attributes('disabled')).toBeUndefined()
  })

  it('revisa cambios del número antes de aplicar, sin perder vinculaciones', async () => {
    const vista = mountView()
    await elegirArchivo(vista)
    expect(mocks.post.mock.calls[0]![1].has('recepcionNumero')).toBe(false)
    await vista.get('[data-test="vincular-WR839943"]').trigger('click')
    await vista.get('[data-test="emitir-vincular"]').trigger('click')
    await vista.get(input).setValue('R'.repeat(61))
    expect(vista.get(input).attributes('aria-invalid')).toBe('true')
    expect(vista.get(guardar).attributes('disabled')).toBeDefined()
    await vista.get(input).setValue('R0004')
    expect(vista.get(guardar).attributes('disabled')).toBeDefined()
    await vista.get(revisar).trigger('click')
    await flushPromises()
    const form = mocks.post.mock.calls[1]![1]
    expect(form.get('recepcionNumero')).toBe('R0004')
    expect(JSON.parse(form.get('decisiones'))).toEqual({ WR839943: { masterClienteId: 'm1' } })
    expect(vista.get(guardar).attributes('disabled')).toBeUndefined()
  })

  it('impide confirmar cuando todas las cajas pertenecen a otra recepción', async () => {
    const vista = mountView()
    const conflicto = 'Ya pertenece a la recepción 42'
    const filas = resultado().filas.map((f) => ({ ...f, accion: 'omitido' as const, paquete: undefined, detalle: conflicto }))
    mocks.post.mockResolvedValueOnce({ data: resultado({ filas, errores: [conflicto] }) })
    await vista.get(input).setValue('43')
    await elegirArchivo(vista)
    expect(vista.get(guardar).attributes('disabled')).toBeDefined()
    expect(vista.get('[data-test="errores"]').text()).toContain(conflicto)
  })
})
