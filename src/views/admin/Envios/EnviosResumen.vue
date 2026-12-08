<script setup lang="ts">
/** KPI cards on top of the Envíos screen; skeleton cards until the first summary lands. */
import AppSkeleton from '@/components/ui/AppSkeleton.vue'
import { formatMoney, type ResumenEnvios } from './useEnvios'

defineProps<{ resumen: ResumenEnvios | null; loading: boolean }>()
</script>

<template>
  <div v-if="resumen" class="stats-grid">
    <article class="stat-card">
      <span>Locales</span>
      <strong>{{ resumen.locales.total }}</strong>
      <small>{{ formatMoney(resumen.locales.cobrados) }} cobrados</small>
    </article>
    <article class="stat-card">
      <span>Interprovinciales</span>
      <strong>{{ resumen.interprovinciales.total }}</strong>
      <small>{{ formatMoney(resumen.interprovinciales.cobrados) }} cobrados</small>
    </article>
    <article class="stat-card">
      <span>Saldo</span>
      <strong>{{ formatMoney(resumen.saldo) }}</strong>
      <small>cobrado menos costos</small>
    </article>
    <article class="stat-card">
      <span>Novedades</span>
      <strong>{{ (resumen.locales.novedades || 0) + (resumen.interprovinciales.novedades || 0) }}</strong>
      <small>casos con observación</small>
    </article>
  </div>
  <div v-else-if="loading" class="stats-grid" aria-busy="true">
    <AppSkeleton v-for="n in 4" :key="n" variant="card" height="112px" />
  </div>
</template>

<style scoped lang="scss">
@use '@/styles/tokens/colors' as *;
@use '@/styles/tokens/space' as *;

.stats-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: $space-4;
}

.stat-card {
  background: rgba($ink-900, 0.72);
  border: 1px solid rgba($ink-500, 0.12);
  border-radius: 20px;
  padding: $space-4;

  span { color: $ink-400; font-size: 0.8rem; }
  strong { display: block; margin: $space-2 0; font-size: 1.8rem; }
  small { color: $ink-400; }
}
</style>
