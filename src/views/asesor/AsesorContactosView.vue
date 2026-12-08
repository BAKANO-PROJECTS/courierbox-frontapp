<script setup lang="ts">
import { ref, onMounted } from 'vue'
import AppSkeleton from '@/components/ui/AppSkeleton.vue'
import NuevoContactoModal from './Contactos/NuevoContactoModal.vue'
import { useRouter } from 'vue-router'
import AppButton from '@/components/ui/AppButton.vue'
import { contactosApi, type Contacto } from '@/services/contactos.api'
import { useToastStore } from '@/stores/toast.store'

const toastStore = useToastStore()
const router = useRouter()

const contactos = ref<Contacto[]>([])
const total = ref(0)
const loading = ref(false)
const searchQuery = ref('')
const showCreateModal = ref(false)

function formatMoney(n: number): string {
  return `$${n.toFixed(2)}`
}

function openCreateModal() {
  showCreateModal.value = true
}

async function loadContactos() {
  loading.value = true
  try {
    const data = await contactosApi.list({ q: searchQuery.value.trim() || undefined, limit: 200 })
    contactos.value = data.contactos
    total.value = data.total
  } catch (e: any) {
    toastStore.showNotification(e.message || 'Error al cargar contactos', 'error')
  } finally {
    loading.value = false
  }
}

async function openContacto(c: Contacto) {
  router.push({ name: 'AsesorContactoDetail', params: { key: encodeURIComponent(c._id) } })
}

onMounted(loadContactos)
</script>

<template>
  <div class="contactos-page">
    <section class="hero">
      <div>
        <span class="eyebrow">Historial unificado</span>
        <p>Consulta tus contactos con gestiones nuevas y órdenes históricas, sin modificar los registros anteriores.</p>
      </div>
      <div class="hero-actions">
        <div class="hero-kpi">
          <strong>{{ total }}</strong>
          <span>contactos</span>
        </div>
        <AppButton variant="primary" @click="openCreateModal">
          <i class="fa-solid fa-user-plus" /> Nuevo contacto
        </AppButton>
      </div>
    </section>

    <div class="search-bar">
      <i class="fa-solid fa-search" />
      <input v-model="searchQuery" class="search-input" placeholder="Buscar por nombre, email o teléfono..." @keyup.enter="loadContactos" />
      <button class="btn-search" @click="loadContactos">Buscar</button>
    </div>

    <div v-if="loading" class="contactos-list" aria-busy="true">
      <AppSkeleton variant="card" height="76px" :count="6" gap="0.5rem" />
    </div>

    <div v-else-if="contactos.length === 0" class="empty">
      <i class="fa-solid fa-address-book" />
      <p>No se encontraron contactos</p>
    </div>

    <div v-else class="contactos-layout">
      <div class="contactos-list">
        <div class="contactos-count">{{ total }} contacto{{ total !== 1 ? 's' : '' }}</div>
        <button
          v-for="c in contactos"
          :key="c._id"
          class="contacto-card"
          @click="openContacto(c)"
        >
          <div class="contacto-avatar">{{ c.clientName.charAt(0).toUpperCase() }}</div>
          <div class="contacto-info">
            <strong>{{ c.clientName }}</strong>
            <span v-if="c.clientEmail" class="contacto-email">{{ c.clientEmail }}</span>
            <span v-if="c.clientPhone" class="contacto-phone">{{ c.clientPhone }}</span>
            <span class="contacto-note">Nuevo + histórico sin duplicados</span>
          </div>
          <div class="contacto-meta">
            <span class="contacto-orders">{{ c.totalOrders }} órdenes</span>
            <span class="contacto-total">{{ formatMoney(c.totalAmount) }}</span>
            <span class="contacto-owners">{{ c.asesores.length }} asesores</span>
          </div>
        </button>
      </div>

      <aside class="detail-cta">
        <div class="cta-card">
          <span class="eyebrow">Detalle dedicado</span>
          <h3>Haz click en un contacto para abrir su vista completa</h3>
          <p>Ahí verás el historial desde el primer registro, órdenes relacionadas y asesores vinculados en una navegación limpia.</p>
          <div class="cta-points">
            <span>Contacto completo</span>
            <span>Órdenes relacionadas</span>
            <span>Asesores vinculados</span>
          </div>
        </div>
      </aside>
    </div>

    <NuevoContactoModal :open="showCreateModal" @close="showCreateModal = false" @created="loadContactos" />
  </div>
</template>

<style scoped lang="scss">
@use 'sass:color';
@use '@/styles/tokens/colors' as *;
@use '@/styles/tokens/space' as *;

.contactos-page { display: flex; flex-direction: column; gap: $space-5; }
.hero {
  display: flex; justify-content: space-between; gap: $space-4; align-items: flex-end;
  padding: $space-6; border-radius: 20px; border: 1px solid rgba($brand-orange, 0.16);
  background: linear-gradient(135deg, rgba($brand-orange, 0.12), rgba($ink-900, 0.95));
}
.eyebrow { display: inline-flex; margin-bottom: $space-2; color: $brand-orange-text; font-size: 0.72rem; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase; }
.hero h1 { margin: 0 0 $space-2; font-size: 1.6rem; }
.hero p { margin: 0; color: $ink-300; max-width: 760px; }
.hero-actions { display: flex; align-items: flex-end; gap: $space-3; }
.hero-kpi { display: flex; flex-direction: column; align-items: flex-end; }
.hero-kpi strong { color: $brand-orange-text; font-size: 2rem; }
.hero-kpi span { color: $ink-400; text-transform: uppercase; font-size: 0.72rem; }
.search-bar { display: flex; align-items: center; gap: $space-2; background: $ink-900; border: 1px solid rgba($ink-500, 0.15); border-radius: 12px; padding: $space-2 $space-4; }
.search-bar i { color: $ink-400; }
.search-input { background: transparent; border: none; outline: none; color: $fg-dark; font-family: inherit; font-size: 0.9rem; flex: 1; min-width: 0; }
.btn-search { border: 1px solid rgba($brand-orange, 0.25); background: transparent; color: $brand-orange-text; border-radius: 12px; padding: $space-2 $space-4; cursor: pointer; }
.loading, .empty, .detail-empty { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: $space-3; padding: $space-10 0; color: $ink-400; }
.contactos-layout { display: grid; grid-template-columns: minmax(280px, 360px) 1fr; gap: $space-4; }
.contactos-list { display: flex; flex-direction: column; gap: $space-2; }
.contactos-count { color: $ink-400; font-size: 0.82rem; }
.contacto-card {
  display: flex; align-items: center; gap: $space-3; width: 100%; text-align: left; cursor: pointer;
  padding: $space-4; background: $ink-900; border: 1px solid rgba($ink-500, 0.12); border-radius: 14px; transition: all 0.18s;
  &:hover, &.active { border-color: rgba($brand-orange, 0.24); background: rgba($brand-orange, 0.04); }
}
.contacto-avatar { width: 44px; height: 44px; border-radius: 14px; display: flex; align-items: center; justify-content: center; background: rgba($brand-orange, 0.12); color: $brand-orange-text; font-weight: 800; }
.contacto-info { display: flex; flex-direction: column; gap: 2px; flex: 1; }
.contacto-email, .contacto-phone, .contacto-note, .contacto-owners { font-size: 0.78rem; color: $ink-400; }
.contacto-note { color: $brand-orange-text; }
.contacto-meta { display: flex; flex-direction: column; align-items: flex-end; gap: 2px; }
.contacto-orders { color: $fg-dark; font-size: 0.82rem; }
.contacto-total { color: $brand-orange-text; font-weight: 800; }
.detail-cta { display: flex; }
.cta-card {
  display: flex; flex-direction: column; justify-content: center; gap: $space-3;
  padding: $space-5; border-radius: 18px; border: 1px solid rgba($brand-orange, 0.16);
  background: linear-gradient(180deg, rgba($brand-orange, 0.08), rgba($ink-900, 0.92));
  min-height: 100%;
}
.cta-card h3 { margin: 0; font-size: 1.1rem; }
.cta-card p { margin: 0; color: $ink-300; line-height: 1.5; }
.cta-points { display: flex; flex-direction: column; gap: $space-2; color: $fg-dark; }
.cta-points span { display: inline-flex; align-items: center; gap: $space-2; }
.cta-points span::before { content: '•'; color: $brand-orange-text; }

@media (max-width: 980px) { .contactos-layout, .hero { grid-template-columns: 1fr; display: grid; } .hero { align-items: start; } .hero-actions { align-items: flex-start; } .hero-kpi { align-items: flex-start; } }
</style>
