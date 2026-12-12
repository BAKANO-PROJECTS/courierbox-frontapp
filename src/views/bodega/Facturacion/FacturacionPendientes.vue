<script setup lang="ts">
/** «Por facturar»: búsqueda y lista de cajas para marcar las que van en la factura. */
import AppSkeleton from '@/components/ui/AppSkeleton.vue'
import type { Facturacion } from './useFacturacion'

import type { PaqueteFacturable } from '@/services/facturacion.api'
const props = defineProps<{ f: Facturacion }>()
const emit = defineEmits<{ elegir: [cajas: PaqueteFacturable[]] }>()
function elegir(p: PaqueteFacturable) {
  const f = props.f
  emit('elegir', f.selectedIds.value.has(p._id) && !f.clientesDistintos.value ? f.seleccionados.value : [p])
}
</script>

<template>
  <section v-show="f.vista.value === 'pendientes'" class="panel" data-test="vista-pendientes">
    <div class="search">
      <i class="fa-solid fa-magnifying-glass" aria-hidden="true" />
      <input
        v-model="f.query.value"
        type="search"
        placeholder="Filtra por casillero, WR, tracking o nombre del cliente…"
        aria-label="Filtrar paquetes facturables"
      />
      <span v-if="f.searching.value" class="spin"><i class="fa-solid fa-circle-notch fa-spin" /></span>
    </div>

    <div v-if="f.searching.value" aria-busy="true">
      <AppSkeleton variant="card" height="64px" :count="4" gap="0.6rem" />
    </div>

    <p v-else-if="f.searched.value && !f.paquetes.value.length" class="empty">
      <i class="fa-solid fa-file-invoice" aria-hidden="true" />
      {{ f.query.value.trim() ? 'No hay paquetes pendientes de facturar con ese criterio.' : 'No hay paquetes pendientes de facturar.' }}
    </p>

    <template v-else-if="f.paquetes.value.length">
      <div class="results-head">
        <span>{{ f.paquetes.value.length }} paquete(s) por facturar<template v-if="!f.query.value.trim()"> · los más recientes</template></span>
        <div>
          <button type="button" class="link" @click="f.seleccionarTodos">Seleccionar todos</button>
          <button type="button" class="link" @click="f.limpiar">Limpiar</button>
        </div>
      </div>

      <ul class="list">
        <li v-for="p in f.paquetes.value" :key="p._id">
          <div class="pkg" :class="{ selected: f.selectedIds.value.has(p._id) }">
            <label class="datos">
              <input type="checkbox" :checked="f.selectedIds.value.has(p._id)" @change="f.toggle(p._id)" />
              <span class="pkg__body">
                <strong>{{ p.wr || p.sh || p.trackingOriginal }}</strong>
                <span class="muted">{{ p.contenido || 'Sin descripción' }}</span>
                <span class="muted">
                  {{ p.masterClienteId?.nombreOficial || p.consigneeLimpio }}
                  <template v-if="p.masterClienteId?.codigoCasillero">
                    · {{ p.masterClienteId.codigoCasillero }}
                  </template>
                </span>
                <span v-if="p.tarifa?.especial" class="pkg__tarifa" :data-test="`tarifa-${p._id}`">
                  <i class="fa-solid fa-tag" aria-hidden="true" />
                  {{ p.tarifa.aliado }} · flete ${{ p.tarifa.fleteLb.toFixed(2) }}/lb · arancel ${{ p.tarifa.arancelLb.toFixed(2) }}/lb
                </span>
              </span>
              <span class="pkg__peso">{{ (Number(p.pesoLb) || 0).toFixed(2) }} lb</span>
            </label>
            <div class="acciones">
              <button type="button" class="pkg__detalle" :data-test="`detalle-${p._id}`" title="Ver detalles" @click.prevent.stop="f.paqueteAbierto.value = p"><i class="fa-solid fa-circle-info" aria-hidden="true" /> Detalles</button>
              <button v-if="p.masterClienteId?._id" type="button" class="elegir" :data-test="`elegir-${p._id}`" @click="elegir(p)">
                <i class="fa-solid fa-list-check" aria-hidden="true" />
                {{ f.selectedIds.value.has(p._id) && !f.clientesDistintos.value && f.seleccionados.value.length > 1
                  ? `Elegir qué facturar (${f.seleccionados.value.length})` : 'Elegir qué facturar' }}
              </button>
              <span v-else>Vincula un cliente en Homologación</span>
            </div>
          </div>
        </li>
      </ul>
    </template>
  </section>
</template>

<style scoped lang="scss">
@use '@/styles/tokens/colors' as *;
@use '@/styles/tokens/space' as *;
@use '@/styles/tokens/motion' as *;
@use './fact-shared';

.spin { color: $brand-orange-text; }

.results-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 0.85rem;
  color: $ink-400;

  div { display: flex; gap: $space-3; }
}

.list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: $space-2;
}

.pkg {
  display: flex;
  align-items: center;
  gap: $space-3;
  padding: $space-3 $space-4;
  border-radius: $radius-md;
  border: 1px solid rgba($ink-500, 0.2);
  background: $ink-850;
  transition: border-color $dur-fast ease, background $dur-fast ease;

  &:hover { border-color: rgba($brand-orange, 0.35); }
  &.selected { border-color: $brand-orange; background: rgba($brand-orange, 0.08); }

  input { width: 20px; height: 20px; accent-color: $brand-orange; flex: 0 0 auto; }

  &__body { flex: 1; display: flex; flex-direction: column; gap: 2px; min-width: 0; }
  &__tarifa { display: inline-flex; align-items: center; gap: 6px; width: fit-content; margin-top: 2px; padding: 2px 8px; border-radius: 999px; font-size: 0.74rem; font-weight: 600; color: $brand-orange-text; background: rgba($brand-orange, 0.12); }

  &__peso {
    flex: 0 0 auto;
    font-variant-numeric: tabular-nums;
    color: $ink-300;
    font-size: 0.85rem;
  }

  &__detalle {
    flex: 0 0 auto;
    background: none;
    border: 1px solid rgba($ink-500, 0.25);
    border-radius: $radius-sm;
    color: $ink-300;
    font: inherit;
    font-size: 0.78rem;
    padding: 4px 10px;
    cursor: pointer;
    display: inline-flex;
    gap: 5px;
    align-items: center;
    &:hover { color: $brand-orange-text; border-color: rgba($brand-orange, 0.4); }
  }
}

.datos, .acciones { display: flex; align-items: center; gap: 10px; min-width: 0 }
.datos { flex: 1; cursor: pointer }
.acciones { flex-wrap: wrap; font-size: .82rem; justify-content: space-between }
.pkg__detalle, .elegir { min-height: 40px }
.elegir {
  background: rgba($brand-orange, .1); color: $brand-orange-text; border: 1px solid rgba($brand-orange, .4);
  border-radius: $radius-sm; padding: 6px 10px; font: inherit; font-weight: 650; cursor: pointer;
  display: inline-flex; align-items: center; gap: 6px;
  &:hover { background: rgba($brand-orange, .18) }
}
@media (max-width: 980px) {
  .panel { padding: 12px }
  .pkg { flex-direction: column; align-items: stretch; padding: 12px }
  .results-head { flex-wrap: wrap; gap: 8px }
  .pkg__body .muted:last-of-type { white-space: normal; overflow-wrap: anywhere }
  .search input { min-width: 0 }
  .acciones { gap: 6px }
  .elegir { flex: 1; justify-content: center }
}
@media (prefers-reduced-motion: reduce) {
  .pkg { transition: none; }
}
</style>
