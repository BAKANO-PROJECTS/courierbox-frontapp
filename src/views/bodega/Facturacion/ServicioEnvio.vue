<script setup lang="ts">
import AppSelect from '@/components/ui/AppSelect.vue'
import type { DatosEnvio } from '@/services/facturaLibre.api'
import { mercaderias, servicios } from './envio'
import { aNumero } from './facturaLibre.calculo'

const props = defineProps<{ envio: DatosEnvio; declarado?: boolean }>()
const emit = defineEmits<{ cambio: [datos: DatosEnvio] }>()

function servicio(value: string) {
  emit('cambio', { servicio: value, mercaderia: undefined, detalleMercaderia: undefined })
}

function mercaderia(value: string) {
  emit('cambio', { mercaderia: value, detalleMercaderia: undefined })
}

function valor(value: string) {
  emit('cambio', { valorDeclarado: value.trim() ? aNumero(value) : undefined })
}
</script>

<template>
  <div class="envio">
    <AppSelect label="Tipo de servicio" :model-value="props.envio.servicio || ''" :options="servicios"
      placeholder="Elige un servicio" allow-empty @update:model-value="servicio" />
    <AppSelect v-if="envio.servicio === 'prioritario'" label="Mercadería" :model-value="envio.mercaderia || ''"
      :options="mercaderias" placeholder="Elige la mercadería" allow-empty @update:model-value="mercaderia" />
    <label v-if="envio.mercaderia === 'otra'" class="campo">
      <span>Descripción de la mercadería</span>
      <input type="text" maxlength="100" :value="envio.detalleMercaderia"
        @input="emit('cambio', { detalleMercaderia: ($event.target as HTMLInputElement).value })" />
    </label>
    <label v-if="declarado" class="campo">
      <span>Valor declarado ($)</span>
      <input type="text" inputmode="decimal" :value="envio.valorDeclarado" placeholder="Si aplica"
        @change="valor(($event.target as HTMLInputElement).value)" />
    </label>
  </div>
</template>

<style scoped lang="scss">
@use './factura-libre';
.envio { display: flex; flex-wrap: wrap; gap: 10px; width: 100%; }
.envio > * { flex: 1 1 190px; min-width: 0; }
</style>
