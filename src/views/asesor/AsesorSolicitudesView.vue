<script setup lang="ts">
/**
 * Queue of self-service purchase requests submitted from the public site.
 * An advisor triages them here and converts the good ones into a real gestión.
 */
import { computed, onMounted, ref } from 'vue'
import AppSkeleton from '@/components/ui/AppSkeleton.vue'
import { solicitudesApi, type Solicitud } from '@/services/solicitudes.api'
import { useToastStore } from '@/stores/toast.store'
import AppConfirmModal from '@/components/ui/AppConfirmModal.vue'
import SolicitudCard from './Solicitudes/SolicitudCard.vue'
import { estadoLabels, money } from './Solicitudes/solicitud.utils'

const toast = useToastStore()

const solicitudes = ref<Solicitud[]>([])
const loading = ref(true)
const filtro = ref<'' | Solicitud['estado']>('nueva')
const actualizando = ref<string | null>(null)
const expandida = ref<string | null>(null)

const filtros: Array<{ value: '' | Solicitud['estado']; label: string }> = [
  { value: 'nueva', label: 'Nuevas' },
  { value: 'contactada', label: 'Contactadas' },
  { value: 'convertida', label: 'Convertidas' },
  { value: 'descartada', label: 'Descartadas' },
  { value: '', label: 'Todas' },
]

const totalEstimado = computed(() =>
  solicitudes.value.reduce((sum, s) => sum + (Number(s.totalEstimado) || 0), 0),
)

async function cargar() {
  loading.value = true
  try {
    solicitudes.value = await solicitudesApi.listar(filtro.value || undefined)
  } catch (e: any) {
    toast.showNotification(e.message || 'No se pudieron cargar las solicitudes', 'error')
  } finally {
    loading.value = false
  }
}

async function seleccionar(value: '' | Solicitud['estado']) {
  if (value === filtro.value) return
  filtro.value = value
  await cargar()
}

async function cambiar(s: Solicitud, estado: Solicitud['estado']) {
  actualizando.value = s._id
  try {
    const actualizada = await solicitudesApi.cambiarEstado(s._id, estado)
    const i = solicitudes.value.findIndex((x) => x._id === s._id)
    // Drop it from the list when it no longer matches the active filter.
    if (filtro.value && actualizada.estado !== filtro.value) {
      if (i >= 0) solicitudes.value.splice(i, 1)
    } else if (i >= 0) {
      solicitudes.value.splice(i, 1, actualizada)
    }
    toast.showNotification(`Solicitud marcada como ${estadoLabels[estado].toLowerCase()}.`, 'success')
  } catch (e: any) {
    toast.showNotification(e.data?.error || e.message || 'No se pudo actualizar', 'error')
  } finally {
    actualizando.value = null
  }
}

/** Descartar saca la solicitud de la cola: se confirma antes. */
const porDescartar = ref<Solicitud | null>(null)

function pedirCambio(s: Solicitud, estado: Solicitud['estado']) {
  if (estado === 'descartada') porDescartar.value = s
  else cambiar(s, estado)
}

async function confirmarDescarte() {
  if (!porDescartar.value) return
  await cambiar(porDescartar.value, 'descartada')
  porDescartar.value = null
}

onMounted(cargar)
</script>

<template>
  <div class="sol">
    <header class="head">
      <div>
        <h1>Solicitudes de compra</h1>
        <p>Pedidos que los clientes enviaron desde la web. Contáctalos y conviértelos en gestión.</p>
      </div>
      <button type="button" class="btn ghost" :disabled="loading" @click="cargar">
        <i class="fa-solid fa-rotate" :class="{ 'fa-spin': loading }" aria-hidden="true" /> Actualizar
      </button>
    </header>

    <div class="toolbar">
      <div class="filtros">
        <button
          v-for="f in filtros"
          :key="f.value || 'todas'"
          type="button"
          :class="{ active: filtro === f.value }"
          :disabled="loading"
          @click="seleccionar(f.value)"
        >
          {{ f.label }}
        </button>
      </div>
      <span class="total">{{ solicitudes.length }} solicitud(es) · {{ money(totalEstimado) }} estimado</span>
    </div>

    <div v-if="loading" aria-busy="true">
      <AppSkeleton variant="card" height="96px" :count="4" gap="0.75rem" />
    </div>

    <p v-else-if="!solicitudes.length" class="empty">
      <i class="fa-solid fa-inbox" aria-hidden="true" />
      No hay solicitudes en este estado.
    </p>

    <ul v-else class="lista">
      <SolicitudCard
        v-for="s in solicitudes"
        :key="s._id"
        :s="s"
        :abierta="expandida === s._id"
        :actualizando="actualizando === s._id"
        @toggle="expandida = expandida === s._id ? null : s._id"
        @cambiar="(e) => pedirCambio(s, e)"
      />
    </ul>

    <AppConfirmModal
      :open="!!porDescartar"
      title="Descartar solicitud"
      :message="`La solicitud de ${porDescartar?.clienteNombre ?? ''} saldrá de la cola de nuevas. Úsalo solo si no se va a comprar.`"
      confirm-label="Descartar"
      loading-label="Descartando…"
      :confirm-loading="!!porDescartar && actualizando === porDescartar._id"
      @cancel="porDescartar = null"
      @confirm="confirmarDescarte"
    />
  </div>
</template>

<style scoped lang="scss">
@use '@/styles/tokens/colors' as *;
@use '@/styles/tokens/space' as *;

.sol { display: flex; flex-direction: column; gap: $space-5; }

.head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: $space-4;
  flex-wrap: wrap;

  h1 { margin: 0 0 $space-1; font-size: 1.5rem; }
  p { margin: 0; color: $ink-400; font-size: 0.9rem; }
}

.toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: $space-4;
  flex-wrap: wrap;
}

.filtros {
  display: flex;
  gap: $space-2;
  flex-wrap: wrap;

  button {
    min-height: 34px;
    padding: 0 $space-4;
    border-radius: $radius-pill;
    border: 1px solid rgba($ink-500, 0.25);
    background: transparent;
    color: $ink-300;
    font: inherit;
    font-size: 0.82rem;
    cursor: pointer;

    &.active { border-color: $brand-orange; background: rgba($brand-orange, 0.12); color: $brand-orange; }
    &:disabled { opacity: 0.5; cursor: not-allowed; }
  }
}

.total { color: $ink-400; font-size: 0.85rem; }

.lista { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: $space-2; }

.empty {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: $space-3;
  padding: $space-10;
  margin: 0;
  color: $ink-500;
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
  &.ghost { background: rgba($ink-700, 0.8); border-color: rgba($ink-500, 0.25); color: $ink-200; }
}
</style>
