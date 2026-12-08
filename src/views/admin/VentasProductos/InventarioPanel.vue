<script setup lang="ts">
import { ref } from 'vue'
import AppConfirmModal from '@/components/ui/AppConfirmModal.vue'
import AppSkeleton from '@/components/ui/AppSkeleton.vue'
import ProductoForm from './ProductoForm.vue'
import { useToastStore } from '@/stores/toast.store'
import { margenUnidad as margen, type ProductoInventario, type useVentasProductos } from './useVentasProductos'

const props = defineProps<{ vp: ReturnType<typeof useVentasProductos> }>()
const toast = useToastStore()
const money = (v: unknown) => `$${(Number(v) || 0).toFixed(2)}`

function editar(p: ProductoInventario) {
  props.vp.editarProducto(p)
  const input = document.getElementById('producto-nombre') as HTMLInputElement | null
  input?.focus()
  input?.scrollIntoView({ block: 'center', behavior: 'smooth' })
}

// ——— Descargar y reiniciar el stock con Excel ———
const descargando = ref(false)
async function descargar() {
  descargando.value = true
  try {
    await props.vp.descargarStock()
  } catch (e: any) {
    toast.showNotification(e.message || 'No se pudo descargar el stock', 'error')
  } finally {
    descargando.value = false
  }
}

const archivoInput = ref<HTMLInputElement | null>(null)
const archivo = ref<File | null>(null)
const subiendo = ref(false)
const errores = ref<string[]>([])

function elegirArchivo(e: Event) {
  const input = e.target as HTMLInputElement
  archivo.value = input.files?.[0] ?? null
  input.value = ''
  errores.value = []
}

async function reiniciar() {
  if (!archivo.value) return
  subiendo.value = true
  try {
    const r = await props.vp.reiniciarStock(archivo.value)
    toast.showNotification(
      `Stock reiniciado: ${r.actualizados} actualizado(s), ${r.creados} nuevo(s), ${r.eliminados} eliminado(s)`,
      'success',
    )
    archivo.value = null
  } catch (e: any) {
    errores.value = Array.isArray(e?.data?.errores) ? e.data.errores : []
    toast.showNotification(e.message || 'No se pudo reiniciar el stock', 'error')
    archivo.value = null
  } finally {
    subiendo.value = false
  }
}

const confirmarVaciar = ref(false)
const vaciando = ref(false)
async function vaciar() {
  vaciando.value = true
  try {
    const r = await props.vp.vaciarStock()
    toast.showNotification(`Stock vaciado: ${r.eliminados} producto(s) eliminados`, 'success')
    confirmarVaciar.value = false
  } catch (e: any) {
    toast.showNotification(e.message || 'No se pudo vaciar el stock', 'error')
  } finally {
    vaciando.value = false
  }
}

async function toggle(p: any) {
  try {
    await props.vp.toggleProducto(p)
  } catch (e: any) {
    toast.showNotification(e.message || 'Error', 'error')
  }
}
</script>

<template>
  <div class="inv-wrap">
    <ProductoForm :vp="vp" />

    <section class="panel">
      <div class="panel-head">
        <div>
          <h3>Inventario</h3>
          <p>{{ vp.inventario.length }} producto(s) registrados</p>
        </div>
        <div class="acciones-stock">
          <button type="button" class="link-btn" :disabled="descargando" @click="descargar">
            <i class="fa-solid fa-file-excel" /> {{ descargando ? 'Descargando…' : 'Descargar stock' }}
          </button>
          <button type="button" class="link-btn" :disabled="subiendo" @click="archivoInput?.click()">
            <i class="fa-solid fa-rotate" /> Reiniciar stock con Excel
          </button>
          <button type="button" class="link-btn danger" :disabled="vaciando || !vp.inventario.length" @click="confirmarVaciar = true">
            <i class="fa-solid fa-trash" /> Vaciar stock
          </button>
          <input ref="archivoInput" type="file" accept=".xlsx,.xls,.csv" hidden @change="elegirArchivo" />
        </div>
      </div>

      <p class="ayuda-stock">
        El Excel lleva las columnas <strong>Item, Descripción, Cantidad, Precio, Costo y Comisión</strong>.
        Puedes descargar el stock actual, editarlo y volver a subirlo.
      </p>

      <div v-if="errores.length" class="errores" role="alert">
        <strong>No se cambió nada. Corrige estas filas y vuelve a subir el archivo:</strong>
        <ul>
          <li v-for="e in errores" :key="e">{{ e }}</li>
        </ul>
      </div>

      <div v-if="vp.loading && !vp.inventario.length" aria-busy="true">
        <AppSkeleton variant="table-row" :count="6" />
      </div>
      <div v-else-if="!vp.inventario.length" class="empty-state">
        <i class="fa-solid fa-box-open" />
        <strong>Aún no hay productos</strong>
        <p>Agrega el primero con el formulario de arriba.</p>
      </div>

      <div v-else class="table-scroll">
        <table class="inv-table">
          <thead>
            <tr>
              <th>Producto</th>
              <th class="num">Precio</th>
              <th class="num">Mayorista</th>
              <th class="num">Costo</th>
              <th class="num">Comisión</th>
              <th class="num">Margen</th>
              <th class="num">Stock</th>
              <th class="acciones"></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="p in vp.inventario" :key="p._id" :class="{ inactivo: !p.activo }">
              <td>
                <strong>{{ p.nombre }}</strong>
                <span v-if="!p.activo" class="tag">Inactivo</span>
                <small v-if="p.descripcion" class="descripcion">{{ p.descripcion }}</small>
              </td>
              <td class="num money">{{ money(p.precio) }}</td>
              <td class="num">{{ money(p.precioMayorista) }}</td>
              <td class="num">{{ money(p.costo) }}</td>
              <td class="num">{{ money(p.comision) }}</td>
              <td class="num" :class="{ negativo: margen(p) < 0 }">{{ money(margen(p)) }}</td>
              <td class="num">
                <span class="stock" :class="{ bajo: p.stock <= 0 }">{{ p.stock }}</span>
              </td>
              <td class="acciones">
                <button class="link-btn" :aria-label="`Editar ${p.nombre}`" @click="editar(p)">Editar</button>
                <button class="link-btn" :class="{ danger: p.activo }" @click="toggle(p)">
                  {{ p.activo ? 'Desactivar' : 'Activar' }}
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <AppConfirmModal
      :open="confirmarVaciar"
      title="Vaciar el stock"
      :message="`Se eliminarán los ${vp.inventario.length} producto(s) del inventario para cargarlo desde cero. Las ventas ya registradas no cambian. No se puede deshacer.`"
      confirm-label="Vaciar stock"
      variant="danger"
      loading-label="Vaciando…"
      :confirm-loading="vaciando"
      @cancel="confirmarVaciar = false"
      @confirm="vaciar"
    />
    <AppConfirmModal
      :open="!!archivo"
      title="Reiniciar el stock"
      :message="`Se cargará «${archivo?.name ?? ''}»: los productos del archivo quedan con su cantidad, precio, costo y comisión, y los que no estén en el archivo se eliminan. Las ventas ya registradas no cambian.`"
      confirm-label="Reiniciar stock"
      variant="warning"
      loading-label="Cargando…"
      :confirm-loading="subiendo"
      @cancel="archivo = null"
      @confirm="reiniciar"
    />
  </div>
</template>

<style scoped lang="scss">
@use '@/styles/tokens/colors' as *;
@use '@/styles/tokens/space' as *;
@use './ventas-ui' as *;

@include panel;
@include buttons;
@include lists;

// La cabecera del panel lleva filtros y acciones: que bajen de línea antes que apretarse.
.panel-head { flex-wrap: wrap; }

.inv-wrap { display: flex; flex-direction: column; gap: $space-5; }

.acciones-stock {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: $space-3;
}

.ayuda-stock {
  margin: 0 0 $space-4;
  font-size: 0.82rem;
  color: $ink-400;
}

.errores {
  margin-bottom: $space-4;
  padding: $space-3 $space-4;
  border-radius: 12px;
  background: rgba($signal-red, 0.12);
  color: $signal-red-text;
  font-size: 0.86rem;

  ul { margin: $space-2 0 0; padding-left: 1.2rem; }
}

.descripcion {
  display: block;
  margin-top: 2px;
  color: $ink-400;
  font-size: 0.78rem;
}

.table-scroll {
  overflow-x: auto;
  border: 1px solid rgba($ink-500, 0.12);
  border-radius: 14px;
}
.inv-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.86rem;
  min-width: 720px;

  th {
    position: sticky;
    top: 0;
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

  tbody tr { transition: background 0.14s ease; }
  tbody tr:hover { background: rgba($ink-500, 0.06); }
  tr.inactivo { opacity: 0.5; }

  .num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
  .num.negativo { color: $signal-red-text; }
  .acciones { text-align: right; white-space: nowrap; }
  .acciones .link-btn + .link-btn { margin-left: $space-3; }

  td .tag { margin-left: $space-2; }

  .stock {
    display: inline-flex;
    min-width: 34px;
    justify-content: center;
    padding: 2px 8px;
    border-radius: 999px;
    background: rgba($ink-500, 0.16);
    font-weight: 600;

    &.bajo { background: rgba($signal-red, 0.16); color: $signal-red-text; }
  }
}
</style>
