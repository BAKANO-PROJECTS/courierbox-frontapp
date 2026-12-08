<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { adminApi } from '@/services/admin.api'
import AppSkeleton from '@/components/ui/AppSkeleton.vue'

const emit = defineEmits<{
  (e: 'navigate', viewId: string): void
  (e: 'route', path: string): void
}>()

interface ResumenData {
  totalPayments: number
  recentPayments: number
  pendingPayments: number
  totalUsers: number
  totalPaquetesPendientes: number
  totalFacturas: number
}

const resumen = ref<ResumenData>({
  totalPayments: 0,
  recentPayments: 0,
  pendingPayments: 0,
  totalUsers: 0,
  totalPaquetesPendientes: 0,
  totalFacturas: 0,
})

// Starts true so the first paint is a skeleton, not a row of zeros.
const loadingResumen = ref(true)

async function fetchResumen() {
  loadingResumen.value = true
  try {
    const [payData, usersData] = await Promise.all([
      adminApi.getPayments(),
      adminApi.getUsers(),
    ])
    const payments = payData.payments || []
    const users = usersData.users || []
    resumen.value = {
      totalPayments: payments.length,
      recentPayments: payments.filter((p: any) => {
        const d = new Date(p.createdAt)
        return d > new Date(Date.now() - 7 * 86400000)
      }).length,
      pendingPayments: payments.filter((p: any) => p.status === 'pending' || p.status === 'waiting').length,
      totalUsers: users.length,
      totalPaquetesPendientes: 0,
      totalFacturas: 0,
    }
    try {
      const etlData = await adminApi.getData('v1/etl/pendientes')
      resumen.value.totalPaquetesPendientes = etlData.paquetes?.length || 0
    } catch {}
    try {
      const concData = await adminApi.getData('v1/conciliacion/resumen')
      resumen.value.totalFacturas = concData.resumen?.total || 0
    } catch {}
  } catch {}
  loadingResumen.value = false
}

onMounted(() => {
  fetchResumen()
})
</script>

<template>
  <div class="page-content">
    <div class="stats-grid" :aria-busy="loadingResumen">
      <div class="stat-card">
        <div class="stat-icon purple">
          <i class="fa-solid fa-link" />
        </div>
        <div class="stat-info">
          <AppSkeleton v-if="loadingResumen" variant="title" width="64px" height="2rem" />
          <span v-else class="stat-value">{{ resumen.totalPayments }}</span>
          <span class="stat-label">Links de Pago</span>
        </div>
        <div v-if="!loadingResumen" class="stat-trend up">
          <i class="fa-solid fa-arrow-up" /> {{ resumen.recentPayments }} esta semana
        </div>
      </div>
      <div class="stat-card">
        <div class="stat-icon orange">
          <i class="fa-solid fa-clock" />
        </div>
        <div class="stat-info">
          <AppSkeleton v-if="loadingResumen" variant="title" width="64px" height="2rem" />
          <span v-else class="stat-value">{{ resumen.pendingPayments }}</span>
          <span class="stat-label">Pendientes</span>
        </div>
      </div>
      <div class="stat-card">
        <div class="stat-icon green">
          <i class="fa-solid fa-users" />
        </div>
        <div class="stat-info">
          <AppSkeleton v-if="loadingResumen" variant="title" width="64px" height="2rem" />
          <span v-else class="stat-value">{{ resumen.totalUsers }}</span>
          <span class="stat-label">Usuarios Registrados</span>
        </div>
      </div>
      <div class="stat-card">
        <div class="stat-icon blue">
          <i class="fa-solid fa-box" />
        </div>
        <div class="stat-info">
          <AppSkeleton v-if="loadingResumen" variant="title" width="64px" height="2rem" />
          <span v-else class="stat-value">{{ resumen.totalPaquetesPendientes }}</span>
          <span class="stat-label">Paquetes Pendientes</span>
        </div>
      </div>
    </div>

    <div class="dashboard-grid">
      <section class="content-card full">
        <div class="card-head">
          <h3>Acceso Rápido</h3>
        </div>
        <div class="quick-actions">
          <button class="qa-btn" @click="emit('navigate', 'payments')">
            <div class="qa-icon"><i class="fa-solid fa-plus" /></div>
            <span>Nuevo Link de Pago</span>
          </button>
          <button class="qa-btn" @click="emit('navigate', 'users')">
            <div class="qa-icon"><i class="fa-solid fa-user-plus" /></div>
            <span>Registrar Usuario</span>
          </button>
          <button class="qa-btn" @click="emit('route', '/admin/conciliacion')">
            <div class="qa-icon"><i class="fa-solid fa-file-invoice" /></div>
            <span>Conciliación Bancaria</span>
          </button>
        </div>
      </section>
    </div>
  </div>
</template>

<style lang="scss" scoped src="./DashboardResumenTab.scss"></style>
