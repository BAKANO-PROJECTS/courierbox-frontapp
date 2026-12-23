import { computed, onScopeDispose, watch, type Ref } from 'vue'
import type { FacturaDetalle, FacturaEmitida, FacturaHistorial } from '@/services/facturacion.api'
import { puedeConsultarSri } from './facturacion.ui'

type Seguimiento = {
  vista: Ref<string>
  lastFactura: Ref<FacturaEmitida | null>
  facturaAbierta: Ref<FacturaDetalle | null>
  facturas: Ref<FacturaHistorial[]>
  ocupado: () => boolean
  consultarSri: (id: string) => Promise<void>
  consultarDetalle: (id: string) => Promise<void>
  consultarHistorial: () => Promise<void>
}

function enProceso(f: FacturaHistorial | FacturaEmitida) {
  return f.estadoSri === 'firmado' || f.estadoSri === 'enviado'
}

const esperas = [5000, 10000, 20000, 30000, 60000]

/** Una consulta por vez. Solo el comprobante o detalle activo consulta Contífico. */
export function useSeguimientoSri(deps: Seguimiento) {
  const visible = computed(() => deps.facturaAbierta.value ?? deps.lastFactura.value)
  const id = computed(() => deps.facturaAbierta.value?._id ?? deps.lastFactura.value?.facturaId)
  const historial = computed(() => deps.vista.value === 'facturadas' && deps.facturas.value.some(enProceso))
  const intentos = new Map<string, number>()
  let timer: number | undefined
  let consultando = false
  let cerrado = false
  let ronda = 0

  function enfocar() {
    const f = visible.value
    const clave = id.value
    if (!clave || !f || (intentos.get(clave) ?? 0) >= esperas.length) return
    if ('estado' in f && (f.estado === 'anulada' || f.estado === 'cancelada')) return
    if (f.estadoCorreo === 'pendiente' || (puedeConsultarSri(f) && f.estadoSri !== 'rechazado')) return clave
  }

  function programar() {
    window.clearTimeout(timer)
    if (cerrado || document.hidden || consultando) return
    const clave = enfocar()
    if (!clave && !historial.value) return
    const espera = clave ? esperas[intentos.get(clave) ?? 0] : ronda === 0 ? 8000 : ronda < 5 ? 30000 : 60000
    timer = window.setTimeout(actualizar, espera)
  }

  async function actualizar() {
    if (cerrado || document.hidden || consultando) return
    if (deps.ocupado()) return programar()
    consultando = true
    try {
      const clave = enfocar()
      const f = visible.value
      if (clave && f) {
        const intento = (intentos.get(clave) ?? 0) + 1
        intentos.set(clave, intento)
        if (enProceso(f)) await deps.consultarSri(clave)
        else await deps.consultarDetalle(clave)
        if (intento === esperas.length) {
          for (const actual of [deps.lastFactura.value, deps.facturaAbierta.value]) {
            if (actual?.estadoCorreo === 'pendiente' && ('_id' in actual ? actual._id : actual.facturaId) === clave) {
              actual.estadoCorreo = 'sin_confirmar'
            }
          }
        }
      }
      if (cerrado || document.hidden || deps.ocupado()) return
      // Las demás facturas las revisa la tarea programada del servidor.
      if (historial.value && deps.facturas.value.some(x => x._id !== clave && enProceso(x))) {
        ronda++
        await deps.consultarHistorial()
      }
    } finally {
      consultando = false
      programar()
    }
  }

  watch([id, historial], programar, { immediate: true })
  document.addEventListener('visibilitychange', programar)
  onScopeDispose(() => {
    cerrado = true
    document.removeEventListener('visibilitychange', programar)
    window.clearTimeout(timer)
  })
}
