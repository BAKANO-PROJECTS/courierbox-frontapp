<script setup lang="ts">
/** Cuotas de crédito que vencen pronto (o ya vencieron), para salir a cobrar. */
import { formatDate } from '@/utils/format'

defineProps<{ recordatorios: any[] }>()
const money = (v: unknown) => `$${(Number(v) || 0).toFixed(2)}`
</script>

<template>
  <section class="panel">
    <div class="panel-head">
      <div>
        <h3>Recordatorios de cobro</h3>
        <p>Cuotas de crédito con fecha dentro de los próximos 30 días.</p>
      </div>
    </div>

    <div class="data-list">
      <article v-for="r in recordatorios" :key="`${r.ventaId}-${r.cuotaIndex}`" class="data-row" :class="{ vencida: r.vencida }">
        <div class="row-main">
          <strong>{{ r.clienteNombre }}</strong>
          <p>{{ r.productoNombre }}</p>
        </div>
        <div class="row-side">
          <span class="tag" :class="r.vencida ? 'vencida' : ''">{{ formatDate(r.fecha) }}{{ r.vencida ? ' · vencida' : '' }}</span>
          <strong class="money">{{ money(r.monto) }}</strong>
        </div>
      </article>
    </div>
  </section>
</template>

<style scoped lang="scss">
@use '@/styles/tokens/colors' as *;
@use '@/styles/tokens/space' as *;
@use './ventas-ui' as *;

@include panel;
@include lists;

.row-main { min-width: 0; flex: 1 1 200px; }
.row-side {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 2px;
  text-align: right;
}
.data-row.vencida { border-color: rgba($signal-red, 0.4); background: rgba($signal-red, 0.06); }

@media (max-width: 640px) {
  .data-row { flex-direction: column; align-items: flex-start; }
  .row-side { align-items: flex-start; text-align: left; }
}
</style>
