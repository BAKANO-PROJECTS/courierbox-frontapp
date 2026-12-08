<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { adminApi } from '@/services/admin.api'
import { useToastStore } from '@/stores/toast.store'
import AppSkeleton from '@/components/ui/AppSkeleton.vue'
import ProduccionForm from './Produccion/ProduccionForm.vue'
import ProduccionFiltros from './Produccion/ProduccionFiltros.vue'
import { deltaPct, libras, mesLabel, money, rangoDe, type Periodo, type Rango } from './Produccion/produccion.utils'

const toastStore = useToastStore()
const loading = ref(false)
const items = ref<any[]>([])
const total = ref(0)
const summary = ref({ facturado: 0, ventaCourier: 0, ventaGestionCompra: 0, ventaVentas: 0, libras: 0, clientesNuevos: 0, dias: 0 })
const comparativo = ref<any[]>([])

const periodo = ref<Periodo>('mes')
const rangoManual = ref<Rango>({ desde: '', hasta: '' })
/** The range the API gets; null keeps the old "last 30 days registered" window. */
const rango = computed<Rango | null>(() => {
  if (periodo.value !== 'rango') return rangoDe(periodo.value)
  const { desde, hasta } = rangoManual.value
  return desde || hasta ? { desde, hasta } : null
})
const etiquetaPeriodo = computed(() => {
  if (!rango.value) return '30 días'
  const { desde, hasta } = rango.value
  return `${desde ? fechaDia(desde) : '…'} – ${hasta ? fechaDia(hasta) : 'hoy'}`
})

/** Days are stored at UTC midnight: read them in UTC so they don't slip to the day before. */
function fechaDia(value: string) {
  return new Date(value.length === 10 ? `${value}T00:00:00Z` : value).toLocaleDateString('es-EC', { timeZone: 'UTC' })
}

async function load() {
  loading.value = true
  const params = new URLSearchParams()
  if (rango.value?.desde) params.set('desde', rango.value.desde)
  if (rango.value?.hasta) params.set('hasta', rango.value.hasta)
  const qs = params.toString()
  try {
    const [list, sum, comp] = await Promise.all([
      adminApi.getData(`v1/produccion?limit=200${qs ? `&${qs}` : ''}`),
      adminApi.getData(`v1/produccion/resumen${qs ? `?${qs}` : ''}`),
      adminApi.getData('v1/produccion/comparativo?meses=12'),
    ])
    items.value = list.items || []
    total.value = list.total ?? items.value.length
    summary.value = { facturado: 0, ventaCourier: 0, ventaGestionCompra: 0, ventaVentas: 0, libras: 0, clientesNuevos: 0, dias: 0, ...(sum.resumen || {}) }
    comparativo.value = comp.items || []
  } catch (e: any) {
    toastStore.showNotification(e.message || 'Error al cargar', 'error')
  } finally {
    loading.value = false
  }
}

watch(rango, load, { deep: true })
onMounted(load)
</script>

<template>
  <div class="page-shell">
    <div class="page-header">
      <div>
        <h2 class="page-title">Ventas diarias</h2>
        <p class="page-subtitle">Registro diario de lo facturado por courier, gestión de compra y ventas</p>
      </div>
    </div>

    <ProduccionFiltros v-model:periodo="periodo" v-model:rango="rangoManual" />

    <div v-if="loading" class="stats-grid" aria-busy="true">
      <AppSkeleton v-for="n in 6" :key="n" variant="card" height="96px" />
    </div>
    <div v-else class="stats-grid">
      <article class="stat-card total">
        <span>Facturado ({{ etiquetaPeriodo }})</span><strong>{{ money(summary.facturado) }}</strong>
      </article>
      <article class="stat-card"><span>Courier</span><strong>{{ money(summary.ventaCourier) }}</strong></article>
      <article class="stat-card"><span>Gestión de compra</span><strong>{{ money(summary.ventaGestionCompra) }}</strong></article>
      <article class="stat-card"><span>Ventas</span><strong>{{ money(summary.ventaVentas) }}</strong></article>
      <article class="stat-card libras-card"><span>Libras</span><strong>{{ libras(summary.libras) }}</strong></article>
      <article class="stat-card"><span>Clientes nuevos</span><strong>{{ summary.clientesNuevos || 0 }}</strong></article>
    </div>

    <ProduccionForm @saved="load" />

    <section class="panel">
      <h3>Contraste mensual de libras</h3>
      <p class="section-hint">Libras alimentadas cada mes y su variación respecto al mes anterior.</p>
      <div v-if="loading" class="month-grid" aria-busy="true">
        <AppSkeleton v-for="n in 6" :key="n" variant="card" height="110px" />
      </div>
      <p v-else-if="!comparativo.length" class="empty">Aún no hay datos para comparar.</p>
      <div v-else class="month-grid">
        <article v-for="row in comparativo" :key="`${row.anio}-${row.mes}`" class="month-card">
          <header>{{ mesLabel(row.mes, row.anio) }}</header>
          <strong class="month-libras">{{ libras(row.libras) }}</strong>
          <span
            class="month-delta"
            :class="{ up: (row.deltaLibras || 0) > 0, down: (row.deltaLibras || 0) < 0 }"
          >
            {{ deltaPct(row.deltaPct) }} vs. mes anterior
          </span>
          <footer>{{ money(row.facturado) }} · {{ row.dias }} días</footer>
        </article>
      </div>
    </section>

    <section class="panel">
      <h3>Registros del periodo</h3>
      <p class="count">{{ total }} {{ total === 1 ? 'día registrado' : 'días registrados' }}<template v-if="items.length < total"> · mostrando {{ items.length }}</template></p>
      <div v-if="loading" class="list" aria-busy="true">
        <AppSkeleton variant="table-row" :count="5" gap="0.75rem" height="64px" />
      </div>
      <p v-else-if="!items.length" class="empty">No hay ventas registradas en este periodo.</p>
      <div v-else class="list">
        <article v-for="item in items" :key="item._id" class="list-row">
          <div>
            <strong>{{ fechaDia(item.fecha) }}</strong>
            <p>{{ item.supervisorNombre || 'Sin responsable' }}</p>
          </div>
          <div class="breakdown">
            <span>Courier {{ money(item.ventaCourier) }}</span>
            <span>Compra {{ money(item.ventaGestionCompra) }}</span>
            <span>Ventas {{ money(item.ventaVentas) }}</span>
          </div>
          <div class="row-total">
            <strong>{{ money(item.facturado) }}</strong>
            <p>{{ item.clientesNuevos || 0 }} clientes</p>
          </div>
        </article>
      </div>
    </section>
  </div>
</template>

<style scoped lang="scss">
@use '@/styles/tokens/colors' as *;
@use '@/styles/tokens/space' as *;
@use '@/styles/tokens/motion' as *;

.page-shell { display: flex; flex-direction: column; gap: $space-6; }
.page-header { display: flex; justify-content: space-between; align-items: flex-end; gap: $space-4; flex-wrap: wrap; }

.stats-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: $space-4; }
.panel, .stat-card, .list-row { background: rgba($ink-900, .7); border: 1px solid rgba($ink-500, .12); border-radius: $radius-lg; padding: $space-5; }
.stat-card.total { border-color: rgba($brand-orange, .45); }
.stat-card span { color: $ink-400; font-size: .85rem; }
.stat-card strong { display: block; font-size: 1.7rem; margin-top: $space-2; font-variant-numeric: tabular-nums; }
.libras-card strong { color: $brand-orange; }

.panel h3 { margin: 0; font-size: 1.1rem; }
.section-hint { color: $ink-400; margin: 0 0 $space-3; font-size: .85rem; max-width: 60ch; }

// ── Listas ─────────────────────────────────────────────────
.list { display: flex; flex-direction: column; gap: $space-3; margin-top: $space-4; }
.list-row { display: flex; justify-content: space-between; align-items: center; gap: $space-3; flex-wrap: wrap; padding: $space-4 $space-5; }
.breakdown { display: flex; gap: $space-3; flex-wrap: wrap; color: $ink-400; font-size: .82rem; }
.row-total { text-align: right; }
.row-total strong { color: $brand-orange; font-variant-numeric: tabular-nums; }
.list-row p, .empty { color: $ink-400; margin: 0; }
.empty { margin-top: $space-3; font-size: .88rem; }
.count { color: $ink-400; font-size: .85rem; margin: $space-1 0 0; }

.month-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(160px, 1fr)); gap: $space-3; }
.month-card { display: flex; flex-direction: column; gap: $space-1; background: rgba($ink-900, .55); border: 1px solid rgba($ink-500, .12); border-radius: 16px; padding: $space-4; }
.month-card header { color: $ink-400; font-size: .8rem; text-transform: uppercase; letter-spacing: .04em; }
.month-libras { font-size: 1.5rem; }
.month-delta { font-size: .82rem; color: $ink-400; }
.month-delta.up { color: $signal-green; }
.month-delta.down { color: $signal-red; }
.month-card footer { color: $ink-400; font-size: .78rem; margin-top: $space-1; }

</style>
