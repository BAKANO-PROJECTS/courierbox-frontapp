<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from 'vue'
import { useToastStore } from '@/stores/toast.store'
import { useVentasProductos, rangoDeMes, type Venta } from './useVentasProductos'
import { MONTH_NAMES } from '@/components/admin/DateFilter/date-range'
import InventarioPanel from './InventarioPanel.vue'
import VentaForm from './VentaForm.vue'
import PagosVentaModal from './PagosVentaModal.vue'
import VentasStats from './VentasStats.vue'
import RecordatoriosPanel from './RecordatoriosPanel.vue'
import MargenProductoPanel from './MargenProductoPanel.vue'
import VentasRecientesPanel from './VentasRecientesPanel.vue'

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

      <VentasStats :vp="vp" />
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
      <RecordatoriosPanel v-if="vp.recordatorios.length" :recordatorios="vp.recordatorios" />
      <MargenProductoPanel v-if="vp.porProducto.length" :por-producto="vp.porProducto" />
      <VentasRecientesPanel :vp="vp" @abrir="abrirPagos" @filtrar="cambiarRango" />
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
      color: #06060A;
      font-weight: 700;
      box-shadow: 0 3px 12px rgba($brand-orange, 0.28);
    }

    em {
      font-style: normal;
      font-size: 0.72rem;
      padding: 1px 7px;
      border-radius: 999px;
      background: rgba(#06060A, 0.22);
    }

    &:not(.on) em { background: rgba($ink-500, 0.2); }
  }
}
</style>
