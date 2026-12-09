<script setup lang="ts">
/** Alta rápida de cliente desde el buscador de shipper o destinatario, como el modal de TP. */
import { reactive, ref, useId, watch } from 'vue'
import AppModal from '@/components/ui/AppModal.vue'
import AppButton from '@/components/ui/AppButton.vue'
import { warehouseApi, type ClienteNuevo, type ClienteWarehouse } from '@/services/warehouse.api'

const props = defineProps<{ show: boolean; nombreInicial?: string }>()
const emit = defineEmits<{ close: []; creado: [cliente: ClienteWarehouse] }>()

const formId = `cliente-nuevo-${useId()}`
const vacio = (): ClienteNuevo => ({ nombre: '', apellido: '', email: '', documento: '', direccion: '', telefono: '' })
const form = reactive<ClienteNuevo>(vacio())
const guardando = ref(false)
const error = ref('')

// Lo que el operador ya escribió en el buscador suele ser el nombre.
watch(
  () => props.show,
  (abierto) => {
    if (!abierto) return
    Object.assign(form, vacio(), { nombre: (props.nombreInicial ?? '').trim() })
    error.value = ''
  },
)

async function guardar() {
  guardando.value = true
  error.value = ''
  try {
    emit('creado', await warehouseApi.crearCliente({ ...form }))
    emit('close')
  } catch (e: any) {
    error.value = e?.data?.error || e?.message || 'No se pudo crear el cliente'
  } finally {
    guardando.value = false
  }
}
</script>

<template>
  <AppModal :show="show" title="Crear cliente" max-width="560px" @close="emit('close')">
    <form :id="formId" class="cn" @submit.prevent="guardar">
      <label class="field">
        <span>Nombre <abbr title="obligatorio">*</abbr></span>
        <input v-model="form.nombre" name="nombre" required maxlength="80" autocomplete="off" data-test="cn-nombre" />
      </label>
      <label class="field">
        <span>Apellido</span>
        <input v-model="form.apellido" name="apellido" maxlength="80" autocomplete="off" />
      </label>
      <label class="field">
        <span>Documento de identidad <abbr title="obligatorio">*</abbr></span>
        <input v-model="form.documento" name="documento" required minlength="5" maxlength="20" inputmode="numeric" autocomplete="off" data-test="cn-documento" />
      </label>
      <label class="field">
        <span>Teléfono</span>
        <input v-model="form.telefono" name="telefono" type="tel" maxlength="30" autocomplete="off" />
      </label>
      <label class="field span-2">
        <span>Email</span>
        <input v-model="form.email" name="email" type="email" maxlength="120" autocomplete="off" autocapitalize="none" spellcheck="false" />
      </label>
      <label class="field span-2">
        <span>Dirección <abbr title="obligatorio">*</abbr></span>
        <textarea v-model="form.direccion" name="direccion" required minlength="3" maxlength="300" rows="2" data-test="cn-direccion" />
      </label>
      <p v-if="error" class="error span-2" role="alert">{{ error }}</p>
    </form>
    <template #footer>
      <AppButton variant="ghost" @click="emit('close')">Cancelar</AppButton>
      <AppButton type="submit" :form="formId" :loading="guardando" data-test="cn-guardar">Crear cliente</AppButton>
    </template>
  </AppModal>
</template>

<style scoped lang="scss">
@use '@/styles/tokens/colors' as *;
@use '@/styles/tokens/space' as *;
@use '../../Homologacion/homologacion-ui' as ui;
@include ui.fields;

.cn { display: grid; grid-template-columns: 1fr 1fr; gap: $space-3; margin-top: $space-4;
  @media (max-width: 560px) { grid-template-columns: 1fr; }
  .span-2 { grid-column: 1 / -1; } }
.field abbr { color: $brand-orange-text; text-decoration: none; }
.field textarea { padding: $space-2 $space-3; border-radius: $radius-sm; border: 1px solid rgba($ink-500, 0.25); background: $ink-850; color: $fg-dark; font: inherit; resize: vertical;
  &:focus { border-color: rgba($brand-orange, 0.5); } }
.error { margin: 0; color: $signal-red-text; font-size: 0.85rem; }
</style>
