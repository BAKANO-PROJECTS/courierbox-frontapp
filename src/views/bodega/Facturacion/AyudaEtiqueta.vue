<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, useId } from 'vue'

const id = useId()
const raiz = ref<HTMLElement>()
const visible = ref(false)
const fijado = ref(false)

function cerrar() {
  visible.value = false
  fijado.value = false
}

function alternar() {
  if (fijado.value) cerrar()
  else visible.value = fijado.value = true
}

function fuera(event: PointerEvent) {
  if (!raiz.value?.contains(event.target as Node)) cerrar()
}

function escapar(event: KeyboardEvent) {
  if (visible.value && event.key === 'Escape') {
    event.stopPropagation()
    event.preventDefault()
    cerrar()
  }
}

onMounted(() => {
  window.addEventListener('keydown', escapar, true)
  document.addEventListener('pointerdown', fuera, true)
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', escapar, true)
  document.removeEventListener('pointerdown', fuera, true)
})
</script>

<template>
  <div ref="raiz" class="ayuda" @mouseleave="!fijado && cerrar()">
    <label for="perfil-etiqueta">Etiqueta (opcional)</label>
    <button type="button" aria-label="¿Para qué sirve la etiqueta?" :aria-expanded="visible" :aria-describedby="id"
      @mouseenter="visible = true" @focus="visible = true" @click="alternar" @blur="cerrar">
      <i class="fa-solid fa-circle-info" aria-hidden="true" />
    </button>
    <span v-show="visible" :id="id" role="tooltip">
      Es un nombre corto para reconocer estos datos la próxima vez, como «Mi empresa» o «Familia».
      Puedes dejarlo vacío. La etiqueta no aparece en la factura.
    </span>
  </div>
</template>

<style scoped lang="scss">
@use '@/styles/tokens/colors' as *;
.ayuda { display: flex; align-items: center; flex-wrap: wrap; font-size: .88rem; color: $ink-200 }
button { color: $brand-orange-text; font-size: 1rem; width: 40px; height: 40px; background: transparent; border: 0; cursor: pointer; border-radius: 8px }
button i { pointer-events: none }
button:focus-visible { outline: 2px solid currentColor }
[role=tooltip] { flex-basis: 100%; padding: 10px 12px; margin-bottom: 6px; border-radius: 8px; background: $ink-800; color: $fg-dark; line-height: 1.5; border-left: 3px solid $brand-orange }
</style>
