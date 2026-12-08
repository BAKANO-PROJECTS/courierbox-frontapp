<script setup lang="ts">
/** Pagos de facturas, como "Pagos" en Tracking Premium: por verificar, verificados, devueltos, anulados y el CSV del banco. */
import { computed, nextTick, onMounted, ref } from 'vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppConfirmModal from '@/components/ui/AppConfirmModal.vue'
import { pagosFacturaApi, type PagoFactura } from '@/services/pagos_factura.api'
import { useToastStore } from '@/stores/toast.store'
import { formatCount, formatCurrency } from '@/utils/format'
import CargarCsv from './Conciliacion/CargarCsv.vue'
import { useConciliacion } from './Conciliacion/useConciliacion'
import PagosFiltros from './Pagos/PagosFiltros.vue'
import PagosTabla, { type AccionPago } from './Pagos/PagosTabla.vue'
import NuevoPagoModal from './Pagos/NuevoPagoModal.vue'
import { TABS } from './Pagos/pagos.utils'
import { usePagos } from './Pagos/usePagos'

const p = usePagos()
const csv = useConciliacion(p.cargar)
const toast = useToastStore()
const tab = ref<(typeof TABS)[number]['id'] | 'csv'>('por_verificar')
const tabs = [...TABS.map((t) => ({ id: t.id, label: t.label })), { id: 'csv' as const, label: 'Cargar CSV' }]
const tabActual = computed(() => TABS.find((t) => t.id === tab.value))

function elegirTab(id: typeof tab.value) {
  tab.value = id
  if (id !== 'csv') p.estado.value = id
}
// Flechas, Inicio y Fin mueven entre pestañas; la selección sigue al foco.
function teclaTab(e: KeyboardEvent, i: number) {
  const destino = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key]
  if (destino === undefined) return
  e.preventDefault()
  const siguiente = tabs[(destino + tabs.length) % tabs.length]!
  elegirTab(siguiente.id)
  nextTick(() => document.getElementById(`tab-${siguiente.id}`)?.focus())
}

const nuevoPago = ref(false)
function pagoCreado(pago: PagoFactura) {
  nuevoPago.value = false
  toast.showNotification(`${pago.numero} registrado, queda por verificar`, 'success')
  if (p.estado.value === 'por_verificar') p.cargar()
}

const enviando = ref('')
async function enviarEmail(pago: PagoFactura) {
  enviando.value = pago._id
  try {
    toast.showNotification(`Comprobante ${pago.numero} enviado a ${await pagosFacturaApi.enviarEmail(pago._id)}`, 'success')
  } catch (e: any) {
    toast.showNotification(e?.data?.error || e?.message || 'No se pudo enviar el email', 'error')
  } finally {
    enviando.value = ''
  }
}

// Una acción a la vez: verificar, devolver o anular uno, o verificar la selección.
const accion = ref<{ tipo: AccionPago | 'lote'; pago?: PagoFactura } | null>(null)
const motivo = ref('')
const procesando = ref(false)
const pideMotivo = computed(() => accion.value?.tipo === 'devolver' || accion.value?.tipo === 'anular')
const textos = computed(() => {
  const a = accion.value
  const pago = a?.pago ? `${a.pago.numero} por ${formatCurrency(a.pago.monto)}` : ''
  if (a?.tipo === 'lote') return { titulo: 'Verificar seleccionados', msg: `Se verificarán ${p.seleccionados.value.count} pago(s) por ${formatCurrency(p.seleccionados.value.monto)} y se registrará el ingreso de cada uno.`, boton: 'Verificar', variante: 'info' as const }
  if (a?.tipo === 'verificar') return { titulo: 'Verificar pago', msg: `¿El pago ${pago} llegó a la cuenta? Se registra el ingreso y se descuenta de sus facturas.`, boton: 'Sí, verificar', variante: 'info' as const }
  if (a?.tipo === 'devolver') return { titulo: 'Devolver pago', msg: `El pago ${pago} se devuelve al cliente. Si estaba verificado se reversa el ingreso y la factura vuelve a quedar pendiente.`, boton: 'Devolver', variante: 'warning' as const }
  return { titulo: 'Anular pago', msg: `El pago ${pago} se anula. Si estaba verificado se reversa el ingreso y la factura vuelve a quedar pendiente.`, boton: 'Anular', variante: 'danger' as const }
})

function abrirAccion(tipo: AccionPago | 'lote', pago?: PagoFactura) {
  motivo.value = ''
  accion.value = { tipo, pago }
}

async function confirmar() {
  const a = accion.value
  if (!a || (pideMotivo.value && motivo.value.trim().length < 3)) return
  procesando.value = true
  try {
    if (a.tipo === 'lote') await p.verificarSeleccionados()
    else if (a.tipo === 'verificar') await p.verificar(a.pago!._id)
    else await p.cerrar(a.pago!._id, a.tipo, motivo.value.trim())
    accion.value = null
  } catch (e) {
    toast.showNotification((e as Error)?.message || 'No se pudo completar la acción', 'error')
  } finally {
    procesando.value = false
  }
}

onMounted(() => {
  p.cargar()
  p.cargarCatalogos()
})
</script>

<template>
  <div class="pagos-view">
    <header class="cabecera">
      <div>
        <h1>Pagos</h1>
        <p>Verifica los pagos de facturas y concílialos con el banco.</p>
      </div>
      <AppButton size="sm" data-test="nuevo-pago" @click="nuevoPago = true"><i class="fa-solid fa-plus" aria-hidden="true" /> Nuevo pago</AppButton>
    </header>

    <div class="tabs" role="tablist" aria-label="Estado de los pagos">
      <button
        v-for="(t, i) in tabs" :id="`tab-${t.id}`" :key="t.id" type="button" role="tab"
        :aria-selected="tab === t.id" :tabindex="tab === t.id ? 0 : -1"
        @click="elegirTab(t.id)" @keydown="teclaTab($event, i)"
      >{{ t.label }}</button>
    </div>

    <div role="tabpanel" :aria-labelledby="`tab-${tab}`" class="panel">
      <CargarCsv v-if="tab === 'csv'" :file="csv.csvFile.value" :resultado="csv.csvResultado.value" :uploading="csv.uploadingCsv.value" @change="csv.setCsv" @submit="csv.subirCsv" />
      <template v-else>
        <PagosFiltros :filtros="p.filtros" :cuentas="p.cuentas.value" :agentes="p.agentes.value" @limpiar="p.limpiarFiltros" />
        <PagosTabla
          :pagos="p.pagos.value" :estado="p.estado.value" :cargando="p.cargando.value" :seleccion="p.seleccion.value" :todos="p.todos.value" :vacio="tabActual?.vacio ?? ''"
          :enviando="enviando" @alternar="p.alternar" @alternar-todos="p.alternarTodos" @accion="abrirAccion" @email="enviarEmail"
        />
        <footer class="pie" aria-live="polite">
          <span><strong>{{ formatCount(p.totales.value.count) }}</strong> pago(s) {{ tabActual?.label.toLowerCase() }} · <strong>{{ formatCurrency(p.totales.value.monto) }}</strong></span>
          <span v-if="p.paginas.value > 1" class="paginas">
            <button type="button" :disabled="p.page.value <= 1" aria-label="Página anterior" @click="p.page.value--"><i class="fa-solid fa-chevron-left" aria-hidden="true" /></button>
            {{ p.page.value }} / {{ p.paginas.value }}
            <button type="button" :disabled="p.page.value >= p.paginas.value" aria-label="Página siguiente" @click="p.page.value++"><i class="fa-solid fa-chevron-right" aria-hidden="true" /></button>
          </span>
          <AppButton v-if="p.estado.value === 'por_verificar' && p.seleccion.value.length" size="sm" data-test="verificar-seleccionados" @click="abrirAccion('lote')">
            Verificar seleccionados ({{ p.seleccionados.value.count }} · {{ formatCurrency(p.seleccionados.value.monto) }})
          </AppButton>
        </footer>
      </template>
    </div>

    <NuevoPagoModal :show="nuevoPago" :cuentas="p.cuentas.value" @close="nuevoPago = false" @creado="pagoCreado" />

    <AppConfirmModal
      :open="!!accion" :title="textos.titulo" :message="textos.msg" :variant="textos.variante" :confirm-label="textos.boton"
      loading-label="Guardando…" :confirm-loading="procesando" @cancel="accion = null" @confirm="confirmar"
    >
      <label v-if="pideMotivo" class="motivo">
        <span>Motivo</span>
        <textarea v-model="motivo" rows="3" maxlength="300" placeholder="Ej.: el depósito no llegó, pago duplicado…" data-test="pago-motivo" />
        <small v-if="motivo.trim().length < 3">Escribe el motivo para continuar.</small>
      </label>
    </AppConfirmModal>
  </div>
</template>

<style scoped lang="scss">
@use '@/styles/tokens/colors' as *;
@use '@/styles/tokens/space' as *;

.pagos-view { display: flex; flex-direction: column; gap: $space-4; padding: $space-6 0 $space-12; color: $fg-dark; }
.cabecera { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: $space-4;
  h1 { margin: 0 0 $space-1; font-size: 1.8rem; } p { margin: 0; color: $ink-400; } }

.tabs { display: flex; gap: $space-1; overflow-x: auto; border-bottom: 1px solid rgba($ink-500, 0.2); scrollbar-width: none;
  [role='tab'] { position: relative; flex: none; padding: $space-3 $space-4; border: 0; background: none; color: $ink-400; font: inherit; font-size: 0.92rem; cursor: pointer;
    &:hover { color: $fg-dark; }
    &:focus-visible { outline: 2px solid $brand-orange; outline-offset: -2px; border-radius: $radius-sm; }
    &[aria-selected='true'] { color: $brand-orange;
      &::after { content: ''; position: absolute; inset: auto 0 0; border-block-end: 3px solid $brand-orange; } } } }

.panel { display: flex; flex-direction: column; gap: $space-4; }
.pie { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: $space-3; padding: $space-3 $space-4; border-radius: $radius-md; background: $ink-900; border: 1px solid rgba($ink-500, 0.15); color: $ink-300; font-size: 0.9rem;
  strong { color: $fg-dark; font-variant-numeric: tabular-nums; } }
.paginas { display: inline-flex; align-items: center; gap: $space-2; font-variant-numeric: tabular-nums;
  button { width: 34px; height: 34px; border-radius: $radius-sm; border: 1px solid rgba($ink-500, 0.25); background: transparent; color: $fg-dark; cursor: pointer; &:disabled { opacity: 0.4; cursor: not-allowed; } } }

.motivo { display: flex; flex-direction: column; gap: 6px; margin-top: $space-3; text-align: left; color: $ink-400; font-size: 0.8rem;
  textarea { resize: vertical; min-height: 80px; padding: $space-3; border-radius: $radius-sm; border: 1px solid rgba($ink-500, 0.3); background: $ink-850; color: $fg-dark; font: inherit; font-size: 0.9rem;
    &:focus-visible { outline: 2px solid $brand-orange; outline-offset: 1px; } }
  small { color: $signal-amber; } }
</style>
