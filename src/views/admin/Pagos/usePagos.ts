import { computed, reactive, ref, watch } from 'vue'
import { pagosFacturaApi, type EstadoPago, type PagoFactura } from '@/services/pagos_factura.api'
import { cuentasBancariasAPI as cuentasBancariasApi } from '@/services/cuentas_bancarias.api'
import { adminApi } from '@/services/admin.api'
import { useToastStore } from '@/stores/toast.store'
import { construirQuery, filtrosVacios, totalSeleccion } from './pagos.utils'

const LIMITE = 50

/** Lista de pagos por estado (las pestañas de "Pagos" en Tracking Premium) con filtros, totales y lote. */
export function usePagos() {
  const toast = useToastStore()
  const estado = ref<EstadoPago>('por_verificar')
  const filtros = reactive(filtrosVacios())
  const page = ref(1)
  const pagos = ref<PagoFactura[]>([])
  const totales = ref({ count: 0, monto: 0 })
  const cargando = ref(false)
  const seleccion = ref<string[]>([])
  const cuentas = ref<{ value: string; label: string }[]>([])
  const agentes = ref<{ value: string; label: string }[]>([])

  const paginas = computed(() => Math.max(1, Math.ceil(totales.value.count / LIMITE)))
  const seleccionados = computed(() => totalSeleccion(pagos.value, seleccion.value))
  const todos = computed(() => pagos.value.length > 0 && pagos.value.every((p) => seleccion.value.includes(p._id)))

  let pedido = 0
  async function cargar() {
    const este = ++pedido
    cargando.value = true
    try {
      const r = await pagosFacturaApi.listar(construirQuery(estado.value, filtros, page.value, LIMITE))
      if (este !== pedido) return // una respuesta vieja no pisa la de los filtros actuales
      pagos.value = r.pagos
      totales.value = r.totales
      seleccion.value = seleccion.value.filter((id) => r.pagos.some((p) => p._id === id))
    } catch (e) {
      if (este === pedido) toast.showNotification((e as Error)?.message || 'No se pudieron cargar los pagos', 'error')
    } finally {
      if (este === pedido) cargando.value = false
    }
  }

  async function cargarCatalogos() {
    const [c, u] = await Promise.allSettled([cuentasBancariasApi.list(), adminApi.getUsers()])
    if (c.status === 'fulfilled') cuentas.value = c.value.map((x) => ({ value: x._id, label: `${x.banco} · ${x.numeroCuenta}` }))
    if (u.status === 'fulfilled') {
      agentes.value = ((u.value?.users ?? []) as { _id: string; name: string }[]).map((x) => ({ value: x._id, label: x.name }))
    }
  }

  // Volver a la página 1 ya recarga (watch de page); sólo se pide a mano si ya estaba ahí.
  const desdeElInicio = () => (page.value === 1 ? cargar() : (page.value = 1))
  watch(estado, () => {
    seleccion.value = []
    desdeElInicio()
  })
  // La búsqueda espera a que se deje de escribir; el resto de filtros también pasa por aquí.
  let espera: ReturnType<typeof setTimeout> | undefined
  watch(filtros, () => {
    clearTimeout(espera)
    espera = setTimeout(desdeElInicio, 300)
  })
  watch(page, cargar)

  function alternar(id: string) {
    seleccion.value = seleccion.value.includes(id) ? seleccion.value.filter((x) => x !== id) : [...seleccion.value, id]
  }
  function alternarTodos() {
    seleccion.value = todos.value ? [] : pagos.value.map((p) => p._id)
  }
  function limpiarFiltros() {
    Object.assign(filtros, filtrosVacios())
  }

  async function verificar(id: string) {
    const pago = await pagosFacturaApi.verificar(id)
    toast.showNotification(`${pago.numero} verificado`, 'success')
    await cargar()
  }

  async function verificarSeleccionados() {
    const r = await pagosFacturaApi.verificarVarios(seleccion.value)
    if (r.verificados.length) toast.showNotification(`${r.verificados.length} pago(s) verificados`, 'success')
    if (r.errores.length) toast.showNotification(`${r.errores.length} no se pudieron verificar: ${r.errores[0]!.error}`, 'error')
    seleccion.value = []
    await cargar()
  }

  async function cerrar(id: string, accion: 'devolver' | 'anular', motivo: string) {
    const pago = await pagosFacturaApi.cerrar(id, accion, motivo)
    toast.showNotification(`${pago.numero} ${accion === 'devolver' ? 'devuelto' : 'anulado'}`, 'success')
    await cargar()
  }

  return {
    estado, filtros, page, paginas, pagos, totales, cargando, seleccion, seleccionados, todos, cuentas, agentes,
    cargar, cargarCatalogos, alternar, alternarTodos, limpiarFiltros, verificar, verificarSeleccionados, cerrar,
  }
}
