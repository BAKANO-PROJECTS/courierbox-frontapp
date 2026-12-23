<script setup lang="ts">
/** «Enviar por email» (plantilla de factura con el RIDE si lo hay) y «Compartir por WhatsApp» al cliente. */
import { computed, ref, watch } from 'vue'
import { courierBridgeApi } from '@/services/courierbridge.api'
import AppButton from '@/components/ui/AppButton.vue'
import type { FacturaDetalle } from '@/services/facturacion.api'
import { facturaLibreApi } from '@/services/facturaLibre.api'
import { useToastStore } from '@/stores/toast.store'
import { formatDate } from '@/utils/format'
import { errorMsg, money, telefonoWhatsapp } from './facturacion.ui'
import { vencimientoDe } from './facturaLibre.calculo'

const props = defineProps<{ factura: FacturaDetalle }>()
const toast = useToastStore()
const emit = defineEmits<{ correoAceptado: [id: string] }>()

const para = ref('')
const enviando = ref(false)
watch(() => props.factura._id, () => (para.value = props.factura.facturadoA?.email || props.factura.masterClienteId?.email || ''), { immediate: true })

async function copiarEnlace() {
  try {
    const url = await courierBridgeApi.enlaceTransferencia(props.factura._id)
    await navigator.clipboard.writeText(url)
    toast.showNotification('Enlace copiado. Válido por 30 días.', 'success')
  } catch (e) {
    toast.showNotification(errorMsg(e, 'No se pudo copiar el enlace'), 'error')
  }
}

async function enviar() {
  enviando.value = true
  try {
    const id = props.factura._id
    const r = await facturaLibreApi.enviarEmail(id, para.value.trim() || undefined)
    emit('correoAceptado', id)
    toast.showNotification(r.message, 'success')
  } catch (e) {
    toast.showNotification(errorMsg(e, 'No se pudo enviar la factura'), 'error')
  } finally {
    enviando.value = false
  }
}

const telefono = computed(() => telefonoWhatsapp(props.factura.masterClienteId?.telefono))
const whatsapp = computed(() => {
  const f = props.factura
  const nombre = f.facturadoA?.razonSocial || f.masterClienteId?.nombreOficial || ''
  const link = f.pdfUrl || `${window.location.origin}/pagos`
  const texto = `Hola ${nombre}, te compartimos tu factura ${f.numeroFactura} de Courier Box por ${money(f.totalGeneral)}, con vencimiento el ${formatDate(vencimientoDe(f))}.\n${link}`
  return `https://wa.me/${telefono.value}?text=${encodeURIComponent(texto)}`
})
</script>

<template>
  <section class="compartir" aria-labelledby="fc-t" data-test="factura-compartir">
    <h4 id="fc-t">Compartir</h4>
    <form class="compartir__email" @submit.prevent="enviar">
      <div class="campo">
        <label for="fc-para">Correo</label>
        <input id="fc-para" v-model="para" type="email" autocomplete="email" autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="cliente@correo.com" data-test="fc-para" />
      </div>
      <AppButton type="submit" variant="secondary" :loading="enviando" data-test="fc-enviar"><i class="fa-solid fa-envelope" aria-hidden="true" /> {{ (factura.estadoCorreo === 'fallido' || factura.estadoCorreo === 'sin_confirmar') ? 'Reenviar por email' : 'Enviar por email' }}</AppButton>
    </form>
    <AppButton v-if="factura.estado === 'pendiente'" variant="outline" @click="copiarEnlace">
      <i class="fa-solid fa-link" aria-hidden="true" /> Copiar enlace de transferencia
    </AppButton>
    <AppButton v-if="telefono" as="a" :href="whatsapp" variant="outline" target="_blank" rel="noopener" data-test="fc-whatsapp">
      <i class="fa-brands fa-whatsapp" aria-hidden="true" /> Compartir por WhatsApp
    </AppButton>
    <p v-else class="sin-tel">El cliente no tiene teléfono registrado para WhatsApp.</p>
  </section>
</template>

<style scoped lang="scss">
@use '@/styles/tokens/colors' as *;
@use '@/styles/tokens/space' as *;
@use './factura-libre';

.compartir { display: flex; flex-direction: column; gap: $space-3;
  h4 { margin: 0; font-size: 0.74rem; text-transform: uppercase; letter-spacing: 0.08em; color: $ink-400; } }
.compartir__email { display: flex; flex-wrap: wrap; gap: $space-3; align-items: flex-end; .campo { flex: 1 1 220px; } }
.sin-tel { margin: 0; color: $ink-400; font-size: 0.84rem; }
</style>
