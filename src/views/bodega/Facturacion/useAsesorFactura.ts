import { computed, ref, watch, type Ref } from 'vue'
import { facturaLibreApi } from '@/services/facturaLibre.api'
import { errorMsg } from './facturacion.ui'

export function useAsesorFactura(cliente: Ref<{ _id: string } | null>) {
  const asesorId = ref('')
  const asignado = ref('')
  const opciones = ref<{ value: string; label: string }[]>([])
  const cargando = ref(false)
  const error = ref('')
  const nombre = computed(() => opciones.value.find(o => o.value === asignado.value)?.label)
  let turno = 0

  async function cargar() {
    const actual = ++turno
    const id = cliente.value?._id
    asesorId.value = ''
    asignado.value = ''
    opciones.value = []
    error.value = ''
    cargando.value = !!id
    if (!id) return
    try {
      const [lista, responsable] = await Promise.all([facturaLibreApi.asesores(), facturaLibreApi.asesorCliente(id)])
      if (actual !== turno) return
      opciones.value = lista.map(a => ({ value: a._id, label: a.name }))
      asignado.value = responsable || ''
    } catch (e) {
      if (actual === turno) error.value = errorMsg(e, 'No se pudo consultar el asesor.')
    } finally {
      if (actual === turno) cargando.value = false
    }
  }

  async function asignar() {
    const id = cliente.value?._id
    if (!id || cargando.value || !asesorId.value || asignado.value) return
    const actual = turno
    const elegido = asesorId.value
    cargando.value = true
    error.value = ''
    try {
      await facturaLibreApi.asignarAsesor(id, elegido)
      if (actual === turno) asignado.value = elegido
    } catch (e) {
      if (actual === turno) error.value = errorMsg(e, 'No se pudo asignar el asesor.')
    } finally {
      if (actual === turno) cargando.value = false
    }
  }

  watch(cliente, cargar, { flush: 'sync' })
  return { asesorId, asignado, opciones, nombre, cargando, error, cargar, asignar }
}
