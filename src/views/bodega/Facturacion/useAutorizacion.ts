import { ref } from 'vue'

export function useAutorizacion() {
  const requiereAutorizacion = ref(false)
  const solicitudId = ref('')
  const motivoAutorizacion = ref('')

  function entrada() {
    return {
      solicitudId: solicitudId.value || undefined,
      motivoAutorizacion: motivoAutorizacion.value.trim() || undefined,
    }
  }

  function limpiar() {
    requiereAutorizacion.value = false
    solicitudId.value = ''
    motivoAutorizacion.value = ''
  }

  function mostrar(e: unknown) {
    requiereAutorizacion.value = !!(e as { data?: { requiereAutorizacion?: boolean } }).data?.requiereAutorizacion
    return requiereAutorizacion.value
  }

  return { requiereAutorizacion, solicitudId, motivoAutorizacion, entrada, limpiar, mostrar }
}
