import { computed, ref, watch, type Ref } from 'vue'
import { facturacionApi, type FacturaDetalle, type FacturaEmitida, type FacturaHistorial } from '@/services/facturacion.api'
import { useToastStore } from '@/stores/toast.store'
import { errorMsg, SRI_UI } from './facturacion.ui'
import { estaVencida } from './facturaLibre.calculo'

/**
 * Lo ya emitido: historial con filtro por estado SRI, anuladas, detalle de una
 * factura y re-consulta al SRI. `buscar` refresca lo pendiente tras anular.
 */
export function useFacturacionHistorial(deps: { lastFactura: Ref<FacturaEmitida | null>; buscar: () => Promise<void> }) {
  const toast = useToastStore()
  const fail = (error: unknown, fallback: string) => toast.showNotification(errorMsg(error, fallback), 'error')

  /** Facturas ya emitidas, para que el counter vea número, estado SRI y PDF sin salir. */
  const facturas = ref<FacturaHistorial[]>([])
  const errorHistorial = ref(false)
  const cargandoHistorial = ref(false)
  const filtroHistorial = ref('')
  const sincronizandoId = ref<string | null>(null)
  /** La factura abierta en detalle. */
  const facturaAbierta = ref<FacturaDetalle | null>(null)
  const cargandoDetalle = ref(false)
  /** Las facturas anuladas, aparte: como «Facturas anuladas» en la plataforma anterior. */
  const anuladas = ref<FacturaHistorial[]>([])
  const anulando = ref(false)

  async function abrirFactura(facturaId: string) {
    cargandoDetalle.value = true
    facturaAbierta.value = null
    try {
      facturaAbierta.value = await facturacionApi.detalle(facturaId)
    } catch (error) {
      fail(error, 'No se pudo abrir la factura')
    } finally {
      cargandoDetalle.value = false
    }
  }

  /** Filtro por estado en el SRI dentro de «Facturadas». */
  const filtroSri = ref<'todas' | 'autorizadas' | 'proceso' | 'rechazadas' | 'vencidas'>('todas')

  const facturasFiltradas = computed(() => {
    const f = filtroSri.value
    if (f === 'todas') return facturas.value
    if (f === 'vencidas') return facturas.value.filter((x) => estaVencida(x))
    return facturas.value.filter((x) => {
      const t = SRI_UI[x.estadoSri]?.tono
      if (f === 'autorizadas') return x.estadoSri === 'autorizado'
      if (f === 'rechazadas') return t === 'error'
      return t === 'proceso'
    })
  })
  const conteoSri = computed(() => ({
    todas: facturas.value.length,
    autorizadas: facturas.value.filter((x) => x.estadoSri === 'autorizado').length,
    proceso: facturas.value.filter((x) => SRI_UI[x.estadoSri]?.tono === 'proceso').length,
    rechazadas: facturas.value.filter((x) => SRI_UI[x.estadoSri]?.tono === 'error').length,
    vencidas: facturas.value.filter((x) => estaVencida(x)).length,
  }))

  async function cargarHistorial() {
    errorHistorial.value = false
    cargandoHistorial.value = true
    try {
      const q = filtroHistorial.value.trim()
      const [vigentes, nulas] = await Promise.all([facturacionApi.historial(q), facturacionApi.historial(q, 50, 'anuladas')])
      facturas.value = vigentes
      anuladas.value = nulas
    } catch {
      errorHistorial.value = true
    } finally {
      cargandoHistorial.value = false
    }
  }

  /** Anula y refresca: la factura pasa a anuladas y sus cajas vuelven a «Por facturar». */
  async function anular(facturaId: string, motivo: string) {
    anulando.value = true
    try {
      const r = await facturacionApi.anular(facturaId, motivo)
      toast.showNotification(`Factura anulada. ${r.paquetesLiberados} caja(s) volvieron a «Por facturar».`, 'success')
      await Promise.all([cargarHistorial(), deps.buscar()])
      return true
    } catch (error) {
      fail(error, 'No se pudo anular la factura')
      return false
    } finally {
      anulando.value = false
    }
  }

  /** Vuelve a preguntar al SRI por una factura del historial. */
  async function actualizarSriDe(facturaId: string) {
    sincronizandoId.value = facturaId
    try {
      const f = await facturacionApi.sincronizarSri(facturaId)
      const sri = { estadoSri: f.estadoSri, autorizacionSri: f.autorizacionSri, pdfUrl: f.pdfUrl, xmlUrl: f.xmlUrl, mensajeSri: f.mensajeSri, numeroFactura: f.numeroFactura }
      facturas.value = facturas.value.map((x) => (x._id === facturaId ? { ...x, ...sri } : x))
      if (deps.lastFactura.value?.facturaId === facturaId) deps.lastFactura.value = f
      if (facturaAbierta.value?._id === facturaId) facturaAbierta.value = { ...facturaAbierta.value, ...sri }
    } catch (error) {
      fail(error, 'No se pudo consultar el SRI')
    } finally {
      sincronizandoId.value = null
    }
  }

  let historialTimer: number | undefined
  watch(filtroHistorial, () => {
    window.clearTimeout(historialTimer)
    historialTimer = window.setTimeout(cargarHistorial, 350)
  })

  return {
    facturas,
    facturaAbierta,
    cargandoDetalle,
    abrirFactura,
    facturasFiltradas,
    conteoSri,
    filtroSri,
    errorHistorial, cargandoHistorial,
    filtroHistorial,
    sincronizandoId,
    cargarHistorial,
    anuladas,
    anulando,
    anular,
    actualizarSriDe,
  }
}
