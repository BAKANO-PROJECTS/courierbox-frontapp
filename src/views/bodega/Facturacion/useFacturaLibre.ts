import { useAutorizacion } from './useAutorizacion'
import { useAsesorFactura } from './useAsesorFactura'
import { porUnidad, requiereServicio, validarEnvio } from './envio'
import type { DatosEnvio } from '@/services/facturaLibre.api'
import { useTarifasInvoice } from './useTarifasInvoice'
import { computed, reactive, ref, watch } from 'vue'
import { facturacionApi, type DatosPerfil, type PaqueteFacturable, type Tarifas } from '@/services/facturacion.api'
import { facturaLibreApi, type EntradaLibre, type LineaLibre, type PreviewLibre, type TipoLineaLibre } from '@/services/facturaLibre.api'
import type { ClienteWarehouse } from '@/services/warehouse.api'
import { aNumero, calcularTotalesLibre, hoyEcuador, lineasDeFactura } from './facturaLibre.calculo'
import { errorMsg, NUEVO_PERFIL } from './facturacion.ui'

/** Una línea mientras el counter la escribe: cantidad y precio como texto. */
export interface LineaForm {
  key: number
  tipo: Extract<TipoLineaLibre, 'servicio' | 'item' | 'delivery' | 'courier'>
  envio: DatosEnvio
  descripcion: string
  cantidad: string
  precioUnitario: string
  gravaIva: boolean
}

export function useFacturaLibre(tarifas: () => Tarifas) {
  const cliente = ref<ClienteWarehouse | null>(null)
  const asesor = useAsesorFactura(cliente)
  const notificar = ref(true)
  const cajas = ref<PaqueteFacturable[]>([])
  const cargandoCajas = ref(false)
  const seleccion = ref<Set<string>>(new Set())
  const lineas = ref<LineaForm[]>([])
  const descuento = ref('')
  const seguro = reactive({ monto: '', gravaIva: true })
  const vencimiento = ref(hoyEcuador())
  const preview = ref<PreviewLibre | null>(null)
  const autorizacion = useAutorizacion()
  const perfilId = ref('principal')
  const consumidorFinal = ref(false)
  const revisando = ref(false)
  const emitiendo = ref(false)
  const guardandoPerfil = ref(false)
  const error = ref('')
  let siguiente = 1

  // La búsqueda por casillero también devuelve coincidencias parciales.
  let precarga: PaqueteFacturable[] = []
  function iniciar(paquetes: PaqueteFacturable[]) {
    const c = paquetes[0]?.masterClienteId
    if (!c) return
    precarga = paquetes
    cliente.value = { ...c, nombreOficial: c.nombreOficial || paquetes[0]!.consigneeLimpio, codigoCasillero: c.codigoCasillero || '' }
  }
  watch(cliente, async (c, _, onCleanup) => {
    let activo = true
    onCleanup(() => { activo = false })
    ajustes.cambios.value = {}
    ajustes.excluidos.value = {}
    cargandoCajas.value = false
    consumidorFinal.value = false
    cajas.value = []
    seleccion.value = new Set()
    perfilId.value = 'principal'
    preview.value = null
    if (!c) return
    if (precarga.length) {
      cajas.value = precarga
      seleccion.value = new Set(precarga.map(p => p._id))
      precarga = []
    }
    cargandoCajas.value = true
    try {
      const r = await facturacionApi.facturables(c.codigoCasillero || c.nombreOficial)
      if (!activo) return
      const pendientes = r.paquetes.filter((p) => p.masterClienteId?._id === c._id)
      const existentes = new Set(cajas.value.map(p => p._id))
      cajas.value = [...cajas.value, ...pendientes.filter(p => !existentes.has(p._id))]
    } catch (e) {
      if (activo) error.value = errorMsg(e, 'No se pudieron cargar los warehouses del cliente')
    } finally {
      if (activo) cargandoCajas.value = false
    }
  })

  function toggleCaja(id: string) {
    const s = new Set(seleccion.value)
    if (s.has(id)) s.delete(id)
    else s.add(id)
    seleccion.value = s
  }

  function agregarLinea(tipo: LineaForm['tipo']) {
    const descripcion = tipo === 'delivery' ? 'Delivery' : tipo === 'courier' ? 'Courier Services' : ''
    lineas.value.push({ key: siguiente++, tipo, envio: {}, descripcion, cantidad: '1', precioUnitario: '', gravaIva: tipo !== 'delivery' })
  }
  const quitarLinea = (key: number) => (lineas.value = lineas.value.filter((l) => l.key !== key))

  const tarifaArancel = computed(() => tarifas().arancelLb.toFixed(2))
  function conceptosIniciales() {
    return ([
      { codigo: 'CATB01', tipo: 'courier', descripcion: 'Courier Services', gravaIva: true },
      { codigo: 'REEMB', tipo: 'reembolso', descripcion: 'Reembolso de impuestos', gravaIva: false },
      { codigo: 'TADU01', tipo: 'aduana', descripcion: 'Trámite Aduanal', gravaIva: true },
      { codigo: 'GCOMP01', tipo: 'gestion', descripcion: 'Gestión de compra', gravaIva: false },
      { codigo: 'DLV001', tipo: 'delivery', descripcion: 'Delivery', gravaIva: false },
    ] as const).map(l => ({
      ...l, activo: true, envio: {} as DatosEnvio,
      cantidad: l.tipo === 'reembolso' ? '' : '1',
      precioUnitario: l.tipo === 'reembolso' ? tarifaArancel.value : '',
    }))
  }
  const habituales = ref(conceptosIniciales())
  watch(tarifaArancel, (precio, anterior) => {
    const arancel = habituales.value.find(l => l.tipo === 'reembolso')
    if (arancel?.precioUnitario === anterior) arancel.precioUnitario = precio
  })
  function cambiarEnvio(l: { envio: DatosEnvio; cantidad: string; precioUnitario: string }, datos: DatosEnvio) {
    const anterior = porUnidad(l.envio.mercaderia)
    Object.assign(l.envio, datos)
    if (anterior !== porUnidad(l.envio.mercaderia)) {
      l.cantidad = ''
      l.precioUnitario = ''
    }
  }
  const librasCourier = computed(() => {
    const courier = habituales.value.find(l => l.tipo === 'courier')
    return courier?.activo && !porUnidad(courier.envio.mercaderia) && courier.precioUnitario.trim() ? courier.cantidad.trim() : ''
  })
  const habitualesVisibles = computed(() => habituales.value.filter(l =>
    !cajasElegidas.value.length || (l.tipo !== 'courier' && l.tipo !== 'reembolso')))
  const conPrecio = computed(() => habitualesVisibles.value
    .filter(l => l.activo && l.precioUnitario.trim())
    .map(l => l.tipo === 'reembolso' && !l.cantidad.trim() ? { ...l, cantidad: librasCourier.value } : l)
    .filter(l => l.tipo !== 'reembolso' || l.cantidad.trim()))
  const borradores = computed(() => [...conPrecio.value, ...lineas.value])

  const libres = computed<LineaLibre[]>(() => {
    const out: LineaLibre[] = borradores.value
      .map((l) => ({ ...(l.tipo === 'courier' ? l.envio : {}), tipo: l.tipo, descripcion: l.descripcion.trim(), cantidad: aNumero(l.cantidad), precioUnitario: aNumero(l.precioUnitario), gravaIva: l.gravaIva }))
      .filter((l) => l.descripcion && l.cantidad > 0 && l.precioUnitario > 0)
    const montoSeguro = aNumero(seguro.monto)
    if (montoSeguro > 0) out.push({ tipo: 'seguro', descripcion: 'Seguro', cantidad: 1, precioUnitario: montoSeguro, gravaIva: seguro.gravaIva })
    return out
  })
  const lineasIncompletas = computed(() => borradores.value.length + (aNumero(seguro.monto) > 0 ? 1 : 0) - libres.value.length)

  const descuentoPct = computed(() => {
    const n = aNumero(descuento.value || 0)
    return Number.isFinite(n) && n >= 0 && n < 100 ? Number(n.toFixed(2)) : NaN
  })

  const cajasElegidas = computed(() => cajas.value.filter((p) => seleccion.value.has(p._id)))
  const ajustes = useTarifasInvoice(cajasElegidas, tarifas)
  const envios = computed(() => [
    ...ajustes.resumenCargos.value.map(c => ({ datos: c, cantidad: c.cantidad ?? c.pesoLb, tarifa: c.fleteLb })),
    ...libres.value.filter(l => l.tipo === 'courier').map(l => ({ datos: l, cantidad: l.cantidad, tarifa: l.precioUnitario })),
  ])
  const exigir = () => envios.value.length > 0 && (requiereServicio() || !!asesor.asesorId.value ||
    envios.value.some(e => e.datos.servicio))
  const ivaPorcentaje = computed(() => tarifas().ivaPorcentaje ?? Math.round(tarifas().iva * 100))
  const totales = computed(() =>
    calcularTotalesLibre(lineasDeFactura(ajustes.calculo.value, tarifas(), libres.value, ivaPorcentaje.value), descuentoPct.value || 0),
  )

  const bloqueo = computed(() => {
    if (!cliente.value) return 'Elige el cliente.'
    if (!cajasElegidas.value.length && !libres.value.length) return 'Agrega una caja, Delivery, un servicio o un ítem.'
    if (ajustes.cargos.value?.some(c => !ajustes.incluido(c.paqueteId, 'fleteLb') && !ajustes.incluido(c.paqueteId, 'arancelLb')))
      return 'Elige flete o arancel por caja. Para cobrar solo servicios o ítems, desmarca la caja.'
    if (ajustes.invalido.value) return 'Revisa precios y libras. Usa hasta dos decimales y un peso mayor a cero.'
    if (lineasIncompletas.value > 0) return 'Completa descripción, cantidad y precio de cada línea (o quítala).'
    if (Number.isNaN(descuentoPct.value)) return 'El descuento debe estar entre 0 % y 99.99 %.'
    if (!vencimiento.value || vencimiento.value < hoyEcuador()) return 'El vencimiento no puede ser antes de hoy.'
    if (exigir()) {
      for (const e of envios.value) {
        const mensaje = validarEnvio(e.datos, e.cantidad, e.tarifa)
        if (mensaje) return mensaje
      }
      if (!asesor.asesorId.value) return 'Elige el asesor de la venta.'
      if (!asesor.asignado.value) return 'Asigna el asesor al cliente.'
    }
    if (totales.value.total <= 0) return 'El total debe ser mayor a $0.'
    return ''
  })

  const entrada = (): EntradaLibre => ({
    clienteId: cliente.value?._id ?? '',
    ...autorizacion.entrada(),
    asesorId: exigir() ? asesor.asesorId.value : undefined,
    paqueteIds: cajasElegidas.value.map((p) => p._id),
    lineas: libres.value,
    cargos: ajustes.cargos.value,
    descuentoPorcentaje: descuentoPct.value || 0,
    fechaVencimiento: vencimiento.value,
    perfilId: perfilId.value === NUEVO_PERFIL ? undefined : perfilId.value,
    consumidorFinal: consumidorFinal.value,
    notificar: notificar.value,
  })

  let revision = 0
  async function revisar() {
    if (bloqueo.value) return false
    const turno = ++revision
    revisando.value = true
    preview.value = null
    error.value = ''
    try {
      const resultado = await facturaLibreApi.preview(entrada())
      if (turno !== revision) return false
      autorizacion.requiereAutorizacion.value = false
      preview.value = resultado
      perfilId.value = preview.value.perfilId
      return true
    } catch (e) {
      if (turno !== revision) return false
      autorizacion.mostrar(e)
      error.value = errorMsg(e, 'No se pudo calcular la factura')
      return false
    } finally {
      revisando.value = false
    }
  }

  // Cualquier cambio invalida la vista previa: se emite sólo lo que se revisó.
  watch([cajasElegidas, ajustes.cargos, libres, descuentoPct, vencimiento, asesor.asesorId], () => {
    autorizacion.limpiar()
    error.value = ''
    revision++
    preview.value = null
  }, { deep: true, flush: 'sync' })
  watch([autorizacion.solicitudId, autorizacion.motivoAutorizacion], () => { revision++; preview.value = null }, { flush: 'sync' })

  const sinIdentificacion = computed(() => !preview.value?.cliente.cedulaRuc.replace(/\D+/g, ''))
  const requeridos = computed(() => (preview.value?.faltantes ?? []).filter((f) => f.requerido))
  const puedeEmitir = computed(
    () => !!preview.value && (preview.value.listo || (consumidorFinal.value && sinIdentificacion.value && preview.value.consumidorFinalPosible && requeridos.value.every((f) => f.campo === 'cedulaRuc'))),
  )

  async function elegirPerfil(id: string) {
    perfilId.value = id
    if (id !== NUEVO_PERFIL) await revisar()
  }

  async function guardarPerfil(id: string | null, datos: DatosPerfil) {
    if (!cliente.value) return
    guardandoPerfil.value = true
    try {
      const r = await facturacionApi.guardarPerfil(cliente.value._id, id, datos)
      perfilId.value = r.perfil.id
      await revisar()
    } catch (e) {
      error.value = errorMsg(e, 'No se pudieron guardar los datos')
    } finally {
      guardandoPerfil.value = false
    }
  }

  async function eliminarPerfil(id: string) {
    if (!cliente.value) return
    await facturacionApi.eliminarPerfil(cliente.value._id, id).catch((e) => (error.value = errorMsg(e, 'No se pudo quitar')))
    perfilId.value = 'principal'
    await revisar()
  }

  async function emitir() {
    if (!puedeEmitir.value || emitiendo.value || revisando.value || bloqueo.value) return null
    emitiendo.value = true
    error.value = ''
    try {
      return await facturaLibreApi.emitir({ ...entrada(), totalRevisado: preview.value?.totales.total })
    } catch (e) {
      if (autorizacion.mostrar(e)) preview.value = null
      error.value = errorMsg(e, 'No se pudo emitir la factura')
      return null
    } finally {
      emitiendo.value = false
    }
  }

  function reiniciar() {
    cliente.value = null
    lineas.value = []
    habituales.value = conceptosIniciales()
    descuento.value = ''
    Object.assign(seguro, { monto: '', gravaIva: true })
    vencimiento.value = hoyEcuador()
    consumidorFinal.value = false
    notificar.value = true
    error.value = ''
  }

  return {
    requiereAutorizacion: autorizacion.requiereAutorizacion, solicitudId: autorizacion.solicitudId,
    motivoAutorizacion: autorizacion.motivoAutorizacion, entrada, iniciar, ajustes, cliente, asesor, cambiarEnvio, notificar, cajas, cargandoCajas, seleccion, toggleCaja, librasCourier, habitualesVisibles, lineas, libres, agregarLinea, quitarLinea, descuento, seguro, vencimiento,
    totales, ivaPorcentaje, bloqueo, preview, revisar, revisando, perfilId, consumidorFinal, sinIdentificacion, requeridos, puedeEmitir,
    elegirPerfil, guardarPerfil, eliminarPerfil, guardandoPerfil, emitir, emitiendo, error, reiniciar, cajasElegidas,
  }
}

export type FacturaLibre = ReturnType<typeof useFacturaLibre>
