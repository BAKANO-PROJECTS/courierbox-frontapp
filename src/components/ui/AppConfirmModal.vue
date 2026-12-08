<script setup lang="ts">
import { computed, ref, toRef, useId } from 'vue'
import { useModalBehavior } from '@/composables/useModalBehavior'

interface Props {
  open: boolean
  title: string
  message: string
  confirmLabel?: string
  cancelLabel?: string
  variant?: 'danger' | 'warning' | 'info'
  confirmLoading?: boolean
  /** Label shown on the confirm button while confirmLoading is true. */
  loadingLabel?: string
}

const props = withDefaults(defineProps<Props>(), {
  confirmLabel: 'Confirmar',
  cancelLabel: 'Cancelar',
  variant: 'danger',
  confirmLoading: false,
  loadingLabel: '',
})

const emit = defineEmits<{
  cancel: []
  confirm: []
}>()

const cardRef = ref<HTMLElement | null>(null)
const titleId = `confirm-title-${useId()}`
const descId = `confirm-desc-${useId()}`

const busyLabel = computed(
  () => props.loadingLabel || (props.variant === 'danger' ? 'Eliminando…' : 'Procesando…')
)

const iconClass = computed(() =>
  props.variant === 'danger'
    ? 'fa-solid fa-triangle-exclamation'
    : props.variant === 'warning'
      ? 'fa-solid fa-circle-exclamation'
      : 'fa-solid fa-circle-info'
)

useModalBehavior({
  isOpen: toRef(props, 'open'),
  container: cardRef,
  closable: () => !props.confirmLoading,
  onEscape: () => emit('cancel'),
})
</script>

<template>
  <Teleport to="body">
    <Transition name="confirm" appear>
      <!-- data-lenis-prevent: Lenis smooth-wheel would otherwise eat the wheel
           events of this teleported overlay and block scrolling on tall cards. -->
      <div
        v-if="open"
        class="confirm-modal"
        data-lenis-prevent
        @click.self="!confirmLoading && emit('cancel')"
      >
        <div
          ref="cardRef"
          class="confirm-modal__card"
          :class="`is-${variant}`"
          role="alertdialog"
          aria-modal="true"
          :aria-labelledby="titleId"
          :aria-describedby="descId"
          tabindex="-1"
        >
          <button
            class="confirm-modal__close"
            type="button"
            data-modal-dismiss
            aria-label="Cerrar"
            :disabled="confirmLoading"
            @click="emit('cancel')"
          >
            <i class="fa-solid fa-xmark" />
          </button>

          <div class="confirm-modal__icon" :class="`is-${variant}`">
            <i :class="iconClass" />
          </div>

          <h3 :id="titleId">{{ title }}</h3>
          <p :id="descId">{{ message }}</p>
          <!-- Campos extra (p. ej. el motivo de una anulación) entre el mensaje y los botones. -->
          <slot />

          <div class="confirm-modal__actions">
            <button
              type="button"
              class="confirm-btn confirm-btn--ghost"
              :disabled="confirmLoading"
              @click="emit('cancel')"
            >
              {{ cancelLabel }}
            </button>
            <button
              type="button"
              class="confirm-btn"
              :class="variant === 'info' ? 'confirm-btn--brand' : 'confirm-btn--danger'"
              :disabled="confirmLoading"
              :aria-busy="confirmLoading"
              @click="emit('confirm')"
            >
              <i v-if="confirmLoading" class="fa-solid fa-spinner fa-spin" />
              {{ confirmLoading ? busyLabel : confirmLabel }}
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped lang="scss" src="./AppConfirmModal.scss"></style>
