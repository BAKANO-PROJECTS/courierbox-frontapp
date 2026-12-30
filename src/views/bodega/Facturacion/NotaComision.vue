<script setup lang="ts">
import { ref } from 'vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppDatePicker from '@/components/ui/AppDatePicker.vue'
import { facturaLibreApi } from '@/services/facturaLibre.api'
import { useAuthStore } from '@/stores/auth.store'
import { errorMsg } from './facturacion.ui'
import { aNumero, hoyEcuador } from './facturaLibre.calculo'

const props = defineProps<{ facturaId: string }>()
const permitido = ['gerencia', 'superadmin'].includes(useAuthStore().userRole ?? '')
const numero = ref('')
const fecha = ref(hoyEcuador())
const proporcion = ref('100')
const guardando = ref(false)
const mensaje = ref('')
const registrado = ref(false)

async function registrar() {
  const porcentaje = aNumero(proporcion.value)
  if (!numero.value.trim() || !fecha.value || !(porcentaje > 0 && porcentaje <= 100)) {
    mensaje.value = 'Indica el número, la fecha y el porcentaje de reverso entre 0.01 y 100.'
    return
  }
  guardando.value = true
  mensaje.value = ''
  try {
    await facturaLibreApi.registrarNota(props.facturaId, numero.value.trim(), fecha.value, porcentaje)
    registrado.value = true
    mensaje.value = 'Nota registrada. El reverso se verá en las comisiones del mes de emisión.'
  } catch (e) {
    mensaje.value = errorMsg(e, 'No se pudo registrar la nota de crédito.')
  } finally {
    guardando.value = false
  }
}
</script>

<template>
  <details v-if="permitido" class="bloque">
    <summary>Registrar nota de crédito para comisiones</summary>
    <p>Usa el número y la fecha de una nota ya emitida. El porcentaje indica cuánto se descuenta de la comisión.</p>
    <div v-if="!registrado" class="campos">
      <label class="campo"><span>Número de nota</span><input v-model="numero" type="text" maxlength="60" /></label>
      <div class="campo"><span>Fecha de emisión</span><AppDatePicker v-model="fecha" :max="hoyEcuador()" /></div>
      <label class="campo"><span>Reverso (%)</span><input v-model="proporcion" type="text" inputmode="decimal" /></label>
      <AppButton :loading="guardando" :disabled="!numero.trim()" @click="registrar">Registrar reverso</AppButton>
    </div>
    <p v-if="mensaje" role="status">{{ mensaje }}</p>
  </details>
</template>

<style scoped lang="scss">
@use './factura-libre';
@use '@/styles/tokens/colors' as *;
summary { color: $brand-orange-text; cursor: pointer; min-height: 44px; }
.campos { display: flex; flex-wrap: wrap; gap: 12px; }
.campos > * { flex: 1 1 180px; }
p { font-size: .88rem; }
</style>
