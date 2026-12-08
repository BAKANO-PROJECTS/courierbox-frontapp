import { computed, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { paquetesApi, type Warehouse } from '@/services/paquetes.api'
import { warehouseApi, type ClienteWarehouse, type GastoForm, type GastoWarehouse, type Guardado, type Instrucciones, type TipoWarehouse, type WarehousePayload } from '@/services/warehouse.api'
import { useToastStore } from '@/stores/toast.store'
import { errorGasto, gastosParaGuardar } from './gastos'
import { errorPieza, esVacia, piezaVacia, usePiezas } from './usePiezas'

/** Estado, opciones y guardado de "Nuevo warehouse" y de "Editar warehouse" (misma pantalla). */

const AGENCIA_PRINCIPAL = 'COURIER BOX'

const basicosVacios = () => ({
  instrucciones: 'aereo' as Instrucciones,
  tipo: 'ninguno' as TipoWarehouse,
  agenteId: '',
  agencia: AGENCIA_PRINCIPAL,
  notas: '',
  imagenUrl: '',
  firmaNombre: '',
  firmaDataUrl: '',
})

/** "1,5" → "1.5": el backend valida números y la bodega escribe con coma. */
const decimal = (v: unknown) => String(v ?? '').trim().replace(',', '.')

export function useNuevoWarehouse() {
  const router = useRouter()
  const toast = useToastStore()
  const piezas = usePiezas()

  const shipper = ref<ClienteWarehouse | null>(null)
  const destinatario = ref<ClienteWarehouse | null>(null)
  const notificarShipper = ref(false)
  const notificarDestinatario = ref(false)
  const basicos = reactive(basicosVacios())

  const agentes = ref<{ value: string; label: string }[]>([])
  const agencias = ref<string[]>([AGENCIA_PRINCIPAL])
  const intentado = ref(false)
  const guardando = ref(false)
  const error = ref('')
  const guardado = ref<Warehouse | null>(null)
  const gastos = ref<GastoForm[]>([])
  const gastosPrevios = ref<GastoWarehouse[]>([])

  // Editar: el warehouse tal como está guardado. Facturado = piezas y destinatario quedan fijos.
  const original = ref<Warehouse | null>(null)
  const cargando = ref(false)
  const errorCarga = ref('')
  const editando = computed(() => Boolean(original.value))
  const facturado = computed(() => Boolean(original.value?.facturaId))

  onMounted(async () => {
    // Opciones de apoyo: si fallan, la pantalla sigue sirviendo con los valores por defecto.
    const [a, l] = await Promise.allSettled([warehouseApi.agentes(), paquetesApi.listar({ limit: 1 })])
    if (a.status === 'fulfilled') agentes.value = a.value.map((x) => ({ value: x._id, label: x.name }))
    if (l.status === 'fulfilled') agencias.value = [...new Set([AGENCIA_PRINCIPAL, basicos.agencia, ...l.value.agencias].filter(Boolean))]
  })

  /** Lo que falta, en el orden de la pantalla; vacío si se puede guardar. Al editar no se exige lo que la caja importada no trae. */
  function faltante(): string {
    if (!editando.value) {
      if (!shipper.value) return 'Elige el shipper'
      if (!destinatario.value) return 'Elige el destinatario'
      if (!basicos.firmaNombre.trim()) return 'Indica la persona que firma'
      if (piezas.piezas.value.every(esVacia)) return 'Agrega al menos una pieza'
    }
    for (const [i, p] of piezas.piezas.value.entries()) {
      const falta = !facturado.value && !esVacia(p) && errorPieza(p)
      if (falta) return `Pieza ${i + 1}: ${falta}`
    }
    for (const [i, g] of gastos.value.entries()) {
      const falta = errorGasto(g)
      if (falta) return `Gasto ${i + 1}: ${falta}`
    }
    return ''
  }

  async function cargar(id: string) {
    cargando.value = true
    errorCarga.value = ''
    try {
      const [p, previos] = await Promise.all([warehouseApi.detalle(id), warehouseApi.gastos(id)])
      original.value = p
      gastosPrevios.value = previos
      shipper.value = (p.shipperId as ClienteWarehouse | null) ?? null
      destinatario.value = (p.masterClienteId as ClienteWarehouse | null) ?? null
      Object.assign(basicos, basicosVacios(), {
        instrucciones: p.instrucciones ?? 'aereo',
        tipo: p.tipo ?? 'ninguno',
        agenteId: p.agenteId?._id ?? '',
        agencia: p.agencia?.trim() || AGENCIA_PRINCIPAL,
        notas: p.notas ?? '',
        imagenUrl: p.imagenUrl ?? '',
        firmaNombre: p.firmaNombre ?? '',
      })
      if (basicos.agencia && !agencias.value.includes(basicos.agencia)) agencias.value = [...agencias.value, basicos.agencia]
      piezas.piezas.value = p.piezas?.length ? p.piezas.map(({ volumen: _v, pesoVol: _pv, ...x }) => ({ ...x })) : [piezaVacia()]
    } catch (e: any) {
      errorCarga.value = e?.data?.error || e?.message || 'No se pudo abrir el warehouse'
    } finally {
      cargando.value = false
    }
  }

  const decimales = (lista: typeof piezas.piezas.value) =>
    lista.filter((p) => !esVacia(p)).map((p) => ({
      ...p,
      valor: decimal(p.valor) || 0,
      largo: decimal(p.largo),
      ancho: decimal(p.ancho),
      alto: decimal(p.alto),
      pesoLb: decimal(p.pesoLb),
      cantidad: decimal(p.cantidad),
    }))

  /** Al editar sólo viaja lo que se puede cambiar; facturado, ni piezas ni destinatario. */
  function cambios(): Partial<WarehousePayload> {
    const { firmaNombre, firmaDataUrl, ...resto } = basicos
    const c: Partial<WarehousePayload> = { ...resto, gastos: gastosParaGuardar(gastos.value) }
    if (firmaNombre.trim()) c.firmaNombre = firmaNombre
    if (firmaDataUrl) c.firmaDataUrl = firmaDataUrl
    if (shipper.value) c.shipperId = shipper.value._id
    if (!facturado.value) {
      if (destinatario.value) c.destinatarioId = destinatario.value._id
      const lista = decimales(piezas.piezas.value)
      if (lista.length) c.piezas = lista
    }
    return c
  }

  async function guardar(): Promise<Warehouse | null> {
    intentado.value = true
    error.value = faltante()
    if (error.value) return null
    guardando.value = true
    try {
      let r: Guardado
      if (original.value) {
        r = await warehouseApi.editar(original.value._id, cambios())
        original.value = r.paquete
        gastosPrevios.value = await warehouseApi.gastos(r.paquete._id).catch(() => gastosPrevios.value)
      } else {
        r = await warehouseApi.crear({
          ...basicos,
          shipperId: shipper.value!._id,
          destinatarioId: destinatario.value!._id,
          notificarShipper: notificarShipper.value,
          notificarDestinatario: notificarDestinatario.value,
          piezas: decimales(piezas.piezas.value),
          gastos: gastosParaGuardar(gastos.value),
        })
      }
      gastos.value = []
      guardado.value = r.paquete
      if (r.gastosError) toast.showNotification(r.gastosError, 'warning')
      else toast.showNotification(`Warehouse ${r.paquete.wr} guardado`, 'success')
      return r.paquete
    } catch (e: any) {
      error.value = e?.data?.error || e?.message || 'No se pudo guardar el warehouse'
      return null
    } finally {
      guardando.value = false
    }
  }

  /** Deja la pantalla lista para la siguiente caja; agencia, instrucciones y agente se quedan (son del lote). */
  function nuevo() {
    shipper.value = null
    destinatario.value = null
    notificarShipper.value = false
    notificarDestinatario.value = false
    Object.assign(basicos, basicosVacios(), { agencia: basicos.agencia, instrucciones: basicos.instrucciones, agenteId: basicos.agenteId })
    piezas.reiniciar()
    gastos.value = []
    intentado.value = false
    error.value = ''
    guardado.value = null
  }

  function imprimirEtiqueta(p: Warehouse) {
    const url = router.resolve({ name: 'EtiquetasPrint', query: { ids: p._id } }).href
    window.open(url, '_blank', 'noopener')
  }

  return {
    piezas,
    shipper,
    destinatario,
    notificarShipper,
    notificarDestinatario,
    basicos,
    agentes,
    agencias,
    intentado,
    guardando,
    error,
    guardado,
    gastos,
    gastosPrevios,
    original,
    cargando,
    errorCarga,
    editando,
    facturado,
    cargar,
    guardar,
    nuevo,
    imprimirEtiqueta,
  }
}
