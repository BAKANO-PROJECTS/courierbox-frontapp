<script setup lang="ts">
/**
 * Warehouses: todas las cajas que entraron, como en Multitrack. Cada fila es un
 * WR; se busca por WR, tracking, master o cliente, se filtra por estado,
 * agencia y fechas, y se imprimen las etiquetas 4×6 de una o de muchas.
 */
import { computed, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import AppButton from '@/components/ui/AppButton.vue'
import AppSelect from '@/components/ui/AppSelect.vue'
import AppDatePicker from '@/components/ui/AppDatePicker.vue'
import AppSkeleton from '@/components/ui/AppSkeleton.vue'
import type { Warehouse } from '@/services/paquetes.api'
import { useAuthStore } from '@/stores/auth.store'
import WarehouseDetalleModal from './Warehouses/WarehouseDetalleModal.vue'
import { ESTADO_UI, useWarehouses } from './Warehouses/useWarehouses'
import WarehousesTabla from './Warehouses/WarehousesTabla.vue'
import AnularWarehouseModal from './Warehouses/AnularWarehouseModal.vue'
import { useAnularWarehouse } from './Warehouses/useAnularWarehouse'

const w = useWarehouses()
const route = useRoute()
const an = useAnularWarehouse(() => w.cargar())
const auth = useAuthStore()
const puedeAnular = computed(() => ['admin', 'gerencia', 'superadmin'].includes(auth.userRole ?? ''))

/** La bodega factura en su propio panel; el admin, en el suyo. */
const enBodega = computed(() => route.path.startsWith('/bodega'))
const base = computed(() => (enBodega.value ? '/bodega/warehouses' : '/admin/warehouses'))
const editarUrl = (p: Warehouse | null): string => (p ? `${base.value}/${p._id}/editar` : '')
const facturarUrl = (p: Warehouse | null): string => {
  if (!p) return ''
  const base = enBodega.value ? '/bodega/facturacion' : '/admin/facturacion'
  const q = p.masterClienteId?.codigoCasillero || ''
  return `${base}?q=${encodeURIComponent(q)}&sel=${encodeURIComponent(p.wr)}`
}

const estadoOpciones = [
  { value: '', label: 'Todos los estados' },
  ...Object.entries(ESTADO_UI).map(([value, e]) => ({ value, label: e.label })),
]
const facturadoOpciones = [
  { value: '', label: 'Con y sin factura' },
  { value: 'no', label: 'Pendientes de facturar' },
  { value: 'si', label: 'Ya facturadas' },
]
const agenciaOpciones = computed(() => [{ value: '', label: 'Todas las agencias' }, ...w.agencias.value.map((a) => ({ value: a, label: a }))])

const seleccionadas = computed(() => [...w.seleccion.value])

onMounted(() => {
  if (typeof route.query.q === 'string') w.filtros.q = route.query.q
  else w.cargar()
})
</script>

<template>
  <div class="wh">
    <header class="head">
      <div>
        <h1 class="shell-dup">Warehouses</h1>
        <p>Cada caja que entró con su WR. Busca, revisa su detalle e imprime las etiquetas de bodega (4×6).</p>
      </div>
      <AppButton :as="'router-link'" :to="`${base}/nuevo`" size="sm" data-test="nuevo-warehouse">
        <i class="fa-solid fa-plus" aria-hidden="true" /> Nuevo warehouse
      </AppButton>
      <div class="stats" aria-live="polite">
        <template v-if="w.cargando.value && !w.cargado.value">
          <div v-for="k in ['Cajas', 'Peso', 'Sin factura']" :key="k"><span>{{ k }}</span><AppSkeleton variant="title" width="3.5rem" /></div>
        </template>
        <template v-else>
          <div><span>Cajas</span><strong>{{ w.total.value }}</strong></div>
          <div><span>Peso</span><strong>{{ w.pesoTotalLb.value.toFixed(2) }} lb</strong></div>
          <div><span>Sin factura</span><strong>{{ w.sinFactura.value }}</strong></div>
        </template>
      </div>
    </header>

    <section class="panel filtros" aria-label="Filtros">
      <div class="search">
        <i class="fa-solid fa-magnifying-glass" aria-hidden="true" />
        <input v-model="w.filtros.q" type="search" placeholder="WR, tracking, master, cliente, casillero o descripción…" aria-label="Buscar warehouses" data-test="buscar-wh" />
        <span v-if="w.cargando.value" class="spin"><i class="fa-solid fa-circle-notch fa-spin" aria-hidden="true" /></span>
      </div>
      <div class="filtros__fila">
        <AppSelect v-model="w.filtros.estado" :options="estadoOpciones" />
        <AppSelect v-model="w.filtros.agencia" :options="agenciaOpciones" />
        <AppSelect v-model="w.filtros.facturado" :options="facturadoOpciones" />
        <AppDatePicker v-model="w.filtros.desde" placeholder="Desde" :max="w.filtros.hasta || undefined" />
        <AppDatePicker v-model="w.filtros.hasta" placeholder="Hasta" :min="w.filtros.desde || undefined" />
        <button v-if="w.hayFiltros.value" type="button" class="link" @click="w.limpiarFiltros">Quitar filtros</button>
      </div>
    </section>

    <Transition name="bar">
      <div v-if="w.seleccion.value.size" class="seleccion" data-test="barra-seleccion">
        <span><strong>{{ w.seleccion.value.size }}</strong> caja(s) marcadas</span>
        <button type="button" class="link" @click="w.limpiarSeleccion">Limpiar</button>
        <button type="button" class="btn primary" data-test="imprimir-seleccion" @click="w.imprimir(seleccionadas)">
          <i class="fa-solid fa-print" aria-hidden="true" /> Imprimir etiquetas
        </button>
      </div>
    </Transition>

    <section class="panel">
      <div v-if="w.cargando.value && !w.cargado.value" role="status" aria-busy="true" aria-label="Cargando warehouses"><AppSkeleton variant="table-row" :count="8" /></div>
      <p v-else-if="!w.paquetes.value.length" class="empty">
        <i class="fa-solid fa-boxes-stacked" aria-hidden="true" />
        {{ w.hayFiltros.value ? 'Ninguna caja con esos filtros.' : 'Todavía no hay cajas ingresadas.' }}
      </p>
      <WarehousesTabla
        v-else
        :paquetes="w.paquetes.value"
        :seleccion="w.seleccion.value"
        :todos-marcados="w.todosMarcados.value"
        :cargando="w.cargando.value"
        :puede-anular="puedeAnular"
        :editar-url="editarUrl"
        :facturar-url="facturarUrl"
        @toggle="w.toggle"
        @toggle-todos="w.toggleTodos"
        @abrir="(p) => (w.abierto.value = p)"
        @imprimir="(p) => w.imprimir([p._id])"
        @anular="(p) => (an.aAnular.value = p)"
        @reactivar="an.reactivar"
      />

      <nav v-if="w.paginas.value > 1" class="pager" aria-label="Páginas">
        <button type="button" class="btn ghost" :disabled="w.page.value <= 1 || w.cargando.value" @click="w.page.value--">Anterior</button>
        <span>Página {{ w.page.value }} de {{ w.paginas.value }}</span>
        <button type="button" class="btn ghost" :disabled="w.page.value >= w.paginas.value || w.cargando.value" @click="w.page.value++">Siguiente</button>
      </nav>
    </section>

    <WarehouseDetalleModal
      :paquete="w.abierto.value"
      :facturar-url="facturarUrl(w.abierto.value)"
      :editar-url="editarUrl(w.abierto.value)"
      @close="w.abierto.value = null"
      @imprimir="(p) => w.imprimir([p._id])"
    />
    <AnularWarehouseModal :paquete="an.aAnular.value" :anulando="an.anulando.value" @close="an.aAnular.value = null" @confirmar="an.confirmar" />
  </div>
</template>

<style scoped lang="scss">
@use '@/styles/tokens/colors' as *;
@use '@/styles/tokens/space' as *;
@use '@/styles/tokens/motion' as *;
@use '@/views/admin/Homologacion/homologacion-ui' as ui;
@include ui.buttons;

.wh { display: flex; flex-direction: column; gap: $space-5; min-width: 0; max-width: 100%; }

.head {
  display: flex; align-items: flex-start; justify-content: space-between; gap: $space-4; flex-wrap: wrap;
  h1 { margin: 0 0 $space-1; font-size: 1.5rem; }
  p { margin: 0; color: $ink-400; font-size: 0.9rem; max-width: 60ch; }
  > div:first-child { flex: 1 1 20rem; }
}
.stats {
  display: flex; gap: $space-3; flex-wrap: wrap;
  > div { display: flex; flex-direction: column; padding: $space-2 $space-4; border-radius: $radius-md; background: $ink-900; border: 1px solid rgba($ink-500, 0.15); min-width: 96px; }
  span { color: $ink-400; font-size: 0.72rem; text-transform: uppercase; letter-spacing: 0.06em; }
  strong { font-size: 1.1rem; font-variant-numeric: tabular-nums; color: $fg-dark; }
}

.panel { display: flex; flex-direction: column; gap: $space-4; padding: $space-5; background: $ink-900; border: 1px solid rgba($ink-500, 0.15); border-radius: $radius-lg; min-width: 0;
  @media (max-width: 640px) { padding: $space-4; } }

.search {
  display: flex; align-items: center; gap: $space-3; padding: 0 $space-4; border-radius: $radius-md; border: 1px solid rgba($ink-500, 0.25); background: $ink-850;
  > i { color: $ink-400; }
  input { flex: 1; min-width: 0; min-height: 48px; border: none; background: transparent; color: $fg-dark; font: inherit; outline: none; }
  &:focus-within { border-color: rgba($brand-orange, 0.5); }
}
.spin { color: $brand-orange-text; }

.filtros__fila { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 190px), 1fr)); gap: $space-3; align-items: center; }

.seleccion {
  position: sticky; top: $space-3; z-index: 3;
  display: flex; align-items: center; gap: $space-4; flex-wrap: wrap;
  padding: $space-3 $space-4; border-radius: $radius-lg; border: 1px solid $brand-orange; background: rgba($brand-orange, 0.1);
  > span { flex: 1; color: $fg-dark; }
}

.pager { display: flex; align-items: center; justify-content: center; gap: $space-4; color: $ink-400; font-size: 0.85rem; }

.empty { display: flex; align-items: center; justify-content: center; gap: $space-3; padding: $space-8; margin: 0; color: $ink-400; font-size: 0.88rem; }
.link { background: none; border: none; padding: 0; color: $brand-orange-text; font: inherit; font-size: 0.85rem; cursor: pointer; &:hover { text-decoration: underline; } }
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }

.bar-enter-active, .bar-leave-active { transition: opacity $dur-fast ease, transform $dur-base $ease-out-expo; }
.bar-enter-from, .bar-leave-to { opacity: 0; transform: translateY(-6px); }
@media (prefers-reduced-motion: reduce) { .bar-enter-active, .bar-leave-active { transition: none; } }
</style>
