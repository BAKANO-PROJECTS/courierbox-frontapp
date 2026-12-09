<script setup lang="ts">
/**
 * Aviso de algo que Contifico no deja hacer por API (hoy: anular el cobro de
 * una factura cuyo pago se devolvió). Se hace a mano en Contifico y se marca.
 */
import { ref } from 'vue'
import AppButton from '@/components/ui/AppButton.vue'
import type { FacturaDetalle } from '@/services/facturacion.api'
import { facturaLibreApi } from '@/services/facturaLibre.api'
import { useToastStore } from '@/stores/toast.store'
import { errorMsg } from './facturacion.ui'

const props = defineProps<{ factura: FacturaDetalle }>()
const toast = useToastStore()
const guardando = ref(false)

async function resolver() {
  guardando.value = true
  try {
    await facturaLibreApi.resolverPendienteContifico(props.factura._id)
    // eslint-disable-next-line vue/no-mutating-props -- el detalle abierto es un ref del padre; se refleja sin recargar.
    props.factura.contificoPendiente = ''
    toast.showNotification('Marcado como resuelto en Contifico', 'success')
  } catch (e) {
    toast.showNotification(errorMsg(e, 'No se pudo marcar como resuelto'), 'error')
  } finally {
    guardando.value = false
  }
}
</script>

<template>
  <div class="pendiente" role="alert" data-test="contifico-pendiente">
    <i class="fa-solid fa-triangle-exclamation" aria-hidden="true" />
    <div>
      <strong>Pendiente en Contifico</strong>
      <p>{{ factura.contificoPendiente }}</p>
      <AppButton size="sm" variant="outline" :loading="guardando" @click="resolver">Ya lo hice en Contifico</AppButton>
    </div>
  </div>
</template>

<style scoped lang="scss">
@use '@/styles/tokens/colors' as *;
@use '@/styles/tokens/space' as *;
@use '@/components/ui/tones' as *;

.pendiente {
  display: flex; gap: $space-3; padding: $space-4; border-radius: $radius-md;
  border: 1px solid rgba($signal-amber, 0.5); background: rgba($signal-amber, 0.1);
  > i { color: $signal-amber-text; margin-top: 3px; }
  > div { display: flex; flex-direction: column; gap: $space-2; align-items: flex-start; min-width: 0; }
  strong { color: $fg-dark; }
  p { margin: 0; color: $ink-200; font-size: 0.88rem; overflow-wrap: anywhere; }
}
</style>
