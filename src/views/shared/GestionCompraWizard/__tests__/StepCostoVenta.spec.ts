import { createPinia } from 'pinia'
import { mount } from '@vue/test-utils'
import { expect, it } from 'vitest'
import { useGestionCompraFormStore } from '@/stores/gestion_compra_form.store'
import StepCostoVenta from '../StepCostoVenta.vue'
import StepResumen from '../StepResumen.vue'

it.each([['compra_total', 70, '7.51'], ['compra_total', 77.51, '0.00'], ['logistica', 70, '7.51']] as const)(
  'permite %s con reserva de $%s y muestra el saldo del precio final',
  (serviceType, valorReserva, saldo) => {
    const pinia = createPinia()
    const store = useGestionCompraFormStore(pinia)
    Object.assign(store.formData, { serviceType, valorTotal: 77.51, costoVenta: 65.85, valorReserva })
    const options = { global: { plugins: [pinia] } }
    const step = mount(StepCostoVenta, options)
    expect(step.vm.isValid()).toBe(true)
    expect(mount(StepResumen, options).text()).toContain('Saldo pendiente$' + saldo)
  },
)

it('impide avanzar si la reserva supera el total aunque el costo sea más alto', async () => {
  const pinia = createPinia()
  const store = useGestionCompraFormStore(pinia)
  Object.assign(store.formData, { valorTotal: 77.51, costoVenta: 90, valorReserva: 77.52 })
  const step = mount(StepCostoVenta, { global: { plugins: [pinia] } })
  expect(step.vm.isValid()).toBe(false)
  await step.vm.$nextTick()
  expect(step.text()).toContain('$77.51')
})
