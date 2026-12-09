<script setup lang="ts">
/** Una orden histórica (solo lectura) con su estado y su pago. */
import type { PurchaseOrder } from '@/services/asesoria.api'

defineProps<{ order: PurchaseOrder }>()

const paymentBadge = {
  pendiente: { label: 'Pendiente', class: 'badge-amber' },
  verificando: { label: 'Verificando', class: 'badge-blue' },
  pagado: { label: 'Pagado', class: 'badge-green' },
  rechazado: { label: 'Rechazado', class: 'badge-red' },
}

const statusBadge = {
  borrador: { label: 'Borrador', class: 'badge-gray' },
  pendiente: { label: 'Pendiente', class: 'badge-amber' },
  en_proceso: { label: 'En proceso', class: 'badge-blue' },
  comprado: { label: 'Comprado', class: 'badge-purple' },
  en_envio: { label: 'En envío', class: 'badge-indigo' },
  entregado: { label: 'Entregado', class: 'badge-green' },
  cancelado: { label: 'Cancelado', class: 'badge-red' },
}

function formatDate(date: string) {
  return new Date(date).toLocaleDateString('es-EC', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}
</script>

<template>
  <div class="order-card">
    <div class="order-main">
      <div class="order-top">
        <span class="order-id">#{{ order._id.slice(-6).toUpperCase() }}</span>
        <span class="order-date">{{ formatDate(order.createdAt) }}</span>
      </div>
      <h4 class="order-client">{{ order.clientName }}</h4>
      <p class="order-desc">{{ order.description }}</p>
      <div class="order-meta">
        <span><i class="fa-solid fa-store" /> {{ order.storeName }}</span>
        <span v-if="order.trackingUsa"><i class="fa-solid fa-truck-fast" /> {{ order.trackingUsa }}</span>
      </div>
    </div>
    <div class="order-side">
      <div class="order-badges">
        <span class="badge" :class="statusBadge[order.status as keyof typeof statusBadge]?.class || 'badge-gray'">
          {{ statusBadge[order.status as keyof typeof statusBadge]?.label || order.status }}
        </span>
        <span
          class="badge"
          :class="paymentBadge[order.paymentStatus as keyof typeof paymentBadge]?.class || 'badge-gray'"
        >
          {{ paymentBadge[order.paymentStatus as keyof typeof paymentBadge]?.label || order.paymentStatus }}
        </span>
      </div>
      <div class="order-total">${{ order.totalAmount.toFixed(2) }}</div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
@use '@/styles/tokens/colors' as *;
@use '@/styles/tokens/space' as *;

.order-card {
  background: $ink-900;
  border: 1px solid rgba($ink-500, 0.12);
  border-radius: 16px;
  padding: $space-5;
  display: flex;
  justify-content: space-between;
  gap: $space-4;
  cursor: pointer;
  transition: all 0.2s;

  &:hover {
    border-color: rgba($brand-orange, 0.25);
    transform: translateY(-2px);
  }

  @media (max-width: 640px) {
    flex-direction: column;
  }
}

.order-main {
  flex: 1;
}

.order-top {
  display: flex;
  align-items: center;
  gap: $space-3;
  margin-bottom: $space-2;
}

.order-id {
  font-size: 0.8rem;
  font-weight: 700;
  color: $brand-orange-text;
  background: rgba($brand-orange, 0.1);
  padding: 2px 8px;
  border-radius: 6px;
}

.order-date {
  font-size: 0.8rem;
  color: $ink-400;
}

.order-client {
  font-size: 1.1rem;
  font-weight: 600;
  margin: 0 0 $space-1;
}

.order-desc {
  color: $ink-300;
  font-size: 0.9rem;
  margin: 0 0 $space-3;
  line-height: 1.4;
}

.order-meta {
  display: flex;
  flex-wrap: wrap;
  gap: $space-3;
  font-size: 0.8rem;
  color: $ink-400;

  i {
    margin-right: 4px;
  }
}

.order-side {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  justify-content: space-between;
  gap: $space-3;

  @media (max-width: 640px) {
    align-items: flex-start;
    flex-direction: row;
  }
}

.order-badges {
  display: flex;
  gap: $space-2;
  flex-wrap: wrap;
  justify-content: flex-end;
}

.badge {
  font-size: 0.75rem;
  font-weight: 600;
  padding: 4px 10px;
  border-radius: 20px;
  text-transform: uppercase;
  letter-spacing: 0.03em;
}

.badge-amber { background: rgba($signal-amber, 0.12); color: $signal-amber-text; }
.badge-blue { background: rgba($signal-blue, 0.12); color: $signal-blue-text; }
.badge-green { background: rgba($signal-green, 0.12); color: $signal-green-text; }
.badge-red { background: rgba($signal-red, 0.12); color: $signal-red-text; }
.badge-gray { background: rgba($ink-500, 0.12); color: $ink-400; }
.badge-purple { background: rgba(#a855f7, 0.12); color: light-dark(#7C3AED, #C084FC); }
.badge-indigo { background: rgba(#6366f1, 0.12); color: light-dark(#4F46E5, #818CF8); }

.order-total {
  font-size: 1.3rem;
  font-weight: 700;
  color: $brand-orange-text;
}
</style>
