<script setup lang="ts">
/** "Avisar por WhatsApp": abre el chat del destinatario con el mensaje listo; sin teléfono queda deshabilitado y dice por qué. */
import { computed } from 'vue'
import AppButton from '@/components/ui/AppButton.vue'
import type { Warehouse } from '@/services/paquetes.api'
import { avisoWhatsapp } from './avisoWhatsapp'

const props = withDefaults(defineProps<{ paquete: Warehouse; variant?: 'primary' | 'outline' | 'ghost' }>(), { variant: 'outline' })
const url = computed(() => avisoWhatsapp(props.paquete))
</script>

<template>
  <AppButton v-if="url" as="a" :href="url" target="_blank" rel="noopener" :variant="variant" data-test="aviso-whatsapp">
    <i class="fa-brands fa-whatsapp" aria-hidden="true" /> Avisar por WhatsApp
  </AppButton>
  <AppButton v-else :variant="variant" disabled title="El destinatario no tiene teléfono registrado" data-test="aviso-whatsapp">
    <i class="fa-brands fa-whatsapp" aria-hidden="true" /> Sin teléfono para WhatsApp
  </AppButton>
</template>
