<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import AppConfirmModal from '@/components/ui/AppConfirmModal.vue'
import AppSkeleton from '@/components/ui/AppSkeleton.vue'
import { saldoPendienteDe, type Gasto } from '@/services/costos.api'
import { useToastStore } from '@/stores/toast.store'
import { formatDate as formatCalendarDate } from '@/utils/format'

const props = defineProps({
  gastos: { type: Array as () => Gasto[], required: true },
  loading: { type: Boolean, default: false },
  error: { type: String, default: '' },
  deleting: { type: Boolean, default: false },
  /**
   * Cost Centre reads the same records two ways. An expense is money out and has
   * nothing to say about weight; a reception is cargo, and its whole reason to
   * exist is the pounds and the rate. Showing an empty Lbs column on the expense
   * tabs is what let the two get confused for each other in the first place.
   */
  variant: { type: String as () => 'gastos' | 'recepciones', default: 'gastos' },
  emptyLabel: { type: String, default: 'No hay registros' },
})

const esRecepcion = computed(() => props.variant === 'recepciones')

const emit = defineEmits<{
  (e: 'detail', gasto: Gasto): void
  (e: 'delete', id: string, done: (success: boolean) => void): void
}>()

const toastStore = useToastStore()

const showDeleteConfirm = ref(false)
const deleteTargetId = ref('')
const deleteInFlight = ref(false)

function requestRemove(id: string) {
  if (props.deleting || deleteInFlight.value) return
  deleteTargetId.value = id
  showDeleteConfirm.value = true
}

function confirmRemove() {
  if (deleteTargetId.value) {
    deleteInFlight.value = true
    emit('delete', deleteTargetId.value, (success) => {
      deleteInFlight.value = false
      if (success) {
        showDeleteConfirm.value = false
        deleteTargetId.value = ''
      }
    })
  }
}

function formatCurrency(n: number) {
  return '$' + n.toFixed(2)
}

const formatDate = (d: string) => formatCalendarDate(d)

function formatRate(n: number) {
  return '$' + Number(n || 0).toFixed(2)
}

const tipoLabel: Record<string, string> = {
  operacional: 'Operacional',
  logistico: 'Logístico',
  envio: 'Envío',
  recepcion: 'Recepción',
}

watch(() => props.error, (value) => {
  if (value) toastStore.showNotification(value, 'error')
})

watch(
  () => props.deleting,
  (value, oldValue) => {
    if (oldValue && !value && deleteInFlight.value) {
      deleteInFlight.value = false
    }
  }
)
</script>

<template>
  <div class="results-container">
    <AppSkeleton v-if="loading" variant="table-row" :count="4" height="58px" gap="0.75rem" />
    <div v-else-if="gastos.length === 0" class="empty">
      <i :class="esRecepcion ? 'fa-solid fa-weight-hanging' : 'fa-solid fa-coins'" />
      <p>{{ emptyLabel }}</p>
    </div>

    <div v-else class="results-block">
      <div class="table-wrapper">
        <table class="gastos-table">
          <thead>
            <tr>
              <th>Fecha</th>
              <th>Categoría</th>
              <th>{{ esRecepcion ? 'Carga' : 'Descripción' }}</th>
              <th>Factura</th>
              <th v-if="esRecepcion">Paquetes</th>
              <th v-if="esRecepcion">Lbs</th>
              <th v-if="esRecepcion">$/lb</th>
              <th>Total</th>
              <th>Pagado</th>
              <th>Pendiente</th>
              <th>Monto</th>
              <th>Proveedor</th>
              <th>Ref.</th>
              <th>Archivo</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="g in gastos" :key="g._id" class="clickable-row" tabindex="0" @click="$emit('detail', g)" @keydown.enter.prevent="$emit('detail', g)" @keydown.space.prevent="$emit('detail', g)">
              <td class="mono">{{ formatDate(g.fecha) }}</td>
              <td>{{ g.categoria }}</td>
              <td>{{ g.descripcion }}</td>
              <td class="mono">{{ g.numeroFactura || '—' }}</td>
              <td v-if="esRecepcion" class="mono">{{ Number(g.numeroPaquetes || 0) || '—' }}</td>
              <td v-if="esRecepcion" class="mono">{{ Number(g.libras || 0).toFixed(2) }}</td>
              <td v-if="esRecepcion" class="mono rate">{{ formatRate(g.valorPorLibra) }}</td>
              <td class="mono total">{{ formatCurrency(g.valorTotal || g.monto) }}</td>
              <td class="mono total">{{ formatCurrency(g.valorPagado || 0) }}</td>
              <!-- The subtraction the operator was left to do in their head. -->
              <td class="mono total" :class="{ debe: saldoPendienteDe(g) > 0 }">
                {{ formatCurrency(saldoPendienteDe(g)) }}
              </td>
              <td class="mono total">{{ formatCurrency(g.monto) }}</td>
              <td>{{ g.proveedor || '—' }}</td>
              <td class="mono">{{ g.referencia || '—' }}</td>
              <td>
                <a v-if="g.comprobanteUrl" :href="g.comprobanteUrl" target="_blank" class="file-link" @click.stop>Abrir</a>
                <span v-else>—</span>
              </td>
              <td>
                <button class="btn-icon danger" :disabled="deleting || deleteInFlight" @click.stop="requestRemove(g._id)" title="Eliminar">
                  <i class="fa-solid fa-trash-can" />
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="gastos-mobile-list">
        <article v-for="g in gastos" :key="g._id" class="gasto-card" @click="$emit('detail', g)">
          <div class="gasto-card-top">
            <div>
              <div class="gasto-card-meta">
                <span class="badge" :class="g.tipo">{{ tipoLabel[g.tipo] || g.tipo }}</span>
                <span class="mono">{{ formatDate(g.fecha) }}</span>
              </div>
              <h3>{{ g.descripcion }}</h3>
              <p>{{ g.categoria }}</p>
            </div>
            <strong class="gasto-card-amount">{{ formatCurrency(g.valorTotal || g.monto) }}</strong>
          </div>

          <dl class="gasto-card-dl">
            <template v-if="esRecepcion">
              <div><dt>Libras</dt><dd>{{ Number(g.libras || 0).toFixed(2) }}</dd></div>
              <div><dt>Valor por libra</dt><dd>{{ formatRate(g.valorPorLibra) }}</dd></div>
              <div><dt>Paquetes</dt><dd>{{ Number(g.numeroPaquetes || 0) || '—' }}</dd></div>
              <div :class="{ debe: saldoPendienteDe(g) > 0 }">
                <dt>Pendiente</dt><dd>{{ formatCurrency(saldoPendienteDe(g)) }}</dd>
              </div>
            </template>
            <template v-else>
              <div><dt>Pagado</dt><dd>{{ formatCurrency(g.valorPagado || 0) }}</dd></div>
              <div :class="{ debe: saldoPendienteDe(g) > 0 }">
                <dt>Pendiente</dt><dd>{{ formatCurrency(saldoPendienteDe(g)) }}</dd>
              </div>
              <div><dt>Proveedor</dt><dd>{{ g.proveedor || '—' }}</dd></div>
              <div><dt>Factura</dt><dd>{{ g.numeroFactura || '—' }}</dd></div>
            </template>
          </dl>

          <div class="gasto-card-footer">
            <span class="file-link">
              {{ g.comprobanteUrl ? 'Comprobante disponible' : 'Sin comprobante' }}
            </span>
            <button class="btn-icon danger" type="button" :disabled="deleting || deleteInFlight" @click.stop="requestRemove(g._id)" title="Eliminar">
              <i class="fa-solid fa-trash-can" />
            </button>
          </div>
        </article>
      </div>
    </div>

    <AppConfirmModal
      :open="showDeleteConfirm"
      :title="esRecepcion ? 'Eliminar recepción' : 'Eliminar gasto'"
      :message="esRecepcion
        ? '¿Eliminar esta recepción? Se descontarán sus libras de los totales y no se puede deshacer.'
        : '¿Eliminar este gasto? Esta acción no se puede deshacer.'"
      confirm-label="Eliminar"
      :confirm-loading="deleteInFlight || deleting"
      variant="danger"
      @cancel="showDeleteConfirm = false; deleteTargetId = ''"
      @confirm="confirmRemove"
    />
  </div>
</template>

<style lang="scss" scoped src="./costos-table.scss"></style>
