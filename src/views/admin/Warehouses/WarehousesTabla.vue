<script setup lang="ts">
/**
 * Tabla del listado de warehouses con las columnas de Tracking Premium
 * (número, shipper, destinatario, destino, fecha, piezas, volumen, peso,
 * estado, factura) y sus acciones por fila: facturar, editar, etiqueta, anular.
 */
import type { Warehouse } from '@/services/paquetes.api'
import { formatDate } from '@/utils/format'
import { ESTADO_UI } from './useWarehouses'
import { destinatarioDe, piezasDe, sePuedeAnular, sePuedeFacturar, shipperDe, volumenDe } from './warehouseFila'

defineProps<{
  paquetes: Warehouse[]
  seleccion: Set<string>
  todosMarcados: boolean
  cargando: boolean
  /** Sólo administración anula; la bodega ve el estado pero no el botón. */
  puedeAnular: boolean
  editarUrl: (p: Warehouse) => string
  facturarUrl: (p: Warehouse) => string
}>()
const emit = defineEmits<{
  toggle: [id: string]
  toggleTodos: []
  abrir: [p: Warehouse]
  imprimir: [p: Warehouse]
  anular: [p: Warehouse]
  reactivar: [p: Warehouse]
}>()

const num = (n: number) => n.toFixed(2)
</script>

<template>
  <div class="tabla-wrap" :class="{ cargando }">
    <table class="tabla">
      <thead>
        <tr>
          <th class="chk"><input type="checkbox" :checked="todosMarcados" aria-label="Marcar toda la página" @change="emit('toggleTodos')" /></th>
          <th>Número</th>
          <th>Shipper</th>
          <th>Destinatario</th>
          <th>Destino</th>
          <th>Fecha</th>
          <th class="num">Piezas</th>
          <th class="num">Volumen <small>ft³</small></th>
          <th class="num">Peso <small>lb</small></th>
          <th>Estado</th>
          <th>Factura</th>
          <th class="acc"><span class="sr-only">Acciones</span></th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="p in paquetes" :key="p._id" :class="{ marcada: seleccion.has(p._id), anulada: p.estado === 'anulado' }" :data-test="`wh-${p._id}`">
          <td class="chk"><input type="checkbox" :checked="seleccion.has(p._id)" :aria-label="`Marcar ${p.wr}`" @change="emit('toggle', p._id)" /></td>
          <td>
            <button type="button" class="wr" @click="emit('abrir', p)">{{ p.wr || p.sh || p.trackingOriginal }}</button>
            <small>{{ p.contenido || p.mg || 'Sin descripción' }}</small>
          </td>
          <td class="txt"><span>{{ shipperDe(p) || '—' }}</span></td>
          <td class="txt">
            <span>{{ destinatarioDe(p) || '—' }}</span>
            <small>{{ [p.masterClienteId?.codigoCasillero, p.agencia?.trim()].filter(Boolean).join(' · ') || '—' }}</small>
          </td>
          <td class="txt"><span>{{ p.ciudad?.trim() || '—' }}</span></td>
          <td class="nowrap">{{ formatDate(p.fechaIngreso || p.createdAt) }}</td>
          <td class="num">{{ piezasDe(p) }}</td>
          <td class="num">{{ volumenDe(p) === null ? '—' : num(volumenDe(p)!) }}</td>
          <td class="num">{{ num(Number(p.pesoLb) || 0) }}</td>
          <td>
            <span class="pill" :class="`pill--${ESTADO_UI[p.estado]?.tono ?? 'neutro'}`">{{ ESTADO_UI[p.estado]?.label ?? p.estado }}</span>
            <small v-if="p.anulacion?.motivo" :title="p.anulacion.motivo">{{ p.anulacion.motivo }}</small>
          </td>
          <td class="nowrap">{{ p.facturaId?.numeroFactura || '—' }}</td>
          <td class="acc">
            <RouterLink v-if="sePuedeFacturar(p)" :to="facturarUrl(p)" class="icono" :title="`Facturar ${p.wr}`" :aria-label="`Facturar ${p.wr}`" :data-test="`facturar-${p._id}`">
              <i class="fa-solid fa-file-invoice-dollar" aria-hidden="true" />
            </RouterLink>
            <RouterLink v-if="p.estado !== 'anulado'" :to="editarUrl(p)" class="icono" :title="`Editar ${p.wr}`" :aria-label="`Editar ${p.wr}`" :data-test="`editar-${p._id}`">
              <i class="fa-solid fa-pen" aria-hidden="true" />
            </RouterLink>
            <button type="button" class="icono" :title="`Imprimir etiqueta de ${p.wr}`" :aria-label="`Imprimir etiqueta de ${p.wr}`" @click="emit('imprimir', p)">
              <i class="fa-solid fa-print" aria-hidden="true" />
            </button>
            <template v-if="puedeAnular">
              <button v-if="sePuedeAnular(p)" type="button" class="icono peligro" :title="`Anular ${p.wr}`" :aria-label="`Anular ${p.wr}`" :data-test="`anular-${p._id}`" @click="emit('anular', p)">
                <i class="fa-solid fa-ban" aria-hidden="true" />
              </button>
              <button v-else-if="p.estado === 'anulado'" type="button" class="icono" :title="`Reactivar ${p.wr}`" :aria-label="`Reactivar ${p.wr}`" :data-test="`reactivar-${p._id}`" @click="emit('reactivar', p)">
                <i class="fa-solid fa-rotate-left" aria-hidden="true" />
              </button>
            </template>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<style scoped lang="scss">
@use '@/styles/tokens/colors' as *;
@use '@/styles/tokens/space' as *;
@use '@/styles/tokens/motion' as *;

.tabla-wrap { position: relative; width: 100%; max-width: 100%; overflow-x: auto; transition: opacity $dur-fast ease; &.cargando { opacity: 0.55; } }
.tabla {
  width: 100%; border-collapse: collapse; font-size: 0.86rem;
  th { text-align: left; color: $ink-400; font-weight: 600; font-size: 0.74rem; text-transform: uppercase; letter-spacing: 0.05em; padding: $space-2 $space-3; border-bottom: 1px solid rgba($ink-500, 0.25); white-space: nowrap;
    small { text-transform: none; letter-spacing: 0; font-weight: 500; } }
  td { padding: $space-3; border-bottom: 1px solid rgba($ink-500, 0.12); color: $ink-200; vertical-align: top;
    small { display: block; color: $ink-400; font-size: 0.76rem; max-width: 170px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } }
  tr.marcada td { background: rgba($brand-orange, 0.06); }
  tr.anulada td { color: $ink-400; .wr { text-decoration: line-through; color: $ink-400; } }
  .chk { width: 36px; input { width: 18px; height: 18px; accent-color: $brand-orange; } }
  .num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
  .nowrap { white-space: nowrap; }
  .txt { min-width: 140px; max-width: 200px; span { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } }
  // Las acciones quedan siempre a la vista aunque la tabla se desplace (como en TP).
  .acc { position: sticky; right: 0; z-index: 1; text-align: right; white-space: nowrap; background: $ink-900;
    box-shadow: -10px 0 12px -10px rgba(0, 0, 0, 0.35); }
  // En el teléfono la columna fija taparía el número: ahí se desplaza con la tabla.
  @media (max-width: 760px) { .acc { position: static; box-shadow: none; background: transparent; } }
  tr.marcada td.acc { background: color-mix(in srgb, $brand-orange 6%, $ink-900); }
}
.wr { background: none; border: none; padding: 0; min-height: 24px; font: inherit; font-weight: 700; color: $fg-dark; cursor: pointer; font-variant-numeric: tabular-nums; &:hover { color: $brand-orange-text; text-decoration: underline; } }
.icono { display: inline-flex; align-items: center; justify-content: center; width: 44px; height: 44px; margin-left: $space-1; border-radius: $radius-sm; border: 1px solid rgba($ink-500, 0.25); background: transparent; color: $ink-300; cursor: pointer;
  &:hover, &:focus-visible { color: $brand-orange-text; border-color: rgba($brand-orange, 0.4); }
  &.peligro:hover, &.peligro:focus-visible { color: $signal-red-text; border-color: $signal-red; } }

.pill { display: inline-block; padding: 2px 10px; border-radius: $radius-pill; font-size: 0.74rem; font-weight: 700; white-space: nowrap;
  &--ok { background: rgba($signal-green, 0.14); color: $signal-green-text; }
  &--proceso { background: rgba($signal-amber, 0.16); color: $signal-amber-text; }
  &--info { background: rgba($brand-orange, 0.14); color: $brand-orange-text; }
  &--neutro { background: rgba($ink-500, 0.25); color: $ink-300; }
  &--anulado { background: rgba($signal-red, 0.12); color: $signal-red-text; } }
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
@media (prefers-reduced-motion: reduce) { .tabla-wrap { transition: none; } }
</style>
