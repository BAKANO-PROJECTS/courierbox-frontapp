<script setup lang="ts">
/** Ventas del filtro (buscador, rango y estado de cobro); tocar una abre sus pagos. */
import { ref } from 'vue'
import AppSkeleton from '@/components/ui/AppSkeleton.vue'
import { useToastStore } from '@/stores/toast.store'
import { formatDate } from '@/utils/format'
import type { FiltroCobro, Venta, useVentasProductos } from './useVentasProductos'

const props = defineProps<{ vp: ReturnType<typeof useVentasProductos> }>()
const emit = defineEmits<{ abrir: [venta: Venta]; filtrar: [] }>()
const toast = useToastStore()
const money = (v: unknown) => `$${(Number(v) || 0).toFixed(2)}`
/**
 * Sale dates are days, not instants: the API stores them at UTC midnight, so
 * rendering them in Ecuador's local zone would walk every one back a day —
 * the "pongo 28 y sale 27" that the shared formatter already handles.
 */
const fecha = (d: string) => formatDate(d)

const FILTROS: { value: FiltroCobro; label: string }[] = [
  { value: 'todas', label: 'Todas' },
  { value: 'con_saldo', label: 'Con saldo' },
  { value: 'pagado', label: 'Pagadas' },
]
const ESTADOS: Record<string, string> = { pagado: 'Pagada', parcial: 'Abonada', pendiente: 'Pendiente' }

/** Si debe: la próxima cuota sin pagar. Si no: el último abono. */
function fechaPago(v: Venta): { texto: string; vence: boolean } {
  const proxima = v.saldo > 0 ? (v.cuotas || []).filter((c) => !c.pagada).map((c) => c.fecha).sort()[0] : undefined
  if (proxima) return { texto: fecha(proxima), vence: true }
  const ultimo = (v.abonos || []).map((a) => a.fecha).sort().at(-1)
  return { texto: ultimo ? fecha(ultimo) : '—', vence: false }
}

async function cambiarFiltro(valor: FiltroCobro) {
  try {
    await props.vp.setFiltroCobro(valor)
  } catch (e: any) {
    toast.showNotification(e.message || 'Error al filtrar', 'error')
  }
}

const descargando = ref(false)
async function descargarVentas() {
  descargando.value = true
  try {
    await props.vp.descargarVentas()
  } catch (e: any) {
    toast.showNotification(e.message || 'No se pudo descargar el reporte', 'error')
  } finally {
    descargando.value = false
  }
}

// El buscador espera a que se deje de escribir para no pedir una vez por tecla.
let buscarTimer: number | undefined
function buscar() {
  window.clearTimeout(buscarTimer)
  buscarTimer = window.setTimeout(() => emit('filtrar'), 350)
}
</script>

<template>
  <section class="panel">
    <div class="panel-head">
      <div>
        <h3>Ventas recientes</h3>
        <p>Hasta 200 ventas del filtro; los totales de arriba y el Excel incluyen todas. Toca una para registrar o corregir sus pagos.</p>
      </div>
      <div class="rango" role="group" aria-label="Rango de fechas del reporte">
        <label class="buscar">
          <span>Buscar</span>
          <input v-model="vp.busqueda" type="search" class="field-input" placeholder="Cliente, item o asesor" @input="buscar" />
        </label>
        <label>
          <span>Desde</span>
          <input v-model="vp.desde" type="date" class="field-input" @change="emit('filtrar')" />
        </label>
        <label>
          <span>Hasta</span>
          <input v-model="vp.hasta" type="date" class="field-input" @change="emit('filtrar')" />
        </label>
        <button type="button" class="btn-descargar" :disabled="descargando" @click="descargarVentas">
          <i class="fa-solid fa-file-excel" /> {{ descargando ? 'Descargando…' : 'Descargar Excel' }}
        </button>
      </div>
      <div class="filtros" role="group" aria-label="Filtrar ventas por cobro">
        <button
          v-for="f in FILTROS"
          :key="f.value"
          type="button"
          :class="{ on: vp.filtroCobro === f.value }"
          :aria-pressed="vp.filtroCobro === f.value"
          @click="cambiarFiltro(f.value)"
        >
          {{ f.label }}
        </button>
      </div>
    </div>

    <div v-if="vp.loading && !vp.ventas.length" aria-busy="true">
      <AppSkeleton variant="table-row" :count="6" />
    </div>

    <div v-else-if="!vp.ventas.length" class="empty-state">
      <i class="fa-solid fa-receipt" />
      <strong>Aún no hay ventas registradas</strong>
      <p>La primera venta que guardes aparecerá aquí.</p>
    </div>

    <div v-else class="table-scroll">
      <table class="ventas-table">
        <thead>
          <tr>
            <th scope="col">Cliente</th>
            <th scope="col">Item</th>
            <th scope="col" class="num">Valor</th>
            <th scope="col" class="num">Abono</th>
            <th scope="col" class="num">Pendiente</th>
            <th scope="col">Fecha de pago</th>
            <th scope="col">Status</th>
            <th scope="col">Asesor</th>
            <th scope="col" class="num">Comisión</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="v in vp.ventas"
            :key="v._id"
            class="clickable"
            tabindex="0"
            :aria-label="`Pagos de la venta a ${v.clienteNombre || 'sin cliente'}`"
            @click="emit('abrir', v)"
            @keydown.enter.prevent="emit('abrir', v)"
            @keydown.space.prevent="emit('abrir', v)"
          >
            <td><strong>{{ v.clienteNombre || 'Sin cliente' }}</strong></td>
            <td>
              {{ v.productoNombre }}<span v-if="v.cantidad > 1 && (v.items?.length ?? 0) <= 1" class="cant"> × {{ v.cantidad }}</span>
              <small>{{ fecha(v.fecha) }}</small>
            </td>
            <td class="num money">{{ money(v.total) }}</td>
            <td class="num">{{ money(v.valorPagado) }}</td>
            <td class="num" :class="{ debe: v.saldo > 0 }">{{ money(v.saldo) }}</td>
            <td class="fecha-pago">
              {{ fechaPago(v).texto }}
              <small v-if="fechaPago(v).vence">próxima cuota</small>
            </td>
            <td>
              <span class="tag" :class="v.estadoPago === 'pagado' ? 'pagada' : 'debe'">{{ ESTADOS[v.estadoPago] || v.estadoPago }}</span>
            </td>
            <td>{{ v.vendedorNombre }}</td>
            <td class="num">{{ money((Number(v.comisionUnitaria) || 0) * (Number(v.cantidad) || 0)) }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>

<style scoped lang="scss">
@use '@/styles/tokens/colors' as *;
@use '@/styles/tokens/space' as *;
@use './ventas-ui' as *;

@include panel;
@include lists;
@include tables;

// La cabecera del panel lleva filtros y acciones: que bajen de línea antes que apretarse.
.panel-head { flex-wrap: wrap; }

.buscar { min-width: 220px; }

.ventas-table {
  tbody tr { cursor: pointer; transition: background 0.14s ease; }
  tbody tr:hover,
  tbody tr:focus-visible { background: rgba($ink-500, 0.08); outline: none; }

  small { display: block; margin-top: 2px; color: $ink-400; font-size: 0.75rem; }
  .cant { color: $ink-400; }
  .num.debe { color: $signal-red-text; font-weight: 600; }
  .fecha-pago { white-space: nowrap; }
}

.rango {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: $space-3;
  width: 100%;

  label {
    display: grid;
    gap: 4px;
    font-size: 0.7rem;
    font-weight: 600;
    letter-spacing: 0.05em;
    text-transform: uppercase;
    color: $ink-400;
  }

  input {
    min-height: 40px;
    padding: 0 $space-3;
    border-radius: 10px;
    border: 1px solid rgba($ink-500, 0.2);
    background: rgba($ink-1000, 0.45);
    color: inherit;
    font-size: max(1rem, 16px);
  }
}

.btn-descargar {
  min-height: 40px;
  padding: 0 $space-4;
  border-radius: 10px;
  border: 1px solid rgba($signal-green, 0.4);
  background: rgba($signal-green, 0.12);
  color: $signal-green-text;
  font-weight: 600;
  cursor: pointer;

  &:disabled { opacity: 0.6; cursor: progress; }
}

.filtros {
  display: flex;
  gap: 4px;
  padding: 3px;
  background: rgba($ink-1000, 0.45);
  border: 1px solid rgba($ink-500, 0.14);
  border-radius: 999px;

  button {
    border: 0;
    background: transparent;
    color: $ink-400;
    font-size: 0.78rem;
    font-weight: 600;
    padding: 0.35rem 0.85rem;
    border-radius: 999px;
    cursor: pointer;

    &.on { background: rgba($brand-orange, 0.16); color: $brand-orange-text; }
  }
}
</style>
