<script setup lang="ts">
/** Los items de una venta: producto, cantidad contra el stock y precio de cada uno. */
import { computed } from 'vue'
import AppSelect from '@/components/ui/AppSelect.vue'
import { nuevaLinea, type useVentasProductos } from './useVentasProductos'

const props = defineProps<{ vp: ReturnType<typeof useVentasProductos> }>()
const emit = defineEmits<{ 'crear-producto': [nombre: string] }>()

const money = (v: unknown) => `$${(Number(v) || 0).toFixed(2)}`
const productoOptions = computed(() =>
  props.vp.inventario
    .filter((p) => p.activo)
    .map((p) => ({ value: p._id, label: p.nombre, hint: `${money(p.precio)} · stock ${p.stock}` })),
)
function agregarItem() {
  props.vp.ventaForm.items.push(nuevaLinea())
}
function quitarItem(i: number) {
  props.vp.ventaForm.items.splice(i, 1)
}
</script>

<template>
  <div v-for="(l, i) in vp.ventaForm.items" :key="i" class="item-row">
    <label class="field producto">
      <span>Producto{{ vp.ventaForm.items.length > 1 ? ` ${i + 1}` : '' }}</span>
      <AppSelect
        v-model="l.productoId"
        :options="productoOptions"
        placeholder="Busca o elige un producto…"
        search-placeholder="Buscar producto…"
        searchable
        action-label="Crear producto nuevo"
        empty-text="No hay ningún producto con ese nombre"
        @action="(q) => emit('crear-producto', q)"
      />
    </label>

    <label class="field">
      <span>Cantidad</span>
      <input v-model.number="l.cantidad" type="number" min="1" step="1" class="field-input" :aria-invalid="vp.sinStock(l)" :aria-describedby="`stock-${i}`" />
      <span v-if="vp.productoDe(l.productoId)" :id="`stock-${i}`" class="field-hint" :class="{ error: vp.sinStock(l) }" aria-live="polite">
        {{ vp.sinStock(l) ? `Solo hay ${Math.max(vp.productoDe(l.productoId)!.stock, 0)} en stock` : `${vp.productoDe(l.productoId)!.stock} en stock` }}
      </span>
    </label>

    <label class="field">
      <span>Precio</span>
      <div class="segmented">
        <button type="button" :class="{ on: l.precioModo === 'automatico' }" @click="l.precioModo = 'automatico'">Automático</button>
        <button type="button" :class="{ on: l.precioModo === 'manual' }" @click="l.precioModo = 'manual'">Manual</button>
      </div>
    </label>

    <label class="field">
      <span>Precio unitario $</span>
      <input
        v-model.number="l.precioUnitario"
        type="number"
        min="0"
        step="0.01"
        class="field-input"
        :disabled="l.precioModo === 'automatico'"
        :placeholder="vp.precioLinea(l).toFixed(2)"
      />
      <span class="field-hint">
        {{ l.precioModo === 'automatico' ? 'Del inventario' : 'Manual' }} · subtotal {{ money(vp.precioLinea(l) * (Number(l.cantidad) || 0)) }}
      </span>
    </label>

    <button
      v-if="vp.ventaForm.items.length > 1"
      type="button"
      class="link-btn danger quitar"
      :aria-label="`Quitar el item ${i + 1}`"
      @click="quitarItem(i)"
    >
      <i class="fa-solid fa-trash" />
    </button>
  </div>
  <div class="items-pie">
    <button type="button" class="link-btn" @click="agregarItem"><i class="fa-solid fa-plus" /> Agregar otro item</button>
    <span v-if="vp.ventaForm.items.length > 1">Subtotal de {{ vp.ventaForm.items.length }} items: <strong>{{ money(vp.subtotal) }}</strong></span>
  </div>
</template>

<style scoped lang="scss">
@use '@/styles/tokens/colors' as *;
@use '@/styles/tokens/space' as *;
@use './ventas-ui' as *;

@include fields;
@include buttons;

.field-hint.error { color: $signal-red-text; }

/* Un item por fila: producto ancho, luego cantidad, precio y quitar. */
.item-row {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(0, 0.8fr) minmax(0, 1.2fr) minmax(0, 1.2fr) auto;
  gap: $space-4;
  align-items: start;
  padding-bottom: $space-3;
  margin-bottom: $space-3;
  border-bottom: 1px dashed rgba($ink-500, 0.14);

  .quitar { align-self: center; margin-top: $space-4; }

  @media (max-width: 1000px) { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  @media (max-width: 640px) { grid-template-columns: 1fr; }
}
.items-pie {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: $space-3;
  margin-bottom: $space-5;
  font-size: 0.86rem;
  color: $ink-400;

  strong { color: inherit; font-variant-numeric: tabular-nums; }
}
</style>
