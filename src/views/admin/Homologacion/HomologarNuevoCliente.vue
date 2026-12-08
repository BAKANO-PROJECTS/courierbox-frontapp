<script setup lang="ts">
/** Form for a brand-new master client, used by HomologarModal. */
import type { NuevoClienteForm } from './useHomologacion'

const nuevo = defineModel<NuevoClienteForm>({ required: true })
</script>

<template>
  <div class="grid-2">
    <label class="field">
      <span>Código de casillero *</span>
      <input v-model="nuevo.codigoCasillero" type="text" placeholder="SH123456" />
    </label>
    <label class="field">
      <span>Cédula / RUC</span>
      <input v-model="nuevo.cedulaRuc" type="text" placeholder="0102030405" />
    </label>
    <label class="field span-2">
      <span>Nombre oficial *</span>
      <input v-model="nuevo.nombreOficial" type="text" placeholder="Nombre como debe salir en la factura" />
    </label>
    <label class="field">
      <span>Correo</span>
      <input v-model="nuevo.email" type="email" placeholder="cliente@correo.com" />
    </label>
    <label class="field">
      <span>Teléfono</span>
      <input v-model="nuevo.telefono" type="text" placeholder="09..." />
    </label>
  </div>
  <p class="hint">
    <i class="fa-solid fa-circle-info" aria-hidden="true" />
    El casillero debe ser único. Si la cédula ya pertenece a otro cliente, el sistema lo bloquea
    y te pide vincular al existente.
  </p>
</template>

<style scoped lang="scss">
@use '@/styles/tokens/colors' as *;
@use '@/styles/tokens/space' as *;
@use './homologacion-ui' as ui;

@include ui.fields;

.grid-2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: $space-3;

  @media (max-width: 560px) { grid-template-columns: 1fr; }

  .span-2 { grid-column: 1 / -1; }
}

.hint {
  display: flex;
  align-items: flex-start;
  gap: $space-2;
  margin: 0;
  color: $ink-400;
  font-size: 0.8rem;
}
</style>
