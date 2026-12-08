import { ref } from 'vue'
import { adminApi } from '@/services/admin.api'
import { useToastStore } from '@/stores/toast.store'

export interface CsvResultado {
  totalReferencias: number
  facturasVerificando: number
  conciliadas: number
  pagosConciliados?: number
}

/** Cruza el CSV del banco con las referencias de los pagos por verificar. */
export function useConciliacion(alTerminar: () => unknown = () => {}) {
  const toastStore = useToastStore()
  const csvFile = ref<File | null>(null)
  const csvResultado = ref<CsvResultado | null>(null)
  const uploadingCsv = ref(false)

  function setCsv(file: File | null) {
    csvFile.value = file
    csvResultado.value = null
  }

  async function subirCsv() {
    if (!csvFile.value) return
    uploadingCsv.value = true
    try {
      const form = new FormData()
      form.append('csv', csvFile.value)
      const data = await adminApi.postData('v1/conciliacion/cargar-csv', form)
      csvResultado.value = data
      toastStore.showNotification(`${data.conciliadas} pago(s) conciliados`, 'success')
      await alTerminar()
    } catch (error) {
      toastStore.showNotification((error as Error)?.message || 'Error al procesar CSV', 'error')
    } finally {
      uploadingCsv.value = false
    }
  }

  return { csvFile, csvResultado, uploadingCsv, setCsv, subirCsv }
}
