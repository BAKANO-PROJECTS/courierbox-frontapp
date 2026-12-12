<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { courierBridgeApi } from '@/services/courierbridge.api'
import RegistrarPagoForm from './RegistrarPagoForm.vue'

const props = defineProps<{ token: string }>()
const factura = ref<Awaited<ReturnType<typeof courierBridgeApi.transferencia>>>()
const detalle = ref(new URLSearchParams(window.location.hash.slice(1)).get('vista') === 'pedido')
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
    <h1>{{ detalle ? 'Mi pedido' : 'Comprobante de transferencia' }}</h1>
    <p v-if="factura">Factura {{ factura.numeroFactura }}</p>
    <template v-if="factura">
      <div v-if="detalle" class="pedido">
        <article v-for="(p, i) in factura.paquetes" :key="i">
          <h2>{{ p.descripcion || 'Paquete ' + (i + 1) }}</h2>
          <div v-if="p.tracking"><strong>Tracking</strong> {{ p.tracking }}</div>
          <div v-if="p.referencia && p.referencia !== p.tracking">Guía {{ p.referencia }}</div>
          <div v-if="p.pesoLb != null">{{ p.pesoLb }} lb</div>
        </article>
        <p v-if="!factura.paquetes?.length">Esta factura no tiene paquetes asociados.</p>
        <button v-if="factura.estado === 'pendiente' && factura.saldo > 0 && !recibido" class="pagar"
          type="button" @click="detalle = false">Subir comprobante · ${{ factura.saldo.toFixed(2) }}</button>
      </div>
      <button v-else-if="factura.paquetes?.length && !enviando" type="button" @click="detalle = true">Ver mi pedido</button>
    </template>
    <p v-if="error" role="alert">{{ error }}</p>
    <button v-if="error && !factura" type="button" @click="consultar">Reintentar</button>
    <p v-if="recibido || factura?.estado === 'verificando'" role="status">Comprobante recibido. Estamos verificando tu transferencia.</p>
    <p v-else-if="factura?.estado === 'pagada'" role="status">Esta factura ya está pagada.</p>
    <RegistrarPagoForm v-show="!detalle" v-else-if="factura?.estado === 'pendiente' && factura.saldo > 0"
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
.pedido { display: grid; gap: 14px; margin-bottom: 18px; }
article { border: 1px solid currentColor; border-radius: 14px; padding: 16px; line-height: 1.65; overflow-wrap: anywhere; }
h2 { margin: 0 0 8px; font-size: 1.05rem; }
strong { color: $brand-orange-text; margin-right: 5px; }
.pagar { justify-content: center; padding: 10px 15px; border-radius: 24px; color: #17120d; background: #f58b1f; font-weight: 700; margin: 0; }
</style>
