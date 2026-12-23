import { computed, ref, watch } from 'vue'
import {
  ingresoCargaApi,
  type AccionFila,
  type CajaManual,
  type Decisiones,
  type FilaIngreso,
  type ResultadoIngreso,
} from '@/services/ingreso_carga.api'
import type { ClienteMaster } from '@/services/homologacion.api'
import { useToastStore } from '@/stores/toast.store'

/**
 * Elegir el archivo dispara la previsualización sola: el operador ve qué
 * clientes se van a crear y cuáles ya existen antes de confirmar nada. Lo que
 * decide a mano en una fila se aplica localmente al instante (pill, contadores)
 * y viaja con el archivo al confirmar; el servidor lo honra sobre su propio
 * emparejamiento.
 */
export function useIngresoCarga() {
  const toast = useToastStore()

  const archivo = ref<File | null>(null)
  const previsualizacion = ref<ResultadoIngreso | null>(null)
  const resultado = ref<ResultadoIngreso | null>(null)
  const cargando = ref(false)
  const aplicando = ref(false)
  const errorArchivo = ref('')

  const recepcion = ref('')
  const numero = computed(() => recepcion.value.trim().toUpperCase())
  const errorRecepcion = computed(() => {
    if (numero.value.length > 60) return 'Usa hasta 60 caracteres.'
    if (/\p{Cc}/u.test(recepcion.value)) return 'Quita los caracteres de control del número.'
    return ''
  })
  const numeroRevisado = ref('')
  const decisiones = ref<Decisiones>({})
  /** De dónde vienen las cajas: del Excel o escritas una a una. */
  const modo = ref<'archivo' | 'manual'>('archivo')
  const cajasManuales = ref<CajaManual[]>([])
  const cajaModalAbierta = ref(false)
  /** La fila abierta en el modal de vincular. */
  const filaEnEdicion = ref<FilaIngreso | null>(null)
  /** El WR que acaba de cambiar, para resaltarlo un instante. */
  const recienCambiada = ref<string | null>(null)
  const confirmando = ref(false)

  const vista = computed(() => resultado.value ?? previsualizacion.value)
  const aplicado = computed(() => !!resultado.value)
  const revisarNumero = computed(() => !!previsualizacion.value && !aplicado.value && numero.value !== numeroRevisado.value)
  const puedeAplicar = computed(() => {
    const hayCarga = modo.value === 'manual' ? cajasManuales.value.length > 0 : !!archivo.value
    return hayCarga && !!previsualizacion.value && !aplicado.value && !cargando.value && !aplicando.value
      && !errorRecepcion.value && !revisarNumero.value && resumen.value.cajas > 0
  })

  /**
   * Los contadores salen de las filas y no del servidor, para que una decisión
   * a mano se refleje sin volver a subir el archivo. Un mismo nombre nuevo
   * repetido cuenta una vez, igual que en el servidor.
   */
  const resumen = computed(() => {
    const v = vista.value
    const filas = v?.filas ?? []
    const nombresNuevos = new Set<string>()
    let existentes = 0
    let aproximados = 0
    let vinculados = 0
    let sinCliente = 0
    let nuevos = 0
    let actualizados = 0
    for (const f of filas) {
      if (f.accion === 'error' || f.accion === 'omitido') continue
      if (f.accion === 'existente' || f.accion === 'alias') existentes++
      else if (f.accion === 'aproximado') aproximados++
      else if (f.accion === 'vinculado') vinculados++
      else if (f.accion === 'creado') nombresNuevos.add(f.clienteNombreOficial.toUpperCase())
      else if (f.accion === 'sin_cliente') sinCliente++
      if (f.paquete === 'nuevo') nuevos++
      else if (f.paquete === 'actualizado') actualizados++
    }
    return {
      totalFilas: v?.totalFilas ?? 0,
      clientesExistentes: existentes,
      clientesCreados: nombresNuevos.size,
      aproximados,
      vinculados,
      sinCliente,
      paquetesNuevos: nuevos,
      paquetesActualizados: actualizados,
      cajas: nuevos + actualizados,
      errores: v?.errores ?? [],
    }
  })

  function fail(error: unknown, fallback: string) {
    const e = error as { data?: { error?: string }; message?: string }
    const mensaje = e?.data?.error || e?.message || fallback
    toast.showNotification(mensaje, 'error')
    return mensaje
  }

  // Cambiar el número puede dejar fuera cajas que pertenecen a otra recepción.
  // Al volver a revisar el mismo lote conservamos las vinculaciones manuales.
  async function previsualizar(revisar = false) {
    const manual = modo.value === 'manual'
    if (manual ? !cajasManuales.value.length : !archivo.value) {
      previsualizacion.value = null
      return
    }
    cargando.value = true
    errorArchivo.value = ''
    resultado.value = null
    if (!revisar) decisiones.value = {}
    const numeroEnviado = errorRecepcion.value ? '' : numero.value
    try {
      previsualizacion.value = manual
        ? await ingresoCargaApi.previsualizarManual(cajasManuales.value, decisiones.value, numeroEnviado || undefined)
        : await ingresoCargaApi.previsualizar(archivo.value!, decisiones.value, numeroEnviado || undefined)
      numeroRevisado.value = numeroEnviado
    } catch (error) {
      if (!revisar) previsualizacion.value = null
      errorArchivo.value = fail(error, manual ? 'No se pudieron revisar las cajas' : 'No se pudo leer el archivo')
    } finally {
      cargando.value = false
    }
  }

  let resaltadoTimer: number | undefined
  function resaltar(wr: string) {
    recienCambiada.value = wr
    window.clearTimeout(resaltadoTimer)
    resaltadoTimer = window.setTimeout(() => {
      if (recienCambiada.value === wr) recienCambiada.value = null
    }, 1400)
  }

  function abrirVincular(fila: FilaIngreso) {
    filaEnEdicion.value = fila
  }

  function cerrarVincular() {
    filaEnEdicion.value = null
  }

  /** El operador eligió un cliente para esa caja. */
  function vincular(fila: FilaIngreso, cliente: ClienteMaster) {
    decisiones.value = { ...decisiones.value, [fila.wr]: { masterClienteId: cliente._id } }
    Object.assign(fila, {
      accion: 'vinculado' as AccionFila,
      clienteNombreOficial: cliente.nombreOficial,
      casillero: cliente.codigoCasillero,
      score: undefined,
      coincideCon: undefined,
      detalle: undefined,
    })
    filaEnEdicion.value = null
    resaltar(fila.wr)
  }

  /** El operador prefiere crear un cliente nuevo aunque haya un parecido. */
  function marcarComoNuevo(fila: FilaIngreso) {
    decisiones.value = { ...decisiones.value, [fila.wr]: { crearNuevo: true } }
    Object.assign(fila, {
      accion: 'creado' as AccionFila,
      clienteNombreOficial: fila.clienteNombreOficial || fila.cliente,
      casillero: '(se asignará)',
      score: undefined,
      coincideCon: undefined,
      detalle: undefined,
    })
    filaEnEdicion.value = null
    resaltar(fila.wr)
  }

  /** Las cajas escritas a mano pasan por la misma previsualización que el Excel. */
  function previsualizarManual() {
    modo.value = 'manual'
    return previsualizar()
  }

  function agregarCajaManual(caja: CajaManual) {
    if (modo.value === 'manual') previsualizacion.value = null
    cajasManuales.value = [...cajasManuales.value, { ...caja, wr: caja.wr.trim().replace(/\s+/g, '').toUpperCase(), mg: caja.mg.trim().replace(/\s+/g, '').toUpperCase() }]
  }

  function quitarCajaManual(indice: number) {
    cajasManuales.value = cajasManuales.value.filter((_, i) => i !== indice)
    if (modo.value !== 'manual') return
    previsualizacion.value = null
    if (!cajasManuales.value.length) {
      modo.value = 'archivo'
      archivo.value = null
    }
  }

  async function aplicar(): Promise<boolean> {
    if (!puedeAplicar.value) return false
    if (modo.value === 'archivo' && !archivo.value) return false
    aplicando.value = true
    try {
      resultado.value = modo.value === 'manual'
        ? await ingresoCargaApi.aplicarManual(cajasManuales.value, decisiones.value, numero.value || undefined)
        : await ingresoCargaApi.aplicar(archivo.value!, decisiones.value, numero.value || undefined)
      const { cajas, errores, clientesCreados } = resumen.value
      if (errores.length || !cajas) {
        toast.showNotification(`${cajas} cajas guardadas. Revisa el detalle de las filas omitidas.`, 'warning')
      } else {
        toast.showNotification(`Carga ingresada: ${cajas} cajas, ${clientesCreados} clientes nuevos`, 'success')
      }
      return true
    } catch (error) {
      fail(error, 'No se pudo ingresar la carga')
      return false
    } finally {
      aplicando.value = false
      confirmando.value = false
    }
  }

  function reiniciar() {
    recepcion.value = ''
    numeroRevisado.value = ''
    modo.value = 'archivo'
    cajasManuales.value = []
    cajaModalAbierta.value = false
    archivo.value = null
    previsualizacion.value = null
    resultado.value = null
    errorArchivo.value = ''
    decisiones.value = {}
    filaEnEdicion.value = null
    confirmando.value = false
  }

  watch(archivo, (file) => {
    previsualizacion.value = null
    resultado.value = null
    errorArchivo.value = ''
    decisiones.value = {}
    if (file) {
      modo.value = 'archivo'
      cajasManuales.value = []
      previsualizar()
    }
  })

  return {
    modo,
    recepcion,
    numero,
    errorRecepcion,
    revisarNumero,
    cajasManuales,
    cajaModalAbierta,
    agregarCajaManual,
    quitarCajaManual,
    previsualizarManual,
    archivo,
    previsualizacion,
    resultado,
    vista,
    resumen,
    aplicado,
    cargando,
    aplicando,
    confirmando,
    errorArchivo,
    puedeAplicar,
    decisiones,
    filaEnEdicion,
    recienCambiada,
    previsualizar,
    abrirVincular,
    cerrarVincular,
    vincular,
    marcarComoNuevo,
    aplicar,
    reiniciar,
  }
}
