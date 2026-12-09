<script setup lang="ts">
/** Una solicitud de la web: datos del cliente, total estimado, links y cambio de estado. */
import type { Solicitud } from '@/services/solicitudes.api'
import { contactar, estadoLabels, fecha, folio, money } from './solicitud.utils'

defineProps<{ s: Solicitud; abierta: boolean; actualizando: boolean }>()
const emit = defineEmits<{ toggle: []; cambiar: [estado: Solicitud['estado']] }>()
</script>

<template>
  <li class="card">
    <div class="card__main">
      <div class="card__id">
        <strong>{{ s.clienteNombre }}</strong>
        <span class="muted">#{{ folio(s._id) }} · {{ fecha(s.createdAt) }}</span>
        <span class="muted">
          <template v-if="s.clienteEmail">{{ s.clienteEmail }}</template>
          <template v-if="s.clienteEmail && s.clienteTelefono"> · </template>
          <template v-if="s.clienteTelefono">{{ s.clienteTelefono }}</template>
        </span>
      </div>

      <div class="card__nums">
        <span class="muted">{{ s.items.length }} producto(s)</span>
        <strong>{{ money(s.totalEstimado) }}</strong>
        <span class="muted">comisión {{ money(s.comisionEstimada) }}</span>
      </div>

      <div class="card__actions">
        <span class="tag" :class="`is-${s.estado}`">{{ estadoLabels[s.estado] }}</span>
        <button type="button" class="link" @click="emit('toggle')">
          {{ abierta ? 'Ocultar' : 'Ver links' }}
        </button>
        <a class="btn wa sm" :href="contactar(s)" target="_blank" rel="noopener">
          <i class="fa-brands fa-whatsapp" aria-hidden="true" /> Contactar
        </a>
      </div>
    </div>

    <div v-if="abierta" class="card__detalle">
      <ul class="items">
        <li v-for="(it, i) in s.items" :key="i">
          <a :href="it.url" target="_blank" rel="noopener noreferrer">{{ it.titulo || it.url }}</a>
          <span class="muted">
            x{{ it.cantidad }} · {{ money(it.valorProducto) }}
            <template v-if="it.valorEnvio"> + {{ money(it.valorEnvio) }} envío</template>
          </span>
          <span v-if="it.notas" class="muted">{{ it.notas }}</span>
        </li>
      </ul>
      <p v-if="s.comisionDetalle" class="muted detalle">{{ s.comisionDetalle }}</p>

      <div class="estados">
        <button
          v-for="e in (['contactada', 'convertida', 'descartada'] as const)"
          :key="e"
          type="button"
          class="btn ghost sm"
          :disabled="actualizando || s.estado === e"
          @click="emit('cambiar', e)"
        >
          Marcar {{ estadoLabels[e].toLowerCase() }}
        </button>
      </div>
    </div>
  </li>
</template>

<style scoped lang="scss">
@use '@/styles/tokens/colors' as *;
@use '@/styles/tokens/space' as *;

.card {
  border-radius: $radius-lg;
  border: 1px solid rgba($ink-500, 0.18);
  background: $ink-900;
  overflow: hidden;
}

.card__main {
  display: flex;
  align-items: center;
  gap: $space-4;
  padding: $space-4;
  flex-wrap: wrap;
}

.card__id { flex: 1 1 220px; display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.card__nums { flex: 0 0 auto; display: flex; flex-direction: column; gap: 2px; text-align: right; }
.card__nums strong { color: $brand-orange-text; font-size: 1.1rem; font-variant-numeric: tabular-nums; }
.card__actions { flex: 0 0 auto; display: flex; align-items: center; gap: $space-3; flex-wrap: wrap; }

.muted {
  color: $ink-400;
  font-size: 0.8rem;
  overflow: hidden;
  text-overflow: ellipsis;
}

.card__detalle {
  border-top: 1px solid rgba($ink-500, 0.15);
  background: $ink-850;
  padding: $space-4;
  display: flex;
  flex-direction: column;
  gap: $space-3;
}

.items {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: $space-2;

  li { display: flex; flex-direction: column; gap: 1px; }
  a { color: $brand-orange-text; font-size: 0.85rem; word-break: break-all; }
}

.detalle { font-style: italic; }

.estados { display: flex; gap: $space-2; flex-wrap: wrap; }

.tag {
  padding: 3px $space-3;
  border-radius: $radius-pill;
  font-size: 0.72rem;
  font-weight: 700;

  &.is-nueva { background: rgba($brand-orange, 0.15); color: $brand-orange-text; }
  &.is-contactada { background: rgba($signal-blue, 0.15); color: $signal-blue-text; }
  &.is-convertida { background: rgba($signal-green, 0.15); color: $signal-green-text; }
  &.is-descartada { background: rgba($ink-500, 0.25); color: $ink-400; }
}

.link {
  background: none;
  border: none;
  padding: 0;
  color: $brand-orange-text;
  font: inherit;
  font-size: 0.82rem;
  cursor: pointer;
  &:hover { text-decoration: underline; }
}

.btn {
  display: inline-flex;
  align-items: center;
  gap: $space-2;
  min-height: 40px;
  padding: 0 $space-4;
  border-radius: $radius-md;
  border: 1px solid transparent;
  font: inherit;
  font-weight: 600;
  font-size: 0.85rem;
  cursor: pointer;
  text-decoration: none;

  &:disabled { opacity: 0.5; cursor: not-allowed; }
  &.sm { min-height: 34px; font-size: 0.8rem; }
  &.ghost { background: rgba($ink-700, 0.8); border-color: rgba($ink-500, 0.25); color: $ink-200; }
  &.wa { background: rgba(37, 211, 102, 0.14); border-color: rgba(37, 211, 102, 0.4); color: $signal-green-text; }
}
</style>
