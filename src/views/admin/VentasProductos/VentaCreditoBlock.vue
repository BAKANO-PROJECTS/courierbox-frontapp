<script setup lang="ts">
/** Abono inicial y fechas de pago del saldo cuando la venta es a crédito. */
import AppDatePicker from '@/components/ui/AppDatePicker.vue'
import type { useVentasProductos } from './useVentasProductos'

const props = defineProps<{ vp: ReturnType<typeof useVentasProductos> }>()
const money = (v: unknown) => `$${(Number(v) || 0).toFixed(2)}`

function addCuota() {
  props.vp.ventaForm.cuotas.push({ fecha: new Date().toISOString().slice(0, 10), monto: 0 })
}
function removeCuota(i: number) {
  props.vp.ventaForm.cuotas.splice(i, 1)
}
</script>

<template>
  <div class="credito-block" :class="{ abierto: vp.ventaForm.esCredito }">
    <label class="check-field wide" :class="{ on: vp.ventaForm.esCredito }">
      <input v-model="vp.ventaForm.esCredito" type="checkbox" />
      <span>Venta con abono y saldo a crédito</span>
    </label>

    <div v-if="vp.ventaForm.esCredito" class="credito-body">
      <div class="credito-top">
        <label class="field abono">
          <span>Abono inicial $</span>
          <input v-model.number="vp.ventaForm.abono" type="number" min="0" step="0.01" class="field-input" />
        </label>
        <div class="saldo-chip">
          <span>Saldo a crédito</span>
          <strong>{{ money(vp.saldoCredito) }}</strong>
        </div>
      </div>

      <p class="hint">Define en qué fechas se paga el saldo. Cada fecha genera un recordatorio de cobro en el panel.</p>

      <div v-for="(c, i) in vp.ventaForm.cuotas" :key="i" class="cuota-row">
        <AppDatePicker v-model="c.fecha" label="Fecha" />
        <label class="field">
          <span>Monto $</span>
          <input v-model.number="c.monto" type="number" min="0" step="0.01" class="field-input" />
        </label>
        <button type="button" class="link-btn danger" @click="removeCuota(i)">
          <i class="fa-solid fa-trash-can" /> Quitar
        </button>
      </div>

      <div class="cuotas-foot">
        <button type="button" class="link-btn" @click="addCuota"><i class="fa-solid fa-plus" /> Agregar fecha de pago</button>
        <span class="cuotas-suma" :class="{ warn: vp.cuotasSuman > vp.saldoCredito + 0.01 }">
          Cuotas: <strong>{{ money(vp.cuotasSuman) }}</strong> / {{ money(vp.saldoCredito) }}
        </span>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
@use '@/styles/tokens/colors' as *;
@use '@/styles/tokens/space' as *;
@use './ventas-ui' as *;

@include fields;
@include buttons;

/* Credit block reads as its own card once it is switched on. */
.credito-block {
  margin-top: $space-5;
  padding: $space-4;
  border: 1px solid rgba($ink-500, 0.14);
  border-radius: 14px;
  background: rgba($ink-1000, 0.28);
  transition: border-color 0.18s ease, background 0.18s ease;

  &.abierto {
    border-color: rgba($brand-orange, 0.32);
    background: rgba($brand-orange, 0.05);
  }
}
.check-field.wide { width: 100%; font-size: 0.9rem; }
.credito-body { display: flex; flex-direction: column; gap: $space-4; margin-top: $space-4; }
.credito-top { display: flex; gap: $space-5; align-items: flex-end; flex-wrap: wrap; }
.abono { max-width: 220px; flex: 1 1 180px; }
.saldo-chip {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: $space-2 $space-4;
  border-radius: 12px;
  background: rgba($ink-1000, 0.5);

  span { font-size: 0.7rem; text-transform: uppercase; letter-spacing: 0.05em; color: $ink-400; }
  strong { color: $brand-orange-text; font-size: 1.3rem; font-variant-numeric: tabular-nums; }
}
.hint { margin: 0; color: $ink-400; font-size: 0.8rem; }

.cuota-row {
  display: grid;
  grid-template-columns: 1fr 1fr auto;
  gap: $space-4;
  align-items: end;
  padding-bottom: $space-3;
  border-bottom: 1px dashed rgba($ink-500, 0.14);

  @media (max-width: 720px) { grid-template-columns: 1fr; }
}
.cuotas-foot {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: $space-3;
  flex-wrap: wrap;
}
.cuotas-suma { color: $ink-400; font-size: 0.82rem; strong { color: $fg-dark; } }
.cuotas-suma.warn { color: $signal-red-text; strong { color: $signal-red-text; } }
</style>
