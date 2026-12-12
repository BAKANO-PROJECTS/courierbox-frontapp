import { computed, ref, type Ref } from 'vue'
import type { PaqueteFacturable, Tarifas } from '@/services/facturacion.api'
import type { Cargo, TarifaInvoice } from '@/services/facturaLibre.api'
import { aNumero } from './facturaLibre.calculo'

export function useTarifasInvoice(cajas: Ref<PaqueteFacturable[]>, tarifas: () => Tarifas) {
  const cambios = ref<Record<string, Cargo>>({})

  function original(p: PaqueteFacturable): Cargo {
    const base = p.tarifa ?? tarifas()
    return {
      paqueteId: p._id, nombre: p.tarifa?.aliado || 'Base',
      pesoLb: Number(Number(p.pesoLb).toFixed(2)), fleteLb: base.fleteLb, arancelLb: base.arancelLb,
    }
  }

  function aplicar(p: PaqueteFacturable, tarifa?: TarifaInvoice) {
    if (!tarifa) {
      delete cambios.value[p._id]
      return
    }
    const base = original(p)
    cambios.value[p._id] = {
      ...base, nombre: tarifa.nombre, pesoLb: cambios.value[p._id]?.pesoLb ?? base.pesoLb,
      fleteLb: tarifa.fleteLb, arancelLb: tarifa.arancelLb ?? base.arancelLb,
    }
  }

  function editar(p: PaqueteFacturable, campo: 'fleteLb' | 'arancelLb' | 'pesoLb', valor: string) {
    const cargo = cambios.value[p._id] ?? original(p)
    cambios.value[p._id] = {
      ...cargo, nombre: campo === 'pesoLb' ? cargo.nombre : 'Personalizada',
      [campo]: valor.trim() ? aNumero(valor) : NaN,
    }
  }

  const filas = computed(() => cajas.value.map(p => ({ p, cargo: cambios.value[p._id] ?? original(p) })))
  const modificado = computed(() => cajas.value.some(p => cambios.value[p._id]))
  const cargos = computed(() => modificado.value ? filas.value.map(f => f.cargo) : undefined)
  const invalido = computed(() => cargos.value?.some(c => c.pesoLb <= 0 ||
    [c.fleteLb, c.pesoLb, c.arancelLb].some(n => !Number.isFinite(n) || n < 0 || n > 100000 || Number(n.toFixed(2)) !== n)))
  const calculo = computed(() => cargos.value?.map(c => ({ pesoLb: c.pesoLb, tarifa: c })) ?? cajas.value)
  return { cambios, aplicar, editar, filas, cargos, calculo, invalido }
}
