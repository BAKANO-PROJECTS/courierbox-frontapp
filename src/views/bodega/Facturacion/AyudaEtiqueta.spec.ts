import { mount } from '@vue/test-utils'
import { expect, it } from 'vitest'
import AyudaEtiqueta from './AyudaEtiqueta.vue'

it('explica la etiqueta al enfocar, al pasar el cursor y al pulsar, sin enviar el formulario', async () => {
  const w = mount(AyudaEtiqueta, { attachTo: document.body })
  const b = w.get('button')
  const tip = w.get('[role=tooltip]')
  expect(b.attributes('type')).toBe('button')
  expect(b.attributes('aria-describedby')).toBe(tip.attributes('id'))
  expect(tip.isVisible()).toBe(false)
  await b.trigger('mouseenter')
  expect(tip.isVisible()).toBe(true)
  await w.trigger('mouseleave')
  expect(tip.isVisible()).toBe(false)
  await b.trigger('focus')
  expect(tip.isVisible()).toBe(true)
  await b.trigger('keydown', { key: 'Escape' })
  expect(tip.isVisible()).toBe(false)
  await b.trigger('click')
  expect(tip.isVisible()).toBe(true)
  await b.trigger('click')
  expect(tip.isVisible()).toBe(false)
  w.unmount()
})
