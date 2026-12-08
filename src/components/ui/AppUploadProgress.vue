<script setup lang="ts">
/**
 * The waiting screen for a batch upload.
 *
 * Waiting is the tense part, so the panel answers the three questions an
 * operator actually has: how many are done, how many are left, and did anything
 * fail. Status is carried by an icon and a word as well as a colour, so it still
 * reads for someone who cannot tell the green from the red.
 */
import { computed } from 'vue'
import BrandMark from './BrandMark.vue'
import type { UploadItem } from '@/composables/useUploadQueue'

const props = withDefaults(
  defineProps<{
    items: UploadItem[]
    done: number
    failed: number
    pending: number
    percent: number
    /** What is happening right now, e.g. "Subiendo 3 de 8...". */
    message?: string
    /** Switches the panel to its success state. */
    finished?: boolean
    finishedMessage?: string
    /** Shown while work is in flight, to explain why waiting is safe. */
    hint?: string
  }>(),
  {
    message: '',
    finished: false,
    finishedMessage: '¡Listo!',
    hint: 'No cierres esta ventana: se están guardando tus fotos.',
  },
)

const emit = defineEmits<{ retry: [] }>()

const total = computed(() => props.items.length)

const STATUS_META = {
  pending: { icon: 'fa-regular fa-clock', label: 'En espera' },
  uploading: { icon: 'fa-solid fa-arrow-up', label: 'Subiendo' },
  done: { icon: 'fa-solid fa-check', label: 'Guardada' },
  error: { icon: 'fa-solid fa-triangle-exclamation', label: 'Falló' },
} as const

/** Only the states actually present, so the legend never explains nothing. */
const legend = computed(() =>
  (['done', 'uploading', 'pending', 'error'] as const)
    .map((status) => ({
      status,
      ...STATUS_META[status],
      count: props.items.filter((i) => i.status === status).length,
    }))
    .filter((entry) => entry.count > 0),
)
</script>

<template>
  <div class="upload-progress" role="status" aria-live="polite">
    <div class="brand">
      <BrandMark :size="34" variant="plate" />
      <span v-if="!finished" class="brand-pulse" aria-hidden="true" />
    </div>

    <template v-if="finished">
      <div class="check-pop"><i class="fa-solid fa-check" aria-hidden="true" /></div>
      <p class="headline">{{ finishedMessage }}</p>
    </template>

    <template v-else>
      <p class="headline">{{ message || 'Guardando...' }}</p>

      <div class="counter">
        <span class="counter-done">{{ done }}</span>
        <span class="counter-of">de</span>
        <span class="counter-total">{{ total }}</span>
      </div>
      <p class="counter-caption">
        {{ total === 1 ? 'imagen guardada' : 'imágenes guardadas' }}
      </p>

      <div class="bar" role="progressbar" :aria-valuenow="percent" aria-valuemin="0" aria-valuemax="100">
        <div class="bar-fill" :style="{ width: percent + '%' }" />
      </div>

      <div class="tallies">
        <span class="tally done"><i class="fa-solid fa-check" aria-hidden="true" /> {{ done }} listas</span>
        <span v-if="pending" class="tally pending">
          <i class="fa-regular fa-clock" aria-hidden="true" /> faltan {{ pending }}
        </span>
        <span v-if="failed" class="tally error">
          <i class="fa-solid fa-triangle-exclamation" aria-hidden="true" /> {{ failed }} con error
        </span>
      </div>

      <p class="hint">{{ hint }}</p>
    </template>

    <ul class="thumbs">
      <li v-for="item in items" :key="item.id" class="thumb" :class="item.status">
        <img :src="item.preview" alt="" />
        <span class="thumb-state">
          <i :class="STATUS_META[item.status].icon" aria-hidden="true" />
        </span>
        <span class="sr-only">{{ STATUS_META[item.status].label }}</span>
      </li>
    </ul>

    <ul v-if="legend.length > 1" class="legend">
      <li v-for="entry in legend" :key="entry.status" class="legend-item" :class="entry.status">
        <span class="legend-dot" aria-hidden="true" />
        {{ entry.label }} ({{ entry.count }})
      </li>
    </ul>

    <button v-if="failed && !finished" type="button" class="retry" @click="emit('retry')">
      <i class="fa-solid fa-rotate-right" aria-hidden="true" /> Reintentar las {{ failed }} que fallaron
    </button>
  </div>
</template>

<style scoped lang="scss" src="./AppUploadProgress.scss"></style>
