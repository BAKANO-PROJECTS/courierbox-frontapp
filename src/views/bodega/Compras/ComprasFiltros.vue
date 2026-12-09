<script setup lang="ts">
/** Búsqueda, rango de fechas y estado de las compras que espera bodega. */
import { RANGE_PRESETS, type useCompras } from './useCompras'

defineProps<{ c: ReturnType<typeof useCompras> }>()
</script>

<template>
  <section class="filters">
    <div class="search">
      <i class="fa-solid fa-magnifying-glass" aria-hidden="true" />
      <input v-model="c.q.value" placeholder="Buscar cliente o tienda..." />
    </div>

    <div class="presets">
      <button
        v-for="p in RANGE_PRESETS"
        :key="p.key"
        :class="{ active: c.rangePreset.value === p.key }"
        @click="c.setPreset(p.key)"
      >
        {{ p.label }}
      </button>
    </div>

    <div class="range">
      <label>Desde <input v-model="c.desde.value" type="date" @change="c.rangePreset.value = 'custom'" /></label>
      <label>Hasta <input v-model="c.hasta.value" type="date" @change="c.rangePreset.value = 'custom'" /></label>
    </div>

    <div class="estado-filter">
      <button :class="{ active: c.estadoFiltro.value === 'todos' }" @click="c.estadoFiltro.value = 'todos'">Todos</button>
      <button :class="{ active: c.estadoFiltro.value === 'por_recibir' }" @click="c.estadoFiltro.value = 'por_recibir'">Por recibir</button>
      <button :class="{ active: c.estadoFiltro.value === 'en_bodega' }" @click="c.estadoFiltro.value = 'en_bodega'">En bodega</button>
    </div>
  </section>
</template>

<style scoped lang="scss">
@use '@/styles/tokens/colors' as *;
@use '@/styles/tokens/space' as *;

.filters {
  display: flex;
  flex-wrap: wrap;
  gap: $space-3;
  align-items: center;
}

.search {
  display: flex;
  align-items: center;
  gap: $space-2;
  flex: 1 1 260px;
  padding: 0 $space-3;
  border-radius: 12px;
  border: 1px solid rgba($ink-500, 0.3);
  background: $ink-900;

  > i { color: $ink-400; }

  input {
    flex: 1;
    min-height: 42px;
    border: none;
    background: transparent;
    color: $fg-dark;
    font: inherit;
    outline: none;
  }
}

.presets,
.estado-filter {
  display: flex;
  gap: $space-2;
  flex-wrap: wrap;

  button {
    border: 1px solid rgba($ink-500, 0.35);
    background: transparent;
    color: $ink-300;
    border-radius: 999px;
    padding: 6px 14px;
    font-family: inherit;
    font-size: 0.82rem;
    cursor: pointer;

    &.active { border-color: $brand-orange; background: rgba($brand-orange, 0.1); color: $brand-orange-text; }
  }
}

.range {
  display: flex;
  gap: $space-3;
  flex-wrap: wrap;

  label {
    display: flex;
    flex-direction: column;
    gap: 4px;
    color: $ink-400;
    font-size: 0.72rem;
    text-transform: uppercase;
    letter-spacing: 0.05em;
  }

  input {
    background: $ink-1000;
    border: 1px solid $ink-600;
    border-radius: 10px;
    color: $fg-dark;
    padding: 6px 10px;
    font-family: inherit;
  }
}
</style>
