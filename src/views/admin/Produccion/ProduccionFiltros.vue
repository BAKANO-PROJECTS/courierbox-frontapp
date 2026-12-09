<script setup lang="ts">
import AppDatePicker from '@/components/ui/AppDatePicker.vue'
import type { Periodo, Rango } from './produccion.utils'

const periodo = defineModel<Periodo>('periodo', { required: true })
const rango = defineModel<Rango>('rango', { required: true })

const opciones: { value: Periodo; label: string }[] = [
  { value: 'ultimos30', label: 'Últimos 30' },
  { value: 'mes', label: 'Este mes' },
  { value: 'mesAnterior', label: 'Mes anterior' },
  { value: 'anio', label: 'Este año' },
  { value: 'anioAnterior', label: 'Año anterior' },
  { value: 'rango', label: 'Personalizado' },
]
</script>

<template>
  <section class="filtros" aria-label="Filtrar ventas por periodo">
    <div class="chips" role="radiogroup" aria-label="Periodo">
      <button
        v-for="o in opciones"
        :key="o.value"
        type="button"
        role="radio"
        :aria-checked="periodo === o.value"
        class="chip"
        :class="{ active: periodo === o.value }"
        @click="periodo = o.value"
      >
        {{ o.label }}
      </button>
    </div>
    <div v-if="periodo === 'rango'" class="rango">
      <AppDatePicker v-model="rango.desde" label="Desde" :max="rango.hasta || undefined" />
      <AppDatePicker v-model="rango.hasta" label="Hasta" :min="rango.desde || undefined" />
    </div>
  </section>
</template>

<style scoped lang="scss">
@use '@/styles/tokens/colors' as *;
@use '@/styles/tokens/space' as *;
@use '@/styles/tokens/motion' as *;

.filtros { display: flex; flex-direction: column; gap: $space-3; }
.chips { display: flex; flex-wrap: wrap; gap: $space-2; }
.chip {
  min-height: 40px;
  padding: 0 $space-4;
  border-radius: 999px;
  border: 1px solid rgba($ink-500, .35);
  background: rgba($ink-900, .6);
  color: $ink-300;
  font: inherit;
  font-size: .85rem;
  font-weight: 600;
  cursor: pointer;
  transition: background $dur-fast ease, border-color $dur-fast ease, color $dur-fast ease;

  &:hover { border-color: rgba($brand-orange, .5); color: $fg-dark; }
  &.active { background: rgba($brand-orange, .14); border-color: $brand-orange; color: $brand-orange-text; }
  &:focus-visible { outline: 2px solid $brand-orange; outline-offset: 2px; }
}
.rango { display: flex; flex-wrap: wrap; gap: $space-4; > * { flex: 1 1 200px; max-width: 280px; } }

@media (prefers-reduced-motion: reduce) { .chip { transition: none; } }
</style>
