import { computed, reactive, ref, watch } from 'vue'
import { pagosFacturaApi, type ClientePorPagar, type FacturaPorPagar } from '@/services/pagos_factura.api'
import { revisarReparto } from './pagos.utils'

// Ecuador es UTC-5 todo el año: el "hoy" del operador, no el de UTC.
const hoyEcuador = () => new Date(Date.now() - 5 * 3600_000).toISOString().slice(0, 10)

/** "Nuevo pago": cliente → sus facturas con saldo → cuánto va a cada una → datos del pago. */
export function useNuevoPago() {
  const q = ref('')
  const clientes = ref<ClientePorPagar[]>([])
  const buscando = ref(false)
  const cliente = ref<ClientePorPagar | null>(null)
  const facturas = ref<FacturaPorPagar[]>([])
  const cargandoFacturas = ref(false)
  const montos = reactive<Record<string, number>>({})
  const datos = reactive({ cuentaBancariaId: '', tipo: 'transferencia', fecha: hoyEcuador(), referencia: '', nota: '' })
  const comprobante = ref<File | null>(null)
  const guardando = ref(false)
  const error = ref('')

  const reparto = computed(() => revisarReparto(facturas.value, montos))

  let espera: ReturnType<typeof setTimeout> | undefined
  watch(q, (texto) => {
    clearTimeout(espera)
    if (texto.trim().length < 2) return void (clientes.value = [])
    espera = setTimeout(async () => {
      buscando.value = true
      try {
        clientes.value = await pagosFacturaApi.buscarClientes(texto.trim())
      } finally {
        buscando.value = false
      }
    }, 300)
  })

  async function elegirCliente(c: ClientePorPagar | null) {
    cliente.value = c
    facturas.value = []
    for (const k of Object.keys(montos)) delete montos[k]
    if (!c) return
    cargandoFacturas.value = true
    try {
      facturas.value = await pagosFacturaApi.facturasDeCliente(c._id)
      // Por defecto se cobra la más antigua completa; el resto se ajusta a mano.
      if (facturas.value.length === 1) montos[facturas.value[0]!._id] = facturas.value[0]!.saldo
    } finally {
      cargandoFacturas.value = false
    }
  }

  const saldoCompleto = (f: FacturaPorPagar) => (montos[f._id] = f.saldo)

  function reiniciar() {
    q.value = ''
    clientes.value = []
    elegirCliente(null)
    Object.assign(datos, { cuentaBancariaId: '', tipo: 'transferencia', fecha: hoyEcuador(), referencia: '', nota: '' })
    comprobante.value = null
    error.value = ''
  }

  async function guardar() {
    error.value = reparto.value.error
    if (error.value) return null
    const form = new FormData()
    form.append('facturas', JSON.stringify(facturas.value.filter((f) => Number(montos[f._id]) > 0).map((f) => ({ facturaId: f._id, monto: Number(montos[f._id]) }))))
    for (const [k, v] of Object.entries(datos)) if (v) form.append(k, v)
    if (comprobante.value) form.append('comprobante', comprobante.value)
    guardando.value = true
    try {
      return await pagosFacturaApi.crear(form)
    } catch (e) {
      error.value = (e as Error)?.message || 'No se pudo registrar el pago'
      return null
    } finally {
      guardando.value = false
    }
  }

  return { q, clientes, buscando, cliente, facturas, cargandoFacturas, montos, datos, comprobante, guardando, error, reparto, elegirCliente, saldoCompleto, reiniciar, guardar }
}
