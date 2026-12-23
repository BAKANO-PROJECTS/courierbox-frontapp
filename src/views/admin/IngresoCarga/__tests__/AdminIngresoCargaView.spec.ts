import { flushPromises } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { confirmar, elegirArchivo, mountView, resultado } from './ingresoCargaVista'

const mocks = vi.hoisted(() => ({
  previsualizar: vi.fn(),
  aplicar: vi.fn(),
  previsualizarManual: vi.fn(),
  aplicarManual: vi.fn(),
  notify: vi.fn(),
  push: vi.fn(),
}))

vi.mock('vue-router', () => ({ useRouter: () => ({ push: mocks.push }) }))

vi.mock('@/services/ingreso_carga.api', () => ({
  ingresoCargaApi: { previsualizar: mocks.previsualizar, aplicar: mocks.aplicar, previsualizarManual: mocks.previsualizarManual, aplicarManual: mocks.aplicarManual },
}))

vi.mock('@/stores/toast.store', () => ({
  useToastStore: () => ({ showNotification: mocks.notify }),
}))

describe('AdminIngresoCargaView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.previsualizar.mockResolvedValue(resultado())
    mocks.aplicar.mockResolvedValue(resultado({ aplicado: true }))
  })

  it('elegir el archivo previsualiza sola, sin escribir nada', async () => {
    const wrapper = mountView()
    const file = await elegirArchivo(wrapper)

    expect(mocks.previsualizar).toHaveBeenCalledWith(file, {}, undefined)
    expect(mocks.aplicar).not.toHaveBeenCalled()
    expect(wrapper.text()).toContain('Clientes a crear')
    expect(wrapper.get('[data-test="accion-creado"]').text()).toBe('Se creará')
    expect(wrapper.get('[data-test="accion-existente"]').text()).toBe('Cliente existente')
    expect(wrapper.get('[data-test="accion-aproximado"]').text()).toBe('Parecido 91%')
    expect(wrapper.text()).toContain('con Yamila Plúa Cedeño')
  })

  it('confirmar pide confirmación antes de escribir, con el resumen de lo que va a pasar', async () => {
    const wrapper = mountView()
    expect(wrapper.find('[data-test="confirmar"]').exists()).toBe(false)
    await elegirArchivo(wrapper)

    await wrapper.get('[data-test="confirmar"]').trigger('click')

    expect(mocks.aplicar).not.toHaveBeenCalled()
    expect(wrapper.get('[data-test="confirm-mensaje"]').text()).toContain('Se registran 3 cajas, se crean 1 clientes nuevos')

    await wrapper.get('[data-test="confirm-no"]').trigger('click')
    expect(wrapper.find('[data-test="confirm-modal"]').exists()).toBe(false)
    expect(mocks.aplicar).not.toHaveBeenCalled()
  })

  it('al confirmar aplica el mismo archivo y muestra el resultado', async () => {
    const wrapper = mountView()
    const file = await elegirArchivo(wrapper)

    await confirmar(wrapper)

    expect(mocks.aplicar).toHaveBeenCalledWith(file, {}, undefined)
    expect(wrapper.get('[data-test="banner-aplicado"]').text()).toContain('3 cajas registradas y 1 clientes nuevos')
    expect(wrapper.find('[data-test="confirmar"]').exists()).toBe(false)
    expect(wrapper.get('[data-test="accion-creado"]').text()).toBe('Cliente creado')
    expect(mocks.notify).toHaveBeenCalledWith(expect.stringContaining('Carga ingresada'), 'success')
  })

  /**
   * El pedido del cliente: cuando no cuadra pero hay un parecido, poder
   * vincularlo a mano desde la pantalla. La decisión se ve al instante y viaja
   * con el archivo al confirmar.
   */
  it('vincular a mano cambia la fila y los contadores al instante, y viaja al confirmar', async () => {
    const wrapper = mountView()
    const file = await elegirArchivo(wrapper)
    expect(wrapper.get('[data-test="stat-crear"]').text()).toBe('1')
    expect(wrapper.get('[data-test="stat-vinculados"]').text()).toBe('0')

    await wrapper.get('[data-test="vincular-WR839943"]').trigger('click')
    expect(wrapper.get('[data-test="vincular-nombre"]').text()).toBe('MARIA ELIZABETH GILER')

    await wrapper.get('[data-test="emitir-vincular"]').trigger('click')
    await flushPromises()

    expect(wrapper.find('[data-test="vincular-modal"]').exists()).toBe(false)
    const fila = wrapper.get('[data-test="fila-WR839943"]')
    expect(fila.get('[data-test="accion-vinculado"]').text()).toBe('Vinculado a mano')
    expect(fila.text()).toContain('MARIA ELIZABETH GILER TORRES')
    expect(fila.text()).toContain('CBX444444')
    expect(fila.classes()).toContain('is-recien')
    expect(fila.get('[data-test="vincular-WR839943"]').text()).toContain('Cambiar')
    expect(wrapper.get('[data-test="stat-crear"]').text()).toBe('0')
    expect(wrapper.get('[data-test="stat-vinculados"]').text()).toBe('1')

    await confirmar(wrapper)
    expect(mocks.aplicar).toHaveBeenCalledWith(file, { WR839943: { masterClienteId: 'm1' } }, undefined)
  })

  it('insistir en crear nuevo sobre un parecido también viaja como decisión', async () => {
    const wrapper = mountView()
    const file = await elegirArchivo(wrapper)

    await wrapper.get('[data-test="vincular-WR874259"]').trigger('click')
    await wrapper.get('[data-test="emitir-crear"]').trigger('click')
    await flushPromises()

    const fila = wrapper.get('[data-test="fila-WR874259"]')
    expect(fila.get('[data-test="accion-creado"]').text()).toBe('Se creará')
    expect(wrapper.get('[data-test="stat-crear"]').text()).toBe('2')

    await confirmar(wrapper)
    expect(mocks.aplicar).toHaveBeenCalledWith(file, { WR874259: { crearNuevo: true } }, undefined)
  })

  it('las filas ya resueltas no ofrecen vincular, y ninguna lo ofrece después de aplicar', async () => {
    const wrapper = mountView()
    await elegirArchivo(wrapper)
    expect(wrapper.find('[data-test="vincular-WR874096"]').exists()).toBe(false)

    await confirmar(wrapper)
    expect(wrapper.find('[data-test="vincular-WR839943"]').exists()).toBe(false)
  })

  it('avisa cuando hay cajas sin cliente y las manda a Homologación', async () => {
    mocks.previsualizar.mockResolvedValue(resultado({ sinCliente: 1, filas: [...resultado().filas, { fila: 9, wr: 'WR900', mg: 'MG002516', fechaIngreso: null, cliente: '', clienteNombreOficial: '', casillero: '', agencia: '', contenido: '', pesoLb: 0, tracking: '', accion: 'sin_cliente', paquete: 'nuevo' }] }))
    mocks.aplicar.mockImplementation(async () => ({ ...(await mocks.previsualizar()), aplicado: true }))
    const wrapper = mountView()
    await elegirArchivo(wrapper)
    await confirmar(wrapper)

    const banner = wrapper.get('[data-test="banner-aplicado"]')
    expect(banner.text()).toContain('1 cajas venían sin nombre de cliente')
    expect(banner.text()).toContain('Homologación')
  })

  it('un archivo equivocado muestra el motivo del backend junto al campo', async () => {
    mocks.previsualizar.mockRejectedValue({ status: 400, message: 'No encontré las columnas "BOX ID" y "CLIENTE"' })
    const wrapper = mountView()
    await elegirArchivo(wrapper)

    expect(wrapper.get('[data-test="error-archivo"]').text()).toContain('BOX ID')
    expect(wrapper.find('[data-test="confirmar"]').exists()).toBe(false)
  })

  /** Lo que pidió el cliente al ver "Actualizado": que un archivo ya cargado se note antes de confirmar. */
  it('marca las cajas que ya existían como "Ya registrada" y avisa arriba, sin duplicar', async () => {
    const filas = resultado().filas.map((f, i) => (i < 2 ? { ...f, paquete: 'actualizado' as const } : f))
    mocks.previsualizar.mockResolvedValue(resultado({ filas, paquetesNuevos: 1, paquetesActualizados: 2 }))
    const wrapper = mountView()
    await elegirArchivo(wrapper)

    expect(wrapper.get('[data-test="aviso-duplicados"]').text()).toContain('2 de 3 cajas ya estaban registradas')
    expect(wrapper.get('[data-test="aviso-duplicados"]').text()).toContain('no se duplican')
    expect(wrapper.get('[data-test="caja-existente-WR839943"]').text()).toBe('Ya registrada')
    expect(wrapper.get('[data-test="fila-WR839943"]').classes()).toContain('is-duplicada')

    await wrapper.get('[data-test="confirmar"]').trigger('click')
    expect(wrapper.get('[data-test="confirm-mensaje"]').text()).toContain('se actualizan 2 que ya existían (no se duplican)')
  })

  it('tras ingresar, "Facturar" lleva a Facturación con el cliente buscado y la caja marcada', async () => {
    mocks.aplicar.mockResolvedValue(resultado({ aplicado: true, filas: resultado().filas.map((f) => (f.wr === 'WR874096' ? { ...f, casillero: 'CBX111111' } : f)) }))
    const wrapper = mountView()
    await elegirArchivo(wrapper)
    expect(wrapper.find('[data-test="facturar-WR874096"]').exists()).toBe(false)

    await confirmar(wrapper)
    await wrapper.get('[data-test="facturar-WR874096"]').trigger('click')

    expect(mocks.push).toHaveBeenCalledWith({ path: '/admin/facturacion', query: { q: 'CBX111111', sel: 'WR874096' } })

    await wrapper.get('[data-test="ir-facturacion"]').trigger('click')
    expect(mocks.push).toHaveBeenLastCalledWith({ path: '/admin/facturacion' })
  })

  /** El pedido: ingresar cajas una a una, con el formato del manifiesto, y que caigan en la misma vista. */
  it('ingresar cajas a mano exige el formato, las manda a la misma previsualización y se confirman igual', async () => {
    mocks.previsualizarManual.mockResolvedValue(resultado({ totalFilas: 1, filas: [resultado().filas[0]!] }))
    mocks.aplicarManual.mockResolvedValue(resultado({ aplicado: true, totalFilas: 1, filas: [resultado().filas[0]!] }))
    const wrapper = mountView()

    await wrapper.get('[data-test="abrir-manual"]').trigger('click')
    const m = wrapper.get('[data-test="caja-manual-modal"]')
    await m.get('[data-test="m-wr"]').setValue('839943')
    await m.get('[data-test="m-peso"]').setValue('0')
    await m.get('[data-test="m-agregar"]').trigger('submit')
    expect(m.text()).toContain('Debe ser WR seguido de números')
    expect(m.text()).toContain('mayor que 0')
    expect(wrapper.find('[data-test="m-cola"]').exists()).toBe(false)

    await m.get('[data-test="m-wr"]').setValue('wr 839943')
    await m.get('[data-test="m-mg"]').setValue('MG002516')
    await m.get('[data-test="m-peso"]').setValue('8')
    await m.get('[data-test="m-cliente"]').setValue('MARIA ELIZABETH GILER')
    await m.get('[data-test="m-contenido"]').setValue('5 suplementos')
    await m.get('[data-test="m-agregar"]').trigger('submit')
    expect(wrapper.get('[data-test="m-cola"]').text()).toContain('WR839943')

    await wrapper.get('[data-test="m-ver"]').trigger('click')
    await flushPromises()

    expect(mocks.previsualizarManual).toHaveBeenCalledWith([expect.objectContaining({ wr: 'WR839943', mg: 'MG002516', cliente: 'MARIA ELIZABETH GILER', peso: 8 })], {}, undefined)
    expect(wrapper.get('[data-test="manual-resumen"]').text()).toContain('1 caja(s) ingresadas a mano')
    expect(wrapper.get('[data-test="accion-creado"]').text()).toBe('Se creará')

    await confirmar(wrapper)
    expect(mocks.aplicarManual).toHaveBeenCalledWith([expect.objectContaining({ wr: 'WR839943' })], {}, undefined)
    expect(mocks.aplicar).not.toHaveBeenCalled()
    expect(wrapper.get('[data-test="banner-aplicado"]').text()).toContain('Carga ingresada')
    expect(wrapper.find('[data-test="facturar-WR839943"]').exists()).toBe(true)
  })

  it('lista los errores por fila que el backend reporta', async () => {
    mocks.previsualizar.mockResolvedValue(resultado({ errores: ['Fila 9: sin BOX ID (WR); se omitió.'] }))
    const wrapper = mountView()
    await elegirArchivo(wrapper)

    expect(wrapper.get('[data-test="errores"]').text()).toContain('Fila 9: sin BOX ID')
  })
})
