<script setup lang="ts">
import { ref } from 'vue'
import { contactosCbAPI } from '@/services/contactos_cb.api'
import AppButton from '@/components/ui/AppButton.vue'

const props = defineProps<{ contacto: { _id?: string; nombre?: string } | null }>()
const emit = defineEmits<{ guardado: [nombre: string] }>()
const editando = ref(false)
const nombre = ref('')
const guardando = ref(false)
const error = ref('')

function editar() {
  nombre.value = props.contacto?.nombre ?? ''
  error.value = ''
  editando.value = true
}

async function guardar() {
  const id = props.contacto?._id
  const valor = nombre.value.trim()
  if (!id || !valor || guardando.value) return
  guardando.value = true
  error.value = ''
  try {
    const actualizado = await contactosCbAPI.update(id, { nombre: valor })
    if (props.contacto?._id === id) emit('guardado', actualizado.nombre)
    editando.value = false
  } catch {
    error.value = 'No se guardó el nombre. Vuelve a intentarlo.'
  } finally {
    guardando.value = false
  }
}
</script>

<template>
  <div v-if="!editando" class="nombre">
    <span>Nombre del cliente</span>
    <strong>{{ contacto?.nombre || '—' }}</strong>
    <AppButton v-if="contacto?._id" variant="outline" size="sm" @click="editar">Editar nombre</AppButton>
  </div>
  <form v-else @submit.prevent="guardar" @keydown.esc="!guardando && (editando = false)">
    <label>Nombre del cliente
      <input v-model="nombre" required maxlength="150" :disabled="guardando" />
    </label>
    <small>El cambio se verá en todas las gestiones de este cliente.</small>
    <span v-if="error" role="alert">{{ error }}</span>
    <div class="nombre">
      <AppButton type="submit" size="sm" :disabled="guardando || !nombre.trim()">
        {{ guardando ? 'Guardando…' : 'Guardar nombre' }}
      </AppButton>
      <AppButton type="button" size="sm" variant="outline" :disabled="guardando" @click="editando = false">Cancelar</AppButton>
    </div>
  </form>
</template>

<style scoped>
.nombre { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem; justify-content: space-between }
strong { overflow-wrap: anywhere }
form, label { display: grid; gap: .5rem; font-size: .9rem }
input { box-sizing: border-box; width: 100%; min-width: 0; padding: .7rem; color: inherit; background: transparent; border: 1px solid currentColor; border-radius: .5rem }
</style>
