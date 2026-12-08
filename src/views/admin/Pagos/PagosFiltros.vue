<script setup lang="ts">
/** Barra de filtros de pagos: búsqueda, cuenta, tipo, agente y rango de fechas. */
import AppSelect from '@/components/ui/AppSelect.vue'
import AppDatePicker from '@/components/ui/AppDatePicker.vue'
import type { FiltrosPagos } from '@/services/pagos_factura.api'
import { TIPOS, hayFiltros } from './pagos.utils'

const props = defineProps<{
  filtros: FiltrosPagos
  cuentas: { value: string; label: string }[]
  agentes: { value: string; label: string }[]
}>()
const emit = defineEmits<{ limpiar: [] }>()
// El objeto es reactivo y lo comparte el composable: los campos se editan en sitio.
const f = props.filtros
</script>

<template>
  <div class="filtros" role="search" aria-label="Filtrar pagos">
    <label class="buscar">
      <span class="sr-only">Buscar</span>
      <i class="fa-solid fa-magnifying-glass" aria-hidden="true" />
      <input v-model="f.q" type="search" placeholder="Número, factura, cliente o referencia" data-test="pagos-buscar" />
    </label>
    <AppSelect v-model="f.cuentaBancariaId" :options="[{ value: '', label: 'Todas las cuentas' }, ...cuentas]" label="Cuenta" size="sm" />
    <AppSelect v-model="f.tipo" :options="[{ value: '', label: 'Todos los tipos' }, ...TIPOS]" label="Tipo" size="sm" />
    <AppSelect v-model="f.agenteId" :options="[{ value: '', label: 'Todos' }, ...agentes]" label="Agente" size="sm" searchable />
    <AppDatePicker v-model="f.desde" label="Desde" :max="f.hasta || undefined" />
    <AppDatePicker v-model="f.hasta" label="Hasta" :min="f.desde || undefined" />
    <button v-if="hayFiltros(f)" type="button" class="limpiar" @click="emit('limpiar')">
      <i class="fa-solid fa-xmark" aria-hidden="true" /> Limpiar
    </button>
  </div>
</template>

<style scoped lang="scss">
@use '@/styles/tokens/colors' as *;
@use '@/styles/tokens/space' as *;

.filtros {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: $space-3;
  padding: $space-4;
  border-radius: $radius-md;
  background: $ink-900;
  border: 1px solid rgba($ink-500, 0.15);

  > * { flex: 1 1 160px; min-width: 0; }
}

.buscar {
  flex: 2 1 260px;
  position: relative;
  display: flex;
  align-items: center;

  i { position: absolute; left: $space-3; color: $ink-400; pointer-events: none; }

  input {
    width: 100%;
    min-height: 40px;
    padding: 0 $space-3 0 2.2rem;
    border-radius: $radius-sm;
    border: 1px solid rgba($ink-500, 0.3);
    background: $ink-850;
    color: $fg-dark;
    font: inherit;
    font-size: 0.9rem;

    &:focus-visible { outline: 2px solid $brand-orange; outline-offset: 1px; }
  }
}

.limpiar {
  flex: 0 0 auto;
  min-height: 40px;
  padding: 0 $space-3;
  border-radius: $radius-sm;
  border: 1px solid rgba($ink-500, 0.3);
  background: transparent;
  color: $ink-300;
  font: inherit;
  font-size: 0.85rem;
  cursor: pointer;

  &:hover { color: $fg-dark; }
}

.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
</style>
