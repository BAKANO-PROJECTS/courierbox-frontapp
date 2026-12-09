<script setup lang="ts">
/** Cifras del filtro actual en la cabecera: vendido, por cobrar, cobrado, margen y cuotas vencidas. */
import { computed } from 'vue'
import AppSkeleton from '@/components/ui/AppSkeleton.vue'
import type { useVentasProductos } from './useVentasProductos'

const props = defineProps<{ vp: ReturnType<typeof useVentasProductos> }>()
const money = (v: unknown) => `$${(Number(v) || 0).toFixed(2)}`
const vencidas = computed(() => props.vp.recordatorios.filter((r: any) => r.vencida).length)
</script>

<template>
  <div v-if="vp.loading && !vp.resumen.ventas" class="header-stats" aria-busy="true">
    <AppSkeleton v-for="n in 4" :key="n" variant="card" height="64px" width="150px" />
  </div>
  <div v-else class="header-stats">
    <div class="stat">
      <span>Vendido</span>
      <strong>{{ money(vp.resumen.vendido ?? vp.resumen.total) }}</strong>
      <em>{{ vp.resumen.ventas }} venta(s)</em>
    </div>
    <div class="stat" :class="{ alerta: vp.resumen.pendiente > 0 }">
      <span>Pendiente de cobro</span>
      <strong>{{ money(vp.resumen.pendiente) }}</strong>
      <em v-if="vp.resumen.conSaldo">{{ vp.resumen.conSaldo }} venta(s) con saldo</em>
    </div>
    <div class="stat">
      <span>Cobrado</span>
      <strong>{{ money(vp.resumen.cobrado) }}</strong>
      <em>de {{ money(vp.resumen.total) }}</em>
    </div>
    <div class="stat">
      <span>Margen empresa</span>
      <strong :class="{ negativo: vp.resumen.margen < 0 }">{{ money(vp.resumen.margen) }}</strong>
      <em>costo {{ money(vp.resumen.costo) }} · comisión {{ money(vp.resumen.comision) }}</em>
    </div>
    <div v-if="vp.recordatorios.length" class="stat" :class="{ alerta: vencidas > 0 }">
      <span>Cuotas vencidas</span>
      <strong>{{ vencidas }}</strong>
    </div>
  </div>
</template>

<style scoped lang="scss">
@use '@/styles/tokens/colors' as *;
@use '@/styles/tokens/space' as *;

.header-stats { display: flex; flex-wrap: wrap; gap: $space-3; }
.header-stats > .skel-group { width: auto; }
.stat {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: $space-2 $space-4;
  border: 1px solid rgba($ink-500, 0.16);
  border-radius: 12px;
  background: rgba($ink-1000, 0.35);

  span { font-size: 0.68rem; letter-spacing: 0.06em; text-transform: uppercase; color: $ink-400; }
  strong { font-size: 1.15rem; color: $brand-orange-text; font-variant-numeric: tabular-nums; }
  em { font-size: 0.7rem; font-style: normal; color: $ink-400; }

  &.alerta {
    border-color: rgba($signal-red, 0.35);
    strong { color: $signal-red-text; }
  }

  .negativo { color: $signal-red-text; }
}
</style>
