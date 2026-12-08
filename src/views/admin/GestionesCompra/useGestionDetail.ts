import { ref, computed, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { gestionesCompraAPI } from '@/services/gestiones_compra.api'
import { useToastStore } from '@/stores/toast.store'
import type { GestionCompra } from '@/services/gestiones_compra.api'
import { formatDate as formatCalendarDate, formatDateTime as formatInstant } from '@/utils/format'
import type { AbonoPayload } from './AbonoModal.vue'

const paymentLabels: Record<string, string> = {
  pendiente: 'Pendiente',
  verificando: 'Verificando',
  parcial: 'Pago parcial',
  confirmado: 'Confirmado',
  rechazado: 'Rechazado',
  reembolsado: 'Reembolsado',
}
export function paymentLabel(value?: string) { return paymentLabels[value || 'pendiente'] || value || 'Pendiente' }

const metodoLabels: Record<string, string> = {
  efectivo: 'Efectivo',
  transferencia: 'Transferencia',
  tarjeta: 'Tarjeta',
  deposito: 'Depósito',
  otro: 'Otro',
}
export function metodoLabel(value?: string) { return metodoLabels[value || 'otro'] || 'Otro' }

export const estados = [
  { value: 'borrador', label: 'Borrador' },
  { value: 'activa', label: 'Activa' },
  { value: 'completado', label: 'Completado' },
  { value: 'cancelado', label: 'Cancelado' },
]

export function estadoLabel(e: string) {
  return { borrador: 'Borrador', activa: 'Activa', completado: 'Completado', cancelado: 'Cancelado' }[e] ?? e
}
/** `fechaEntregaTentativa` is a calendar day; the audit trail is a real instant. */
export const formatDate = (iso: string) =>
  formatCalendarDate(iso, { day: '2-digit', month: 'long', year: 'numeric' })
export const formatDateTime = (iso: string) => formatInstant(iso, { dateStyle: 'short', timeStyle: 'short' })

export function useGestionDetail() {
  const route = useRoute()
  const toast = useToastStore()

  const gestion = ref<GestionCompra | null>(null)
  const loading = ref(true)
  const confirming = ref(false)
  const notifying = ref(false)
  const confirmingPayment = ref(false)
  const markingPurchased = ref(false)
  const changingEstado = ref(false)
  const showAbonoModal = ref(false)
  const savingAbono = ref(false)

  const id = computed(() => route.params.id as string)

  const contacto = computed(() => typeof gestion.value?.contactoId === 'object' ? gestion.value.contactoId as any : null)
  const asesor = computed(() => typeof gestion.value?.asesorId === 'object' ? gestion.value.asesorId as any : null)
  const cuenta = computed(() => typeof gestion.value?.cuentaBancariaId === 'object' ? gestion.value.cuentaBancariaId as any : null)
  const cuentaText = computed(() => cuenta.value ? `${cuenta.value.banco} · ${cuenta.value.numeroCuenta}` : '—')
  const margin = computed(() => (gestion.value?.valorTotal ?? 0) - (gestion.value?.valorComision ?? 0) - (gestion.value?.costoVenta ?? 0))

  /** What the client still owes: the reserva was paid up front, so it comes off too. */
  const saldoPendiente = computed(() => {
    const g = gestion.value
    const debe = (g?.valorTotal ?? 0) - (g?.valorReserva ?? 0) - Number(g?.valorPagado ?? 0)
    return Math.max(0, Math.round(debe * 100) / 100)
  })
  const pagado = computed(() => Math.round(((gestion.value?.valorTotal ?? 0) - saldoPendiente.value) * 100) / 100)
  const abonos = computed(() => gestion.value?.abonos ?? [])
  const puedeAbonar = computed(
    () => saldoPendiente.value > 0 && !['rechazado', 'reembolsado'].includes(gestion.value?.estadoPago ?? ''),
  )

  const viewUrl = computed(() => `${window.location.origin}/compra/${gestion.value?.viewToken ?? ''}`)

  async function loadGestion() {
    loading.value = true
    try { gestion.value = await gestionesCompraAPI.getById(id.value) }
    finally { loading.value = false }
  }

  /** Refreshes without flipping `loading`, so the page doesn't drop to the skeleton after every action. */
  async function reload() {
    gestion.value = await gestionesCompraAPI.getById(id.value)
  }

  async function confirmarReserva() {
    confirming.value = true
    try {
      await gestionesCompraAPI.confirmarReserva(id.value)
      await reload()
      toast.showNotification('Reserva confirmada', 'success')
    } catch (e: any) { toast.showNotification(e?.message ?? 'Error', 'error') }
    finally { confirming.value = false }
  }

  /** Settles whatever is left, rather than the full price — part of it may be paid. */
  async function confirmarPago() {
    if (!gestion.value) return
    confirmingPayment.value = true
    try {
      await gestionesCompraAPI.confirmarPago(id.value, saldoPendiente.value)
      await reload()
      toast.showNotification('Pago confirmado y registrado en reportes', 'success')
    } catch (e: any) { toast.showNotification(e?.message ?? 'No se pudo confirmar el pago', 'error') }
    finally { confirmingPayment.value = false }
  }

  async function registrarAbono(payload: AbonoPayload) {
    savingAbono.value = true
    try {
      await gestionesCompraAPI.registrarAbono(id.value, payload)
      await reload()
      showAbonoModal.value = false
      toast.showNotification('Abono registrado', 'success')
    } catch (e: any) { toast.showNotification(e?.message ?? 'No se pudo registrar el abono', 'error') }
    finally { savingAbono.value = false }
  }

  async function marcarComprada() {
    markingPurchased.value = true
    try {
      await gestionesCompraAPI.marcarComprada(id.value)
      await reload()
      toast.showNotification('Compra registrada en la bitácora', 'success')
    } catch (e: any) { toast.showNotification(e?.message ?? 'No se pudo actualizar la compra', 'error') }
    finally { markingPurchased.value = false }
  }

  async function cambiarEstado(estado: string) {
    changingEstado.value = true
    try {
      await gestionesCompraAPI.update(id.value, { estado: estado as any })
      await reload()
      toast.showNotification('Estado actualizado', 'success')
    } catch (e: any) { toast.showNotification(e?.message ?? 'Error', 'error') }
    finally { changingEstado.value = false }
  }

  async function reNotificar() {
    notifying.value = true
    try {
      await gestionesCompraAPI.reNotificar(id.value)
      toast.showNotification('Notificación reenviada', 'success')
      await reload()
    } catch (e: any) { toast.showNotification(e?.message ?? 'Error', 'error') }
    finally { notifying.value = false }
  }

  function copyLink() {
    navigator.clipboard.writeText(viewUrl.value)
    toast.showNotification('Enlace copiado', 'success')
  }

  onMounted(loadGestion)

  return {
    gestion, loading, confirming, notifying, confirmingPayment, markingPurchased, changingEstado,
    showAbonoModal, savingAbono, contacto, asesor, cuentaText, margin, saldoPendiente, pagado,
    abonos, puedeAbonar, viewUrl, confirmarReserva, confirmarPago, registrarAbono, marcarComprada,
    cambiarEstado, reNotificar, copyLink,
  }
}
