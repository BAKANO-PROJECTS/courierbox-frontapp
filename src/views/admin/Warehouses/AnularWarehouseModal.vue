<script setup lang="ts">
/** Anular un warehouse como en TP: pide el motivo y explica qué pasa con la caja. */
import { computed, ref, watch } from 'vue'
import AppOverlay from '@/components/ui/AppOverlay.vue'
import type { Warehouse } from '@/services/paquetes.api'

const props = defineProps<{ paquete: Warehouse | null; anulando: boolean }>()
const emit = defineEmits<{ close: []; confirmar: [motivo: string] }>()

const motivo = ref('')
watch(() => props.paquete?._id, () => (motivo.value = ''))
const valido = computed(() => motivo.value.trim().length >= 3)
</script>

<template>
  <AppOverlay :open="!!paquete" label="Anular warehouse" @close="!anulando && emit('close')">
    <form v-if="paquete" class="anm" data-test="anular-wh-modal" @submit.prevent="valido && emit('confirmar', motivo.trim())">
      <div class="anm__head">
        <span class="eyebrow">Anular warehouse</span>
        <h3>{{ paquete.wr }}</h3>
        <p>{{ paquete.masterClienteId?.nombreOficial || paquete.consigneeLimpio || 'Sin destinatario' }} · {{ (Number(paquete.pesoLb) || 0).toFixed(2) }} lb</p>
      </div>
      <div class="anm__body">
        <p class="nota">Sale de «Por facturar» y del counter. Queda en la lista con el filtro «Anulado» y se puede reactivar.</p>
        <label class="campo">
          <span>Motivo</span>
          <textarea v-model="motivo" rows="3" maxlength="300" placeholder="Ej.: ingresado dos veces, caja equivocada…" data-test="anular-wh-motivo" />
        </label>
      </div>
      <div class="anm__foot">
        <button type="button" class="btn ghost" :disabled="anulando" @click="emit('close')">Cancelar</button>
        <button type="submit" class="btn danger" :disabled="!valido || anulando" data-test="anular-wh-confirmar">
          <i class="fa-solid" :class="anulando ? 'fa-circle-notch fa-spin' : 'fa-ban'" aria-hidden="true" />
          {{ anulando ? 'Anulando…' : 'Anular warehouse' }}
        </button>
      </div>
    </form>
  </AppOverlay>
</template>

<style scoped lang="scss">
@use '@/styles/tokens/colors' as *;
@use '@/styles/tokens/space' as *;
@use '@/views/admin/Homologacion/homologacion-ui' as ui;
@include ui.buttons;
.anm { background: $ink-900; border: 1px solid rgba($ink-500, 0.15); border-radius: $radius-lg; width: min(100%, 480px); display: flex; flex-direction: column; overflow: hidden; }
.anm__head { padding: $space-5; border-bottom: 1px solid rgba($ink-500, 0.15);
  .eyebrow { display: block; color: $signal-red-text; font-size: 0.72rem; letter-spacing: 0.08em; text-transform: uppercase; font-weight: 700; margin-bottom: 4px; }
  h3 { margin: 0 0 2px; font-size: 1.15rem; font-variant-numeric: tabular-nums; } p { margin: 0; color: $ink-400; font-size: 0.86rem; } }
.anm__body { padding: $space-5; display: flex; flex-direction: column; gap: $space-3; }
.nota { margin: 0; color: $ink-300; font-size: 0.88rem; }
.campo { display: flex; flex-direction: column; gap: 6px; span { color: $ink-400; font-size: 0.78rem; }
  textarea { resize: vertical; min-height: 84px; padding: $space-3; border-radius: $radius-md; border: 1px solid rgba($ink-500, 0.3); background: $ink-850; color: $fg-dark; font: inherit; outline: none; &:focus { border-color: rgba($brand-orange, 0.5); } } }
.anm__foot { display: flex; justify-content: flex-end; gap: $space-3; padding: $space-4 $space-5; border-top: 1px solid rgba($ink-500, 0.15); flex-wrap: wrap; }
.btn.danger { background: $signal-red; color: #fff; border-color: transparent; &:disabled { opacity: 0.5; cursor: not-allowed; } }
</style>
