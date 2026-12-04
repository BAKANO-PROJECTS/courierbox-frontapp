<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from 'vue'
import { useToastStore } from '@/stores/toast.store'
import { useVentasProductos, rangoDeMes, type FiltroCobro, type Venta } from './useVentasProductos'
import { MONTH_NAMES } from '@/components/admin/DateFilter/date-range'
import InventarioPanel from './InventarioPanel.vue'
import VentaForm from './VentaForm.vue'
import PagosVentaModal from './PagosVentaModal.vue'
import { formatDate } from '@/utils/format'

const toast = useToastStore()
const vp = useVentasProductos()
const tab = ref<'vender' | 'inventario'>('vender')

/** Desde el selector de producto: salta a Inventario con el nombre ya escrito. */
async function irACrearProducto(nombre: string) {
  tab.value = 'inventario'
  if (nombre) vp.productoForm.nombre = nombre
  await nextTick()
  const input = document.getElementById('producto-nombre') as HTMLInputElement | null
  input?.focus()
  input?.scrollIntoView({ block: 'center', behavior: 'smooth' })
}
const money = (v: unknown) => `$${(Number(v) || 0).toFixed(2)}`
/**
 * Sale dates are days, not instants: the API stores them at UTC midnight, so
 * rendering them in Ecuador's local zone would walk every one back a day —
 * the "pongo 28 y sale 27" that the shared formatter already handles.
 */
const fecha = (d: string) => formatDate(d)

const vencidas = computed(() => vp.recordatorios.filter((r: any) => r.vencida).length)

const FILTROS: { value: FiltroCobro; label: string }[] = [
  { value: 'todas', label: 'Todas' },
  { value: 'con_saldo', label: 'Con saldo' },
  { value: 'pagado', label: 'Pagadas' },
]

const ventaSel = ref<Venta | null>(null)
const guardandoPago = ref(false)
const showPagos = computed(() => !!ventaSel.value)

function abrirPagos(venta: Venta) {
  ventaSel.value = venta
}

/** Keeps the open modal on the freshly returned sale, so the history updates. */
function refrescarSeleccion(actualizada: Venta | undefined) {
  ventaSel.value = actualizada
    ? (vp.ventas.find((v: Venta) => v._id === actualizada._id) ?? actualizada)
    : null
}

async function registrarAbono(payload: any) {
  if (!ventaSel.value) return
  guardandoPago.value = true
  try {
    const actualizada = await vp.registrarAbono(ventaSel.value._id, payload)
    refrescarSeleccion(actualizada)
    toast.showNotification('Abono registrado', 'success')
  } catch (e: any) {
    toast.showNotification(e.message || 'No se pudo registrar el abono', 'error')
  } finally {
    guardandoPago.value = false
  }
}

async function eliminarAbono(abonoId: string) {
  if (!ventaSel.value) return
  guardandoPago.value = true
  try {
    const actualizada = await vp.eliminarAbono(ventaSel.value._id, abonoId)
    refrescarSeleccion(actualizada)
    toast.showNotification('Abono eliminado y reversado en el ledger', 'success')
  } catch (e: any) {
    toast.showNotification(e.message || 'No se pudo eliminar el abono', 'error')
  } finally {
    guardandoPago.value = false
  }
}

async function cambiarRango() {
  if (vp.desde && vp.hasta && vp.desde > vp.hasta) return toast.showNotification('La fecha "desde" va antes que "hasta"', 'error')
  try {
    await vp.recargarVentas()
  } catch (e: any) {
    toast.showNotification(e.message || 'Error al filtrar', 'error')
  }
}

const descargando = ref(false)
async function descargarVentas() {
  descargando.value = true
  try {
    await vp.descargarVentas()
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
  buscarTimer = window.setTimeout(cambiarRango, 350)
}

/** Los últimos 12 meses para el selector, del más reciente al más viejo. */
const MESES = Array.from({ length: 12 }, (_, i) => {
  const d = new Date()
  d.setDate(1)
  d.setMonth(d.getMonth() - i)
  return { value: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`, label: `${MONTH_NAMES[d.getMonth()]} ${d.getFullYear()}` }
})

/** El mes sale de desde/hasta: si cubren un mes justo se ve ese mes, si no "Todo" o "Rango propio". */
const mes = computed({
  get() {
    if (!vp.desde && !vp.hasta) return ''
    const m = vp.desde.slice(0, 7)
    const r = rangoDeMes(m)
    return r.desde === vp.desde && r.hasta === vp.hasta ? m : 'otro'
  },
  set(valor: string) {
    if (valor === 'otro') return
    const r = valor ? rangoDeMes(valor) : { desde: '', hasta: '' }
    vp.desde = r.desde
    vp.hasta = r.hasta
    cambiarRango()
  },
})

const totalProductos = computed(() =>
  vp.porProducto.reduce(
    (a, p) => ({ unidades: a.unidades + p.unidades, vendido: a.vendido + p.vendido, costo: a.costo + p.costo, comision: a.comision + p.comision, margen: a.margen + p.margen }),
    { unidades: 0, vendido: 0, costo: 0, comision: 0, margen: 0 },
  ),
)
const pct = (margen: number, vendido: number) => (vendido ? `${Math.round((margen / vendido) * 1000) / 10}%` : '—')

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
    await vp.setFiltroCobro(valor)
  } catch (e: any) {
    toast.showNotification(e.message || 'Error al filtrar', 'error')
  }
}

onMounted(async () => {
  try {
    await vp.loadAll()
  } catch (e: any) {
    toast.showNotification(e.message || 'Error al cargar', 'error')
  }
})
</script>

<template>
  <div class="page-shell">
    <header class="page-header">
      <div>
        <h2 class="page-title">Ventas de productos</h2>
        <p class="page-subtitle">Inventario propio, ventas, crédito y recordatorios de cobro</p>
      </div>

      <label class="mes">
        <span>Mes</span>
        <select v-model="mes" class="field-input">
          <option value="">Todo</option>
          <option v-for="m in MESES" :key="m.value" :value="m.value">{{ m.label }}</option>
          <option v-if="mes === 'otro'" value="otro" disabled>Rango propio</option>
        </select>
      </label>

      <div class="header-stats">
        <div class="stat">
          <span>Vendido</span>
          <strong>{{ money(vp.resumen.vendido ?? vp.resumen.total) }}</strong>
          <em>{{ vp.resumen.ventas }} venta(s)</em>
        </div>
        <div class="stat" :class="{ alerta: vp.resumen.pendiente > 0 }">
          <span>Pendiente de cobro</span>
          <strong>{{ money(vp.resumen.pendiente) }}</strong>
          <em v-if="vp.resumen.conSaldo">{{ vp.resumen.conSaldo }} venta(s) con saldo</em>
        </div>
        <div class="stat">
          <span>Cobrado</span>
          <strong>{{ money(vp.resumen.cobrado) }}</strong>
          <em>de {{ money(vp.resumen.total) }}</em>
        </div>
        <div class="stat">
          <span>Margen empresa</span>
          <strong :class="{ negativo: vp.resumen.margen < 0 }">{{ money(vp.resumen.margen) }}</strong>
          <em>costo {{ money(vp.resumen.costo) }} · comisión {{ money(vp.resumen.comision) }}</em>
        </div>
        <div v-if="vp.recordatorios.length" class="stat" :class="{ alerta: vencidas > 0 }">
          <span>Cuotas vencidas</span>
          <strong>{{ vencidas }}</strong>
        </div>
      </div>
    </header>

    <nav class="tabs" role="tablist">
      <button role="tab" :aria-selected="tab === 'vender'" :class="{ on: tab === 'vender' }" @click="tab = 'vender'">
        <i class="fa-solid fa-cart-shopping" /> Vender
      </button>
      <button role="tab" :aria-selected="tab === 'inventario'" :class="{ on: tab === 'inventario' }" @click="tab = 'inventario'">
        <i class="fa-solid fa-boxes-stacked" /> Inventario
        <em v-if="vp.inventario.length">{{ vp.inventario.length }}</em>
      </button>
    </nav>

    <template v-if="tab === 'vender'">
      <VentaForm :vp="vp" @crear-producto="irACrearProducto" />

      <section v-if="vp.recordatorios.length" class="panel">
        <div class="panel-head">
          <div>
            <h3>Recordatorios de cobro</h3>
            <p>Cuotas de crédito con fecha dentro de los próximos 30 días.</p>
          </div>
        </div>

        <div class="data-list">
          <article v-for="r in vp.recordatorios" :key="`${r.ventaId}-${r.cuotaIndex}`" class="data-row" :class="{ vencida: r.vencida }">
            <div class="row-main">
              <strong>{{ r.clienteNombre }}</strong>
              <p>{{ r.productoNombre }}</p>
            </div>
            <div class="row-side">
              <span class="tag" :class="r.vencida ? 'vencida' : ''">{{ fecha(r.fecha) }}{{ r.vencida ? ' · vencida' : '' }}</span>
              <strong class="money">{{ money(r.monto) }}</strong>
            </div>
          </article>
        </div>
      </section>

      <section v-if="vp.porProducto.length" class="panel">
        <div class="panel-head">
          <div>
            <h3>Margen por producto</h3>
            <p>Del mes o rango elegido. Margen = vendido − costo − comisión (sin envío).</p>
          </div>
        </div>

        <div class="table-scroll">
          <table class="ventas-table resumen-table">
            <thead>
              <tr>
                <th scope="col">Producto</th>
                <th scope="col" class="num">Unidades</th>
                <th scope="col" class="num">Vendido</th>
                <th scope="col" class="num">Costo</th>
                <th scope="col" class="num">Comisión</th>
                <th scope="col" class="num">Margen</th>
                <th scope="col" class="num">%</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="p in vp.porProducto" :key="p.producto">
                <td><strong>{{ p.producto }}</strong></td>
                <td class="num">{{ p.unidades }}</td>
                <td class="num">{{ money(p.vendido) }}</td>
                <td class="num">{{ money(p.costo) }}</td>
                <td class="num">{{ money(p.comision) }}</td>
                <td class="num" :class="{ negativo: p.margen < 0 }"><strong>{{ money(p.margen) }}</strong></td>
                <td class="num">{{ pct(p.margen, p.vendido) }}</td>
              </tr>
            </tbody>
            <tfoot>
              <tr>
                <th scope="row">Total</th>
                <td class="num">{{ totalProductos.unidades }}</td>
                <td class="num">{{ money(totalProductos.vendido) }}</td>
                <td class="num">{{ money(totalProductos.costo) }}</td>
                <td class="num">{{ money(totalProductos.comision) }}</td>
                <td class="num" :class="{ negativo: totalProductos.margen < 0 }"><strong>{{ money(totalProductos.margen) }}</strong></td>
                <td class="num">{{ pct(totalProductos.margen, totalProductos.vendido) }}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>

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
              <input v-model="vp.desde" type="date" class="field-input" @change="cambiarRango" />
            </label>
            <label>
              <span>Hasta</span>
              <input v-model="vp.hasta" type="date" class="field-input" @change="cambiarRango" />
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

        <div v-if="!vp.loading && !vp.ventas.length" class="empty-state">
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
                @click="abrirPagos(v)"
                @keydown.enter.prevent="abrirPagos(v)"
                @keydown.space.prevent="abrirPagos(v)"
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

    <InventarioPanel v-else :vp="vp" />

    <PagosVentaModal
      :show="showPagos"
      :venta="ventaSel"
      :saving="guardandoPago"
      @close="ventaSel = null"
      @registrar="registrarAbono"
      @eliminar="eliminarAbono"
    />
  </div>
</template>

<style scoped lang="scss">
@use '@/styles/tokens/colors' as *;
@use '@/styles/tokens/space' as *;
@use './ventas-ui' as *;

@include panel;
@include lists;

// La cabecera del panel lleva filtros y acciones: que bajen de línea antes que apretarse.
.panel-head { flex-wrap: wrap; }

.buscar { min-width: 220px; }

.table-scroll {
  overflow-x: auto;
  border: 1px solid rgba($ink-500, 0.12);
  border-radius: 14px;
}
.ventas-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.86rem;
  min-width: 980px;

  th {
    text-align: left;
    padding: $space-3 $space-4;
    background: rgba($ink-1000, 0.6);
    color: $ink-400;
    font-size: 0.7rem;
    font-weight: 700;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    white-space: nowrap;
  }

  td {
    padding: $space-3 $space-4;
    border-top: 1px solid rgba($ink-500, 0.08);
    vertical-align: middle;
  }

  tbody tr { cursor: pointer; transition: background 0.14s ease; }
  tbody tr:hover,
  tbody tr:focus-visible { background: rgba($ink-500, 0.08); outline: none; }

  small { display: block; margin-top: 2px; color: $ink-400; font-size: 0.75rem; }
  .cant { color: $ink-400; }
  .num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
  .num.debe { color: #ff8a8f; font-weight: 600; }
  .fecha-pago { white-space: nowrap; }
}

.resumen-table {
  min-width: 640px;

  tbody tr { cursor: default; }
  tfoot th, tfoot td {
    padding: $space-3 $space-4;
    border-top: 1px solid rgba($ink-500, 0.2);
    text-align: left;
    font-weight: 700;
  }
  tfoot .num { text-align: right; }
}

.mes {
  display: grid;
  gap: 4px;
  font-size: 0.7rem;
  font-weight: 600;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  color: $ink-400;

  select {
    min-height: 40px;
    padding: 0 $space-3;
    border-radius: 10px;
    border: 1px solid rgba($ink-500, 0.2);
    background: rgba($ink-1000, 0.45);
    color: inherit;
    font-size: max(1rem, 16px);
    color-scheme: dark;
  }
}

.page-shell { display: flex; flex-direction: column; gap: $space-5; }

.page-header {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: $space-5;
  flex-wrap: wrap;
}
.header-stats { display: flex; flex-wrap: wrap; gap: $space-3; }
.stat {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: $space-2 $space-4;
  border: 1px solid rgba($ink-500, 0.16);
  border-radius: 12px;
  background: rgba($ink-1000, 0.35);

  span { font-size: 0.68rem; letter-spacing: 0.06em; text-transform: uppercase; color: $ink-400; }
  strong { font-size: 1.15rem; color: $brand-orange; font-variant-numeric: tabular-nums; }
  em { font-size: 0.7rem; font-style: normal; color: $ink-400; }

  &.alerta {
    border-color: rgba($signal-red, 0.35);
    strong { color: #ff8a8f; }
  }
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
    color-scheme: dark;
  }
}

.btn-descargar {
  min-height: 40px;
  padding: 0 $space-4;
  border-radius: 10px;
  border: 1px solid rgba($signal-green, 0.4);
  background: rgba($signal-green, 0.12);
  color: $signal-green;
  font-weight: 600;
  cursor: pointer;

  &:disabled { opacity: 0.6; cursor: progress; }
}

.negativo { color: #ff8a8f; }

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

    &.on { background: rgba($brand-orange, 0.16); color: $brand-orange; }
  }
}

/* The whole row opens the sale's payments, so it has to read as a control. */
.data-row.clickable {
  cursor: pointer;
  transition: border-color 0.15s ease, background 0.15s ease;

  &:hover,
  &:focus-visible {
    border-color: rgba($brand-orange, 0.35);
    background: rgba($brand-orange, 0.05);
  }

  &:focus-visible { outline: 2px solid rgba($brand-orange, 0.6); outline-offset: 2px; }
}

.tabs {
  display: flex;
  gap: 4px;
  padding: 4px;
  background: rgba($ink-1000, 0.45);
  border: 1px solid rgba($ink-500, 0.14);
  border-radius: 999px;
  align-self: flex-start;
  max-width: 100%;
  overflow-x: auto;

  button {
    display: inline-flex;
    align-items: center;
    gap: $space-2;
    padding: $space-2 $space-5;
    background: transparent;
    border: none;
    border-radius: 999px;
    color: $ink-300;
    font-family: inherit;
    font-size: 0.88rem;
    font-weight: 500;
    white-space: nowrap;
    cursor: pointer;
    transition: background 0.16s ease, color 0.16s ease;

    &:hover:not(.on) { background: rgba($ink-500, 0.14); color: $fg-dark; }

    &.on {
      background: $brand-orange;
      color: $ink-1000;
      font-weight: 700;
      box-shadow: 0 3px 12px rgba($brand-orange, 0.28);
    }

    em {
      font-style: normal;
      font-size: 0.72rem;
      padding: 1px 7px;
      border-radius: 999px;
      background: rgba($ink-1000, 0.22);
    }

    &:not(.on) em { background: rgba($ink-500, 0.2); }
  }
}

.row-main { min-width: 0; flex: 1 1 200px; }
.row-mid { display: flex; flex-wrap: wrap; gap: 6px; flex: 0 1 auto; }
.row-side {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 2px;
  text-align: right;
}
.data-row.vencida { border-color: rgba($signal-red, 0.4); background: rgba($signal-red, 0.06); }

@media (max-width: 640px) {
  .data-row { flex-direction: column; align-items: flex-start; }
  .row-side { align-items: flex-start; text-align: left; }
}
</style>
