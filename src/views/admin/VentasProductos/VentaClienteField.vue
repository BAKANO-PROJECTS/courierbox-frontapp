<script setup lang="ts">
/** Buscador de cliente de la venta: elige uno existente o abre el alta rápida. */
import { computed, ref } from 'vue'
import ClienteQuickCreate from './ClienteQuickCreate.vue'
import type { ClienteLite, useVentasProductos } from './useVentasProductos'

const props = defineProps<{ vp: ReturnType<typeof useVentasProductos> }>()
/** Lo escrito en el buscador; el formulario lo limpia al guardar la venta. */
const clienteQuery = defineModel<string>('query', { required: true })

const mostrarResultados = ref(false)
const mostrarNuevoCliente = ref(false)

/** The search needs 2+ chars, so anything shorter is "not searched yet". */
const busquedaActiva = computed(() => clienteQuery.value.trim().length >= 2)
const sinResultados = computed(
  () => busquedaActiva.value && !props.vp.buscandoCliente && props.vp.clientesResultados.length === 0,
)
const clienteElegido = computed(() => Boolean(props.vp.ventaForm.clienteId))

function onClienteInput() {
  mostrarResultados.value = true
  props.vp.buscarCliente(clienteQuery.value)
}
function onClienteBlur() {
  mostrarResultados.value = false
  // Typing a name that was never picked from the list used to leave the form
  // looking valid while clienteId stayed empty; clear it so the operator sees
  // the client is not linked yet.
  if (props.vp.ventaForm.clienteNombre !== clienteQuery.value) {
    props.vp.ventaForm.clienteId = ''
    props.vp.ventaForm.clienteNombre = ''
    props.vp.ventaForm.clienteEmail = ''
  }
}
function elegirCliente(c: ClienteLite) {
  props.vp.ventaForm.clienteId = c._id
  props.vp.ventaForm.clienteNombre = c.nombreOficial
  props.vp.ventaForm.clienteEmail = c.email || ''
  clienteQuery.value = c.nombreOficial
  mostrarResultados.value = false
}
function limpiarCliente() {
  clienteQuery.value = ''
  props.vp.ventaForm.clienteId = ''
  props.vp.ventaForm.clienteNombre = ''
  props.vp.ventaForm.clienteEmail = ''
}
function onClienteCreado(c: ClienteLite) {
  elegirCliente(c)
  mostrarNuevoCliente.value = false
}
</script>

<template>
  <label class="field cliente-field">
    <span>Cliente</span>
    <div class="cliente-control" :class="{ elegido: clienteElegido }">
      <i class="fa-solid fa-magnifying-glass" />
      <input
        v-model="clienteQuery"
        class="field-input"
        placeholder="Nombre, casillero o cédula"
        autocomplete="off"
        @input="onClienteInput"
        @focus="mostrarResultados = true"
        @blur="onClienteBlur"
      />
      <button v-if="clienteQuery" type="button" class="clear-btn" aria-label="Limpiar cliente" @mousedown.prevent="limpiarCliente">
        <i class="fa-solid fa-xmark" />
      </button>

      <ul v-if="mostrarResultados && (vp.clientesResultados.length || sinResultados)" class="cliente-drop">
        <li v-for="c in vp.clientesResultados" :key="c._id" @mousedown.prevent="elegirCliente(c)">
          <strong>{{ c.nombreOficial }}</strong>
          <em>{{ c.codigoCasillero }} · {{ c.email || 'sin email' }}</em>
        </li>
        <li v-if="sinResultados" class="drop-empty" @mousedown.prevent="mostrarNuevoCliente = true">
          <strong>Sin resultados para «{{ clienteQuery.trim() }}»</strong>
          <em><i class="fa-solid fa-user-plus" /> Crear este cliente</em>
        </li>
      </ul>
    </div>

    <span v-if="clienteElegido" class="field-hint ok">
      <i class="fa-solid fa-circle-check" /> Cliente vinculado
    </span>
    <button v-else type="button" class="link-btn" @click="mostrarNuevoCliente = true">
      <i class="fa-solid fa-plus" /> Nuevo cliente
    </button>
  </label>

  <ClienteQuickCreate
    :show="mostrarNuevoCliente"
    :vp="vp"
    :nombre-inicial="clienteQuery"
    @close="mostrarNuevoCliente = false"
    @creado="onClienteCreado"
  />
</template>

<style scoped lang="scss">
@use '@/styles/tokens/colors' as *;
@use '@/styles/tokens/space' as *;
@use './ventas-ui' as *;

@include fields;
@include buttons;

/* Client search: icon inside the field, results floating over the grid. */
.cliente-field { position: relative; }
.cliente-control {
  position: relative;

  > i {
    position: absolute;
    left: $space-3;
    top: 50%;
    transform: translateY(-50%);
    color: $ink-400;
    font-size: 0.82rem;
    pointer-events: none;
  }

  .field-input { padding-left: $space-8; padding-right: $space-8; }

  &.elegido .field-input { border-color: rgba($signal-green, 0.45); }
}
.clear-btn {
  position: absolute;
  right: 6px;
  top: 50%;
  transform: translateY(-50%);
  width: 28px;
  height: 28px;
  display: grid;
  place-items: center;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: $ink-400;
  cursor: pointer;

  &:hover { background: rgba($ink-500, 0.18); color: $fg-dark; }
}
.cliente-drop {
  position: absolute;
  top: 100%;
  left: 0;
  right: 0;
  z-index: 20;
  margin: 6px 0 0;
  padding: 5px;
  list-style: none;
  background: $ink-850;
  border: 1px solid rgba($ink-500, 0.28);
  border-radius: 12px;
  max-height: 260px;
  overflow-y: auto;
  box-shadow: 0 18px 44px rgba(0, 0, 0, 0.55);

  li {
    display: flex;
    flex-direction: column;
    gap: 2px;
    padding: $space-2 $space-3;
    border-radius: 9px;
    cursor: pointer;

    &:hover { background: rgba($brand-orange, 0.12); }
    strong { font-size: 0.88rem; }
    em { color: $ink-400; font-style: normal; font-size: 0.75rem; }
  }

  .drop-empty {
    border-top: 1px solid rgba($ink-500, 0.14);
    margin-top: 3px;
    padding-top: $space-3;

    strong { color: $ink-300; font-weight: 500; }
    em { color: $brand-orange-text; font-weight: 600; }
  }
}
.field-hint.ok { color: $signal-green-text; }
</style>
