<script setup lang="ts">
/** Shipper o destinatario: buscar un cliente (mín. 2 letras), elegirlo o crearlo, y si se le avisa por email. */
import { ref, useId, watch } from 'vue'
import { watchDebounced } from '@vueuse/core'
import { warehouseApi, type ClienteWarehouse } from '@/services/warehouse.api'
import ClienteNuevoModal from './ClienteNuevoModal.vue'

const props = defineProps<{ titulo: string; error?: string; ocultarAviso?: boolean }>()
const cliente = defineModel<ClienteWarehouse | null>('cliente', { required: true })
const notificar = defineModel<boolean>('notificar', { default: false })

const uid = useId()
const q = ref('')
const resultados = ref<ClienteWarehouse[]>([])
const buscando = ref(false)
const buscado = ref(false)
const errorBusqueda = ref('')
const modal = ref(false)
const input = ref<HTMLInputElement | null>(null)

watchDebounced(
  q,
  async (texto) => {
    const term = texto.trim()
    buscado.value = false
    if (term.length < 2) return void (resultados.value = [])
    buscando.value = true
    errorBusqueda.value = ''
    try {
      resultados.value = await warehouseApi.buscarClientes(term)
      buscado.value = true
    } catch (e: any) {
      errorBusqueda.value = e?.data?.error || 'No se pudo buscar'
    } finally {
      buscando.value = false
    }
  },
  { debounce: 250 },
)

function elegir(c: ClienteWarehouse) {
  cliente.value = c
  q.value = ''
  resultados.value = []
}

// Sin email no hay a quién avisar.
watch(cliente, (c) => {
  if (!props.ocultarAviso && !c?.email) notificar.value = false
})

function cambiar() {
  cliente.value = null
  queueMicrotask(() => input.value?.focus())
}

defineExpose({ focus: () => input.value?.focus() })
</script>

<template>
  <section class="cc" :aria-labelledby="`${uid}-t`" :data-test="`cliente-${titulo.toLowerCase()}`">
    <h2 :id="`${uid}-t`">{{ titulo }} <abbr title="obligatorio">*</abbr></h2>

    <div v-if="cliente" class="cc__sel">
      <div>
        <strong>{{ cliente.nombreOficial }}</strong>
        <small>{{ cliente.codigoCasillero }}<template v-if="cliente.cedulaRuc"> · {{ cliente.cedulaRuc }}</template></small>
        <small v-if="cliente.direccion">{{ cliente.direccion }}</small>
        <small v-if="cliente.email">{{ cliente.email }}</small>
      </div>
      <button type="button" class="link" @click="cambiar">Cambiar</button>
    </div>

    <div v-else class="cc__buscar">
      <label :for="`${uid}-q`" class="cc__label">Buscar por nombre, casillero o cédula</label>
      <div class="cc__fila">
        <input
          :id="`${uid}-q`"
          ref="input"
          v-model="q"
          type="search"
          autocomplete="off"
          spellcheck="false"
          :aria-invalid="props.error ? 'true' : undefined"
          :aria-describedby="`${uid}-h`"
          data-test="cc-buscar"
        />
        <button type="button" class="btn ghost sm" @click="modal = true"><i class="fa-solid fa-user-plus" aria-hidden="true" /> Crear</button>
      </div>
      <p :id="`${uid}-h`" class="cc__hint" role="status">
        <template v-if="props.error">{{ props.error }}</template>
        <template v-else-if="errorBusqueda">{{ errorBusqueda }}</template>
        <template v-else-if="buscando">Buscando…</template>
        <template v-else-if="q.trim().length < 2">Escribe al menos 2 caracteres</template>
        <template v-else-if="buscado && !resultados.length">Sin resultados. Créalo con «Crear».</template>
      </p>
      <ul v-if="resultados.length" class="cc__res">
        <li v-for="c in resultados" :key="c._id">
          <button type="button" @click="elegir(c)">
            <strong>{{ c.nombreOficial }}</strong>
            <small>{{ c.codigoCasillero }}<template v-if="c.cedulaRuc"> · {{ c.cedulaRuc }}</template></small>
          </button>
        </li>
      </ul>
    </div>

    <label v-if="!ocultarAviso" class="cc__check">
      <input v-model="notificar" type="checkbox" :disabled="!cliente?.email" />
      <span>Notificar por email<template v-if="cliente && !cliente.email"> (sin email)</template></span>
    </label>

    <ClienteNuevoModal :show="modal" :nombre-inicial="q" @close="modal = false" @creado="elegir" />
  </section>
</template>

<style scoped lang="scss">
@use '@/styles/tokens/colors' as *;
@use '@/styles/tokens/space' as *;
@use '../../Homologacion/homologacion-ui' as ui;
@include ui.buttons;

.cc { display: flex; flex-direction: column; gap: $space-3; padding: $space-5; border-radius: $radius-lg; background: $ink-900; border: 1px solid rgba($ink-500, 0.15); min-width: 0;
  h2 { margin: 0; font-size: 1rem; abbr { color: $brand-orange-text; text-decoration: none; } } }
.cc__label { font-size: 0.8rem; color: $ink-400; }
.cc__buscar { display: flex; flex-direction: column; gap: $space-2; }
.cc__fila { display: flex; gap: $space-2;
  input { flex: 1; min-width: 0; min-height: 42px; padding: $space-2 $space-3; border-radius: $radius-sm; border: 1px solid rgba($ink-500, 0.25); background: $ink-850; color: $fg-dark; font: inherit;
    &:focus-visible { outline: 2px solid rgba($brand-orange, 0.6); outline-offset: 1px; }
    &[aria-invalid='true'] { border-color: $signal-red; } } }
.cc__hint { margin: 0; min-height: 1.2em; font-size: 0.78rem; color: $ink-400; }
.cc__res { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: $space-1; max-height: 220px; overflow-y: auto;
  button { width: 100%; display: flex; flex-direction: column; align-items: flex-start; gap: 2px; padding: $space-2 $space-3; border-radius: $radius-md; border: 1px solid rgba($ink-500, 0.2); background: $ink-850; color: $ink-200; font: inherit; text-align: left; cursor: pointer;
    &:hover, &:focus-visible { border-color: $brand-orange; }
    strong { color: $fg-dark; font-size: 0.88rem; } small { color: $ink-400; font-size: 0.76rem; } } }
.cc__sel { display: flex; justify-content: space-between; align-items: flex-start; gap: $space-3; padding: $space-3; border-radius: $radius-md; background: rgba($brand-orange, 0.08); border: 1px solid rgba($brand-orange, 0.35);
  > div { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
  strong { color: $fg-dark; } small { color: $ink-400; font-size: 0.78rem; overflow-wrap: anywhere; } }
.cc__check { display: flex; align-items: center; gap: $space-2; color: $ink-200; font-size: 0.88rem;
  input { width: 18px; height: 18px; accent-color: $brand-orange; } }
</style>
