import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import AdminIngresoCargaView from '../../AdminIngresoCargaView.vue'
import type { ResultadoIngreso } from '@/services/ingreso_carga.api'

const AppFileUploadStub = {
  props: ['modelValue', 'label', 'hint', 'accept', 'disabled', 'error'],
  emits: ['update:modelValue'],
  template: `
    <div>
      <input type="file" data-test="file" :disabled="disabled" @change="$emit('update:modelValue', $event.target.files?.[0] || null)" />
      <p v-if="error" data-test="error-archivo">{{ error }}</p>
    </div>
  `,
}

const AppConfirmModalStub = {
  props: ['open', 'title', 'message', 'confirmLabel', 'confirmLoading', 'variant'],
  emits: ['cancel', 'confirm'],
  template: `
    <div v-if="open" data-test="confirm-modal">
      <p data-test="confirm-mensaje">{{ message }}</p>
      <button type="button" data-test="confirm-si" @click="$emit('confirm')">{{ confirmLabel }}</button>
      <button type="button" data-test="confirm-no" @click="$emit('cancel')">Cancelar</button>
    </div>
  `,
}

/** El modal real se prueba aparte; aquí sólo importa qué emite. */
const VincularClienteModalStub = {
  props: ['fila'],
  emits: ['close', 'vincular', 'crear'],
  template: `
    <div v-if="fila" data-test="vincular-modal">
      <span data-test="vincular-nombre">{{ fila.cliente }}</span>
      <button type="button" data-test="emitir-vincular" @click="$emit('vincular', { _id: 'm1', nombreOficial: 'MARIA ELIZABETH GILER TORRES', codigoCasillero: 'CBX444444' })">vincular</button>
      <button type="button" data-test="emitir-crear" @click="$emit('crear')">crear</button>
    </div>
  `,
}

/** El resultado con el que el backend describe el archivo real de Oscar (recortado). */
export function resultado(overrides: Partial<ResultadoIngreso> = {}): ResultadoIngreso {
  return {
    aplicado: false,
    totalFilas: 3,
    clientesExistentes: 1,
    clientesCreados: 1,
    aproximados: 1,
    vinculados: 0,
    sinCliente: 0,
    paquetesNuevos: 3,
    paquetesActualizados: 0,
    omitidos: 0,
    errores: [],
    filas: [
      { fila: 2, wr: 'WR839943', mg: 'MG002516', fechaIngreso: '2026-08-25', cliente: 'MARIA ELIZABETH GILER', clienteNombreOficial: 'MARIA ELIZABETH GILER', casillero: '(se asignará)', agencia: 'COURIER BOX', contenido: '5 suplementos', pesoLb: 8, tracking: 'EC-22855505', accion: 'creado', paquete: 'nuevo', sugerencias: [{ masterId: 'm1', nombreOficial: 'MARIA ELIZABETH GILER TORRES', casillero: 'CBX444444', score: 0.78 }] },
      { fila: 6, wr: 'WR874096', mg: 'MG002516', fechaIngreso: '2026-08-25', cliente: 'ANDREA MALDONADO', clienteNombreOficial: 'Andrea Maldonado', casillero: 'CBX111111', agencia: 'CBOX EXPRESS', contenido: '1 cosmetico', pesoLb: 1, tracking: 'tba333667816882', accion: 'existente', paquete: 'nuevo' },
      { fila: 8, wr: 'WR874259', mg: 'MG002516', fechaIngreso: '2026-08-25', cliente: 'YAMILA PLUA', clienteNombreOficial: 'Yamila Plúa Cedeño', casillero: 'CBX333333', agencia: 'CBOX EXPRESS', contenido: '1 pack alimento', pesoLb: 5.1, tracking: 'tba333739706539', accion: 'aproximado', score: 0.91, coincideCon: 'Yamila Plúa Cedeño', paquete: 'nuevo', sugerencias: [{ masterId: 'y1', nombreOficial: 'Yamila Plúa Cedeño', casillero: 'CBX333333', score: 0.91 }] },
    ],
    ...overrides,
  }
}

export function mountView(esBodega = false) {
  return mount(AdminIngresoCargaView, {
    props: { esBodega },
    global: {
      stubs: {
        AppFileUpload: AppFileUploadStub,
        AppConfirmModal: AppConfirmModalStub,
        VincularClienteModal: VincularClienteModalStub,
        AppOverlay: { props: ['open'], template: '<div v-if="open"><slot /></div>' },
        AppSkeleton: { template: '<div data-test="skeleton" />' },
        RouterLink: RouterLinkStub,
      },
    },
  })
}

export async function elegirArchivo(wrapper: ReturnType<typeof mountView>) {
  const file = new File(['x'], 'INGRESO DE CARGA.xlsx', { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
  const input = wrapper.get('[data-test="file"]')
  Object.defineProperty(input.element, 'files', { value: [file], configurable: true })
  await input.trigger('change')
  await flushPromises()
  return file
}

export async function confirmar(wrapper: ReturnType<typeof mountView>) {
  await wrapper.get('[data-test="confirmar"]').trigger('click')
  await wrapper.get('[data-test="confirm-si"]').trigger('click')
  await flushPromises()
}
