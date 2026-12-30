<script setup lang="ts">
import ServicioEnvio from './ServicioEnvio.vue'
import { porUnidad } from './envio'
import type { FacturaLibre } from './useFacturaLibre'
defineProps<{ n: FacturaLibre }>()
</script>

<template>
  <fieldset class="bloque" data-test="habituales">
    <legend>Servicios habituales</legend>
    <p>Solo se cobran los conceptos marcados con precio. Deja el precio vacío si no aplica.</p>
    <p v-if="n.cajasElegidas.value.length">Las cajas ya incluyen Courier Services y reembolso según las tarifas seleccionadas.</p>
    <p v-else>El arancel usa las libras de Courier Services. En envíos por unidad, escribe las libras del arancel o desmárcalo.</p>
    <div v-for="l in n.habitualesVisibles.value" :key="l.codigo" class="fila">
      <label class="check">
        <input v-model="l.activo" type="checkbox" />
        <span>{{ l.tipo === 'reembolso' ? 'Arancel · Reembolso de impuestos' : l.descripcion }}<small>{{ l.codigo }} · IVA {{ l.gravaIva ? n.ivaPorcentaje.value : 0 }} %</small></span>
      </label>
      <ServicioEnvio v-if="l.tipo === 'courier' && l.activo" :envio="l.envio" declarado @cambio="n.cambiarEnvio(l, $event)" />
      <label class="campo">
        <span>{{ porUnidad(l.envio.mercaderia) ? 'Unidades' : (l.tipo === 'courier' || l.tipo === 'reembolso') ? 'Libras' : 'Cantidad' }}</span>
        <input v-model="l.cantidad" :placeholder="l.tipo === 'reembolso' ? n.librasCourier.value || '0' : undefined" :aria-label="'Cantidad ' + l.codigo" :disabled="!l.activo" type="text" inputmode="decimal" />
      </label>
      <label class="campo">
        <span>{{ porUnidad(l.envio.mercaderia) ? 'Tarifa ($/unidad)' : l.tipo === 'reembolso' || l.tipo === 'courier' ? 'Tarifa ($/lb)' : 'Precio unit. ($)' }}</span>
        <input :id="'precio-' + l.codigo" v-model="l.precioUnitario" :aria-label="'Precio ' + l.codigo" :disabled="!l.activo" type="text" inputmode="decimal" placeholder="0.00" />
      </label>
    </div>
  </fieldset>
</template>

<style scoped lang="scss">
@use '@/styles/tokens/colors' as *;
@use './factura-libre';
.fila { display: flex; flex-wrap: wrap; gap: 12px; align-items: center; padding: 10px 0; border-top: 1px solid rgba($ink-500,.2); }
.fila > .campo { flex: 1 1 105px; }
.fila > .check { flex: 1 1 100%; }
small { display: block; color: $brand-orange-text; margin-top: 4px; }
p { font-size: .86rem; margin: 0; color: $ink-300; }
input:disabled { opacity: .5; }

</style>
