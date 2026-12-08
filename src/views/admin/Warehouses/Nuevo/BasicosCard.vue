<script setup lang="ts">
/** Básicos del warehouse: instrucciones, tipo, agencia, agente, nota, imagen y la firma de quien entrega. */
import { computed, ref, useId } from 'vue'
import AppSelect from '@/components/ui/AppSelect.vue'
import AppSignaturePad from '@/components/ui/AppSignaturePad.vue'
import { warehouseApi } from '@/services/warehouse.api'
import type { useNuevoWarehouse } from './useNuevoWarehouse'

const props = defineProps<{
  basicos: ReturnType<typeof useNuevoWarehouse>['basicos']
  agentes: { value: string; label: string }[]
  agencias: string[]
  errorFirma?: string
}>()

const uid = useId()
const firma = ref<InstanceType<typeof AppSignaturePad> | null>(null)
const subiendo = ref(false)
const errorImagen = ref('')

const INSTRUCCIONES = [
  { value: 'aereo', label: 'Aéreo' },
  { value: 'maritimo', label: 'Marítimo' },
  { value: 'terrestre', label: 'Terrestre' },
  { value: 'ninguna', label: 'Ninguna' },
]
const TIPOS = [
  { value: 'ninguno', label: 'Ninguno' },
  { value: 'refrigerado', label: 'Refrigerado' },
  { value: 'express', label: 'Express' },
]
const opcionesAgencia = computed(() => props.agencias.map((a) => ({ value: a, label: a })))

async function onImagen(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  errorImagen.value = ''
  if (!file) return
  if (!/^image\/(png|jpeg)$/.test(file.type)) return void (errorImagen.value = 'La imagen debe ser JPG o PNG')
  if (file.size > 5 * 1024 * 1024) return void (errorImagen.value = 'Máximo 5 MB')
  subiendo.value = true
  try {
    props.basicos.imagenUrl = await warehouseApi.subirImagen(file)
    if (!props.basicos.imagenUrl) errorImagen.value = 'El almacenamiento de imágenes no está configurado'
  } catch (err: any) {
    errorImagen.value = err?.data?.error || 'No se pudo subir la imagen'
  } finally {
    subiendo.value = false
    input.value = ''
  }
}

defineExpose({ limpiarFirma: () => firma.value?.clear() })
</script>

<template>
  <section class="bc" :aria-labelledby="`${uid}-t`">
    <h2 :id="`${uid}-t`">Básicos</h2>
    <div class="bc__grid">
      <AppSelect v-model="basicos.instrucciones" label="Instrucciones *" :options="INSTRUCCIONES" />
      <AppSelect v-model="basicos.tipo" label="Tipo *" :options="TIPOS" />
      <AppSelect v-model="basicos.agencia" label="Agencia" :options="opcionesAgencia" searchable />
      <AppSelect v-model="basicos.agenteId" label="Agente" :options="agentes" placeholder="Sin agente" clearable allow-empty />

      <label class="field span-2">
        <span>Nota</span>
        <textarea v-model="basicos.notas" rows="2" maxlength="1000" />
      </label>

      <div class="field span-2">
        <label :for="`${uid}-img`">Imagen (JPG o PNG)</label>
        <div class="bc__img">
          <input :id="`${uid}-img`" type="file" accept="image/png,image/jpeg" :disabled="subiendo" :aria-describedby="`${uid}-img-h`" @change="onImagen" />
          <img v-if="basicos.imagenUrl" :src="basicos.imagenUrl" alt="Foto del paquete" width="64" height="64" />
          <button v-if="basicos.imagenUrl" type="button" class="link" @click="basicos.imagenUrl = ''">Quitar</button>
        </div>
        <small :id="`${uid}-img-h`" role="status" :class="{ err: errorImagen }">{{ subiendo ? 'Subiendo…' : errorImagen }}</small>
      </div>

      <label class="field span-2">
        <span>Persona que firma <abbr title="obligatorio">*</abbr></span>
        <input v-model="basicos.firmaNombre" maxlength="120" autocomplete="off" :aria-invalid="errorFirma ? 'true' : undefined" data-test="firma-nombre" />
        <small v-if="errorFirma" class="err">{{ errorFirma }}</small>
      </label>
      <div class="span-2">
        <AppSignaturePad ref="firma" height="160px" label="Firma de quien entrega" @change="basicos.firmaDataUrl = $event" />
      </div>
    </div>
  </section>
</template>

<style scoped lang="scss">
@use '@/styles/tokens/colors' as *;
@use '@/styles/tokens/space' as *;
@use '../../Homologacion/homologacion-ui' as ui;
@include ui.buttons;
@include ui.fields;

.bc { display: flex; flex-direction: column; gap: $space-3; padding: $space-5; border-radius: $radius-lg; background: $ink-900; border: 1px solid rgba($ink-500, 0.15); min-width: 0;
  h2 { margin: 0; font-size: 1rem; } }
.bc__grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(12rem, 1fr)); gap: $space-3; .span-2 { grid-column: 1 / -1; } }
.field { label { font-size: 0.8rem; color: $ink-400; } abbr { color: $brand-orange-text; text-decoration: none; }
  textarea { padding: $space-2 $space-3; border-radius: $radius-sm; border: 1px solid rgba($ink-500, 0.25); background: $ink-850; color: $fg-dark; font: inherit; resize: vertical; }
  input[aria-invalid='true'] { border-color: $signal-red; }
  small { font-size: 0.78rem; color: $ink-400; min-height: 1em; &.err { color: $signal-red-text; } } }
.bc__img { display: flex; align-items: center; gap: $space-3; flex-wrap: wrap;
  input[type='file'] { min-height: auto; padding: $space-2; font-size: 0.85rem; }
  img { width: 64px; height: 64px; object-fit: cover; border-radius: $radius-sm; } }
</style>
