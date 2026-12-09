<script setup lang="ts">
import AppSelect from "@/components/ui/AppSelect.vue";
/** One gestión as the asesor sees it: photos, stage and the public link. */
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AppButton from '@/components/ui/AppButton.vue'
import AppInput from '@/components/ui/AppInput.vue'
import type { GestionCompraStage } from '@/services/gestiones_compra.api'
import StageReader from './GestionDetalle/StageReader.vue'
import GestionGaleria from './GestionDetalle/GestionGaleria.vue'
import GestionResumen from './GestionDetalle/GestionResumen.vue'
import AppSkeleton from '@/components/ui/AppSkeleton.vue'
import {
  STAGE_STEPS,
  estadoLabel,
  formatDateTime,
  useGestionDetalle,
} from './GestionDetalle/useGestionDetalle'

const route = useRoute()
const router = useRouter()

const g = useGestionDetalle(() => route.params.id as string)

/** Local draft so the select can move without committing until "Guardar". */
const stageDraft = ref<GestionCompraStage>('solicitada')

const auditReciente = computed(() => (g.gestion.value?.auditLog ?? []).slice().reverse())

onMounted(async () => {
  await g.load()
  stageDraft.value = g.stage.value
})
</script>

<template>
  <div v-if="!g.loading.value && g.gestion.value" class="page">
    <section class="hero-card">
      <div class="hero-copy">
        <span class="eyebrow"><i class="fa-solid fa-bag-shopping" aria-hidden="true" /> Gestión de compra</span>
        <h1>Controla fotos, stage y enlace público en un solo lugar.</h1>
        <p>Agrega más fotos relacionadas, avanza la etapa y comparte el link del cliente cuando quieras.</p>
      </div>
      <div class="hero-actions">
        <button class="btn-back" @click="router.push('/asesor/gestiones-compra')">
          <i class="fa-solid fa-arrow-left" aria-hidden="true" /> Mis gestiones
        </button>
        <span class="estado-badge" :class="`estado-${g.gestion.value.estado}`">
          {{ estadoLabel(g.gestion.value.estado) }}
        </span>
      </div>
    </section>

    <StageReader
      :stage="g.stage.value"
      :label="g.currentStageLabel.value"
      :progress="g.stageProgress.value"
      @set-stage="g.setStage"
    />

    <section class="content-grid">
      <div class="content-main">
        <GestionResumen :gestion="g.gestion.value" :contacto="g.contacto.value" />

        <GestionGaleria
          :fotos="g.galleryPhotos.value"
          :uploading="g.uploadingPhotos.value"
          :error="g.photoError.value"
          :queue-items="g.photoQueue.items.value"
          :queue-done="g.photoQueue.doneCount.value"
          :queue-failed="g.photoQueue.failedCount.value"
          :queue-pending="g.photoQueue.pendingCount.value"
          :queue-percent="g.photoQueue.percent.value"
          :queue-message="g.photoQueue.message.value"
          @upload="g.addPhotos"
        />
      </div>

      <aside class="content-side">
        <article class="card info-card">
          <div class="panel-head"><h3><i class="fa-solid fa-pen-to-square" aria-hidden="true" /> Editar datos</h3></div>
          <div class="edit-form">
            <label class="field-group">
              <span>Stage</span>
              <AppSelect v-model="stageDraft" :options="STAGE_STEPS.map((s) => ({ value: s.value, label: s.label }))" :allow-empty="false" />
            </label>
            <AppInput v-model="g.editForm.value.paginaCompra" label="Página de compra" />
            <label class="field-group">
              <span>Fecha tentativa</span>
              <input v-model="g.editForm.value.fechaEntregaTentativa" type="date" class="date-input" />
            </label>
            <AppInput v-model="g.editForm.value.notas" label="Notas" />
            <AppButton variant="primary" :disabled="g.saving.value" @click="g.saveEdits(stageDraft)">
              {{ g.saving.value ? 'Guardando...' : 'Guardar cambios' }}
            </AppButton>
          </div>
        </article>

        <article class="card info-card">
          <div class="panel-head"><h3><i class="fa-solid fa-link" aria-hidden="true" /> Enlace público</h3></div>
          <div class="link-stack">
            <code class="public-link">{{ g.viewUrl.value }}</code>
            <div class="link-actions">
              <AppButton variant="outline" size="sm" @click="g.openPublicLink">Abrir enlace</AppButton>
              <AppButton variant="outline" size="sm" @click="g.copyLink">Copiar</AppButton>
            </div>
          </div>
        </article>

        <article class="card info-card">
          <div class="panel-head"><h3><i class="fa-solid fa-clock-rotate-left" aria-hidden="true" /> Historial</h3></div>
          <div class="audit-list">
            <div v-for="(entry, i) in auditReciente" :key="i" class="audit-entry">
              <span class="audit-action">{{ entry.action }}</span>
              <span class="audit-who">{{ entry.userName }}</span>
              <span class="audit-date">{{ formatDateTime(entry.timestamp) }}</span>
              <span v-if="entry.notes" class="audit-notes">{{ entry.notes }}</span>
            </div>
          </div>
        </article>
      </aside>
    </section>
  </div>

  <div v-else-if="g.loading.value" class="page" aria-busy="true">
    <AppSkeleton variant="card" height="140px" />
    <AppSkeleton variant="card" height="90px" />
    <section class="content-grid">
      <AppSkeleton variant="card" height="220px" :count="2" gap="1.25rem" />
      <AppSkeleton variant="card" height="200px" :count="2" gap="1.25rem" />
    </section>
  </div>
</template>

<style scoped lang="scss">
@use '@/styles/tokens/colors' as *;
@use '@/styles/tokens/space' as *;

.page {
  display: flex;
  flex-direction: column;
  gap: $space-5;
}

.hero-card,
.card {
  background: $ink-900;
  border: 1px solid rgba($ink-500, 0.18);
  border-radius: 20px;
}

.hero-card {
  display: flex;
  justify-content: space-between;
  gap: $space-4;
  padding: $space-6;
  flex-wrap: wrap;
}

.eyebrow {
  display: inline-flex;
  align-items: center;
  gap: $space-2;
  color: $brand-orange-text;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  font-size: 0.72rem;
  font-weight: 800;
}

.hero-copy {
  h1 { margin: $space-2 0; font-size: 1.8rem; line-height: 1.1; }
  p { margin: 0; color: $ink-300; line-height: 1.6; max-width: 720px; }
}

.hero-actions {
  display: flex;
  align-items: center;
  gap: $space-3;
  flex-wrap: wrap;
  justify-content: flex-end;
}

.btn-back {
  display: inline-flex;
  align-items: center;
  gap: $space-2;
  border: 1px solid rgba($ink-500, 0.35);
  border-radius: 14px;
  padding: $space-3 $space-4;
  background: transparent;
  color: $ink-200;
  font-family: inherit;
  cursor: pointer;
}

.panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: $space-3;

  h3 { display: flex; align-items: center; gap: $space-2; margin: 0; font-size: 1rem; }
}

.content-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 340px;
  gap: $space-5;
  align-items: start;

  @media (max-width: 980px) { grid-template-columns: 1fr; }
}

.content-main,
.content-side {
  display: flex;
  flex-direction: column;
  gap: $space-5;
  min-width: 0;
}

.info-card { padding: $space-5; }

.date-input {
  background: $ink-1000;
  border: 1px solid $ink-600;
  border-radius: 12px;
  color: $fg-dark;
  padding: $space-3;
  font-family: inherit;
  outline: none;

  &:focus { border-color: rgba($brand-orange, 0.5); }
}

.field-group {
  display: flex;
  flex-direction: column;
  gap: $space-2;

  span { color: $ink-300; font-size: 0.82rem; }
}

.edit-form,
.link-stack,
.audit-list {
  display: flex;
  flex-direction: column;
  gap: $space-3;
}

.public-link {
  font-size: 0.78rem;
  color: $ink-300;
  word-break: break-all;
  background: $ink-1000;
  padding: $space-3;
  border-radius: 12px;
  border: 1px solid $ink-600;
}

.link-actions { display: flex; gap: $space-2; flex-wrap: wrap; }

.audit-entry {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding-bottom: $space-3;
  border-bottom: 1px solid $ink-700;

  &:last-child { border-bottom: none; padding-bottom: 0; }
}

.audit-action { color: $brand-orange-text; font-weight: 700; font-size: 0.84rem; }
.audit-who { color: $fg-dark; font-size: 0.9rem; }
.audit-date,
.audit-notes { color: $ink-400; font-size: 0.78rem; }

.estado-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 4px 12px;
  border-radius: 999px;
  font-size: 0.8rem;
  font-weight: 700;

  &.estado-activa { background: rgba($signal-green, 0.15); color: $signal-green-text; }
  &.estado-borrador { background: rgba($ink-500, 0.2); color: $ink-300; }
  &.estado-completado { background: rgba($signal-green, 0.25); color: $signal-green-text; }
  &.estado-cancelado { background: rgba($signal-red, 0.15); color: $signal-red-text; }
}
</style>
