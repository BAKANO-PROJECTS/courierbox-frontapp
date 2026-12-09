<script setup lang="ts">
/** Alta o edición de un producto del inventario. */
import { useToastStore } from '@/stores/toast.store'
import { margenUnidad as margen, type useVentasProductos } from './useVentasProductos'

const props = defineProps<{ vp: ReturnType<typeof useVentasProductos> }>()
const toast = useToastStore()
const money = (v: unknown) => `$${(Number(v) || 0).toFixed(2)}`

async function guardar() {
  const f = props.vp.productoForm
  if (!f.nombre.trim()) return toast.showNotification('El producto necesita un nombre', 'error')
  if (!Number.isInteger(Number(f.stock)) || Number(f.stock) < 0) return toast.showNotification('El stock debe ser un número entero de 0 o más', 'error')
  const editando = !!props.vp.editandoId
  try {
    await props.vp.crearProducto()
    toast.showNotification(editando ? 'Producto actualizado' : 'Producto agregado al inventario', 'success')
  } catch (e: any) {
    toast.showNotification(e.message || 'Error al guardar', 'error')
  }
}
</script>

<template>
  <section class="panel">
    <div class="panel-head">
      <div>
        <h3>{{ vp.editandoId ? 'Editar producto' : 'Alimentar inventario' }}</h3>
        <p>El precio, el costo y la comisión se usan automáticamente al registrar una venta.</p>
      </div>
    </div>

    <div class="form-grid">
      <label class="field full">
        <span>Producto</span>
        <input id="producto-nombre" v-model="vp.productoForm.nombre" class="field-input" placeholder="Ej. iPhone 17 Pro Max 256GB" />
      </label>
      <label class="field full">
        <span>Descripción</span>
        <input v-model="vp.productoForm.descripcion" class="field-input" maxlength="1000" placeholder="Color, talla, presentación…" />
      </label>
      <label class="field">
        <span>Precio $</span>
        <input v-model.number="vp.productoForm.precio" type="number" min="0" step="0.01" class="field-input" />
      </label>
      <label class="field">
        <span>Precio mayorista $</span>
        <input v-model.number="vp.productoForm.precioMayorista" type="number" min="0" step="0.01" class="field-input" />
      </label>
      <label class="field">
        <span>Costo $</span>
        <input v-model.number="vp.productoForm.costo" type="number" min="0" step="0.01" class="field-input" />
      </label>
      <label class="field">
        <span>Comisión $</span>
        <input v-model.number="vp.productoForm.comision" type="number" min="0" step="0.01" class="field-input" />
      </label>
      <label class="field">
        <span>Stock</span>
        <input v-model.number="vp.productoForm.stock" type="number" min="0" step="1" class="field-input" />
      </label>
    </div>

    <footer class="form-footer">
      <span class="margen-chip">
        Margen por unidad
        <strong :class="{ negativo: margen(vp.productoForm) < 0 }">{{ money(margen(vp.productoForm)) }}</strong>
      </span>
      <div class="acciones-form">
        <button v-if="vp.editandoId" type="button" class="link-btn" @click="vp.cancelarEdicion()">Cancelar</button>
        <button class="btn-primary" @click="guardar">
          <i :class="vp.editandoId ? 'fa-solid fa-check' : 'fa-solid fa-plus'" />
          {{ vp.editandoId ? 'Guardar cambios' : 'Agregar al inventario' }}
        </button>
      </div>
    </footer>
  </section>
</template>

<style scoped lang="scss">
@use '@/styles/tokens/colors' as *;
@use '@/styles/tokens/space' as *;
@use './ventas-ui' as *;

@include panel;
@include fields;
@include buttons;

.acciones-form {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: $space-3;
}

.form-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: $space-4;
  margin-top: $space-5;
  padding-top: $space-4;
  border-top: 1px solid rgba($ink-500, 0.12);
  flex-wrap: wrap;
}
.margen-chip {
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-size: 0.7rem;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  color: $ink-400;

  strong {
    font-size: 1.15rem;
    color: $signal-green-text;
    text-transform: none;
    letter-spacing: 0;
    font-variant-numeric: tabular-nums;

    &.negativo { color: $signal-red-text; }
  }
}
</style>
