import { computed, ref, type Ref } from 'vue'
import type { PaqueteFacturable, Tarifas } from '@/services/facturacion.api'
import type { Cargo, DatosEnvio, TarifaInvoice } from '@/services/facturaLibre.api'
import { porUnidad, requiereServicio } from './envio'
import { aNumero } from './facturaLibre.calculo'

export function useTarifasInvoice(cajas: Ref<PaqueteFacturable[]>, tarifas: () => Tarifas) {
  const cambios = ref<Record<string, Cargo>>({})

  type Concepto = 'fleteLb' | 'arancelLb'
  const excluidos = ref<Record<string, Partial<Record<Concepto, boolean>>>>({})
  const incluido = (id: string, campo: Concepto) => !excluidos.value[id]?.[campo]
  function alternar(id: string, campo: Concepto) {
    excluidos.value[id] = { ...excluidos.value[id], [campo]: incluido(id, campo) }
  }
  function original(p: PaqueteFacturable): Cargo {
    const base = p.tarifa ?? tarifas()
    return {
      paqueteId: p._id, nombre: p.tarifa?.aliado || 'Base',
      pesoLb: Number(Number(p.pesoLb).toFixed(2)), fleteLb: base.fleteLb, arancelLb: base.arancelLb,
    }
  }

  function aplicar(p: PaqueteFacturable, tarifa?: TarifaInvoice) {
    if (!tarifa) {
      delete excluidos.value[p._id]
      delete cambios.value[p._id]
      return
    }
    const base = original(p)
    cambios.value[p._id] = {
      ...base, ...cambios.value[p._id], nombre: tarifa.nombre, pesoLb: cambios.value[p._id]?.pesoLb ?? base.pesoLb,
      fleteLb: tarifa.fleteLb, arancelLb: tarifa.arancelLb ?? base.arancelLb,
    }
  }

  function cambiarServicio(p: PaqueteFacturable, datos: DatosEnvio) {
    const previo = cambios.value[p._id] ?? original(p)
    const cargo = { ...previo, ...datos }
    if (porUnidad(previo.mercaderia) !== porUnidad(cargo.mercaderia)) {
      cargo.cantidad = undefined
      cargo.fleteLb = NaN
    }
    cambios.value[p._id] = cargo
  }

  function editar(p: PaqueteFacturable, campo: 'fleteLb' | 'arancelLb' | 'pesoLb' | 'cantidad', valor: string) {
    const cargo = cambios.value[p._id] ?? original(p)
    cambios.value[p._id] = {
      ...cargo, nombre: campo === 'cantidad' || campo === 'pesoLb' || cargo.nombre === 'Courier Categoría B' ? cargo.nombre : 'Personalizada',
      [campo]: valor.trim() ? aNumero(valor) : NaN,
    }
  }

  const filas = computed(() => cajas.value.map(p => ({ p, cargo: cambios.value[p._id] ?? original(p) })))
  const modificado = computed(() => cajas.value.some(p => cambios.value[p._id] || excluidos.value[p._id]))
  const resumenCargos = computed(() => filas.value.map(({ cargo: c }) => ({
    ...c,
    cantidad: porUnidad(c.mercaderia) ? c.cantidad : undefined,
    fleteLb: incluido(c.paqueteId, 'fleteLb') ? c.fleteLb : 0,
    arancelLb: incluido(c.paqueteId, 'arancelLb') ? c.arancelLb : 0,
  })))
  const cargos = computed(() => modificado.value || requiereServicio() ? resumenCargos.value : undefined)
  const invalido = computed(() => cargos.value?.some(c => c.pesoLb <= 0 ||
    [c.fleteLb, c.pesoLb, c.arancelLb].some(n => !Number.isFinite(n) || n < 0 || n > 100000 || Number(n.toFixed(2)) !== n)))
  const calculo = computed(() => cargos.value?.map(c => ({ pesoLb: c.pesoLb, tarifa: c })) ?? cajas.value)
  return { cambiarServicio, excluidos, incluido, alternar, cambios, aplicar, editar, filas, resumenCargos, cargos, calculo, invalido }
}
