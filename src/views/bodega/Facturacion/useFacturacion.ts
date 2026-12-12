import { computed, ref, watch } from 'vue'
import {
  calcularTotalesLocal,
  facturacionApi,
  type DatoFaltante,
  type FacturaEmitida,
  type PaqueteFacturable,
  type Tarifas,
  type TotalesFactura,
  type ValidacionFactura,
} from '@/services/facturacion.api'
import { useToastStore } from '@/stores/toast.store'
import { errorMsg, NUEVO_PERFIL, SRI_UI } from './facturacion.ui'
import { useFacturacionHistorial } from './useFacturacionHistorial'
import { useFacturacionPerfiles } from './useFacturacionPerfiles'

export { money, NUEVO_PERFIL, SRI_UI, type FormularioCliente } from './facturacion.ui'

/**
 * Counter invoicing. Search a client's packages, tick what goes on the invoice,
 * see the total build up, complete whatever the client is missing, and emit the
 * electronic invoice through Contifico — then watch it get authorized by SRI.
 */
export function useFacturacion() {
  const toast = useToastStore()

  const query = ref('')
  const errorPaquetes = ref(false)
  let consulta = 0
  const searching = ref(false)
  const searched = ref(false)
  const paquetes = ref<PaqueteFacturable[]>([])
  const tarifas = ref<Tarifas>({ fleteLb: 0, arancelLb: 0, iva: 0.15, ivaPorcentaje: 15 })
  const ivaOpciones = ref<number[]>([0, 5, 8, 12, 15])
  const guardandoIva = ref(false)
  const selectedIds = ref<Set<string>>(new Set())

  const emitting = ref(false)
  const lastFactura = ref<FacturaEmitida | null>(null)
  const sincronizando = ref(false)

  /** Lo que el servidor dice del cliente elegido: datos, totales y qué falta. */
  const validacion = ref<ValidacionFactura | null>(null)
  const validando = ref(false)
  const consumidorFinal = ref(false)

  /** Qué se ve: las cajas por facturar o las facturas ya emitidas. */
  const vista = ref<'pendientes' | 'facturadas' | 'anuladas'>('pendientes')
  /** La caja abierta en detalle. */
  const paqueteAbierto = ref<PaqueteFacturable | null>(null)

  const seleccionados = computed(() => paquetes.value.filter((p) => selectedIds.value.has(p._id)))

  const perfilesApi = useFacturacionPerfiles({ validacion, seleccionados, paquetes, consumidorFinal, validar })
  const { perfilId, perfiles } = perfilesApi
  const historial = useFacturacionHistorial({ lastFactura, buscar })
  const { cargarHistorial } = historial

  const cliente = computed(() => {
    const v = validacion.value?.cliente
    const master = seleccionados.value[0]?.masterClienteId
    return {
      id: v?.id || master?._id,
      nombre: v?.nombreOficial || master?.nombreOficial || seleccionados.value[0]?.consigneeLimpio || '',
      identificacion: v?.cedulaRuc ?? master?.cedulaRuc ?? '',
      email: v?.email ?? master?.email ?? '',
      telefono: v?.telefono ?? master?.telefono ?? '',
      direccion: v?.direccion ?? master?.direccion ?? '',
      casillero: v?.codigoCasillero || master?.codigoCasillero || '',
    }
  })

  /** One invoice belongs to one client — the API rejects a mixed selection too. */
  const clientesDistintos = computed(
    () => new Set(seleccionados.value.map((p) => p.masterClienteId?._id ?? '')).size > 1,
  )

  /** El IVA vigente en porcentaje, para mostrarlo y elegirlo. */
  const ivaPorcentaje = computed(() => tarifas.value.ivaPorcentaje ?? Math.round(tarifas.value.iva * 100))

  const totales = computed<TotalesFactura>(() =>
    calcularTotalesLocal(
      seleccionados.value.map((p) => ({ pesoLb: Number(p.pesoLb) || 0, tarifa: p.tarifa })),
      tarifas.value,
    ),
  )

  const faltantes = computed<DatoFaltante[]>(() => validacion.value?.faltantes ?? [])
  const faltantesRequeridos = computed(() =>
    faltantes.value.filter((f) => f.requerido && !(consumidorFinal.value && f.campo === 'cedulaRuc')),
  )
  const consumidorFinalPosible = computed(() => Boolean(validacion.value?.consumidorFinalPosible))
  const sinIdentificacion = computed(() => !cliente.value.identificacion.replace(/\D+/g, ''))

  const puedeFacturar = computed(
    () =>
      seleccionados.value.length > 0 &&
      !clientesDistintos.value &&
      Boolean(cliente.value.id) &&
      !validando.value &&
      !!validacion.value &&
      faltantesRequeridos.value.length === 0 &&
      (validacion.value?.yaFacturados.length ?? 0) === 0,
  )

  /** WR que deben quedar marcados en cuanto lleguen los resultados (viene de Ingreso de carga). */
  let preseleccion: Set<string> | null = null

  /** Arranca con una búsqueda y, si viene, con cajas ya marcadas. */
  function iniciarDesde(params: { q?: string; sel?: string }) {
    const wrs = String(params.sel ?? '').split(',').map((s) => s.trim().toUpperCase()).filter(Boolean)
    preseleccion = wrs.length ? new Set(wrs) : null
    if (params.q) query.value = String(params.q)
  }

  let timer: number | undefined

  // Con la caja de búsqueda vacía se lista lo pendiente de facturar; con dos
  // letras o más, se filtra. Así el counter ve las cajas sin saber qué escribir.
  watch(query, (value) => {
    window.clearTimeout(timer)
    if (value.trim().length === 1) return
    timer = window.setTimeout(buscar, 350)
  })

  // Cada cambio en la selección vuelve a preguntar al servidor qué falta, con
  // un pequeño respiro para no disparar una consulta por cada clic seguido.
  let validarTimer: number | undefined
  watch(seleccionados, (sel) => {
    window.clearTimeout(validarTimer)
    consumidorFinal.value = false
    if (!sel.length || clientesDistintos.value) {
      validacion.value = null
      return
    }
    validarTimer = window.setTimeout(validar, 250)
  })

  function fail(error: unknown, fallback: string) {
    toast.showNotification(errorMsg(error, fallback), 'error')
  }

  async function cargarConfiguracion() {
    try {
      const c = await facturacionApi.configuracion()
      tarifas.value = c.tarifas
      ivaOpciones.value = c.ivaOpciones
    } catch {
      // Las tarifas también llegan con cada búsqueda; no vale la pena molestar.
    }
  }

  /** Cambia el IVA para todos. Los totales en pantalla se recalculan solos. */
  async function cambiarIva(pct: number): Promise<boolean> {
    guardandoIva.value = true
    try {
      const r = await facturacionApi.guardarIva(pct)
      tarifas.value = r.tarifas
      toast.showNotification(`IVA del flete: ${r.ivaPorcentaje} %. Aplica a todas las facturas desde ahora.`, 'success')
      if (seleccionados.value.length) await validar()
      return true
    } catch (error) {
      fail(error, 'No se pudo cambiar el IVA')
      return false
    } finally {
      guardandoIva.value = false
    }
  }

  async function buscar() {
    const id = ++consulta
    errorPaquetes.value = false
    searching.value = true
    try {
      const data = await facturacionApi.facturables(query.value.trim())
      if (id !== consulta) return
      paquetes.value = data.paquetes
      tarifas.value = data.tarifas
      searched.value = true
      if (preseleccion) {
        const ids = data.paquetes.filter((p) => preseleccion!.has(String(p.wr ?? '').toUpperCase())).map((p) => p._id)
        if (ids.length) selectedIds.value = new Set(ids)
        preseleccion = null
      }
    } catch (error) {
      if (id !== consulta) return
      errorPaquetes.value = true
      fail(error, 'No se pudo buscar paquetes')
    } finally {
      if (id === consulta) searching.value = false
    }
  }

  async function validar() {
    if (!seleccionados.value.length) return
    validando.value = true
    try {
      const creando = perfilId.value === NUEVO_PERFIL
      validacion.value = await facturacionApi.validar(seleccionados.value.map((p) => p._id), creando ? 'principal' : perfilId.value)
      perfiles.value = validacion.value.perfiles
      if (!creando) perfilId.value = validacion.value.perfilId
    } catch (error) {
      validacion.value = null
      fail(error, 'No se pudo revisar los datos del cliente')
    } finally {
      validando.value = false
    }
  }

  function toggle(id: string) {
    const next = new Set(selectedIds.value)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    selectedIds.value = next
  }

  const seleccionarTodos = () => {
    selectedIds.value = new Set(paquetes.value.map((p) => p._id))
  }

  const limpiar = () => {
    selectedIds.value = new Set()
  }

  /** Returns true once Contifico accepted the invoice. */
  async function emitir(): Promise<boolean> {
    emitting.value = true
    try {
      const res = await facturacionApi.generar(
        seleccionados.value.map((p) => p._id),
        { consumidorFinal: consumidorFinal.value && sinIdentificacion.value, perfilId: perfilId.value === NUEVO_PERFIL ? 'principal' : perfilId.value },
      )
      lastFactura.value = res.factura
      const estado = SRI_UI[res.factura.estadoSri]
      toast.showNotification(
        res.factura.estadoSri === 'autorizado'
          ? `Factura ${res.factura.numeroFactura} autorizada por el SRI.`
          : `Factura ${res.factura.numeroFactura} emitida. ${estado.label}.`,
        res.factura.estadoSri === 'rechazado' || res.factura.estadoSri === 'error' ? 'error' : 'success',
      )
      limpiar()
      validacion.value = null
      perfilId.value = 'principal'
      // La lista de pendientes y el historial se refrescan solos: la caja ya no está, la factura sí.
      await Promise.all([buscar(), cargarHistorial()])
      return true
    } catch (error) {
      const e = error as { status?: number; data?: { error?: string; faltantes?: DatoFaltante[] } }
      // El servidor detectó datos faltantes al emitir: los mostramos en vez de un toast seco.
      if (e?.status === 422 && e.data?.faltantes && validacion.value) {
        validacion.value = { ...validacion.value, faltantes: e.data.faltantes, listo: false }
      }
      fail(error, 'No se pudo emitir la factura')
      return false
    } finally {
      emitting.value = false
    }
  }

  /** Vuelve a preguntar al SRI por la última factura emitida. */
  async function actualizarSri(): Promise<void> {
    if (!lastFactura.value) return
    sincronizando.value = true
    try {
      lastFactura.value = await facturacionApi.sincronizarSri(lastFactura.value.facturaId)
    } catch (error) {
      fail(error, 'No se pudo consultar el SRI')
    } finally {
      sincronizando.value = false
    }
  }

  /** Primera carga: lo pendiente de facturar, sin filtro. */
  function cargarPendientes() {
    return buscar()
  }

  cargarConfiguracion()

  return {
    ...perfilesApi,
    ...historial,
    paqueteAbierto, vista, query, cargarPendientes,
    tarifas, ivaPorcentaje, ivaOpciones, guardandoIva, cambiarIva,
    errorPaquetes, searching, searched, paquetes, selectedIds, emitting, lastFactura, sincronizando,
    validacion, validando, consumidorFinal, consumidorFinalPosible, sinIdentificacion,
    faltantes, faltantesRequeridos, seleccionados, cliente, clientesDistintos, totales, puedeFacturar,
    toggle, seleccionarTodos, limpiar, iniciarDesde, validar, emitir, actualizarSri,
  }
}

/** Lo que devuelve useFacturacion, para pasarlo entero a las secciones de la vista. */
export type Facturacion = ReturnType<typeof useFacturacion>
