<script setup lang="ts">
import { ref } from 'vue'
import { fetchTracking, type TrackingResult } from '@/services/tracking'
import AppSkeleton from '@/components/ui/AppSkeleton.vue'

const trackingCode = ref('')
const loadingTracking = ref(false)
const trackingData = ref<TrackingResult | null>(null)
const trackingError = ref('')

async function handleSearchTracking() {
  if (!trackingCode.value.trim()) return
  loadingTracking.value = true
  trackingError.value = ''
  trackingData.value = null
  try {
    trackingData.value = await fetchTracking(trackingCode.value.trim())
  } catch (err: any) {
    trackingError.value = err.response?.data?.message || err.message || 'Error al buscar tracking'
  } finally {
    loadingTracking.value = false
  }
}
</script>

<template>
  <div class="page-content">
    <section class="content-card">
      <div class="card-head">
        <h3><i class="fa-solid fa-magnifying-glass-location" /> Consulta de Tracking Interno</h3>
      </div>
      <form @submit.prevent="handleSearchTracking" class="tracking-form">
        <div class="tracking-search-row">
          <div class="form-group" style="flex:1">
            <label>Código de Tracking o WR</label>
            <input type="text" v-model="trackingCode" required placeholder="Ingrese el código..." />
          </div>
          <button type="submit" :disabled="loadingTracking || !trackingCode.trim()" class="btn-primary" style="margin-top:1.5rem">
            <span v-if="!loadingTracking"><i class="fa-solid fa-search" /> Buscar</span>
            <span v-else class="loader" />
          </button>
        </div>
      </form>
      <p v-if="trackingError" class="form-error" style="margin-top:1rem"><i class="fa-solid fa-circle-exclamation" /> {{ trackingError }}</p>

      <p class="sr-only" role="status">{{ loadingTracking ? 'Buscando el envío…' : '' }}</p>
      <div v-if="loadingTracking" class="tracking-result" aria-busy="true">
        <div class="tracking-stats">
          <AppSkeleton v-for="n in 4" :key="n" variant="card" height="58px" />
        </div>
        <AppSkeleton variant="text" :count="4" />
      </div>

      <div v-else-if="trackingData" class="tracking-result">
        <div class="tracking-stats">
          <div class="ts-item">
            <span class="ts-label">Estado</span>
            <span class="ts-value">{{ trackingData.estadoLabel }}</span>
          </div>
          <div class="ts-item">
            <span class="ts-label">WR</span>
            <span class="ts-value">{{ trackingData.wr || 'N/A' }}</span>
          </div>
          <div class="ts-item">
            <span class="ts-label">Peso (Lb)</span>
            <span class="ts-value">{{ trackingData.pesoLb ?? 'N/A' }}</span>
          </div>
          <div class="ts-item">
            <span class="ts-label">Consignatario</span>
            <span class="ts-value">{{ trackingData.consignee || 'N/A' }}</span>
          </div>
        </div>
        <div v-if="trackingData.costo" class="tracking-costs">
          <h4>Costos</h4>
          <div class="cost-grid">
            <div><span>Flete</span><strong>${{ trackingData.costo.flete }}</strong></div>
            <div><span>Arancel</span><strong>${{ trackingData.costo.arancel }}</strong></div>
            <div class="cost-total"><span>Total</span><strong>${{ trackingData.costo.total }}</strong></div>
          </div>
        </div>
        <div v-if="trackingData.eventos?.length" class="tracking-events">
          <h4>Historial</h4>
          <div v-for="(ev, i) in trackingData.eventos" :key="i" class="event-row">
            <div class="event-dot" />
            <div>
              <div class="event-date">{{ ev.fechaTexto }} <span v-if="ev.ubicacion">— {{ ev.ubicacion }}</span></div>
              <div class="event-desc">{{ ev.descripcion }}</div>
              <div v-if="ev.accion" class="event-action">{{ ev.accion }}</div>
            </div>
          </div>
        </div>
        <div v-if="trackingData.imagenes?.length" class="tracking-images">
          <h4>Imágenes ({{ trackingData.imagenes.length }})</h4>
          <div class="img-scroll">
            <a v-for="(img, i) in trackingData.imagenes" :key="i" :href="img" target="_blank">
              <img :src="img" alt="img" />
            </a>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>

<style lang="scss" scoped src="./DashboardTrackingTab.scss"></style>
