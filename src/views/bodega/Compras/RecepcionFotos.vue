<script setup lang="ts">
/** Fotos de lo recibido: vista previa, estado de subida de cada una y botón para agregar. */
import { computed, ref } from 'vue'
import type { UploadItem } from '@/composables/useUploadQueue'

const props = defineProps<{ fotos: UploadItem[]; saving: boolean }>()
const emit = defineEmits<{ 'add-files': [files: File[]]; 'remove-foto': [id: number] }>()

/** Each state gets a word and an icon, not only a colour. */
const STATE_TAG = {
  pending: { icon: 'fa-regular fa-clock', label: 'por subir' },
  uploading: { icon: 'fa-solid fa-arrow-up', label: 'subiendo' },
  done: { icon: 'fa-solid fa-check', label: 'guardada' },
  error: { icon: 'fa-solid fa-triangle-exclamation', label: 'falló' },
} as const

const porSubir = computed(() => props.fotos.filter((f) => f.status !== 'done').length)
const fileInput = ref<HTMLInputElement | null>(null)

function onFiles(event: Event) {
  const input = event.target as HTMLInputElement
  emit('add-files', Array.from(input.files ?? []))
  input.value = ''
}
</script>

<template>
  <div v-if="fotos.length" class="fotos-head">
    <span class="count-pill" :class="{ ready: !porSubir }">
      <template v-if="porSubir">{{ porSubir }} de {{ fotos.length }} por subir</template>
      <template v-else><i class="fa-solid fa-check" /> las {{ fotos.length }} están guardadas</template>
    </span>
  </div>

  <div class="fotos">
    <div v-for="f in fotos" :key="f.id" class="foto" :class="f.status">
      <img :src="f.preview" alt="foto" />
      <span class="foto-tag">
        <i :class="STATE_TAG[f.status].icon" /> {{ STATE_TAG[f.status].label }}
      </span>
      <button v-if="!saving" class="rm" aria-label="Quitar foto" @click="emit('remove-foto', f.id)">
        <i class="fa-solid fa-xmark" />
      </button>
    </div>
    <button class="foto add" :disabled="saving" @click="fileInput?.click()">
      <i class="fa-solid fa-camera" /><span>Agregar</span>
    </button>
  </div>

  <input ref="fileInput" type="file" accept="image/*" multiple capture="environment" class="hidden" @change="onFiles" />
</template>

<style scoped lang="scss">
@use '@/styles/tokens/colors' as *;
@use '@/styles/tokens/space' as *;

.fotos {
  display: flex;
  flex-wrap: wrap;
  gap: $space-3;
}

.foto {
  position: relative;
  width: 110px;
  height: 110px;
  border-radius: 12px;
  overflow: hidden;
  border: 2px solid $ink-700;
  background: $ink-1000;

  img { width: 100%; height: 100%; object-fit: cover; }

  /* Sobre la foto: oscuro en ambos temas para que se lea encima de la imagen. */
  .rm {
    position: absolute;
    top: 4px;
    right: 4px;
    background: rgba(0, 0, 0, 0.6);
    border: none;
    color: #fff;
    border-radius: 8px;
    width: 24px;
    height: 24px;
    cursor: pointer;
  }

  &.add {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 6px;
    border: 2px dashed $ink-600;
    color: $ink-400;
    cursor: pointer;

    i { font-size: 1.2rem; color: $brand-orange-text; }
    span { font-size: 0.72rem; }
  }

  /* The border answers "which ones are not saved yet?" at a glance. */
  &.uploading { border-color: $brand-orange; }
  &.done { border-color: $signal-green; }
  &.error { border-color: $signal-red; }
}

.fotos-head {
  display: flex;
  justify-content: flex-end;
}

.count-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 3px 10px;
  border-radius: 999px;
  font-size: 0.72rem;
  font-weight: 700;
  background: rgba($brand-orange, 0.14);
  color: $brand-orange-text;

  &.ready { background: rgba($signal-green, 0.14); color: $signal-green-text; }
}

.foto-tag {
  position: absolute;
  left: 4px;
  bottom: 4px;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  background: rgba(0, 0, 0, 0.65);
  color: $brand-orange-text;
  font-size: 0.6rem;
  font-weight: 700;
  padding: 2px 6px;
  border-radius: 6px;
}

.foto.done .foto-tag { color: $signal-green-text; }
.foto.error .foto-tag { color: $signal-red-text; }
/* Pending tag sits on the dark photo scrim, so it keeps a fixed light grey. */
.foto.pending .foto-tag { color: #B7B6B0; }

.hidden { display: none; }
</style>
