<template>
  <div class="envios">
    <header class="head">
      <div>
        <h1>Envíos</h1>
        <p>Registra deliveries locales o interprovinciales, asigna motorizados y controla lo por cobrar.</p>
      </div>
      <button class="btn primary" @click="openCreate"><i class="fa-solid fa-plus" aria-hidden="true" /> Nuevo envío</button>
    </header>

    <!-- Summary -->
    <AppSkeleton v-if="loading" variant="card" height="84px" />
    <section v-else class="summary">
      <article class="s-card"><span>Total envíos</span><strong>{{ envios.length }}</strong></article>
      <article class="s-card accent"><span>Por cobrar (no entregados)</span><strong>${{ money(porCobrar) }}</strong></article>
      <article class="s-card"><span>Cobrado (entregados)</span><strong>${{ money(cobrado) }}</strong></article>
      <article class="s-card"><span>Pendientes de asignar</span><strong>{{ sinAsignar }}</strong></article>
    </section>

    <!-- Por asignar: compras recibidas en bodega sin envío -->
    <section v-if="porAsignar.length" class="por-asignar">
      <div class="pa-head">
        <h2><i class="fa-solid fa-box-open" aria-hidden="true" /> Por asignar <span class="pa-count">{{ porAsignar.length }}</span></h2>
        <p>Compras recibidas en bodega, listas para generar el envío y asignar un motorizado.</p>
      </div>
      <div class="pa-list">
        <article v-for="g in porAsignar" :key="g._id" class="pa-card">
          <div class="pa-info">
            <strong>{{ gClienteNombre(g) }}</strong>
            <span>{{ g.paginaCompra || 'Compra' }} · ${{ money(g.valorTotal) }}</span>
          </div>
          <button class="btn primary sm" @click="generarDesdeCompra(g)"><i class="fa-solid fa-truck-fast" /> Generar envío</button>
        </article>
      </div>
    </section>

    <!-- Filters -->
    <div class="tabs">
      <button v-for="t in tabsList" :key="t.key" :class="{ active: tab === t.key }" @click="tab = t.key">{{ t.label }}</button>
    </div>

    <div v-if="loading" aria-busy="true"><AppSkeleton variant="card" :count="4" gap="0.75rem" /></div>

    <template v-else>
      <p v-if="!filtered.length" class="empty">No hay envíos en esta vista.</p>
      <div v-else class="list">
        <article v-for="e in filtered" :key="e._id" class="card">
          <div class="card-top">
            <div>
              <strong>{{ e.clienteNombre }}</strong>
              <span class="dir">{{ e.clienteDireccion }}</span>
            </div>
            <span class="badge" :class="`estado-${e.estado}`">{{ estadoLabel(e.estado) }}</span>
          </div>
          <div class="card-meta">
            <span class="modo"><i class="fa-solid" :class="e.modo === 'interprovincial' ? 'fa-route' : 'fa-motorcycle'" /> {{ e.modo === 'interprovincial' ? 'Interprovincial' : 'Local' }}</span>
            <span class="valor">${{ money(e.valorCobrado) }}</span>
          </div>
          <div class="card-assign">
            <template v-if="e.modo === 'local'">
              <label>Motorizado</label>
              <AppSelect
                size="sm"
                :model-value="asignadoId(e)"
                :options="[{ value: '', label: '— Sin asignar —' }, ...motorizados.map((m) => ({ value: m._id, label: m.name }))]"
                :disabled="e.estado === 'entregado'"
                @update:model-value="(v) => onAssign(e, v)"
              />
            </template>
            <template v-else>
              <span class="prov"><i class="fa-solid fa-truck" /> {{ e.proveedorUtilizado || e.trayectoLocal?.proveedorNombre || 'Proveedor externo' }}</span>
              <a v-if="e.guiaUrl" :href="e.guiaUrl" target="_blank" rel="noopener" class="guia-link"><i class="fa-solid fa-file-arrow-down" /> Guía</a>
            </template>
            <span v-if="e.estado === 'entregado' && e.fotoEntregaUrl" class="ev"><i class="fa-solid fa-camera" /> Evidencia</span>
          </div>
        </article>
      </div>
    </template>

    <NuevoEnvioModal
      :open="showCreate"
      :desde="desde"
      :motorizados="motorizados"
      :proveedores="proveedores"
      @close="showCreate = false"
      @created="onCreated"
    />
  </div>
</template>

<script setup lang="ts">
import AppSelect from "@/components/ui/AppSelect.vue";
import { computed, onMounted, ref } from 'vue'
import AppSkeleton from '@/components/ui/AppSkeleton.vue'
import { enviosApi, type EnvioDomicilio, type Motorizado } from '@/services/envios.api'
import { proveedoresApi, type Proveedor } from '@/services/proveedores.api'
import { gestionesCompraAPI, type GestionCompra } from '@/services/gestiones_compra.api'
import { useToastStore } from '@/stores/toast.store'
import NuevoEnvioModal from './Envios/NuevoEnvioModal.vue'

const toast = useToastStore()
const loading = ref(true)
const envios = ref<EnvioDomicilio[]>([])
const motorizados = ref<Motorizado[]>([])
const proveedores = ref<Proveedor[]>([])
const gestiones = ref<GestionCompra[]>([])
const tab = ref<'todos' | 'pendientes' | 'entregados'>('todos')
const showCreate = ref(false)
/** La compra recibida desde la que se genera el envío, o null para uno en blanco. */
const desde = ref<GestionCompra | null>(null)

const tabsList = [
  { key: 'todos' as const, label: 'Todos' },
  { key: 'pendientes' as const, label: 'Por entregar' },
  { key: 'entregados' as const, label: 'Entregados' },
]

function money(v: unknown) { return (Number(v) || 0).toFixed(2) }
function estadoLabel(e: string) {
  return { pendiente: 'Pendiente', asignado: 'Asignado', en_ruta: 'En ruta', entregado: 'Entregado', fallido: 'Fallido' }[e] ?? e
}
function asignadoId(e: EnvioDomicilio) {
  const a = e.asignadoA
  return typeof a === 'object' && a ? a._id : (typeof a === 'string' ? a : '')
}

const filtered = computed(() => {
  if (tab.value === 'pendientes') return envios.value.filter((e) => e.estado !== 'entregado')
  if (tab.value === 'entregados') return envios.value.filter((e) => e.estado === 'entregado')
  return envios.value
})
// Purchases physically received in bodega that don't have a delivery yet.
const linkedGestionIds = computed(() => new Set(envios.value.map((e) => (e.gestionCompraId ? String(e.gestionCompraId) : '')).filter(Boolean)))
const porAsignar = computed(() =>
  gestiones.value.filter((g) => {
    const received = g.estadoBodega ? g.estadoBodega === 'recibida' : g.stage === 'comprada'
    return received && !linkedGestionIds.value.has(String(g._id))
  })
)
function gClienteNombre(g: GestionCompra) { return typeof g.contactoId === 'object' && g.contactoId ? g.contactoId.nombre : 'Cliente' }

const porCobrar = computed(() => envios.value.filter((e) => e.estado !== 'entregado').reduce((s, e) => s + (Number(e.valorCobrado) || 0), 0))
const cobrado = computed(() => envios.value.filter((e) => e.estado === 'entregado').reduce((s, e) => s + (Number(e.valorCobrado) || 0), 0))
const sinAsignar = computed(() => envios.value.filter((e) => e.modo === 'local' && !asignadoId(e) && e.estado !== 'entregado').length)

function openCreate() {
  desde.value = null
  showCreate.value = true
}

// Generate a delivery from a received purchase (prefill client data).
function generarDesdeCompra(g: GestionCompra) {
  desde.value = g
  showCreate.value = true
}

async function onCreated() {
  showCreate.value = false
  await load()
}

async function load() {
  loading.value = true
  try {
    const [enviosRes, motosRes, gestRes] = await Promise.all([
      enviosApi.list({ limit: 200 }),
      enviosApi.listMotorizados(),
      gestionesCompraAPI.list({ limit: 100 }),
    ])
    envios.value = enviosRes.envios
    motorizados.value = motosRes.motorizados
    gestiones.value = gestRes.gestiones
  } finally {
    loading.value = false
  }
  try {
    const provRes = await proveedoresApi.list({ limit: 200 })
    proveedores.value = provRes.proveedores
  } catch { /* proveedores opcional */ }
}

async function onAssign(e: EnvioDomicilio, motorizadoId: string) {
  if (!motorizadoId) return
  try {
    await enviosApi.asignar(e._id, motorizadoId)
    toast.showNotification('Motorizado asignado', 'success')
    await load()
  } catch (err: any) {
    toast.showNotification(err?.message ?? 'No se pudo asignar', 'error')
  }
}

onMounted(load)
</script>

<style scoped lang="scss">
@use '@/styles/tokens/colors' as *;
@use '@/styles/tokens/space' as *;

.envios { display: flex; flex-direction: column; gap: $space-5; }
.head { display: flex; align-items: flex-end; justify-content: space-between; gap: $space-4; flex-wrap: wrap; }
.head h1 { margin: 0 0 4px; color: $fg-dark; font-size: 1.5rem; }
.head p { margin: 0; color: $ink-300; max-width: 620px; }

.summary { display: flex; flex-wrap: wrap; gap: $space-3; }
.s-card { flex: 1 1 180px; background: $ink-900; border: 1px solid rgba($ink-500, 0.14); border-radius: 16px; padding: $space-4; display: flex; flex-direction: column; gap: 6px; }
.s-card span { color: $ink-400; font-size: 0.74rem; text-transform: uppercase; letter-spacing: 0.05em; }
.s-card strong { color: $fg-dark; font-size: 1.3rem; }
.s-card.accent { border-color: rgba($brand-orange, 0.3); }
.s-card.accent strong { color: $brand-orange-text; }

.por-asignar { background: rgba($brand-orange, 0.06); border: 1px solid rgba($brand-orange, 0.22); border-radius: 16px; padding: $space-4 $space-5; display: flex; flex-direction: column; gap: $space-3; }
.pa-head h2 { display: flex; align-items: center; gap: $space-2; margin: 0 0 4px; color: $fg-dark; font-size: 1.1rem; i { color: $brand-orange-text; } }
.pa-count { background: $brand-orange; color: #06060A; border-radius: 999px; font-size: 0.72rem; padding: 2px 9px; font-weight: 800; }
.pa-head p { margin: 0; color: $ink-300; font-size: 0.86rem; }
.pa-list { display: flex; flex-direction: column; gap: $space-2; }
.pa-card { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: $space-3; background: $ink-900; border: 1px solid $ink-700; border-radius: 12px; padding: $space-3 $space-4; .btn { flex: none; white-space: nowrap; } }
.pa-info { display: flex; flex-direction: column; gap: 2px; min-width: 0; flex: 1 1 160px; overflow-wrap: anywhere; }
.pa-info strong { color: $fg-dark; }
.pa-info span { color: $ink-400; font-size: 0.82rem; }
.tabs { display: flex; gap: $space-2; flex-wrap: wrap; }
.tabs button { padding: $space-2 $space-4; border-radius: 10px; background: $ink-900; border: 1px solid $ink-700; color: $ink-300; cursor: pointer; font-weight: 700; &.active { border-color: $brand-orange; color: $brand-orange-text; background: rgba($brand-orange, 0.08); } }

.list { display: flex; flex-direction: column; gap: $space-3; }
.card { background: $ink-900; border: 1px solid $ink-700; border-radius: 14px; padding: $space-4; display: flex; flex-direction: column; gap: $space-3; }
.card-top { display: flex; align-items: flex-start; justify-content: space-between; gap: $space-3; }
.card-top strong { color: $fg-dark; display: block; }
.dir { color: $ink-400; font-size: 0.84rem; }
.card-meta { display: flex; align-items: center; justify-content: space-between; gap: $space-3; }
.modo { color: $ink-300; font-size: 0.85rem; i { color: $brand-orange-text; margin-right: 6px; } }
.valor { color: $brand-orange-text; font-weight: 800; }
.card-assign { display: flex; align-items: center; gap: $space-3; flex-wrap: wrap; border-top: 1px solid $ink-700; padding-top: $space-3; }
.card-assign label { color: $ink-400; font-size: 0.8rem; }
.card-assign select { background: $ink-1000; border: 1px solid $ink-600; color: $fg-dark; border-radius: 8px; padding: 6px 10px; font-family: inherit; }
.prov { color: $ink-300; font-size: 0.85rem; i { color: $brand-orange-text; margin-right: 6px; } }
.guia-link, .ev { color: $brand-orange-text; font-size: 0.82rem; text-decoration: none; display: inline-flex; align-items: center; gap: 6px; }
.ev { color: $signal-green-text; }
.badge { padding: 3px 10px; border-radius: 999px; font-size: 0.72rem; font-weight: 700; background: $ink-700; color: $ink-300; }
.badge.estado-entregado { background: rgba(43,187,146,0.15); color: $signal-green-text; }
.badge.estado-en_ruta { background: rgba(240,138,31,0.16); color: $brand-orange-text; }
.badge.estado-asignado { background: rgba(84,132,255,0.16); color: $signal-blue-text; }
.empty { color: $ink-400; text-align: center; padding: $space-6 0; }

.btn { display: inline-flex; align-items: center; gap: $space-2; border-radius: 12px; padding: $space-3 $space-4; font-weight: 700; cursor: pointer; border: 1px solid transparent; }
.btn.primary { background: $brand-orange; color: #06060A; &:disabled { opacity: 0.5; cursor: not-allowed; } }

</style>
