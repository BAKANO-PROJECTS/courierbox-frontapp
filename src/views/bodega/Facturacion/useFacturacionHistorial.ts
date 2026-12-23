import { computed, onScopeDispose, ref, watch, type Ref } from 'vue'
import { facturacionApi, type FacturaDetalle, type FacturaEmitida, type FacturaHistorial } from '@/services/facturacion.api'
import { useToastStore } from '@/stores/toast.store'
import { errorMsg, SRI_UI } from './facturacion.ui'
import { useSeguimientoSri } from './useSeguimientoSri'
import { estaVencida } from './facturaLibre.calculo'

/**
 * Lo ya emitido: historial con filtro por estado SRI, anuladas, detalle de una
 * factura y re-consulta al SRI. `buscar` refresca lo pendiente tras anular.
 */
export function useFacturacionHistorial(deps: { vista: Ref<string>; lastFactura: Ref<FacturaEmitida | null>; buscar: () => Promise<void> }) {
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
      aplicarHistorial(vigentes)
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

  function aplicarHistorial(vigentes: FacturaHistorial[]) {
    const anteriores = new Map(facturas.value.map(f => [f._id, f]))
    facturas.value = vigentes.map(f => {
      const previa = anteriores.get(f._id)
      if (previa?.estadoSri !== 'autorizado' || f.estadoSri === 'autorizado') return f
      return { ...f, estadoSri: previa.estadoSri, mensajeSri: previa.mensajeSri, autorizacionSri: previa.autorizacionSri,
        pdfUrl: previa.pdfUrl, xmlUrl: previa.xmlUrl }
    })
    for (const f of facturas.value) {
      if (f._id === deps.lastFactura.value?.facturaId || f._id === facturaAbierta.value?._id) reflejar(f._id, f)
    }
  }

  // El resumen debe sobrevivir a fallos de detalle y a consultas parciales.
  function reflejar(id: string, datos: FacturaEmitida | FacturaDetalle | FacturaHistorial) {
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

  let version = 0
  useSeguimientoSri({
    vista: deps.vista, lastFactura: deps.lastFactura, facturaAbierta, facturas,
    ocupado: () => !!sincronizandoId.value || cargandoHistorial.value || cargandoDetalle.value,
    consultarSri: id => actualizarSriDe(id, true),
    async consultarDetalle(id) {
      const turno = version
      try {
        const detalle = await facturacionApi.detalle(id)
        if (turno === version) reflejar(id, detalle)
      } catch {
        // Conservar el comprobante y permitir la consulta manual.
      }
    },
    async consultarHistorial() {
      const turno = consulta
      const q = filtroHistorial.value.trim()
      try {
        const vigentes = await facturacionApi.historial(q)
        if (turno === consulta && q === filtroHistorial.value.trim()) aplicarHistorial(vigentes)
      } catch {
        // Un fallo transitorio no debe ocultar las facturas ya cargadas.
      }
    },
  })

  async function actualizarSriDe(facturaId: string, automatica = false) {
    if (sincronizandoId.value) return
    sincronizandoId.value = facturaId
    try {
      const f = await facturacionApi.sincronizarSri(facturaId)
      version++
      reflejar(facturaId, f)
    } catch (error) {
      if (!automatica) fail(error, 'No se pudo consultar el SRI')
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
