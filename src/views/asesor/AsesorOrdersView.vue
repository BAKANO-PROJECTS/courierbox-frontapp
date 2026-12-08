<script setup lang="ts">
import AppSelect from "@/components/ui/AppSelect.vue";
import { ref, onMounted, computed } from 'vue'
import AppSkeleton from '@/components/ui/AppSkeleton.vue'
import { useRouter } from 'vue-router'
import { asesoriaApi } from '@/services/asesoria.api'
import type { PurchaseOrder } from '@/services/asesoria.api'
import AsesorOrderCard from './Orders/AsesorOrderCard.vue'
import { useToastStore } from '@/stores/toast.store'

const router = useRouter()
const toastStore = useToastStore()
const orders = ref<PurchaseOrder[]>([])
const loading = ref(false)
const statusFilter = ref('')

const statusOptions = [
  { value: '', label: 'Todos' },
  { value: 'borrador', label: 'Borrador' },
  { value: 'pendiente', label: 'Pendiente' },
  { value: 'en_proceso', label: 'En proceso' },
  { value: 'comprado', label: 'Comprado' },
  { value: 'en_envio', label: 'En envío' },
  { value: 'entregado', label: 'Entregado' },
]

const filteredOrders = computed(() => {
  if (!statusFilter.value) return orders.value
  return orders.value.filter((o) => o.status === statusFilter.value)
})

async function loadOrders() {
  loading.value = true
  try {
    const data = await asesoriaApi.listOrders({ limit: 100 })
    orders.value = data.orders
  } catch (e: any) {
    toastStore.showNotification(e.message || 'Error al cargar órdenes', 'error')
  } finally {
    loading.value = false
  }
}

function openOrder(id: string) {
  router.push({ name: 'AsesorOrderDetail', params: { id } })
}

onMounted(loadOrders)
</script>

<template>
  <div class="orders-page">
    <div class="page-header">
      <router-link :to="{ name: 'AsesorVentas' }" class="btn-primary">
        <i class="fa-solid fa-plus" /> Nueva gestión
      </router-link>
    </div>

    <div class="toolbar">
      <label class="filter">
        <span>Estado</span>
        <AppSelect v-model="statusFilter" :options="statusOptions" :allow-empty="false" />
      </label>
    </div>

    <div v-if="loading" class="loading" aria-busy="true" aria-live="polite">
      <AppSkeleton variant="card" height="100px" :count="5" gap="0.75rem" />
    </div>

    <div v-else-if="filteredOrders.length === 0" class="empty">
      <i class="fa-solid fa-clipboard-list" />
      <p>No tienes órdenes históricas</p>
      <router-link :to="{ name: 'AsesorVentas' }" class="btn-link">Crear una gestión nueva</router-link>
    </div>

    <div v-else class="orders-list">
      <AsesorOrderCard v-for="order in filteredOrders" :key="order._id" :order="order" @click="openOrder(order._id)" />
    </div>
  </div>
</template>

<style lang="scss" scoped>
@use 'sass:color';
@use '@/styles/tokens/colors' as *;
@use '@/styles/tokens/space' as *;

.orders-page {
  display: flex;
  flex-direction: column;
  gap: $space-6;
}

.page-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: $space-4;

  @media (max-width: 640px) {
    flex-direction: column;
    align-items: flex-start;
  }
}

.page-title {
  font-size: 1.5rem;
  font-weight: 700;
  margin: 0 0 $space-1;
}

.page-subtitle {
  color: $ink-400;
  margin: 0;
  font-size: 0.9rem;
}

.btn-primary {
  display: inline-flex;
  align-items: center;
  gap: $space-2;
  padding: $space-3 $space-5;
  background: $brand-orange;
  border: none;
  border-radius: 12px;
  color: #06060A;
  font-weight: 700;
  font-size: 0.95rem;
  cursor: pointer;
  text-decoration: none;
  transition: all 0.2s;

  &:hover {
    background: color.adjust($brand-orange, $lightness: 6%);
  }
}

.toolbar {
  display: flex;
  align-items: center;
  gap: $space-4;
}

.filter {
  display: flex;
  align-items: center;
  gap: $space-3;
  color: $ink-300;
  font-size: 0.9rem;
}

.loading,
.empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: $space-3;
  padding: $space-12 0;
  color: $ink-400;

  i {
    font-size: 2rem;
  }
}

.empty {
  i {
    opacity: 0.5;
  }
  p {
    margin: 0;
  }
}

.btn-link {
  display: inline-flex;
  align-items: center;
  min-height: 44px; // tap target
  color: $brand-orange-text;
  text-decoration: none;
  font-weight: 600;

  &:hover {
    text-decoration: underline;
  }
}

.orders-list {
  display: flex;
  flex-direction: column;
  gap: $space-3;
}
/* El título vive en la barra superior: aquí sólo quedan las acciones. */
.page-header { justify-content: flex-end; }
</style>
