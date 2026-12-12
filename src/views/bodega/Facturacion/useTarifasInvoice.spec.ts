import { it, expect } from 'vitest'
import { ref } from 'vue'
import type { PaqueteFacturable, Tarifas } from '@/services/facturacion.api'
import { useTarifasInvoice } from './useTarifasInvoice'
import { lineasDeFactura, calcularTotalesLibre } from './facturaLibre.calculo'

it('aplica tarifa global, conserva arancel por aliado y cambia una sola caja', () => {
  const base = { fleteLb: 6.5, arancelLb: 1.99 } as Tarifas
  const cajas = ref([
    { _id: 'a', pesoLb: 1, tarifa: { fleteLb: 6, arancelLb: 1 } },
    { _id: 'b', pesoLb: 2 },
  ] as PaqueteFacturable[])
  const n = useTarifasInvoice(cajas, () => base)
  for (const p of cajas.value) n.aplicar(p, { nombre: 'Express', fleteLb: 8.99, arancelLb: null })
  expect(n.cargos.value?.map(c => c.arancelLb)).toEqual([1, 1.99])
  const p = cajas.value[0]!
  n.editar(p, 'pesoLb', '2')
  expect(p.pesoLb).toBe(1)
  n.aplicar(cajas.value[1]!, { nombre: 'Canje', fleteLb: 0, arancelLb: 0 })
  expect(calcularTotalesLibre(lineasDeFactura(n.calculo.value, base, [], 15), 0).total).toBe(22.68)
  n.editar(p, 'fleteLb', '')
  expect(n.invalido.value).toBe(true)
  n.editar(p, 'fleteLb', '7,25')
  expect(n.cargos.value?.[0]?.fleteLb).toBe(7.25)
  n.aplicar(p)
  expect(n.cargos.value?.[0]?.pesoLb).toBe(1)
})

it('permite elegir solo flete, solo arancel o ambos sin perder el precio editado', () => {
  const caja = { _id: '1', pesoLb: 2 } as PaqueteFacturable
  const n = useTarifasInvoice(ref([caja]), () => ({ fleteLb: 6.5, arancelLb: 1.99 } as Tarifas))
  n.editar(caja, 'fleteLb', '8.99')
  n.alternar('1', 'arancelLb')
  expect(n.cargos.value?.[0]).toMatchObject({ fleteLb: 8.99, arancelLb: 0 })
  n.alternar('1', 'arancelLb')
  n.alternar('1', 'fleteLb')
  expect(n.cargos.value?.[0]).toMatchObject({ fleteLb: 0, arancelLb: 1.99 })
  n.alternar('1', 'fleteLb')
  expect(n.cargos.value?.[0]).toMatchObject({ fleteLb: 8.99, arancelLb: 1.99 })
})
