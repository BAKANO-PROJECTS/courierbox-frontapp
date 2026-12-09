<script setup lang="ts">
/**
 * "Nuevo pago" desde la bodega: el counter cobra en ventanilla con el mismo
 * modal de Pagos del admin y, al registrar, ofrece imprimir el comprobante.
 * Verificar sigue siendo de finanzas.
 */
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import AppConfirmModal from '@/components/ui/AppConfirmModal.vue'
import { cuentasBancariasAPI } from '@/services/cuentas_bancarias.api'
import type { PagoFactura } from '@/services/pagos_factura.api'
import NuevoPagoModal from '@/views/admin/Pagos/NuevoPagoModal.vue'

const emit = defineEmits<{ abierto: [] }>()
const router = useRouter()
const abierto = ref(false)
const creado = ref<PagoFactura | null>(null)
const cuentas = ref<{ value: string; label: string }[]>([])

async function abrir() {
  abierto.value = true
  emit('abierto')
  if (cuentas.value.length) return
  // Sin cuentas el pago igual se registra como efectivo.
  const lista = await cuentasBancariasAPI.list().catch(() => [])
  cuentas.value = lista.map((x) => ({ value: x._id, label: `${x.banco} · ${x.numeroCuenta}` }))
}

function registrado(pago: PagoFactura) {
  abierto.value = false
  creado.value = pago
}

function imprimir() {
  const url = router.resolve({ name: 'ComprobantePagoPrint', params: { id: creado.value!._id } }).href
  window.open(url, '_blank', 'noopener')
  creado.value = null
}
</script>

<template>
  <button type="button" class="nav-btn" data-test="bodega-nuevo-pago" @click="abrir">
    <i class="fa-solid fa-money-bill-transfer" aria-hidden="true" /> <span>Nuevo pago</span>
  </button>
  <NuevoPagoModal :show="abierto" :cuentas="cuentas" @close="abierto = false" @creado="registrado" />
  <AppConfirmModal
    :open="!!creado"
    title="Pago registrado"
    :message="`${creado?.numero ?? ''} queda por verificar. ¿Imprimes el comprobante para el cliente?`"
    confirm-label="Imprimir comprobante"
    cancel-label="Listo"
    variant="info"
    @cancel="creado = null"
    @confirm="imprimir"
  />
</template>

<style scoped lang="scss">
@use '@/styles/tokens/colors' as *;
@use '@/styles/tokens/space' as *;

// Igual que los enlaces del menú de la bodega.
.nav-btn {
  display: flex; align-items: center; gap: $space-3; width: 100%; min-height: 44px; padding: $space-3 $space-4;
  border: 0; border-radius: 12px; background: none; color: $ink-300; font: inherit; font-weight: 600; font-size: 0.92rem; text-align: left; cursor: pointer;
  transition: background 0.15s, color 0.15s;
  i { width: 20px; text-align: center; }
  &:hover { background: rgba($ink-500, 0.14); color: $fg-dark; }
  &:focus-visible { outline: 2px solid $brand-orange; outline-offset: 2px; }
}
</style>
