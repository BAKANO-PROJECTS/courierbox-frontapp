<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'

type PreviewKind = 'image' | 'pdf' | 'other' | 'empty'

const props = defineProps({
  source: {
    type: String,
    default: '',
  },
  label: {
    type: String,
    default: 'Previsualización del archivo',
  },
  title: {
    type: String,
    default: '',
  },
  description: {
    type: String,
    default: '',
  },
})

const isZoomOpen = ref(false)

const previewKind = computed<PreviewKind>(() => {
  const value = String(props.source || '').toLowerCase()
  if (!value) return 'empty'
  if (value.endsWith('.pdf') || value.includes('application/pdf')) return 'pdf'
  if (/\.(png|jpe?g|webp|gif|bmp|svg)(\?|$)/.test(value)) return 'image'
  return 'other'
})

const fileName = computed(() => {
  if (!props.source) return ''
  const clean = props.source.replace(/[#?].*$/, '')
  return clean.substring(clean.lastIndexOf('/') + 1) || props.title || 'archivo'
})

const typeLabel = computed(() => {
  switch (previewKind.value) {
    case 'image': return 'Imagen'
    case 'pdf': return 'PDF'
    case 'other': return 'Archivo'
    default: return 'Sin archivo'
  }
})

function openZoom() {
  if (previewKind.value === 'image') isZoomOpen.value = true
}

function closeZoom() {
  isZoomOpen.value = false
}

function handleKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape' && isZoomOpen.value) closeZoom()
}

onMounted(() => document.addEventListener('keydown', handleKeydown))
onUnmounted(() => document.removeEventListener('keydown', handleKeydown))
</script>

<template>
  <section class="file-preview">
    <div class="file-preview-head">
      <div>
        <h4>{{ label }}</h4>
        <p v-if="description">{{ description }}</p>
        <p v-else-if="fileName" class="file-name">{{ fileName }}</p>
      </div>
      <span class="type-badge">{{ typeLabel }}</span>
    </div>

    <div v-if="source" class="preview-shell" :class="`kind-${previewKind}`">
      <button v-if="previewKind === 'image'" type="button" class="preview-image-trigger" @click="openZoom">
        <img :src="source" :alt="title || fileName || label" />
        <span class="zoom-pill"><i class="fa-solid fa-up-right-and-down-left-from-center" /> Ampliar</span>
      </button>

      <iframe v-else-if="previewKind === 'pdf'" :src="source" :title="title || fileName || label" />

      <div v-else class="preview-fallback">
        <i class="fa-solid fa-file" />
        <p>No hay vista previa directa para este archivo.</p>
      </div>
    </div>

    <div v-else class="preview-empty">
      <i class="fa-solid fa-file-circle-xmark" />
      <p>No hay comprobante cargado.</p>
    </div>

    <div v-if="source" class="preview-actions">
      <a :href="source" target="_blank" rel="noopener noreferrer" class="action-link">
        <i class="fa-solid fa-arrow-up-right-from-square" /> Abrir
      </a>
      <a :href="source" :download="fileName" class="action-link primary">
        <i class="fa-solid fa-download" /> Descargar
      </a>
    </div>
  </section>

  <Teleport to="body">
    <transition name="fade">
      <div v-if="isZoomOpen" class="file-lightbox" data-lenis-prevent @click.self="closeZoom">
        <button type="button" class="file-lightbox-close" aria-label="Cerrar ampliación" @click="closeZoom">
          <i class="fa-solid fa-xmark" />
        </button>
        <img :src="source" :alt="title || fileName || label" />
      </div>
    </transition>
  </Teleport>
</template>

<style lang="scss" scoped src="./AppFilePreview.scss"></style>
