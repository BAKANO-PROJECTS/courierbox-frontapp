<script setup lang="ts">
/** Pestañas de la vista: por facturar, facturadas y anuladas, con su conteo. */
import type { Facturacion } from './useFacturacion'

defineProps<{ f: Facturacion }>()
</script>

<template>
  <nav class="tabs" aria-label="Vista">
    <button type="button" class="tab" :class="{ active: f.vista.value === 'pendientes' }" data-test="tab-pendientes" @click="f.vista.value = 'pendientes'">
      <i class="fa-solid fa-box-open" aria-hidden="true" />
      <span>Por facturar</span>
      <b>{{ f.searching.value ? '…' : f.paquetes.value.length }}</b>
    </button>
    <button type="button" class="tab" :class="{ active: f.vista.value === 'facturadas' }" data-test="tab-facturadas" @click="f.vista.value = 'facturadas'">
      <i class="fa-solid fa-file-invoice-dollar" aria-hidden="true" />
      <span>Facturadas</span>
      <b>{{ f.cargandoHistorial.value ? '…' : f.facturas.value.length }}</b>
    </button>
    <button type="button" class="tab" :class="{ active: f.vista.value === 'anuladas' }" data-test="tab-anuladas" @click="f.vista.value = 'anuladas'">
      <i class="fa-solid fa-ban" aria-hidden="true" />
      <span>Anuladas</span>
      <b>{{ f.cargandoHistorial.value ? '…' : f.anuladas.value.length }}</b>
    </button>
  </nav>
  <p v-if="f.errorPaquetes.value || f.errorHistorial.value" role="alert">
    No se pudo cargar {{ f.errorPaquetes.value ? 'la lista de paquetes' : 'el historial' }}.
    <button type="button" class="retry" @click="f.cargarPendientes(); f.cargarHistorial()">Reintentar</button>
  </p>
  <p v-else-if="f.searching.value || f.cargandoHistorial.value" role="status">Cargando facturación…</p>
</template>

<style scoped lang="scss">
@use '@/styles/tokens/colors' as *;
@use '@/styles/tokens/space' as *;
@use '@/styles/tokens/motion' as *;

.retry { color: $brand-orange-text; background: transparent; border: none; cursor: pointer; text-decoration: underline; font: inherit; }
.tabs {
  display: flex;
  gap: $space-2;
  padding: 4px;
  border-radius: $radius-lg;
  background: $ink-900;
  border: 1px solid rgba($ink-500, 0.15);
}
.tab {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: $space-2;
  min-height: 52px;
  border: none;
  border-radius: $radius-md;
  background: transparent;
  color: $ink-300;
  font: inherit;
  font-size: 0.98rem;
  font-weight: 600;
  cursor: pointer;
  transition: background $dur-fast ease, color $dur-fast ease;
  b { font-variant-numeric: tabular-nums; padding: 2px 10px; border-radius: $radius-pill; background: rgba($ink-500, 0.3); color: $ink-200; font-size: 0.82rem; }
  &:hover { color: $fg-dark; }
  &.active { background: rgba($brand-orange, 0.15); color: $brand-orange-text; b { background: $brand-orange; color: #06060A; } }
}
// Three tabs with icon, label and count do not fit a phone in one line.
@media (max-width: 560px) {
  .tab { min-width: 0; flex-wrap: wrap; gap: 2px $space-1; padding: $space-2 4px; font-size: 0.85rem;
    i { flex-basis: 100%; } }
}
</style>
