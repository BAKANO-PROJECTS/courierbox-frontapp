<template>
  <div class="seguir-compra">
    <div class="header">
      <span class="logo-text">CB</span>
      <div>
        <h1 class="brand">Courier Box Logistics</h1>
        <p class="subtitle">Seguimiento de gestión de compra</p>
      </div>
    </div>

    <div v-if="loading" class="card loading-card">
      <div class="skeleton-block"></div>
      <div class="skeleton-block short"></div>
      <div class="skeleton-block"></div>
    </div>

    <div v-else-if="error" class="card error-card">
      <span class="error-icon"><i class="fa-solid fa-circle-xmark" aria-hidden="true" /></span>
      <h2>Gestión no encontrada</h2>
      <p>El enlace puede ser inválido o la gestión fue eliminada.</p>
    </div>

    <template v-else-if="gestion">
      <section class="card stage-hero">
        <div class="stage-hero__copy">
          <span class="eyebrow"><i class="fa-solid fa-route" aria-hidden="true" /> Stage actual</span>
          <h2>{{ currentStageLabel }}</h2>
          <p>{{ currentStageDescription }}</p>
        </div>
        <div class="stage-hero__meta">
          <span class="stage-pill" :class="`stage-${gestion.stage}`">{{ currentStageLabel }}</span>
          <strong>{{ stageProgress }}%</strong>
        </div>
      </section>

      <section class="card stage-reader">
        <div class="milestone-strip">
          <article class="milestone created done">
            <span><i class="fa-solid fa-file-circle-plus" /></span>
            <div><strong>Gestión creada</strong><small>{{ formatDate(gestion.createdAt) }}</small></div>
          </article>
          <article class="milestone paid" :class="{ done: gestion.estadoPago === 'confirmado' }">
            <span><i class="fa-solid fa-circle-check" /></span>
            <div><strong>Pago confirmado</strong><small>{{ gestion.pagoConfirmadoEn ? formatDate(gestion.pagoConfirmadoEn) : 'Pendiente' }}</small></div>
          </article>
          <article class="milestone delivered" :class="{ done: gestion.estadoEntrega === 'entregada' || gestion.stage === 'entregada' }">
            <span><i class="fa-solid fa-box-open" /></span>
            <div><strong>Entrega completada</strong><small>{{ gestion.envio?.entregadoEn ? formatDate(gestion.envio.entregadoEn) : 'Pendiente' }}</small></div>
          </article>
        </div>
        <div class="progress-track"><div class="progress-fill" :style="{ width: `${stageProgress}%` }" /></div>
        <div class="stage-steps">
          <div v-for="step in stageSteps" :key="step.value" class="stage-step" :class="{ active: gestion.stage === step.value, done: stageIndex(gestion.stage) > stageIndex(step.value) }">
            <span class="stage-step__icon"><i :class="step.icon" aria-hidden="true" /></span>
            <div>
              <strong>{{ step.label }}</strong>
              <p>{{ step.desc }}</p>
            </div>
          </div>
        </div>
      </section>

      <section v-if="gestion.envio?.estado === 'entregado'" class="card delivery-proof">
        <div class="card-head">
          <h3><i class="fa-solid fa-shield-check" aria-hidden="true" /> Comprobante de entrega</h3>
          <span>{{ gestion.envio.recibidoPor || 'Entrega confirmada' }}</span>
        </div>
        <div class="proof-media">
          <img v-if="gestion.envio.fotoEntregaUrl" :src="gestion.envio.fotoEntregaUrl" alt="Foto de entrega" />
          <img v-if="gestion.envio.firmaUrl" :src="gestion.envio.firmaUrl" alt="Firma de recepción" class="signature" />
        </div>
      </section>

      <section v-if="galleryPhotos.length" class="card gallery-card">
        <div class="card-head">
          <h3><i class="fa-solid fa-images" aria-hidden="true" /> Galería</h3>
          <span>{{ galleryPhotos.length }} fotos</span>
        </div>
        <div class="gallery-grid">
          <button v-for="(photo, index) in galleryPhotos" :key="`${photo.url}-${index}`" class="gallery-item" @click="openPreview(photo.url)">
            <img :src="photo.url" :alt="photo.title ?? 'Foto relacionada'" />
            <span class="gallery-item__meta">
              <strong>{{ photo.title ?? (index === 0 ? 'Imagen principal' : `Foto ${index + 1}`) }}</strong>
              <small>{{ index === 0 ? 'Principal' : 'Relacionada' }}</small>
            </span>
          </button>
        </div>
      </section>

      <section class="card quick-card">
        <div class="card-head">
          <h3><i class="fa-solid fa-circle-info" aria-hidden="true" /> Resumen rápido</h3>
        </div>
        <div class="quick-grid">
          <div class="quick-item"><span>Cliente</span><strong>{{ clienteNombre }}</strong></div>
          <div class="quick-item"><span>Valor total</span><strong class="orange">${{ gestion.valorTotal.toFixed(2) }}</strong></div>
          <div class="quick-item"><span>Reserva</span><strong>${{ gestion.valorReserva.toFixed(2) }}</strong></div>
          <div class="quick-item"><span>Entrega</span><strong>{{ formatDate(gestion.fechaEntregaTentativa) }}</strong></div>
          <div class="quick-item" v-if="asesorNombre"><span>Asesor</span><strong>{{ asesorNombre }}</strong></div>
        </div>
      </section>
    </template>

    <footer class="footer">
      <p>Courier Box Logistics · <a href="https://courierboxlogistics.com" target="_blank" rel="noopener">courierboxlogistics.com</a></p>
    </footer>

    <div v-if="previewUrl" class="lightbox" @click.self="previewUrl = ''">
      <img :src="previewUrl" alt="Vista previa" />
      <button class="lightbox-close" @click="previewUrl = ''"><i class="fa-solid fa-xmark" aria-hidden="true" /></button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { gestionesCompraAPI, type GestionCompraStage, type GestionCompraFoto } from '@/services/gestiones_compra.api'
import type { GestionCompra } from '@/services/gestiones_compra.api'

const route = useRoute()
const token = computed(() => route.params.token as string)

const gestion = ref<GestionCompra | null>(null)
const loading = ref(true)
const error = ref(false)
const previewUrl = ref('')

const clienteNombre = computed(() =>
  typeof gestion.value?.contactoId === 'object'
    ? (gestion.value.contactoId as any).nombre
    : '—'
)
const asesorNombre = computed(() =>
  typeof gestion.value?.asesorId === 'object'
    ? (gestion.value.asesorId as any).name
    : null
)

const stageSteps: Array<{ value: GestionCompraStage; label: string; desc: string; icon: string }> = [
  { value: 'solicitada', label: 'Solicitada', desc: 'Recibida', icon: 'fa-regular fa-circle-dot' },
  { value: 'revisando', label: 'Revisando', desc: 'Validación', icon: 'fa-solid fa-magnifying-glass' },
  { value: 'comprada', label: 'Comprada', desc: 'Pedido listo', icon: 'fa-solid fa-cart-shopping' },
  { value: 'en_transito', label: 'En tránsito', desc: 'En camino', icon: 'fa-solid fa-truck-fast' },
  { value: 'entregada', label: 'Entregada', desc: 'Finalizada', icon: 'fa-solid fa-circle-check' },
]

const galleryPhotos = computed<GestionCompraFoto[]>(() => {
  const related = gestion.value?.fotosRelacionadas ?? []
  const main = gestion.value?.imagenCompraUrl
    ? [{ url: gestion.value.imagenCompraUrl, title: 'Imagen principal', createdAt: gestion.value.updatedAt }]
    : []
  return [...main, ...related.filter((photo) => photo.url !== gestion.value?.imagenCompraUrl)]
})

const currentStageLabel = computed(() => stageSteps.find((s) => s.value === (gestion.value?.stage ?? 'solicitada'))?.label ?? 'Solicitada')
const currentStageDescription = computed(() => stageSteps.find((s) => s.value === (gestion.value?.stage ?? 'solicitada'))?.desc ?? 'Recibida')
const stageProgress = computed(() => Math.round(((stageIndex(gestion.value?.stage ?? 'solicitada') + 1) / stageSteps.length) * 100))

function stageIndex(stage: GestionCompraStage) {
  return stageSteps.findIndex((item) => item.value === stage)
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('es-EC', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })
}

function openPreview(url: string) {
  previewUrl.value = url
}

onMounted(async () => {
  try {
    gestion.value = await gestionesCompraAPI.getByToken(token.value)
  } catch {
    error.value = true
  } finally {
    loading.value = false
  }
})
</script>

<style scoped lang="scss" src="./_seguir-compra.scss"></style>
