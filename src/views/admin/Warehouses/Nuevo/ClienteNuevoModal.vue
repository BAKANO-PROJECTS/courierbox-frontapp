<script setup lang="ts">
import { computed, nextTick, reactive, ref, useId, watch } from 'vue'
import AppModal from '@/components/ui/AppModal.vue'
import AppButton from '@/components/ui/AppButton.vue'
import { warehouseApi, type ClienteNuevo, type ClienteWarehouse } from '@/services/warehouse.api'

const props = defineProps<{ show: boolean; nombreInicial?: string }>()
const emit = defineEmits<{ close: []; creado: [cliente: ClienteWarehouse] }>()
const formId = `cliente-nuevo-${useId()}`
const vacio = (): ClienteNuevo => ({ nombre: '', apellido: '', email: '', documento: '', direccion: '', telefono: '' })
const form = reactive(vacio())
const entrada = ref<HTMLInputElement>()
const formulario = ref<HTMLFormElement>()
const guardando = ref(false)
const buscando = ref(false)
const error = ref('')
const conflicto = ref('')
const existente = ref<ClienteWarehouse>()
const intento = ref(false)
const documento = computed(() => form.documento.trim())
const nombre = (s: string) => s.trim().replace(/\s+/g, ' ').toUpperCase()
const diferente = computed(() => {
  const escrito = nombre(form.nombre + ' ' + form.apellido)
  return !!existente.value && !!escrito && escrito !== nombre(existente.value.nombreOficial)
})
const errores = computed(() => ({
  documento: conflicto.value || (intento.value && documento.value.length < 5 ? 'Ingresa al menos 5 caracteres.' : ''),
  nombre: intento.value && !form.nombre.trim() ? 'Escribe el nombre.' : '',
  email: intento.value && form.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim()) ? 'Revisa el correo, por ejemplo nombre@empresa.com.' : '',
  direccion: intento.value && form.direccion.trim().length < 3 ? 'Escribe una dirección de al menos 3 caracteres.' : '',
}))

watch(() => props.show, (abierto) => {
  if (!abierto) return
  const q = props.nombreInicial?.trim() || ''
  Object.assign(form, vacio(), /^\d+$/.test(q) ? { documento: q.length <= 20 ? q : '' } : { nombre: q.slice(0, 80) })
  intento.value = false
  error.value = ''
}, { immediate: true })

let revision = 0
watch([documento, () => props.show], ([doc, abierto], _, limpiar) => {
  ++revision
  existente.value = undefined
  conflicto.value = ''
  buscando.value = false
  if (!abierto || doc.length < 5) return
  const timer = setTimeout(() => consultar(doc), 350)
  limpiar(() => { clearTimeout(timer); ++revision })
}, { immediate: true })

async function consultar(doc: string) {
  const actual = ++revision
  buscando.value = true
  try {
    const clientes = await warehouseApi.buscarClientes(doc)
    if (actual !== revision) return
    const exacto = clientes.find(c => c.cedulaRuc?.trim() === doc)
    if (exacto) {
      existente.value = exacto
      conflicto.value = 'Documento ya registrado'
    }
  } catch {
    // Si falla la búsqueda, el alta igualmente comprueba duplicados en el servidor.
  } finally {
    if (actual === revision) buscando.value = false
  }
}

function corregir() {
  entrada.value?.focus()
  entrada.value?.select()
}

function elegir(cliente: ClienteWarehouse) {
  emit('creado', cliente)
  emit('close')
}

async function guardar() {
  if (guardando.value) return
  intento.value = true
  error.value = ''
  await nextTick()
  if (Object.values(errores.value).some(Boolean)) {
    formulario.value?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
    return
  }
  if (guardando.value) return
  guardando.value = true
  try {
    elegir(await warehouseApi.crearCliente({ ...form, documento: documento.value, email: form.email.trim() }))
  } catch (e: any) {
    const mensaje = e?.data?.error || e?.message
    if (e?.status === 409) {
      conflicto.value = mensaje || 'Documento ya registrado'
      await consultar(documento.value)
    } else {
      error.value = mensaje || 'No se pudo crear el cliente. Intenta de nuevo.'
    }
  } finally {
    guardando.value = false
    await nextTick()
    if (conflicto.value) corregir()
    else if (error.value) formulario.value?.querySelector<HTMLElement>('[role="alert"]')?.focus()
  }
}
</script>

<template>
  <AppModal :show="show" title="Crear cliente" max-width="560px" fit-content :disable-close="guardando" @close="emit('close')">
    <form :id="formId" ref="formulario" class="cn" novalidate @submit.prevent="guardar" @input="error = ''">
      <label class="field wide">
        <span>Documento de identidad <abbr title="obligatorio">*</abbr></span>
        <input ref="entrada" v-model="form.documento" name="documento" required minlength="5" maxlength="20"
          placeholder="Cédula, RUC o pasaporte" autocomplete="off" data-test="cn-documento"
          :aria-invalid="!!errores.documento" :aria-describedby="formId + '-estado'" :readonly="guardando" />
      </label>
      <div :id="formId + '-estado'" class="wide estado" aria-live="polite">
        <div v-if="conflicto" class="aviso">
          <i class="fa-solid fa-circle-info" aria-hidden="true" />
          <div>
            <strong>{{ conflicto }}</strong>
            <p v-if="existente">{{ existente.nombreOficial }} · {{ existente.codigoCasillero }}</p>
            <p v-if="diferente">El nombre no coincide. Revisa el documento o el nombre antes de continuar.</p>
            <p v-else-if="existente">Si es el mismo cliente, usa su ficha sin modificarla.</p>
            <button type="button" :disabled="guardando" @click="corregir">Corregir documento</button>
            <button v-if="existente && !diferente" type="button" :disabled="guardando" @click="elegir(existente)">Usar cliente existente</button>
          </div>
        </div>
        <small v-else-if="errores.documento">{{ errores.documento }}</small>
        <span v-else-if="buscando">Buscando cliente…</span>
      </div>
      <label class="field">
        <span>Nombre <abbr title="obligatorio">*</abbr></span>
        <input v-model="form.nombre" name="nombre" required maxlength="80" autocomplete="off" data-test="cn-nombre" :aria-invalid="!!errores.nombre" :readonly="guardando" />
        <small v-if="errores.nombre">{{ errores.nombre }}</small>
      </label>
      <label class="field">
        <span>Apellido</span>
        <input v-model="form.apellido" name="apellido" maxlength="80" autocomplete="off" :readonly="guardando" />
      </label>
      <label class="field contacto">
        <span>Teléfono</span>
        <input v-model="form.telefono" name="telefono" type="tel" maxlength="30" autocomplete="off" :readonly="guardando" />
      </label>
      <label class="field contacto">
        <span>Email</span>
        <input v-model="form.email" name="email" type="email" maxlength="120" autocomplete="off" autocapitalize="none" spellcheck="false" :aria-invalid="!!errores.email" :readonly="guardando" />
        <small v-if="errores.email">{{ errores.email }}</small>
      </label>
      <label class="field wide">
        <span>Dirección <abbr title="obligatorio">*</abbr></span>
        <textarea v-model="form.direccion" name="direccion" required minlength="3" maxlength="300" rows="2" data-test="cn-direccion" :aria-invalid="!!errores.direccion" :readonly="guardando" />
        <small v-if="errores.direccion">{{ errores.direccion }}</small>
      </label>
      <small v-if="error" class="wide" role="alert" tabindex="-1">{{ error }}</small>
    </form>
    <template #footer>
      <div class="acciones">
        <AppButton variant="ghost" :disabled="guardando" @click="emit('close')">Cancelar</AppButton>
        <AppButton type="submit" :form="formId" :disabled="!!conflicto" :loading="guardando" data-test="cn-guardar">Crear cliente</AppButton>
      </div>
    </template>
  </AppModal>
</template>

<style scoped lang="scss">
@use '@/styles/tokens/colors' as *;
@use '@/styles/tokens/space' as *;
@use '../../Homologacion/homologacion-ui' as ui;
@include ui.fields;
.cn {
  display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: $space-3; margin-top: $space-4;
  @media (max-width: 560px) { .contacto { grid-column: 1 / -1; } }
  @media (max-width: 350px) { grid-template-columns: minmax(0, 1fr); }
  .wide { grid-column: 1 / -1; }
  input, textarea { min-width: 0; scroll-margin: 1rem; }
  [aria-invalid='true'] { border-color: $signal-red; }
  small { color: $signal-red-text; }
}
.field abbr { color: $brand-orange-text; text-decoration: none; }
.field textarea { padding: $space-2 $space-3; border-radius: $radius-sm; border: 1px solid rgba($ink-500, 0.25); background: $ink-850; color: $fg-dark; font: inherit; resize: vertical; }
.estado { font-size: .88rem; overflow-wrap: anywhere; &:empty { display: none; } }
.aviso {
  display: flex; gap: $space-2; padding: $space-3; background: rgba($brand-orange, .08);
  border: 1px solid rgba($brand-orange, .4); border-radius: $radius-md; line-height: 1.4;
  i { color: $brand-orange-text; margin-top: 3px; }
  p { margin: 4px 0 0; }
  button { padding: 0; margin-right: $space-3; min-height: 40px; background: none; border: none; font: inherit; color: $brand-orange-text; text-decoration: underline; cursor: pointer; }
}
.acciones { display: flex; justify-content: flex-end; gap: $space-2; flex-wrap: wrap; }
</style>
