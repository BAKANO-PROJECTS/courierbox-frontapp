<script setup lang="ts">
/**
 * "Agregar gastos" de TP: lo que costó esta caja (flete local, reempaque…). Se
 * guarda en el Centro de costos enlazado al warehouse; los ya guardados se
 * muestran arriba y no se editan aquí.
 */
import { useId } from 'vue'
import AppSelect from '@/components/ui/AppSelect.vue'
import { CATEGORIAS_POR_TIPO } from '@/services/costos.api'
import type { GastoForm, GastoWarehouse } from '@/services/warehouse.api'
import { formatCurrency, formatDate } from '@/utils/format'
import { errorGasto } from './gastos'

const props = defineProps<{ previos: GastoWarehouse[]; mostrarErrores: boolean }>()
const gastos = defineModel<GastoForm[]>({ required: true })

const uid = useId()
const CATEGORIAS = CATEGORIAS_POR_TIPO.operacional ?? []
const falta = (g: GastoForm) => (props.mostrarErrores ? errorGasto(g) : '')

const agregar = () => gastos.value.push({ proveedor: '', categoria: '', descripcion: '', monto: '' })
const quitar = (i: number) => gastos.value.splice(i, 1)
</script>

<template>
  <section class="gc" :aria-labelledby="`${uid}-t`" data-test="gastos">
    <div class="gc__head">
      <h2 :id="`${uid}-t`">Gastos <small>(opcional)</small></h2>
      <p>Van al Centro de costos enlazados a este warehouse.</p>
    </div>

    <ul v-if="previos.length" class="gc__previos" aria-label="Gastos ya guardados">
      <li v-for="g in previos" :key="g._id">
        <span><strong>{{ g.proveedor || '—' }}</strong> · {{ g.categoria }} · {{ g.descripcion }}</span>
        <span class="gc__monto">{{ formatCurrency(g.monto) }} <small>{{ formatDate(g.fecha) }}</small></span>
      </li>
    </ul>

    <fieldset v-for="(g, i) in gastos" :key="i" class="gc__fila" :class="{ mal: falta(g) }">
      <legend class="sr-only">Gasto nuevo {{ i + 1 }}</legend>
      <label class="gc__campo">
        <span>Proveedor</span>
        <input v-model="g.proveedor" maxlength="120" autocomplete="off" />
      </label>
      <AppSelect v-model="g.categoria" class="gc__campo" label="Categoría" :options="CATEGORIAS" placeholder="Elegir…" />
      <label class="gc__campo gc__desc">
        <span>Descripción</span>
        <input v-model="g.descripcion" maxlength="300" autocomplete="off" />
      </label>
      <label class="gc__campo gc__num">
        <span>Monto $</span>
        <input v-model="g.monto" inputmode="decimal" autocomplete="off" />
      </label>
      <button type="button" class="gc__quitar" :aria-label="`Quitar gasto ${i + 1}`" @click="quitar(i)"><i class="fa-solid fa-trash-can" aria-hidden="true" /></button>
      <p v-if="falta(g)" class="gc__error" role="alert">Gasto {{ i + 1 }}: {{ falta(g) }}</p>
    </fieldset>

    <button type="button" class="gc__agregar" data-test="agregar-gasto" @click="agregar"><i class="fa-solid fa-plus" aria-hidden="true" /> Agregar gasto</button>
  </section>
</template>

<style scoped lang="scss">
@use '@/styles/tokens/colors' as *;
@use '@/styles/tokens/space' as *;
@use '@/components/ui/tones' as *;

.gc { display: flex; flex-direction: column; gap: $space-3; padding: $space-5; border-radius: $radius-lg; background: $ink-900; border: 1px solid rgba($ink-500, 0.15); min-width: 0;
  @media (max-width: 640px) { padding: $space-4; } }
.gc__head { h2 { margin: 0; font-size: 1rem; small { color: $ink-400; font-weight: 400; font-size: 0.8rem; } } p { margin: 2px 0 0; color: $ink-400; font-size: 0.8rem; } }
.gc__previos { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: $space-1;
  li { display: flex; justify-content: space-between; gap: $space-3; flex-wrap: wrap; padding: $space-2 $space-3; border-radius: $radius-md; background: $ink-850; color: $ink-200; font-size: 0.85rem; overflow-wrap: anywhere; }
  strong { color: $fg-dark; } }
.gc__monto { font-weight: 700; color: $fg-dark; font-variant-numeric: tabular-nums; small { color: $ink-400; font-weight: 400; } }
.gc__fila { display: flex; flex-wrap: wrap; align-items: flex-end; gap: $space-3; margin: 0; padding: $space-3; min-width: 0; border-radius: $radius-md; border: 1px solid rgba($ink-500, 0.2);
  &.mal { border-color: rgba($signal-red, 0.5); } }
.gc__campo { display: flex; flex-direction: column; gap: 6px; flex: 1 1 10rem; min-width: 0;
  > span { color: $ink-400; font-size: 0.8rem; }
  input { min-height: 44px; padding: 0 $space-3; border-radius: $radius-sm; border: 1px solid rgba($ink-500, 0.25); background: $ink-850; color: $fg-dark; font: inherit;
    &:focus-visible { outline: 2px solid rgba($brand-orange, 0.6); outline-offset: 1px; } } }
.gc__desc { flex-basis: 14rem; }
.gc__num { flex: 0 1 7rem; input { text-align: right; } }
.gc__quitar { flex: none; width: 44px; height: 44px; border-radius: $radius-sm; border: 1px solid rgba($ink-500, 0.25); background: none; color: $ink-400; cursor: pointer;
  &:hover { color: $danger-text; border-color: currentColor; } }
.gc__error { flex: 1 1 100%; margin: 0; color: $danger-text; font-size: 0.8rem; }
.gc__agregar { align-self: flex-start; display: inline-flex; align-items: center; gap: $space-2; min-height: 44px; padding: 0 $space-4; border-radius: $radius-md; border: 1px dashed rgba($ink-500, 0.4); background: none; color: $ink-200; font: inherit; cursor: pointer;
  &:hover { border-color: $brand-orange; color: $brand-orange-text; } }
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
</style>
