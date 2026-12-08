<script setup lang="ts">
/** Margen por producto del mes o rango elegido, con su fila de totales. */
import { computed } from 'vue'
import type { MargenProducto } from './useVentasProductos'

const props = defineProps<{ porProducto: MargenProducto[] }>()
const money = (v: unknown) => `$${(Number(v) || 0).toFixed(2)}`

const totalProductos = computed(() =>
  props.porProducto.reduce(
    (a, p) => ({ unidades: a.unidades + p.unidades, vendido: a.vendido + p.vendido, costo: a.costo + p.costo, comision: a.comision + p.comision, margen: a.margen + p.margen }),
    { unidades: 0, vendido: 0, costo: 0, comision: 0, margen: 0 },
  ),
)
const pct = (margen: number, vendido: number) => (vendido ? `${Math.round((margen / vendido) * 1000) / 10}%` : '—')
</script>

<template>
  <section class="panel">
    <div class="panel-head">
      <div>
        <h3>Margen por producto</h3>
        <p>Del mes o rango elegido. Margen = vendido − costo − comisión (sin envío).</p>
      </div>
    </div>

    <div class="table-scroll">
      <table class="ventas-table resumen-table">
        <thead>
          <tr>
            <th scope="col">Producto</th>
            <th scope="col" class="num">Unidades</th>
            <th scope="col" class="num">Vendido</th>
            <th scope="col" class="num">Costo</th>
            <th scope="col" class="num">Comisión</th>
            <th scope="col" class="num">Margen</th>
            <th scope="col" class="num">%</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="p in porProducto" :key="p.producto">
            <td><strong>{{ p.producto }}</strong></td>
            <td class="num">{{ p.unidades }}</td>
            <td class="num">{{ money(p.vendido) }}</td>
            <td class="num">{{ money(p.costo) }}</td>
            <td class="num">{{ money(p.comision) }}</td>
            <td class="num" :class="{ negativo: p.margen < 0 }"><strong>{{ money(p.margen) }}</strong></td>
            <td class="num">{{ pct(p.margen, p.vendido) }}</td>
          </tr>
        </tbody>
        <tfoot>
          <tr>
            <th scope="row">Total</th>
            <td class="num">{{ totalProductos.unidades }}</td>
            <td class="num">{{ money(totalProductos.vendido) }}</td>
            <td class="num">{{ money(totalProductos.costo) }}</td>
            <td class="num">{{ money(totalProductos.comision) }}</td>
            <td class="num" :class="{ negativo: totalProductos.margen < 0 }"><strong>{{ money(totalProductos.margen) }}</strong></td>
            <td class="num">{{ pct(totalProductos.margen, totalProductos.vendido) }}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  </section>
</template>

<style scoped lang="scss">
@use '@/styles/tokens/colors' as *;
@use '@/styles/tokens/space' as *;
@use './ventas-ui' as *;

@include panel;
@include tables;

.resumen-table {
  min-width: 640px;

  tfoot th, tfoot td {
    padding: $space-3 $space-4;
    border-top: 1px solid rgba($ink-500, 0.2);
    text-align: left;
    font-weight: 700;
  }
  tfoot .num { text-align: right; }
}
</style>
