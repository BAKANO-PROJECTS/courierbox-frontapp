<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { CajaRecepcion } from '@/services/recepciones.api'
import { formatCurrency, formatDateTime } from '@/utils/format'

const props = defineProps<{ filas: CajaRecepcion[] }>()
const opciones = { todas: 'Todas', facturada: 'Facturadas', pendiente: 'Pendientes', anulada: 'Anuladas', diferencia: 'Libras distintas' }
const filtro = ref<keyof typeof opciones>('todas')
const texto = ref('')
const limite = ref(50)
const distintas = (f: CajaRecepcion) => f.estado === 'facturada' && f.pesoLb !== f.libras
const filasVisibles = computed(() => {
  const q = texto.value.trim().toLowerCase()
  return props.filas.filter(f =>
    (filtro.value === 'todas' || filtro.value === f.estado || (filtro.value === 'diferencia' && distintas(f)))
    && [f.wr, f.cliente, f.factura].some(c => c?.toLowerCase().includes(q)))
})
const total = computed(() => filasVisibles.value.reduce((s, f) => s + (f.monto ?? 0), 0))
watch([texto, filtro], () => { limite.value = 50 })
</script>

<template>
  <section class="panel resumen">
    <header class="fila">
      <h2>Detalle por caja</h2>
      <input v-model="texto" type="search" placeholder="Factura, WR o cliente" aria-label="Filtrar por factura, WR o cliente" />
    </header>
    <div class="fila">
      <button v-for="(label, id) in opciones" :key="id" :aria-pressed="filtro === id" @click="filtro = id">{{ label }}</button>
    </div>
    <p role="status"><b>{{ filasVisibles.length }} {{ filasVisibles.length === 1 ? 'caja' : 'cajas' }} · {{ formatCurrency(total) }} sin IVA</b></p>
    <small>Solo flete y arancel después de descuentos. Las facturas anuladas o canceladas y los servicios adicionales quedan fuera del cálculo.</small>
    <small v-if="filas.some(f => f.estimado)">* Sin desglose histórico de tarifas, se distribuye el importe por peso.</small>
    <p v-if="!filasVisibles.length">Ninguna caja coincide con estos filtros.</p>
    <article v-for="f in filasVisibles.slice(0, limite)" :key="f.wr" class="caja">
      <div><b>{{ f.wr }}</b><small>{{ f.cliente || 'Sin cliente' }}</small></div>
      <div v-if="f.estado === 'facturada'">
        {{ f.factura || 'Facturada' }}<small>{{ formatDateTime(f.fecha) }}</small>
      </div>
      <div v-else class="pendiente">{{ f.estado === 'pendiente' ? 'Por facturar' : 'Anulada' }}</div>
      <div :class="{ peligro: distintas(f) }">
        {{ f.pesoLb }} lb recibidas
        <small v-if="f.libras !== undefined">{{ f.libras }} lb facturadas{{ distintas(f) ? ' · Revisar' : '' }}</small>
      </div>
      <strong>{{ formatCurrency(f.monto) }}{{ f.estimado ? '*' : '' }}</strong>
    </article>
    <button v-if="limite < filasVisibles.length" @click="limite += 50">Ver más cajas</button>
  </section>
</template>

<style scoped lang="scss" src="./control.scss"></style>
