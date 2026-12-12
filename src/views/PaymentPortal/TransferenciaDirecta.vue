<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { courierBridgeApi } from '@/services/courierbridge.api'
import RegistrarPagoForm from './RegistrarPagoForm.vue'

const props = defineProps<{ token: string }>()
const factura = ref<Awaited<ReturnType<typeof courierBridgeApi.transferencia>>>()
const error = ref('')
const enviando = ref(false)
const recibido = ref(false)

async function consultar() {
  error.value = ''
  try {
    factura.value = await courierBridgeApi.transferencia(props.token)
  } catch (e: any) {
    error.value = e.message || 'No se pudo consultar la factura.'
  }
}

async function subir(referencia: string, comprobante: File | null) {
  if (!referencia.trim() || !comprobante || enviando.value || recibido.value) return
  enviando.value = true
  error.value = ''
  try {
    const datos = new FormData()
    datos.append('token', props.token)
    datos.append('comprobante', comprobante)
    datos.append('referenciaPago', referencia.trim())
    await courierBridgeApi.registrarPago(datos)
    recibido.value = true
  } catch (e: any) {
    error.value = e.message || 'No se pudo registrar el comprobante.'
  } finally {
    enviando.value = false
  }
}
onMounted(consultar)
</script>

<template>
  <section class="directo container">
    <h1>Comprobante de transferencia</h1>
    <p v-if="factura">Factura {{ factura.numeroFactura }}</p>
    <p v-if="error" role="alert">{{ error }}</p>
    <button v-if="error && !factura" type="button" @click="consultar">Reintentar</button>
    <p v-if="recibido || factura?.estado === 'verificando'" role="status">Comprobante recibido. Estamos verificando tu transferencia.</p>
    <p v-else-if="factura?.estado === 'pagada'" role="status">Esta factura ya está pagada.</p>
    <RegistrarPagoForm v-else-if="factura?.estado === 'pendiente' && factura.saldo > 0"
      :total="factura.saldo" :seleccionadas="1" :submitting="enviando" @submit="subir" />
    <p v-else-if="factura" role="status">Esta factura no admite pagos pendientes.</p>
    <p v-else-if="!error" role="status">Consultando la factura…</p>
    <a href="/pagos">Consultar por casillero</a>
  </section>
</template>

<style scoped lang="scss">
@use '@/styles/tokens/colors' as *;
.directo { padding: 112px 16px 90px; max-width: 650px; margin: auto; }
h1 { font-size: clamp(1.35rem, 4vw, 1.9rem); }
p { margin: 12px 0 20px; }
[role='alert'] { color: $signal-red-text; }
a, button { display: inline-flex; align-items: center; min-height: 44px; margin-right: 1rem; color: $brand-orange-text; }
button { border: none; background: transparent; font: inherit; cursor: pointer; }
</style>
