<script setup lang="ts">
/** Purchases the warehouse is waiting on, and the reception that notifies the client. */
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import type { GestionCompra } from '@/services/gestiones_compra.api'
import RecibirModal from './Compras/RecibirModal.vue'
import ConfirmarRecepcionModal from './Compras/ConfirmarRecepcionModal.vue'
import AppSkeleton from '@/components/ui/AppSkeleton.vue'
import ComprasFiltros from './Compras/ComprasFiltros.vue'
import {
  asesorNombre,
  clienteEmail,
  clienteNombre,
  formatDate,
  isRecibido,
  money,
  useCompras,
} from './Compras/useCompras'
import { useRecepcion } from './Compras/useRecepcion'

const router = useRouter()
const c = useCompras()
const r = useRecepcion(c.load)

const confirmAsk = ref(false)

function onValidate() {
  if (r.validate()) confirmAsk.value = true
}

async function onConfirmar() {
  const ok = await r.confirmar()
  confirmAsk.value = false
  return ok
}

onMounted(c.load)
</script>

<template>
  <div class="bodega-compras">
    <header class="head">
      <div>
        <h1>Compras</h1>
        <p>
          Marca cuando el producto llegue a bodega: sube una foto y el cliente recibe el aviso de
          que ya lo tenemos.
        </p>
      </div>
    </header>

    <ComprasFiltros :c="c" />

    <div v-if="c.loading.value" class="skeletons" aria-busy="true">
      <AppSkeleton v-for="i in 4" :key="i" class="sk" variant="card" height="150px" />
    </div>

    <p v-else-if="!c.filtered.value.length" class="empty">No hay compras que coincidan con el filtro.</p>

    <div v-else class="grid">
      <article v-for="g in c.filtered.value" :key="g._id" class="card" :class="{ recibido: isRecibido(g) }">
        <div class="card-head">
          <strong>{{ clienteNombre(g) }}</strong>
          <span class="badge" :class="isRecibido(g) ? 'ok' : 'wait'">
            <i class="fa-solid" :class="isRecibido(g) ? 'fa-circle-check' : 'fa-clock'" />
            {{ isRecibido(g) ? 'En bodega' : 'Por recibir' }}
          </span>
        </div>

        <p class="tienda">{{ g.paginaCompra || '—' }}</p>

        <div class="card-foot">
          <span>{{ asesorNombre(g) }} · {{ formatDate(g.createdAt) }}</span>
          <span class="valor">${{ money(g.valorTotal) }}</span>
        </div>

        <div class="card-actions">
          <button class="btn ghost sm" @click="router.push(`/bodega/compras/${g._id}`)">
            <i class="fa-solid fa-eye" /> Ver / vista previa
          </button>
          <button v-if="!isRecibido(g)" class="btn primary sm" @click="r.open(g as GestionCompra)">
            <i class="fa-solid fa-box-open" /> Marcar recibido
          </button>
          <span v-else class="recibido-note">
            <i class="fa-solid fa-envelope-circle-check" /> Cliente avisado
          </span>
        </div>
      </article>
    </div>

    <RecibirModal
      v-model:nota="r.nota.value"
      v-model:eta="r.eta.value"
      :gestion="r.gestion.value"
      :fotos="r.queue.items.value"
      :saving="r.saving.value"
      :error="r.error.value"
      @close="r.close"
      @add-files="r.addFiles"
      @remove-foto="r.queue.remove"
      @validate="onValidate"
    />

    <ConfirmarRecepcionModal
      :open="confirmAsk"
      :saving="r.saving.value"
      :email="clienteEmail(r.gestion.value)"
      :sending-msg="r.sendingMsg.value"
      :items="r.queue.items.value"
      :done="r.queue.doneCount.value"
      :failed="r.queue.failedCount.value"
      :pending="r.queue.pendingCount.value"
      :percent="r.queue.percent.value"
      @close="confirmAsk = false"
      @confirmar="onConfirmar"
      @retry="r.reintentar"
    />
  </div>
</template>

<style scoped lang="scss">
@use '@/styles/tokens/colors' as *;
@use '@/styles/tokens/space' as *;

.bodega-compras {
  display: flex;
  flex-direction: column;
  gap: $space-5;
}

.head {
  h1 { margin: 0 0 4px; color: $fg-dark; font-size: 1.5rem; }
  p { margin: 0; color: $ink-300; max-width: 680px; }
}

.grid,
.skeletons {
  display: flex;
  flex-wrap: wrap;
  gap: $space-4;
}

.card {
  flex: 1 1 300px;
  max-width: 420px;
  display: flex;
  flex-direction: column;
  gap: $space-2;
  padding: $space-4;
  border-radius: 16px;
  border: 1px solid rgba($ink-500, 0.2);
  background: $ink-900;

  &.recibido { border-color: rgba($signal-green, 0.28); }
}

.card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: $space-2;

  strong { color: $fg-dark; }
}

.tienda { margin: 0; color: $ink-300; font-size: 0.85rem; word-break: break-word; }

.card-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  color: $ink-400;
  font-size: 0.8rem;
}

.valor { color: $brand-orange-text; font-weight: 800; }

.card-actions {
  display: flex;
  align-items: center;
  gap: $space-2;
  flex-wrap: wrap;
  border-top: 1px solid $ink-700;
  padding-top: $space-3;
  margin-top: $space-1;
}

.recibido-note {
  color: $signal-green-text;
  font-size: 0.82rem;
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 3px 10px;
  border-radius: 999px;
  font-size: 0.72rem;
  font-weight: 700;

  &.ok { background: rgba($signal-green, 0.15); color: $signal-green-text; }
  &.wait { background: rgba($brand-orange, 0.14); color: $brand-orange-text; }
}

.empty { color: $ink-400; text-align: center; padding: $space-6 0; }

.sk {
  flex: 1 1 300px;
  max-width: 420px;
}

.btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  border-radius: 10px;
  padding: $space-2 $space-3;
  font-family: inherit;
  font-weight: 700;
  font-size: 0.85rem;
  cursor: pointer;
  border: 1px solid transparent;

  &.sm { font-size: 0.82rem; }
  &.primary { background: $brand-orange; color: #06060A; }
  &.ghost { background: transparent; border-color: rgba($ink-500, 0.5); color: $ink-300; }
}
</style>
