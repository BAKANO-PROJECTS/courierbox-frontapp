<script setup lang="ts">
import { computed, ref, toRef, useId } from 'vue'
import { useModalBehavior } from '@/composables/useModalBehavior'

const props = defineProps({
  show: {
    type: Boolean,
    required: true,
  },
  title: {
    type: String,
    default: '',
  },
  icon: {
    type: String,
    default: '',
  },
  iconVariant: {
    type: String,
    default: 'info', // 'info', 'warn', 'success'
  },
  maxWidth: {
    type: String,
    default: '600px',
  },
  preventCloseOnOverlay: {
    type: Boolean,
    default: false,
  },
  disableClose: {
    type: Boolean,
    default: false,
  },
  // Short forms look stranded inside the full-height card the long ones need,
  // so let a modal opt into hugging its own content instead.
  fitContent: {
    type: Boolean,
    default: false,
  },
})

const emit = defineEmits<{
  (e: 'close'): void
}>()

const cardRef = ref<HTMLElement | null>(null)
const titleId = `modal-title-${useId()}`

const canClose = computed(() => !props.preventCloseOnOverlay && !props.disableClose)

useModalBehavior({
  isOpen: toRef(props, 'show'),
  container: cardRef,
  closable: () => canClose.value,
  onEscape: () => emit('close'),
})

function handleOverlayClick() {
  if (canClose.value) emit('close')
}
</script>

<template>
  <Teleport to="body">
    <Transition name="modal" appear>
      <div v-if="show" class="modal-overlay" @click.self="handleOverlayClick">
        <div
          ref="cardRef"
          class="modal-card"
          :class="{ 'is-fit': fitContent }"
          role="dialog"
          aria-modal="true"
          :aria-labelledby="title ? titleId : undefined"
          tabindex="-1"
          :style="{ maxWidth: maxWidth }"
        >
          <button
            v-if="!disableClose"
            type="button"
            class="modal-close-btn"
            data-modal-dismiss
            aria-label="Cerrar modal"
            @click="emit('close')"
          >
            <i class="fa-solid fa-xmark" />
          </button>

          <slot name="header"></slot>

          <div class="modal-scroll" data-lenis-prevent>
            <div v-if="icon" class="modal-icon-box" :class="iconVariant">
              <i :class="icon" />
            </div>
            <h3 v-if="title" :id="titleId">{{ title }}</h3>

            <slot></slot>
          </div>

          <div v-if="$slots.footer" class="modal-actions-fixed">
            <slot name="footer"></slot>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style lang="scss" scoped src="./AppModal.scss"></style>
