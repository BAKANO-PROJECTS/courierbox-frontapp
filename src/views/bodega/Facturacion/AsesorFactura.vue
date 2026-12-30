<script setup lang="ts">
import AppSelect from '@/components/ui/AppSelect.vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppSkeleton from '@/components/ui/AppSkeleton.vue'
import type { useAsesorFactura } from './useAsesorFactura'

defineProps<{ asesor: ReturnType<typeof useAsesorFactura> }>()
</script>

<template>
  <section class="bloque">
    <AppSkeleton v-if="asesor.cargando.value" variant="card" height="78px" />
    <template v-else>
      <p v-if="asesor.asignado.value">Asesor del cliente · {{ asesor.nombre.value || 'Asignado' }}</p>
      <p v-else-if="!asesor.error.value">Este cliente necesita un asesor responsable.</p>
      <AppSelect v-model="asesor.asesorId.value" label="Asesor de la venta" :options="asesor.opciones.value"
        placeholder="Elige el asesor de esta factura" allow-empty />
      <AppButton v-if="!asesor.asignado.value && asesor.opciones.value.length" :disabled="!asesor.asesorId.value" variant="outline" @click="asesor.asignar">
        Asignar al cliente
      </AppButton>
      <p v-if="asesor.error.value" role="alert">
        {{ asesor.error.value }}
        <button v-if="!asesor.opciones.value.length" type="button" @click="asesor.cargar">Reintentar</button>
      </p>
    </template>
  </section>
</template>

<style scoped lang="scss">
@use './factura-libre';
@use '@/styles/tokens/colors' as *;
p { font-size: .88rem; margin: 0; color: $ink-300; }
button { min-height: 40px; }
</style>
