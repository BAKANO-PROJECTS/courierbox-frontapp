<script setup lang="ts">
/** Alta rápida de un contacto; el servidor reutiliza el existente si coincide correo, teléfono o cédula. */
import { ref, watch } from 'vue'
import AppOverlay from '@/components/ui/AppOverlay.vue'
import AppInput from '@/components/ui/AppInput.vue'
import AppButton from '@/components/ui/AppButton.vue'
import { contactosCbAPI } from '@/services/contactos_cb.api'
import { useToastStore } from '@/stores/toast.store'

const props = defineProps<{ open: boolean }>()
const emit = defineEmits<{ close: []; created: [] }>()

const toastStore = useToastStore()
const creatingContacto = ref(false)
const createResult = ref<null | { message: string; matchedOn: string[]; created: boolean }>(null)
const createForm = ref({ nombre: '', email: '', telefono: '', cedula: '', notas: '' })

watch(() => props.open, (open) => { if (open) createResult.value = null })

function closeCreateModal() {
  emit('close')
}

async function submitCreateContacto() {
  if (!createForm.value.nombre.trim()) {
    toastStore.showNotification('El nombre es requerido', 'error')
    return
  }

  creatingContacto.value = true
  try {
    const data = await contactosCbAPI.create({
      nombre: createForm.value.nombre,
      email: createForm.value.email,
      telefono: createForm.value.telefono,
      cedula: createForm.value.cedula,
      notas: createForm.value.notas,
    })

    createResult.value = {
      created: data.created,
      matchedOn: data.matchedOn,
      message: data.created
        ? 'Contacto creado sin duplicados.'
        : `Ya existía; se reutilizó y no se duplicó (${data.matchedOn.join(', ')}).`,
    }

    toastStore.showNotification(createResult.value.message, 'success')
    createForm.value = { nombre: '', email: '', telefono: '', cedula: '', notas: '' }
    emit('created')
  } catch (e: any) {
    toastStore.showNotification(e.message || 'Error al crear contacto', 'error')
  } finally {
    creatingContacto.value = false
  }
}
</script>

<template>
  <AppOverlay :open="open" label="Nuevo contacto" @close="closeCreateModal">
    <div class="modal-card">
      <div class="modal-head">
        <div>
          <span class="eyebrow">Alta rápida</span>
          <h2>Nuevo contacto</h2>
          <p>Se evita duplicar por correo, teléfono o cédula.</p>
        </div>
        <button class="btn-back" @click="closeCreateModal"><i class="fa-solid fa-xmark" /></button>
      </div>

      <div class="modal-grid">
        <AppInput v-model="createForm.nombre" label="Nombre completo *" placeholder="Juan Pérez" />
        <AppInput v-model="createForm.email" label="Correo" type="email" placeholder="correo@dominio.com" />
        <AppInput v-model="createForm.telefono" label="Teléfono" placeholder="0999999999" />
        <AppInput v-model="createForm.cedula" label="Cédula" placeholder="0102030405" />
      </div>

      <label class="modal-textarea">
        <span>Notas</span>
        <textarea v-model="createForm.notas" rows="3" placeholder="Preferencias, observaciones, etc." />
      </label>

      <div v-if="createResult" class="result-banner" :class="{ created: createResult.created }">
        <strong>{{ createResult.message }}</strong>
      </div>

      <div class="modal-actions-row">
        <AppButton variant="outline" @click="closeCreateModal">Cancelar</AppButton>
        <AppButton variant="primary" :disabled="creatingContacto" @click="submitCreateContacto">
          <span v-if="creatingContacto">Guardando...</span>
          <span v-else>Guardar contacto</span>
        </AppButton>
      </div>
    </div>
  </AppOverlay>
</template>

<style scoped lang="scss">
@use '@/styles/tokens/colors' as *;
@use '@/styles/tokens/space' as *;

.eyebrow { display: inline-flex; margin-bottom: $space-2; color: $brand-orange-text; font-size: 0.72rem; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase; }
.btn-back { background: transparent; border: 1px solid rgba($brand-orange, 0.25); color: $brand-orange-text; border-radius: 12px; padding: $space-2 $space-3; cursor: pointer; }

.modal-card {
  width: min(760px, 100%);
  background: linear-gradient(180deg, rgba($ink-900, 0.98), rgba($ink-1000, 0.98));
  border: 1px solid rgba($brand-orange, 0.18);
  border-radius: 24px;
  padding: $space-6;
  box-shadow: 0 30px 80px rgba(0,0,0,0.45);
}

.modal-head {
  display: flex;
  justify-content: space-between;
  gap: $space-4;
  align-items: flex-start;
  margin-bottom: $space-5;
}

.modal-head h2 { margin: 0 0 $space-1; }
.modal-head p { margin: 0; color: $ink-300; }

.modal-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: $space-4;
}

.modal-textarea {
  display: flex;
  flex-direction: column;
  gap: $space-2;
  margin-top: $space-4;
  color: $ink-300;
  span { font-size: 0.82rem; font-weight: 600; }
  textarea {
    width: 100%;
    border-radius: 14px;
    background: $ink-900;
    border: 1px solid rgba($ink-500, 0.15);
    color: $fg-dark;
    padding: $space-3 $space-4;
    resize: vertical;
    outline: none;
    font-family: inherit;
    &:focus { border-color: $brand-orange; }
  }
}

.result-banner {
  margin-top: $space-4;
  padding: $space-3 $space-4;
  border-radius: 14px;
  background: rgba($brand-orange, 0.08);
  border: 1px solid rgba($brand-orange, 0.18);
  color: $fg-dark;
  &.created { background: rgba(43,187,146,0.08); border-color: rgba(43,187,146,0.2); }
}

.modal-actions-row {
  display: flex;
  justify-content: flex-end;
  gap: $space-3;
  margin-top: $space-5;
}

@media (max-width: 980px) { .modal-grid { grid-template-columns: 1fr; } }
</style>
