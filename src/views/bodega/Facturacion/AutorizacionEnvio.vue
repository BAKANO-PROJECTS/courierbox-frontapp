<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppSelect from '@/components/ui/AppSelect.vue'
import AppSkeleton from '@/components/ui/AppSkeleton.vue'
import { facturaLibreApi, type SolicitudEnvio } from '@/services/facturaLibre.api'
import { useAuthStore } from '@/stores/auth.store'
import { formatDateTime } from '@/utils/format'
import { errorMsg } from './facturacion.ui'
import type { FacturaLibre } from './useFacturaLibre'

const props = defineProps<{ n: FacturaLibre }>()
const gerencia = ['superadmin', 'gerencia'].includes(useAuthStore().userRole ?? '')
const motivo = ref('')
const solicitudes = ref<SolicitudEnvio[]>([])
const cargando = ref(false)
const error = ref('')
const enviada = ref(false)
const opciones = computed(() => solicitudes.value.filter(s => s.estado === 'aprobada').map(s => ({
  value: s._id, label: s.cliente + ' · ' + formatDateTime(s.createdAt), hint: s.motivo,
})))

async function cargar() {
  cargando.value = true
  error.value = ''
  try {
    solicitudes.value = (await facturaLibreApi.solicitudes()).filter(s =>
      (!s.clienteId || s.clienteId === props.n.cliente.value?._id) &&
      (!s.asesorId || s.asesorId === props.n.asesor.asesorId.value))
  } catch (e) {
    error.value = errorMsg(e, 'No se pudieron consultar las autorizaciones.')
  } finally {
    cargando.value = false
  }
}

async function solicitar() {
  if (!motivo.value.trim() || cargando.value || enviada.value) return
  cargando.value = true
  error.value = ''
  try {
    await facturaLibreApi.solicitar(props.n.entrada(), motivo.value.trim())
    enviada.value = true
    await cargar()
  } catch (e) {
    error.value = errorMsg(e, 'No se pudo enviar la solicitud.')
  } finally {
    cargando.value = false
  }
}

onMounted(() => { if (!gerencia) cargar() })
</script>

<template>
  <fieldset class="bloque">
    <legend>Autorización de gerencia</legend>
    <label v-if="gerencia" class="campo">
      <span>Motivo de la autorización</span>
      <input v-model="n.motivoAutorizacion.value" type="text" maxlength="300" />
    </label>
    <template v-else>
      <AppSkeleton v-if="cargando" variant="card" height="80px" />
      <template v-else>
        <AppSelect v-if="opciones.length" v-model="n.solicitudId.value" :options="opciones" allow-empty
          label="Autorización aprobada" placeholder="Elige la autorización de esta factura" />
        <p v-if="enviada" role="status">Solicitud enviada. Actualiza las autorizaciones cuando gerencia responda.</p>
        <p v-for="s in solicitudes.filter(s => s.estado === 'pendiente' || s.estado === 'rechazada')" :key="s._id">
          {{ s.cliente }} · {{ s.estado }} · {{ s.motivo }}
        </p>
        <label v-if="!enviada" class="campo">
          <span>Motivo de la solicitud</span>
          <input v-model="motivo" type="text" maxlength="300" />
        </label>
        <div class="acciones">
          <AppButton v-if="!enviada" :disabled="!motivo.trim()" @click="solicitar">Solicitar autorización</AppButton>
          <AppButton variant="outline" @click="cargar">Actualizar autorizaciones</AppButton>
        </div>
      </template>
      <p v-if="error" role="alert">{{ error }}</p>
    </template>
    <p v-if="n.solicitudId.value || n.motivoAutorizacion.value.trim()">Vuelve a revisar la factura para confirmar la autorización.</p>
  </fieldset>
</template>

<style scoped lang="scss">
@use './factura-libre';
.acciones { display: flex; gap: 10px; flex-wrap: wrap; }
p { margin: 0; font-size: .88rem; overflow-wrap: anywhere; }
</style>
