<script setup lang="ts">
import type { FacturaLibre } from './useFacturaLibre'
defineProps<{ n: FacturaLibre }>()
</script>

<template>
  <fieldset class="bloque" data-test="habituales">
    <legend>Servicios habituales</legend>
    <p>Solo se cobran los conceptos marcados con precio. Deja el precio vacío si no aplica.</p>
    <p v-if="n.cajasElegidas.value.length">Las cajas ya incluyen Courier Services y reembolso según las tarifas seleccionadas.</p>
    <p v-else>El arancel usa las libras de Courier Services. Puedes cambiar el peso o el precio por libra, o desmarcarlo.</p>
    <div v-for="l in n.habitualesVisibles.value" :key="l.codigo" class="fila">
      <label class="check">
        <input v-model="l.activo" type="checkbox" />
        <span>{{ l.tipo === 'reembolso' ? 'Arancel · Reembolso de impuestos' : l.descripcion }}<small>{{ l.codigo }} · IVA {{ l.gravaIva ? n.ivaPorcentaje.value : 0 }} %</small></span>
      </label>
      <label class="campo">
        <span>{{ (l.tipo === 'courier' || l.tipo === 'reembolso') ? 'Libras' : 'Cantidad' }}</span>
        <input v-model="l.cantidad" :placeholder="l.tipo === 'reembolso' ? n.librasCourier.value || '0' : undefined" :aria-label="'Cantidad ' + l.codigo" :disabled="!l.activo" type="text" inputmode="decimal" />
      </label>
      <label class="campo">
        <span>{{ l.tipo === 'reembolso' || l.tipo === 'courier' ? 'Precio ($/lb)' : 'Precio unit. ($)' }}</span>
        <input :id="'precio-' + l.codigo" v-model="l.precioUnitario" :aria-label="'Precio ' + l.codigo" :disabled="!l.activo" type="text" inputmode="decimal" placeholder="0.00" />
      </label>
    </div>
  </fieldset>
</template>

<style scoped lang="scss">
@use '@/styles/tokens/colors' as *;
@use './factura-libre';
.fila { display: grid; grid-template-columns: 2fr 1fr 1fr; gap: 12px; align-items: center; padding: 10px 0; border-top: 1px solid rgba($ink-500,.2); }
small { display: block; color: $brand-orange-text; margin-top: 4px; }
p { font-size: .86rem; margin: 0; color: $ink-300; }
input:disabled { opacity: .5; }
@media (max-width: 560px) {
  .fila { grid-template-columns: repeat(2,minmax(0,1fr)); }
  .check { grid-column: 1 / -1; }
}
</style>
