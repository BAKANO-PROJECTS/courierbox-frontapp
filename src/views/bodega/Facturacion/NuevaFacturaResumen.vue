<script setup lang="ts">
/** Totales en vivo y, tras «Revisar», lo que confirma el servidor y qué le falta al cliente. */
import { descripcionEnvio } from './envio'
import { computed } from 'vue'
import { formatDate } from '@/utils/format'
import { money } from './facturacion.ui'
import type { FacturaLibre } from './useFacturaLibre'

const props = defineProps<{ n: FacturaLibre }>()
defineEmits<{ datos: [] }>()

const t = computed(() => props.n.preview.value?.totales ?? props.n.totales.value)
/** El total en vivo y el del servidor deberían coincidir al centavo; si no, manda el del servidor. */
const difiere = computed(() => !!props.n.preview.value && props.n.preview.value.totales.total !== props.n.totales.value.total)
</script>

<template>
  <section class="resumen" aria-labelledby="nf-resumen-t" data-test="nf-resumen">
    <h4 id="nf-resumen-t">Resumen</h4>
    <dl>
      <template v-for="c in n.ajustes.resumenCargos.value" :key="c.paqueteId">
        <div v-if="c.fleteLb"><dt>Flete · {{ descripcionEnvio(c) || c.nombre }}<template v-if="c.nombre === 'Courier Categoría B'"> · IVA 0 %</template></dt><dd>{{ money((c.cantidad ?? c.pesoLb) * c.fleteLb) }}</dd></div>
        <div v-if="c.arancelLb"><dt>Arancel · {{ c.pesoLb }} lb × {{ money(c.arancelLb) }}</dt><dd>{{ money(c.pesoLb * c.arancelLb) }}</dd></div>
      </template>
      <div v-for="(l, i) in n.libres.value" :key="i">
        <dt><template v-if="l.tipo === 'reembolso'">Arancel · {{ l.cantidad }} lb × {{ money(l.precioUnitario) }}</template><template v-else>{{ l.cantidad }} × {{ descripcionEnvio(l) || l.descripcion }}</template><template v-if="l.tipo === 'delivery' && l.descripcion === 'Delivery'"> · DLV001 · IVA 0 %</template><template v-if="l.tipo === 'gestion'"> · GCOMP01 · IVA 0 %</template></dt><dd>{{ money(l.cantidad * l.precioUnitario) }}</dd>
      </div>
      <div><dt>Subtotal</dt><dd>{{ money(t.subtotal) }}</dd></div>
      <div v-if="t.descuento"><dt>Descuento</dt><dd>−{{ money(t.descuento) }}</dd></div>
      <div v-if="t.baseIva"><dt>Base IVA {{ n.ivaPorcentaje.value }} %</dt><dd>{{ money(t.baseIva) }}</dd></div>
      <div><dt>Base 0 %</dt><dd>{{ money(t.baseCero) }}</dd></div>
      <div><dt>IVA</dt><dd>{{ money(t.iva) }}</dd></div>
      <div class="total"><dt>Total</dt><dd data-test="nf-total">{{ money(t.total) }}</dd></div>
    </dl>
    <p class="nota">
      {{ n.cajasElegidas.value.length }} warehouse(s) · vence {{ n.vencimiento.value ? formatDate(`${n.vencimiento.value}T12:00:00`) : '—' }}
      <template v-if="n.preview.value"> · <strong class="ok"><i class="fa-solid fa-circle-check" aria-hidden="true" /> revisado</strong></template>
    </p>
    <p v-if="difiere" class="aviso" role="status">El servidor calculó {{ money(n.preview.value!.totales.total) }}; se emite ese valor.</p>

    <div v-if="n.preview.value" class="cliente" role="status">
      <p>
        A nombre de <strong>{{ n.consumidorFinal.value && n.sinIdentificacion.value ? 'Consumidor Final' : n.preview.value.cliente.nombreOficial }}</strong>
        <template v-if="n.preview.value.cliente.cedulaRuc"> · {{ n.preview.value.cliente.cedulaRuc }}</template>
      </p>
      <ul v-if="n.preview.value.faltantes.length" class="faltantes">
        <li v-for="f in n.preview.value.faltantes" :key="f.campo" :class="{ req: f.requerido }">
          <i class="fa-solid" :class="f.requerido ? 'fa-circle-exclamation' : 'fa-circle-info'" aria-hidden="true" /> {{ f.mensaje }}
        </li>
      </ul>
      <label v-if="n.sinIdentificacion.value && n.preview.value.consumidorFinalPosible" class="check">
        <input v-model="n.consumidorFinal.value" type="checkbox" data-test="nf-consumidor-final" /> Facturar a consumidor final
      </label>
      <button type="button" class="link" data-test="nf-datos" @click="$emit('datos')">
        <i class="fa-solid fa-user-pen" aria-hidden="true" /> Datos de facturación
      </button>
    </div>
  </section>
</template>

<style scoped lang="scss">
@use '@/styles/tokens/colors' as *;
@use '@/styles/tokens/space' as *;
@use '@/components/ui/tones' as *;

.resumen {
  display: flex; flex-direction: column; gap: $space-3; padding: $space-4;
  border-radius: $radius-md; border: 1px solid rgba($brand-orange, 0.3); background: rgba($brand-orange, 0.06);
  h4 { margin: 0; font-size: 0.74rem; text-transform: uppercase; letter-spacing: 0.08em; color: $ink-400; }
}
dl { margin: 0; display: flex; flex-direction: column; gap: 6px;
  > div { display: flex; justify-content: space-between; gap: $space-3; }
  dt { color: $ink-400; font-size: 0.88rem; } dd { margin: 0; color: $ink-100; font-variant-numeric: tabular-nums; }
  .total { padding-top: $space-2; border-top: 1px solid rgba($ink-500, 0.2); dt { color: $fg-dark; font-weight: 700; } dd { color: $brand-orange-text; font-weight: 800; font-size: 1.25rem; } } }
.nota { margin: 0; color: $ink-400; font-size: 0.8rem; .ok { color: $success-text; font-weight: 600; } }
.aviso { margin: 0; color: $danger-text; font-size: 0.84rem; }
.cliente { display: flex; flex-direction: column; gap: $space-2; padding-top: $space-3; border-top: 1px solid rgba($ink-500, 0.2);
  p { margin: 0; color: $ink-200; font-size: 0.9rem; overflow-wrap: anywhere; } }
.faltantes { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 4px;
  li { color: $ink-300; font-size: 0.84rem; } .req { color: $danger-text; } }
.check { display: inline-flex; align-items: center; gap: $space-2; min-height: 48px; color: $ink-200; input { width: 20px; height: 20px; accent-color: $brand-orange; } }
.link { align-self: flex-start; min-height: 44px; background: none; border: none; padding: 0; color: $brand-orange-text; font: inherit; font-weight: 600; cursor: pointer; }
</style>
