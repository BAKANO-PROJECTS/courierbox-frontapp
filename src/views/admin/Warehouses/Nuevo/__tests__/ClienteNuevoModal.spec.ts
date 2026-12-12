import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import ClienteNuevoModal from '../ClienteNuevoModal.vue'

const api = vi.hoisted(() => ({ buscarClientes: vi.fn(), crearCliente: vi.fn() }))
vi.mock('@/services/warehouse.api', () => ({ warehouseApi: api }))
const ficha = { _id: '1', nombreOficial: 'ANA PEREZ', codigoCasillero: 'CBX123', cedulaRuc: '1234567890' }

function abrir(nombreInicial = '') {
  return mount(ClienteNuevoModal, {
    props: { show: true, nombreInicial },
    global: { stubs: {
      AppModal: { template: '<div><slot /><slot name="footer" /></div>' },
      AppButton: { template: '<button><slot /></button>' },
    } },
  })
}

describe('Crear cliente', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    api.buscarClientes.mockReset().mockResolvedValue([ficha])
    api.crearCliente.mockReset().mockResolvedValue(ficha)
  })
  afterEach(() => { vi.useRealTimers() })

  it('distingue otro nombre y conserva datos al corregir el documento', async () => {
    const w = abrir('Otro')
    await w.get('input[name=documento]').setValue(ficha.cedulaRuc)
    await vi.advanceTimersByTimeAsync(400)
    expect(w.text()).toContain('El nombre no coincide')
    expect(w.text()).not.toContain('Usar cliente existente')
    await w.get('form').trigger('submit')
    expect(api.crearCliente).not.toHaveBeenCalled()
    await w.get('input[name=documento]').setValue('123456789')
    await vi.advanceTimersByTimeAsync(400)
    expect(w.text()).not.toContain(ficha.codigoCasillero)
    expect(w.get<HTMLInputElement>('input[name=nombre]').element.value).toBe('Otro')
  })

  it('permite elegir explícitamente la ficha correcta sin crear otra', async () => {
    const w = abrir(ficha.cedulaRuc)
    await vi.advanceTimersByTimeAsync(400)
    expect(w.emitted('creado')).toBeUndefined()
    await w.get('.aviso button:last-child').trigger('click')
    expect(w.emitted('creado')).toEqual([[ficha]])
    expect(api.crearCliente).not.toHaveBeenCalled()
  })

  it('descarta búsquedas anteriores aunque respondan tarde', async () => {
    let resolver!: (lista: typeof ficha[]) => void
    api.buscarClientes.mockReturnValueOnce(new Promise(resolve => { resolver = resolve }))
    const w = abrir(ficha.cedulaRuc)
    await vi.advanceTimersByTimeAsync(400)
    expect(w.text()).toContain('Buscando')
    await w.get('input[name=documento]').setValue('54321')
    resolver([ficha])
    await flushPromises()
    expect(w.text()).not.toContain(ficha.codigoCasillero)
  })

  it('indica campos vacíos y crea una sola vez al corregirlos', async () => {
    const w = abrir()
    await w.get('form').trigger('submit')
    expect(w.findAll('[aria-invalid=true]')).toHaveLength(3)
    await w.get('input[name=nombre]').setValue('Ana')
    await w.get('input[name=documento]').setValue('9876543210')
    await w.get('textarea').setValue('Calle 10')
    await Promise.all([w.get('form').trigger('submit'), w.get('form').trigger('submit')])
    await flushPromises()
    expect(api.crearCliente).toHaveBeenCalledTimes(1)
    expect(w.emitted('close')).toHaveLength(1)
  })

  it('muestra el conflicto del servidor junto al documento si falla la consulta', async () => {
    api.crearCliente.mockRejectedValueOnce({ status: 409, message: 'Documento ya registrado' })
    api.buscarClientes.mockRejectedValue(new Error('Sin conexión'))
    const w = abrir('Otro')
    await w.get('input[name=documento]').setValue(ficha.cedulaRuc)
    await w.get('textarea').setValue('Calle 10')
    await w.get('form').trigger('submit')
    await flushPromises()
    expect(w.get('.aviso').text()).toContain('Corregir documento')
    expect(w.emitted('close')).toBeUndefined()
  })
})
