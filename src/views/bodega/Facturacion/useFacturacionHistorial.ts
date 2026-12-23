import { computed, onScopeDispose, ref, watch, type Ref } from 'vue'
import { facturacionApi, type FacturaDetalle, type FacturaEmitida, type FacturaHistorial } from '@/services/facturacion.api'
import { useToastStore } from '@/stores/toast.store'
import { errorMsg, puedeConsultarSri, SRI_UI } from './facturacion.ui'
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
      const detalle = await facturacionApi.detalle(facturaId)
      facturaAbierta.value = detalle
      reflejar(facturaId, detalle)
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

  let consulta = 0
  async function cargarHistorial() {
    window.clearTimeout(historialTimer)
    const turno = ++consulta
    errorHistorial.value = false
    cargandoHistorial.value = true
    try {
      const q = filtroHistorial.value.trim()
      const [vigentes, nulas] = await Promise.all([facturacionApi.historial(q), facturacionApi.historial(q, 50, 'anuladas')])
      if (turno !== consulta) return
      facturas.value = vigentes
      anuladas.value = nulas
    } catch {
      if (turno === consulta) errorHistorial.value = true
    } finally {
      if (turno === consulta) cargandoHistorial.value = false
    }
  }

  /** Anula y refresca: la factura pasa a anuladas y sus cajas vuelven a «Por facturar». */
  async function anular(facturaId: string, motivo: string) {
    anulando.value = true
    try {
      const r = await facturacionApi.anular(facturaId, motivo)
      toast.showNotification(`Factura anulada. ${r.paquetesLiberados} caja(s) volvieron a «Por facturar».`, 'success')
      if (deps.lastFactura.value?.facturaId === facturaId) deps.lastFactura.value = null
      await Promise.all([cargarHistorial(), deps.buscar()])
      return true
    } catch (error) {
      fail(error, 'No se pudo anular la factura')
      return false
    } finally {
      anulando.value = false
    }
  }

  // El resumen debe sobrevivir a fallos de detalle y a consultas parciales.
  function reflejar(id: string, datos: FacturaEmitida | FacturaDetalle) {
    function combinar<T extends FacturaHistorial | FacturaDetalle | FacturaEmitida>(f: T): T {
      const autorizado = f.estadoSri === 'autorizado' && datos.estadoSri !== 'autorizado'
      return {
        ...f,
        numeroFactura: datos.numeroFactura || f.numeroFactura,
        estadoSri: autorizado ? f.estadoSri : datos.estadoSri,
        mensajeSri: autorizado ? f.mensajeSri : datos.mensajeSri,
        estadoCorreo: datos.estadoCorreo ?? f.estadoCorreo,
        autorizacionSri: datos.autorizacionSri || f.autorizacionSri,
        pdfUrl: datos.pdfUrl || f.pdfUrl,
        xmlUrl: datos.xmlUrl || f.xmlUrl,
      }
    }
    if (deps.lastFactura.value?.facturaId === id) deps.lastFactura.value = combinar(deps.lastFactura.value)
    if (facturaAbierta.value?._id === id) facturaAbierta.value = combinar(facturaAbierta.value)
    facturas.value = facturas.value.map(f => f._id === id ? combinar(f) : f)
  }

  // Actualizar el detalle local sin volver a emitir ni pedir un reenvío al SRI.
  const idVisible = computed(() => facturaAbierta.value?._id ?? deps.lastFactura.value?.facturaId)
  let version = 0
  watch(idVisible, (id, _, limpiar) => {
    if (!id) return
    const esperas = [5000, 10000, 20000, 30000, 60000]
    let activo = true
    let timer: number
    limpiar(() => { activo = false; window.clearTimeout(timer) })
    function programar(facturaId: string) {
      const f = facturaAbierta.value ?? deps.lastFactura.value
      const espera = esperas.shift()
      if (!activo || !f || espera === undefined) return
      if (f.estadoCorreo !== 'pendiente' && (!puedeConsultarSri(f) || f.estadoSri === 'rechazado')) return
      timer = window.setTimeout(async () => {
        const turno = version
        try {
          const detalle = await facturacionApi.detalle(facturaId)
          if (activo && turno === version) reflejar(facturaId, detalle)
        } catch {
          // Conservar el comprobante y permitir la consulta manual.
        }
        programar(facturaId)
      }, espera)
    }
    programar(id)
  })

  async function actualizarSriDe(facturaId: string) {
    if (sincronizandoId.value) return
    sincronizandoId.value = facturaId
    try {
      const f = await facturacionApi.sincronizarSri(facturaId)
      version++
      reflejar(facturaId, f)
    } catch (error) {
      fail(error, 'No se pudo consultar el SRI')
    } finally {
      sincronizandoId.value = null
    }
  }

  function marcarCorreoAceptado(id: string) {
    version++
    if (facturaAbierta.value?._id === id) facturaAbierta.value.estadoCorreo = 'enviado'
    if (deps.lastFactura.value?.facturaId === id) deps.lastFactura.value.estadoCorreo = 'enviado'
  }

  let historialTimer: number | undefined
  watch(filtroHistorial, () => {
    window.clearTimeout(historialTimer)
    historialTimer = window.setTimeout(cargarHistorial, 350)
  }, { flush: 'sync' })
  onScopeDispose(() => window.clearTimeout(historialTimer))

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
    marcarCorreoAceptado,
  }
}
