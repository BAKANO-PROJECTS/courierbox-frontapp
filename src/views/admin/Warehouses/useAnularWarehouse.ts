import { ref } from 'vue'
import { warehouseApi } from '@/services/warehouse.api'
import type { Warehouse } from '@/services/paquetes.api'
import { useToastStore } from '@/stores/toast.store'

/** Anular y reactivar desde el listado; al terminar recarga la lista. */
export function useAnularWarehouse(recargar: () => unknown) {
  const toast = useToastStore()
  const aAnular = ref<Warehouse | null>(null)
  const anulando = ref(false)
  const error = (e: any, def: string) => toast.showNotification(e?.data?.error || e?.response?.data?.error || e?.message || def, 'error')

  async function confirmar(motivo: string) {
    if (!aAnular.value) return
    anulando.value = true
    try {
      const r = await warehouseApi.anular(aAnular.value._id, motivo)
      toast.showNotification(`Warehouse ${r.wr} anulado`, 'success')
      aAnular.value = null
      await recargar()
    } catch (e) {
      error(e, 'No se pudo anular el warehouse')
    } finally {
      anulando.value = false
    }
  }

  async function reactivar(p: Warehouse) {
    try {
      const r = await warehouseApi.reactivar(p._id)
      toast.showNotification(`Warehouse ${r.wr} reactivado`, 'success')
      await recargar()
    } catch (e) {
      error(e, 'No se pudo reactivar el warehouse')
    }
  }

  return { aAnular, anulando, confirmar, reactivar }
}
