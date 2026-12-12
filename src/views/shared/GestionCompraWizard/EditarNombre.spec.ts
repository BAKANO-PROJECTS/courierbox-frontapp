import { expect, it, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import EditarNombre from './EditarNombre.vue'

const update = vi.hoisted(() => vi.fn())
vi.mock('@/services/contactos_cb.api', () => ({ contactosCbAPI: { update } }))

it('conserva el nombre tras un error y permite reintentar', async () => {
  const w = mount(EditarNombre, { props: { contacto: { _id: '1', nombre: 'Ana' } } })
  await w.get('button').trigger('click')
  await w.get('input').setValue('  ')
  expect(w.get('[type=submit]').attributes('disabled')).toBeDefined()
  await w.get('input').setValue(' Ana Pérez ')
  update.mockRejectedValueOnce(new Error()).mockResolvedValueOnce({ nombre: 'Ana Pérez' })
  await w.get('form').trigger('submit')
  await flushPromises()
  expect(w.get('[role=alert]').text()).toContain('No se guardó')
  await w.get('form').trigger('submit')
  await flushPromises()
  expect(update).toHaveBeenCalledWith('1', { nombre: 'Ana Pérez' })
  expect(w.emitted('guardado')).toEqual([['Ana Pérez']])
})
