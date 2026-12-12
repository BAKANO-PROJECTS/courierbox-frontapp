<template>
  <div class="page" v-if="!loading">
    <div class="page-header">
      <button class="btn-back" @click="$router.push('/admin/gestiones-compra')">← Gestiones</button>
      <div class="header-right">
        <span class="estado-badge" :class="`estado-${gestion?.estado}`">{{ estadoLabel(gestion?.estado ?? '') }}</span>
        <AppButton variant="outline" @click="reNotificar" :disabled="notifying">
          {{ notifying ? 'Enviando...' : 'Renotificar' }}
        </AppButton>
      </div>
    </div>

    <div class="detail-grid" v-if="gestion">
      <!-- Left: datos principales -->
      <div class="detail-main">
        <div class="detail-card operation-timeline">
          <h3 class="card-title">Progreso de la operación</h3>
          <div class="timeline-steps">
            <article class="timeline-step created done">
              <span class="timeline-icon"><i class="fa-solid fa-file-circle-plus" /></span>
              <div><strong>Gestión creada</strong><small>{{ formatDateTime(gestion.createdAt) }}</small></div>
            </article>
            <article class="timeline-step paid" :class="{ done: gestion.estadoPago === 'confirmado' }">
              <span class="timeline-icon"><i class="fa-solid fa-circle-check" /></span>
              <div><strong>Pago confirmado</strong><small>{{ gestion.pagoConfirmadoEn ? formatDateTime(gestion.pagoConfirmadoEn) : 'Pendiente' }}</small></div>
            </article>
            <article class="timeline-step delivered" :class="{ done: gestion.estadoEntrega === 'entregada' || gestion.stage === 'entregada' }">
              <span class="timeline-icon"><i class="fa-solid fa-box-circle-check" /></span>
              <div><strong>Entrega completada</strong><small>{{ gestion.estadoEntrega === 'entregada' || gestion.stage === 'entregada' ? 'Finalizada' : 'Pendiente' }}</small></div>
            </article>
          </div>
        </div>

        <!-- Cliente -->
        <div class="detail-card">
          <h3 class="card-title">Cliente</h3>
          <EditarNombre :key="gestion._id" :contacto="contacto" @guardado="nombre => { if (contacto) contacto.nombre = nombre }" />
          <p class="info-row" v-if="contacto?.email"><span>Email</span><a :href="`mailto:${contacto.email}`" class="link">{{ contacto.email }}</a></p>
          <p class="info-row" v-if="contacto?.telefono"><span>Teléfono</span><strong>{{ contacto.telefono }}</strong></p>
        </div>

        <!-- Financiero -->
        <div class="detail-card">
          <h3 class="card-title">Financiero</h3>
          <p class="info-row"><span>Valor Total</span><strong class="orange">${{ gestion.valorTotal.toFixed(2) }}</strong></p>
          <p class="info-row">
            <span>Reserva</span>
            <span class="reserva-group">
              <strong>${{ gestion.valorReserva.toFixed(2) }}</strong>
              <span v-if="gestion.reservaConfirmada" class="chip green">Confirmada ✓</span>
              <AppButton v-else variant="outline" size="sm" @click="confirmarReserva" :disabled="confirming">
                {{ confirming ? '...' : 'Confirmar reserva' }}
              </AppButton>
            </span>
          </p>
          <p class="info-row"><span>Cuenta de pago</span><strong>{{ cuentaText }}</strong></p>
          <p class="info-row"><span>Costo de venta</span><strong>${{ gestion.costoVenta.toFixed(2) }}</strong></p>
          <p class="info-row"><span>Comisión</span><strong>${{ gestion.valorComision.toFixed(2) }}</strong></p>
          <p class="info-row"><span>Margen</span><strong :class="margin >= 0 ? 'green' : 'red'">${{ margin.toFixed(2) }}</strong></p>
          <p class="info-row"><span>Cobrado <small class="muted">(reserva + abonos)</small></span><strong class="green">{{ formatCurrency(pagado) }}</strong></p>
          <p class="info-row">
            <span>Saldo pendiente</span>
            <strong :class="saldoPendiente > 0 ? 'red' : 'green'">{{ formatCurrency(saldoPendiente) }}</strong>
          </p>
          <p class="info-row">
            <span>Estado de pago</span>
            <span class="reserva-group">
              <strong>{{ paymentLabel(gestion.estadoPago) }}</strong>
              <AppButton v-if="puedeAbonar" variant="outline" size="sm" @click="showAbonoModal = true">
                Registrar abono
              </AppButton>
              <AppButton v-if="puedeAbonar" variant="primary" size="sm" @click="pending = 'saldar'" :disabled="confirmingPayment">
                {{ confirmingPayment ? 'Confirmando...' : 'Saldar todo' }}
              </AppButton>
            </span>
          </p>
        </div>

        <!-- Abonos -->
        <div class="detail-card">
          <h3 class="card-title">Abonos</h3>
          <p v-if="!abonos.length" class="muted">Todavía no se registra ningún abono.</p>
          <ul v-else class="abonos-list">
            <li v-for="abono in abonos" :key="abono._id" class="abono-row">
              <div class="abono-main">
                <strong class="green">{{ formatCurrency(abono.monto) }}</strong>
                <span class="abono-meta">{{ formatDate(abono.fecha) }} · {{ metodoLabel(abono.metodo) }}</span>
              </div>
              <div class="abono-sub">
                <span v-if="abono.referencia" class="mono">{{ abono.referencia }}</span>
                <span class="muted">{{ abono.registradoPorNombre }}</span>
              </div>
              <p v-if="abono.notas" class="abono-notas muted">{{ abono.notas }}</p>
            </li>
          </ul>
        </div>

        <!-- Detalles compra -->
        <div class="detail-card">
          <h3 class="card-title">Detalles de compra</h3>
          <p class="info-row"><span>Asesor</span><strong>{{ asesor?.name ?? '—' }}</strong></p>
          <p class="info-row"><span>Página</span><a :href="gestion.paginaCompra" target="_blank" class="link" rel="noopener">{{ gestion.paginaCompra }}</a></p>
          <p class="info-row"><span>Entrega tentativa</span><strong>{{ formatDate(gestion.fechaEntregaTentativa) }}</strong></p>
          <p class="info-row" v-if="gestion.notas"><span>Notas</span><span class="muted">{{ gestion.notas }}</span></p>
          <p class="info-row">
            <span>Compra</span>
            <span class="reserva-group">
              <strong>{{ gestion.estadoCompra ?? 'pendiente' }}</strong>
              <AppButton v-if="gestion.estadoCompra !== 'comprada'" variant="outline" size="sm" @click="marcarComprada" :disabled="markingPurchased">
                {{ markingPurchased ? 'Guardando...' : 'Marcar comprada' }}
              </AppButton>
            </span>
          </p>
        </div>

        <!-- Imagen compra -->
        <div class="detail-card" v-if="gestion.imagenCompraUrl">
          <h3 class="card-title">Imagen de la compra</h3>
          <img :src="gestion.imagenCompraUrl" alt="Imagen de compra" class="compra-img" />
        </div>

        <div class="detail-card" v-if="gestion.envio?.estado === 'entregado'">
          <h3 class="card-title">Evidencia de entrega</h3>
          <p class="info-row"><span>Recibido por</span><strong>{{ gestion.envio.recibidoPor || '—' }}</strong></p>
          <p class="info-row"><span>Cédula</span><strong>{{ gestion.envio.recibidoPorCedula || '—' }}</strong></p>
          <p class="info-row"><span>Fecha</span><strong>{{ gestion.envio.entregadoEn ? formatDateTime(gestion.envio.entregadoEn) : '—' }}</strong></p>
          <div class="evidence-images">
            <img v-if="gestion.envio.fotoEntregaUrl" :src="gestion.envio.fotoEntregaUrl" alt="Foto de entrega" />
            <img v-if="gestion.envio.firmaUrl" :src="gestion.envio.firmaUrl" alt="Firma del receptor" />
          </div>
        </div>

        <!-- Estado -->
        <div class="detail-card">
          <h3 class="card-title">Cambiar estado</h3>
          <div class="estado-buttons">
            <button
              v-for="s in estados"
              :key="s.value"
              class="estado-btn"
              :class="{ active: gestion.estado === s.value }"
              :disabled="changingEstado"
              @click="pedirCambioEstado(s.value)"
            >{{ s.label }}</button>
          </div>
        </div>
        <div class="detail-card">
          <h3 class="card-title">Correos</h3>
          <div v-if="gestion.notificaciones?.length" class="audit-list">
            <div v-for="notification in gestion.notificaciones" :key="notification._id" class="audit-entry">
              <span class="audit-action">{{ notification.evento }}</span>
              <span class="audit-who">{{ notification.destinatario }}</span>
              <span class="audit-date">{{ notification.estado }} · {{ notification.intentos }} intento(s)</span>
              <span v-if="notification.ultimoError" class="audit-notes">{{ notification.ultimoError }}</span>
            </div>
          </div>
          <p v-else class="muted">Sin correos registrados.</p>
        </div>

        <!-- Link público -->
        <div class="detail-card">
          <h3 class="card-title">Enlace público del cliente</h3>
          <div class="link-row">
            <code class="public-link">{{ viewUrl }}</code>
            <AppButton variant="outline" size="sm" @click="copyLink">Copiar</AppButton>
          </div>
        </div>
      </div>

      <!-- Right: audit log -->
      <div class="detail-sidebar">
        <div class="detail-card">
          <h3 class="card-title">Historial</h3>
          <div class="audit-list">
            <div v-for="(entry, i) in gestion.auditLog.slice().reverse()" :key="i" class="audit-entry">
              <span class="audit-action">{{ entry.action }}</span>
              <span class="audit-who">{{ entry.userName }}</span>
              <span class="audit-date">{{ formatDateTime(entry.timestamp) }}</span>
              <span v-if="entry.notes" class="audit-notes">{{ entry.notes }}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
  <div v-else class="page skeleton-page" aria-busy="true" aria-label="Cargando gestión">
    <AppSkeleton variant="title" width="180px" />
    <div class="detail-grid">
      <div class="detail-main">
        <AppSkeleton variant="card" height="96px" />
        <div v-for="n in 3" :key="n" class="detail-card">
          <AppSkeleton variant="title" width="35%" />
          <AppSkeleton variant="text" :count="4" />
        </div>
      </div>
      <div class="detail-sidebar">
        <div class="detail-card">
          <AppSkeleton variant="title" width="45%" />
          <AppSkeleton variant="text" :count="6" />
        </div>
      </div>
    </div>
  </div>

  <AbonoModal
    :show="showAbonoModal"
    :saldo-pendiente="saldoPendiente"
    :saving="savingAbono"
    @close="showAbonoModal = false"
    @save="registrarAbono"
  />
  <AppConfirmModal
    :open="pending !== null"
    :title="confirmCopy.title"
    :message="confirmCopy.message"
    :confirm-label="confirmCopy.label"
    :variant="confirmCopy.variant"
    :confirm-loading="confirmingPayment || changingEstado"
    loading-label="Guardando…"
    @cancel="pending = null"
    @confirm="runPending"
  />
</template>

<script setup lang="ts">
import EditarNombre from "@/views/shared/GestionCompraWizard/EditarNombre.vue"
import { computed, ref } from 'vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppSkeleton from '@/components/ui/AppSkeleton.vue'
import AppConfirmModal from '@/components/ui/AppConfirmModal.vue'
import { formatCurrency } from '@/utils/format'
import AbonoModal from './AbonoModal.vue'
import {
  useGestionDetail, estados, estadoLabel, paymentLabel, metodoLabel, formatDate, formatDateTime,
} from './useGestionDetail'

const {
  gestion, loading, confirming, notifying, confirmingPayment, markingPurchased, changingEstado,
  showAbonoModal, savingAbono, contacto, asesor, cuentaText, margin, saldoPendiente, pagado,
  abonos, puedeAbonar, viewUrl, confirmarReserva, confirmarPago, registrarAbono, marcarComprada,
  cambiarEstado, reNotificar, copyLink,
} = useGestionDetail()

/** Irreversible steps wait for an explicit yes: settling the balance and cancelling the gestión. */
const pending = ref<'saldar' | 'cancelar' | null>(null)
const confirmCopy = computed(() =>
  pending.value === 'saldar'
    ? {
        title: '¿Saldar todo?',
        message: `Se registrará un pago de ${formatCurrency(saldoPendiente.value)} y la gestión quedará pagada.`,
        label: 'Saldar todo',
        variant: 'warning' as const,
      }
    : {
        title: '¿Cancelar la gestión?',
        message: 'La gestión pasará a estado Cancelado.',
        label: 'Cancelar gestión',
        variant: 'danger' as const,
      },
)

function pedirCambioEstado(estado: string) {
  if (estado === 'cancelado' && gestion.value?.estado !== 'cancelado') pending.value = 'cancelar'
  else cambiarEstado(estado)
}

async function runPending() {
  if (pending.value === 'saldar') await confirmarPago()
  else if (pending.value === 'cancelar') await cambiarEstado('cancelado')
  pending.value = null
}
</script>

<style scoped lang="scss" src="./gestion-detail.scss"></style>
