<script setup lang="ts">
/** La factura recién emitida: estado en el SRI, RIDE/XML y estado del correo. */
import { computed } from 'vue'
import type { FacturaEmitida } from '@/services/facturacion.api'
import { ESTADO_CORREO, money, puedeConsultarSri, SRI_UI } from './facturacion.ui'

const props = defineProps<{ factura: FacturaEmitida; sincronizando: boolean }>()
defineEmits<{ sri: []; detalle: [] }>()

const sri = computed(() => SRI_UI[props.factura.estadoSri] ?? { label: props.factura.estadoSri, tono: 'neutro' as const })

</script>

<template>
  <section class="panel receipt" role="status" :class="`sri-${sri.tono}`" data-test="recibo">
    <div class="receipt__icon">
      <i class="fa-solid" :class="sri.tono === 'ok' ? 'fa-circle-check' : sri.tono === 'error' ? 'fa-circle-xmark' : 'fa-hourglass-half'" aria-hidden="true" />
    </div>
    <div class="receipt__body">
      <strong>Factura {{ factura.numeroFactura }} · {{ money(factura.totalGeneral) }}</strong>
      <Transition name="swap" mode="out-in">
        <span :key="factura.estadoSri" class="sri-pill" :class="`sri-pill--${sri.tono}`" data-test="sri-estado">{{ sri.label }}</span>
      </Transition>
      <span class="muted">
        Cliente {{ factura.clienteNombre }}.
        <template v-if="factura.autorizacionSri">Autorización {{ factura.autorizacionSri }}.</template>
        <template v-else-if="factura.mensajeSri && sri.tono !== 'ok'">{{ factura.mensajeSri }}</template>
      </span>
      <span v-if="factura.estadoCorreo" class="correo" :class="{ fallo: (factura.estadoCorreo === 'fallido' || factura.estadoCorreo === 'sin_confirmar') }" data-test="estado-correo">
        {{ ESTADO_CORREO[factura.estadoCorreo] }}
      </span>
      <span v-if="factura.estadoSri === 'autorizado' && puedeConsultarSri(factura)" class="muted">Faltan documentos. Consulta el SRI para actualizarlos.</span>
      <span class="receipt__links">
        <a v-if="factura.pdfUrl" :href="factura.pdfUrl" target="_blank" rel="noopener"><i class="fa-solid fa-file-pdf" aria-hidden="true" /> RIDE (PDF)</a>
        <a v-if="factura.xmlUrl" :href="factura.xmlUrl" target="_blank" rel="noopener"><i class="fa-solid fa-file-code" aria-hidden="true" /> XML</a>
      </span>
    </div>
    <div class="receipt__actions">
      <button
        v-if="puedeConsultarSri(factura)"
        type="button"
        class="btn ghost"
        :disabled="sincronizando"
        :data-test="factura.estadoSri === 'autorizado' ? 'actualizar-documentos' : 'actualizar-sri'"
        @click="$emit('sri')"
      >
        <i class="fa-solid fa-rotate" :class="{ 'fa-spin': sincronizando }" aria-hidden="true" /> Consultar SRI
      </button>
      <button class="btn ghost" type="button" data-test="detalle-recibo" @click="$emit('detalle')">
        <i class="fa-solid fa-share-nodes" aria-hidden="true" /> Detalle y envío
      </button>
    </div>
  </section>
</template>

<style scoped lang="scss">
@use '@/styles/tokens/colors' as *;
@use '@/styles/tokens/space' as *;
@use '@/styles/tokens/motion' as *;
@use './fact-shared';

.receipt {
  flex-direction: row;
  align-items: center;
  flex-wrap: wrap;
  gap: $space-4;
  border-color: rgba($signal-green, 0.35);
  background: rgba($signal-green, 0.06);
  transition: border-color $dur-base ease, background $dur-base ease;

  &__icon { font-size: 1.6rem; color: $signal-green-text; }
  &__body { flex: 1 1 260px; display: flex; flex-direction: column; gap: 4px; min-width: 0; }
  &__body { overflow-wrap: anywhere; }
  &__body .muted { white-space: normal; color: $ink-200; }
  .correo { font-size: 0.875rem; color: $ink-200; }
  .fallo { color: $signal-amber-text; }
  &__links { display: flex; gap: $space-4; font-size: 0.82rem; a { color: $brand-orange-text; text-decoration: none; display: inline-flex; gap: 6px; align-items: center; } }
  &__actions { display: flex; gap: $space-3; flex-wrap: wrap; }

  &.sri-proceso { border-color: rgba($signal-amber, 0.4); background: rgba($signal-amber, 0.06); .receipt__icon { color: $signal-amber-text; } }
  &.sri-error { border-color: rgba($signal-red, 0.4); background: rgba($signal-red, 0.06); .receipt__icon { color: $signal-red-text; } }
  &.sri-neutro { border-color: rgba($ink-500, 0.3); background: $ink-900; .receipt__icon { color: $ink-400; } }
}

.swap-enter-active { transition: opacity $dur-base ease, transform $dur-base $ease-spring; }
.swap-leave-active { transition: opacity $dur-fast ease; }
.swap-enter-from { opacity: 0; transform: translateY(6px); }
.swap-leave-to { opacity: 0; }

@media (prefers-reduced-motion: reduce) {
  .receipt,
  .swap-enter-active,
  .swap-leave-active { transition: none; }
}
</style>
