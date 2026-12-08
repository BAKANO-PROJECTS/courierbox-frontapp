import { onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { paquetesApi, type Warehouse } from '@/services/paquetes.api'
import { warehouseApi, type ClienteWarehouse, type Instrucciones, type TipoWarehouse } from '@/services/warehouse.api'
import { useToastStore } from '@/stores/toast.store'
import { errorPieza, esVacia, usePiezas } from './usePiezas'

/** Estado, opciones y guardado de la pantalla "Nuevo warehouse". */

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

  onMounted(async () => {
    // Opciones de apoyo: si fallan, la pantalla sigue sirviendo con los valores por defecto.
    const [a, l] = await Promise.allSettled([warehouseApi.agentes(), paquetesApi.listar({ limit: 1 })])
    if (a.status === 'fulfilled') agentes.value = a.value.map((x) => ({ value: x._id, label: x.name }))
    if (l.status === 'fulfilled') agencias.value = [...new Set([AGENCIA_PRINCIPAL, ...l.value.agencias])]
  })

  /** Lo que falta, en el orden de la pantalla; vacío si se puede guardar. */
  function faltante(): string {
    if (!shipper.value) return 'Elige el shipper'
    if (!destinatario.value) return 'Elige el destinatario'
    if (!basicos.firmaNombre.trim()) return 'Indica la persona que firma'
    if (piezas.piezas.value.every(esVacia)) return 'Agrega al menos una pieza'
    for (const [i, p] of piezas.piezas.value.entries()) {
      const falta = !esVacia(p) && errorPieza(p)
      if (falta) return `Pieza ${i + 1}: ${falta}`
    }
    return ''
  }

  async function guardar(): Promise<Warehouse | null> {
    intentado.value = true
    error.value = faltante()
    if (error.value) return null
    guardando.value = true
    try {
      const paquete = await warehouseApi.crear({
        ...basicos,
        shipperId: shipper.value!._id,
        destinatarioId: destinatario.value!._id,
        notificarShipper: notificarShipper.value,
        notificarDestinatario: notificarDestinatario.value,
        piezas: piezas.piezas.value.filter((p) => !esVacia(p)).map((p) => ({
          ...p,
          valor: decimal(p.valor) || 0,
          largo: decimal(p.largo),
          ancho: decimal(p.ancho),
          alto: decimal(p.alto),
          pesoLb: decimal(p.pesoLb),
          cantidad: decimal(p.cantidad),
        })),
      })
      guardado.value = paquete
      toast.showNotification(`Warehouse ${paquete.wr} guardado`, 'success')
      return paquete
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
    guardar,
    nuevo,
    imprimirEtiqueta,
  }
}
