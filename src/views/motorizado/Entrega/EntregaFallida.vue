<script setup lang="ts">
/** Camino de entrega fallida: motivo obligatorio y confirmación antes de registrarla. */
import { ref } from 'vue'
import AppConfirmModal from '@/components/ui/AppConfirmModal.vue'

defineProps<{ saving: boolean }>()
const motivo = defineModel<string>('motivo', { required: true })
const emit = defineEmits<{ fallido: [] }>()

const preguntando = ref(false)

function confirmar() {
  preguntando.value = false
  emit('fallido')
}
</script>

<template>
  <div class="failure-box">
    <label>¿No se pudo entregar?</label>
    <textarea v-model="motivo" rows="2" placeholder="Indica el motivo obligatorio" />
    <button
      type="button"
      class="failure-btn"
      :disabled="!motivo.trim() || saving"
      @click="preguntando = true"
    >
      <i class="fa-solid fa-triangle-exclamation" aria-hidden="true" /> Registrar entrega fallida
    </button>

    <AppConfirmModal
      :open="preguntando"
      title="Registrar entrega fallida"
      :message="`La entrega quedará como fallida con el motivo: «${motivo.trim()}». Bodega la verá para reprogramarla.`"
      confirm-label="Registrar fallida"
      variant="warning"
      @cancel="preguntando = false"
      @confirm="confirmar"
    />
  </div>
</template>

<style scoped lang="scss">
@use '@/styles/tokens/colors' as *;
@use '@/styles/tokens/space' as *;

.failure-box {
  display: flex;
  flex-direction: column;
  gap: $space-2;
  padding-top: $space-4;
  border-top: 1px solid rgba($signal-red, 0.3);

  label { color: $signal-red-text; font-weight: 700; }
}

textarea {
  background: $ink-1000;
  border: 1px solid $ink-600;
  border-radius: 10px;
  color: $fg-dark;
  padding: $space-3;
  resize: vertical;
  font-family: inherit;
  outline: none;

  &:focus { border-color: $brand-orange; }
}

.failure-btn {
  align-self: flex-start;
  display: inline-flex;
  align-items: center;
  gap: $space-2;
  border: 1px solid $signal-red;
  border-radius: 10px;
  padding: $space-3 $space-4;
  background: rgba($signal-red, 0.12);
  color: $signal-red-text;
  font-family: inherit;
  font-weight: 800;
  cursor: pointer;
  transition: transform 180ms ease, background 180ms ease;

  &:hover:not(:disabled) { transform: translateY(-2px); background: rgba($signal-red, 0.2); }
  &:disabled { opacity: 0.45; cursor: not-allowed; }
}

@media (prefers-reduced-motion: reduce) {
  .failure-btn { transition: none; }
  .failure-btn:hover:not(:disabled) { transform: none; }
}
</style>
