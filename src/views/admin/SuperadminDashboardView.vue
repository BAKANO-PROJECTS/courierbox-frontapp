<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { adminApi } from '@/services/admin.api'
import AppSkeleton from '@/components/ui/AppSkeleton.vue'
import { formatCount, formatCurrency } from '@/utils/format'

const report = ref<any>(null)
const payments = ref<any[]>([])
const loading = ref(true) // first paint is the skeleton, not $0.00
const checklist = ref<Record<string, boolean>>({})

async function load() {
  loading.value = true
  try {
    const [rep, pay] = await Promise.all([adminApi.getData('v1/reportes/ejecutivo'), adminApi.getPayments()])
    report.value = rep
    payments.value = pay.payments || pay || []
  } finally { loading.value = false }
}

onMounted(load)
</script>

<template>
  <div class="page-shell">
    <div v-if="loading" class="loading-grid" aria-busy="true"><AppSkeleton v-for="n in 3" :key="n" variant="card" height="110px" /></div>
    <template v-else>
      <div class="stats-grid">
        <article class="stat-card"><span>Gastos</span><strong>{{ formatCurrency(Number(report?.gastos?.total || 0)) }}</strong></article>
        <article class="stat-card"><span>Facturado</span><strong>{{ formatCurrency(Number(report?.produccion?.facturado || 0)) }}</strong></article>
        <article class="stat-card"><span>Clientes nuevos</span><strong>{{ formatCount(Number(report?.produccion?.clientesNuevos || 0)) }}</strong></article>
      </div>
      <section class="panel">
        <h2 class="panel-title">Pagos del mes</h2>
        <article v-for="p in payments" :key="p._id || p.id" class="check-row">
          <label><input v-model="checklist[p._id || p.id]" type="checkbox" /> {{ p.reference || p.descripcion || 'Pago' }}</label>
          <span>{{ formatCurrency(Number(p.amount || p.monto || 0)) }}</span>
        </article>
        <div v-if="!payments.length" class="empty-state">
          <i class="fa-regular fa-credit-card" aria-hidden="true" />
          <strong>Sin pagos este mes</strong>
          <p>Cuando se registren links de pago aparecerán aquí para marcarlos.</p>
        </div>
      </section>
    </template>
  </div>
</template>

<style scoped lang="scss">
@use '@/styles/tokens/colors' as *;
@use '@/styles/tokens/space' as *;

.page-shell { display: flex; flex-direction: column; gap: $space-6; }
.stats-grid, .loading-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(clamp(150px, 30vw, 220px), 1fr)); gap: $space-4; }
.panel, .stat-card { background: $ink-900; border: 1px solid rgba($ink-500, .16); border-radius: $radius-lg; padding: $space-5; }
.stat-card span { color: $ink-400; font-size: .875rem; }
.stat-card strong { display: block; font-size: 1.75rem; margin-top: $space-2; font-variant-numeric: tabular-nums; }
.panel-title { margin: 0 0 $space-2; font-size: 1.05rem; font-weight: 700; }
.check-row { display: flex; justify-content: space-between; gap: $space-3; min-height: 44px; align-items: center; border-bottom: 1px solid rgba($ink-500, .12); }
.check-row label { display: flex; align-items: center; gap: $space-2; min-width: 0; }
.empty-state { display: flex; flex-direction: column; align-items: center; gap: $space-1; padding: $space-8 $space-4; text-align: center; color: $ink-400;
  i { font-size: 1.5rem; color: $brand-orange-text; margin-bottom: $space-2; }
  strong { color: $ink-200; }
  p { margin: 0; font-size: .875rem; }
}
</style>
