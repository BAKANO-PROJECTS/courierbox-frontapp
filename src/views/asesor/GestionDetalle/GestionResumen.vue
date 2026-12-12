<script setup lang="ts">
import EditarNombre from "@/views/shared/GestionCompraWizard/EditarNombre.vue"
/** Cliente y resumen de valores de una gestión, con el saldo que aún debe el cliente. */
import { computed } from 'vue'
import type { GestionCompra } from '@/services/gestiones_compra.api'
import { formatDate } from './useGestionDetalle'
import { saldoPendiente } from './saldo'

const props = defineProps<{
  gestion: GestionCompra
  contacto: { nombre?: string; email?: string; telefono?: string } | null
}>()

const saldo = computed(() => saldoPendiente(props.gestion))
</script>

<template>
  <article class="card info-card">
    <div class="panel-head"><h3><i class="fa-solid fa-user" aria-hidden="true" /> Cliente</h3></div>
    <div class="info-list">
      <EditarNombre :key="gestion._id" :contacto="contacto" @guardado="nombre => { if (contacto) contacto.nombre = nombre }" />
      <div v-if="contacto?.email" class="info-row">
        <span>Email</span>
        <a :href="`mailto:${contacto.email}`" class="link">{{ contacto.email }}</a>
      </div>
      <div v-if="contacto?.telefono" class="info-row">
        <span>Teléfono</span><strong>{{ contacto.telefono }}</strong>
      </div>
    </div>
  </article>

  <article class="card info-card">
    <div class="panel-head"><h3><i class="fa-solid fa-dollar-sign" aria-hidden="true" /> Resumen</h3></div>
    <div class="info-list">
      <div class="info-row">
        <span>Valor total</span><strong class="orange">${{ gestion.valorTotal.toFixed(2) }}</strong>
      </div>
      <div class="info-row">
        <span>Reserva</span>
        <span class="inline-row">
          <strong>${{ gestion.valorReserva.toFixed(2) }}</strong>
          <span v-if="gestion.reservaConfirmada" class="chip green">Confirmada</span>
          <span v-else class="chip muted">Pendiente</span>
        </span>
      </div>
      <div class="info-row" data-test="saldo">
        <span>Saldo pendiente</span>
        <strong :class="saldo > 0 ? 'red' : 'green'">${{ saldo.toFixed(2) }}</strong>
      </div>
      <div class="info-row">
        <span>Página de compra</span>
        <a :href="gestion.paginaCompra" target="_blank" rel="noopener" class="link">
          {{ gestion.paginaCompra }}
        </a>
      </div>
      <div class="info-row">
        <span>Entrega tentativa</span>
        <strong>{{ formatDate(gestion.fechaEntregaTentativa) }}</strong>
      </div>
      <div v-if="gestion.notas" class="info-row">
        <span>Notas</span><span class="muted">{{ gestion.notas }}</span>
      </div>
    </div>
  </article>
</template>

<style scoped lang="scss">
@use '@/styles/tokens/colors' as *;
@use '@/styles/tokens/space' as *;

.card {
  background: $ink-900;
  border: 1px solid rgba($ink-500, 0.18);
  border-radius: 20px;
}

.panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: $space-3;

  h3 { display: flex; align-items: center; gap: $space-2; margin: 0; font-size: 1rem; }
}

.info-card { padding: $space-5; }
.info-list { display: flex; flex-direction: column; }

.info-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: $space-3;
  padding: $space-3 0;
  border-bottom: 1px solid $ink-700;

  &:last-child { border-bottom: none; }
  span:first-child { color: $ink-300; font-size: 0.82rem; }
}

.inline-row { display: flex; align-items: center; gap: $space-2; flex-wrap: wrap; }
.orange { color: $brand-orange-text; font-weight: 700; }
.red { color: $signal-red-text; font-weight: 700; }
.green { color: $signal-green-text; font-weight: 700; }
.muted { color: $ink-400; }
.link { color: $brand-orange-text; word-break: break-all; }

.chip {
  padding: 3px 10px;
  border-radius: 999px;
  font-size: 0.72rem;
  font-weight: 700;

  &.green { background: rgba($signal-green, 0.15); color: $signal-green-text; }
  &.muted { background: $ink-700; color: $ink-300; }
}
</style>
