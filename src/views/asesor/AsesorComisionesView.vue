<script setup lang="ts">
import { onMounted, ref } from 'vue'
import AppDatePicker from '@/components/ui/AppDatePicker.vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppSkeleton from '@/components/ui/AppSkeleton.vue'
import AppSelect from '@/components/ui/AppSelect.vue'
import APIBase from '@/services/httpBase'
import { hoyEcuador } from '@/views/bodega/Facturacion/facturaLibre.calculo'
import { descripcionEnvio, servicios } from '@/views/bodega/Facturacion/envio'
import { errorMsg, money } from '@/views/bodega/Facturacion/facturacion.ui'

interface Reporte {
  filas: {
    servicio: string
    mercaderia: string
    cantidad: number
    unidad: string
    tarifa: number
    zona: string
    comision: number
    porPagar: number
    pendiente: number
    notaCredito?: string
  }[]
  porPagar: number
  pendiente: number
  cerrado: boolean
}

class ComisionesAPI extends APIBase {
  async consultar(params: { desde: string; hasta: string; servicio: string }) {
    return (await this.get<Reporte>('v1/facturacion/comisiones', undefined, { params })).data
  }
}

const api = new ComisionesAPI()
const hoy = hoyEcuador()
const desde = ref(hoy.slice(0, 7) + '-01')
const hasta = ref(hoy.slice(0, 8) + new Date(Number(hoy.slice(0, 4)), Number(hoy.slice(5, 7)), 0).getDate())
const servicio = ref('')
const reporte = ref<Reporte | null>(null)
const cargando = ref(false)
const error = ref('')
const zonas: Record<string, string> = {
  verde: 'Verde', amarilla: 'Amarilla', roja: 'Roja', sin_zonas: 'Sin zonas', anterior: 'Anterior',
}

async function consultar() {
  if (cargando.value) return
  reporte.value = null
  error.value = ''
  if (!desde.value || !hasta.value || desde.value > hasta.value) {
    error.value = 'Revisa el intervalo de fechas.'
    return
  }
  cargando.value = true
  try {
    reporte.value = await api.consultar({ desde: desde.value, hasta: hasta.value, servicio: servicio.value })
  } catch (e) {
    error.value = errorMsg(e, 'No se pudieron consultar tus comisiones.')
  } finally {
    cargando.value = false
  }
}
onMounted(consultar)
</script>

<template>
  <section class="comisiones">
    <form :inert="cargando" @submit.prevent="consultar">
      <div><span>Desde</span><AppDatePicker v-model="desde" :max="hasta" @update:model-value="reporte = null" /></div>
      <div><span>Hasta</span><AppDatePicker v-model="hasta" :min="desde" @update:model-value="reporte = null" /></div>
      <AppSelect v-model="servicio" label="Servicio" :options="servicios" placeholder="Todos" clearable allow-empty
        @update:model-value="reporte = null" />
      <AppButton type="submit" :loading="cargando">Consultar</AppButton>
    </form>
    <AppSkeleton v-if="cargando" variant="card" height="110px" :count="3" gap="12px" />
    <p v-else-if="error" role="alert">{{ error }}</p>
    <template v-else-if="reporte">
      <div class="totales">
        <div>{{ reporte.cerrado ? 'Pagado' : 'Por pagar' }}<strong>{{ money(reporte.porPagar) }}</strong></div>
        <div>Pendiente de cobro<strong>{{ money(reporte.pendiente) }}</strong></div>
      </div>
      <p v-if="!reporte.filas.length">Sin envíos en este período.</p>
      <article v-for="(f, i) in reporte.filas" :key="i">
        <div>
          <strong>{{ descripcionEnvio(f) || 'Envío' }}</strong>
          <span>{{ f.cantidad }} {{ f.unidad }} × {{ money(f.tarifa) }} · {{ zonas[f.zona] || f.zona }}</span>
          <span v-if="f.notaCredito">Nota de crédito {{ f.notaCredito }}</span>
        </div>
        <div>
          <strong>{{ money(f.comision) }}</strong>
          <span v-if="f.porPagar">{{ reporte.cerrado ? 'Pagado' : 'Por pagar' }} {{ money(f.porPagar) }}</span>
          <span v-if="f.pendiente">Pendiente {{ money(f.pendiente) }}</span>
        </div>
      </article>
    </template>
  </section>
</template>

<style scoped lang="scss">
@use '@/styles/tokens/colors' as *;
.comisiones { display: flex; flex-direction: column; gap: 14px; color: $fg-dark; }
form, .totales, article { display: flex; flex-wrap: wrap; gap: 12px; }
form { align-items: end; }
form > *, .totales > *, article > * { flex: 1 1 160px; min-width: 0; }
form > div, .totales > div, article > div { display: flex; flex-direction: column; gap: 6px; }
span { color: $ink-300; font-size: .9rem; }
article, .totales > div { background: $ink-850; padding: 16px; border-radius: 12px; overflow-wrap: anywhere; }
.totales strong { color: $brand-orange-text; font-size: 1.35rem; }
strong { font-variant-numeric: tabular-nums; }
@media (min-width: 580px) { article > div:last-child { text-align: right; } }
</style>
