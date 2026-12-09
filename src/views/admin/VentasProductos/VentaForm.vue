<script setup lang="ts">
import AppSelect from "@/components/ui/AppSelect.vue";
import { computed, ref } from 'vue'
import VentaClienteField from './VentaClienteField.vue'
import VentaItems from './VentaItems.vue'
import VentaCreditoBlock from './VentaCreditoBlock.vue'
import { useToastStore } from '@/stores/toast.store'
import type { useVentasProductos } from './useVentasProductos'

const props = defineProps<{ vp: ReturnType<typeof useVentasProductos> }>()
const emit = defineEmits<{ 'crear-producto': [nombre: string] }>()

const vendedorOptions = computed(() => props.vp.vendedores.map((v) => ({ value: v._id, label: v.name || v.email })))
const toast = useToastStore()
const money = (v: unknown) => `$${(Number(v) || 0).toFixed(2)}`

const clienteQuery = ref('')
const saving = ref(false)

const METODOS_PAGO = ['Efectivo', 'Transferencia', 'Tarjeta', 'Depósito', 'Abono + crédito', 'Otro']

function onVendedorChange(id: string) {
  const v = props.vp.vendedores.find((x) => x._id === id)
  props.vp.ventaForm.vendedorId = id
  props.vp.ventaForm.vendedorNombre = v ? v.name || v.email : ''
}

async function guardar() {
  const f = props.vp.ventaForm
  const sinProducto = f.items.findIndex((l) => !l.productoId)
  if (sinProducto >= 0) return toast.showNotification(f.items.length > 1 ? `Escoge el producto del item ${sinProducto + 1}` : 'Escoge un producto', 'error')
  if (f.items.some((l) => !Number.isInteger(Number(l.cantidad)) || Number(l.cantidad) < 1))
    return toast.showNotification('Cada cantidad debe ser un número entero de 1 o más', 'error')
  const faltante = f.items.find(props.vp.sinStock)
  if (faltante) return toast.showNotification(`No hay stock suficiente de ${props.vp.productoDe(faltante.productoId)?.nombre}`, 'error')
  if (!f.clienteNombre) return toast.showNotification('Escoge un cliente', 'error')
  if (props.vp.total <= 0) return toast.showNotification('El total debe ser mayor a 0', 'error')
  if (f.esCredito && props.vp.cuotasSuman > props.vp.saldoCredito + 0.01)
    return toast.showNotification('Las cuotas superan el saldo a crédito', 'error')
  saving.value = true
  try {
    const res = await props.vp.crearVenta()
    clienteQuery.value = ''
    const c = res?.correos
    const extra = c ? ` · Correo admin: ${c.admin ? 'ok' : 'no'}, cliente: ${c.cliente ? 'ok' : 'no'}` : ''
    toast.showNotification(`Venta registrada${extra}`, 'success')
  } catch (e: any) {
    toast.showNotification(e.message || 'Error al guardar la venta', 'error')
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <section class="panel">
    <div class="panel-head">
      <div>
        <h3>Registrar venta</h3>
        <p>Cliente, uno o varios productos y condiciones de pago de una venta.</p>
      </div>
    </div>

    <!-- Quién vende, a quién y qué -->
    <p class="group-label">Venta</p>
    <div class="form-grid">
      <label class="field">
        <span>Vendedor</span>
        <AppSelect :model-value="vp.ventaForm.vendedorId" :options="vendedorOptions" placeholder="Selecciona…" @update:model-value="onVendedorChange" />
      </label>

      <VentaClienteField v-model:query="clienteQuery" :vp="vp" />

    </div>

    <!-- Uno o varios items -->
    <p class="group-label">Items</p>
    <VentaItems :vp="vp" @crear-producto="(q) => emit('crear-producto', q)" />

    <!-- Cómo se entrega y cómo se cobra -->
    <p class="group-label">Entrega y pago</p>
    <div class="form-grid">
      <label class="field">
        <span>Método de entrega</span>
        <div class="segmented">
          <button type="button" :class="{ on: vp.ventaForm.metodoEntrega === 'retiro_oficina' }" @click="vp.ventaForm.metodoEntrega = 'retiro_oficina'">Retiro en oficina</button>
          <button type="button" :class="{ on: vp.ventaForm.metodoEntrega === 'envio' }" @click="vp.ventaForm.metodoEntrega = 'envio'">Envío</button>
        </div>
      </label>

      <label v-if="vp.envioAplica" class="field">
        <span>Valor de envío $</span>
        <input v-model.number="vp.ventaForm.valorEnvio" type="number" min="0" step="0.01" class="field-input" />
      </label>

      <label class="field">
        <span>Método de pago</span>
        <AppSelect v-model="vp.ventaForm.metodoPago" :options="METODOS_PAGO" placeholder="Selecciona…" />
      </label>

      <label class="field">
        <span>Estado del pago</span>
        <div class="check-field" :class="{ on: vp.ventaForm.pagoConfirmado }">
          <input v-model="vp.ventaForm.pagoConfirmado" type="checkbox" />
          <span>Pago confirmado</span>
        </div>
      </label>
    </div>

    <!-- Crédito y cuotas -->
    <VentaCreditoBlock :vp="vp" />

    <label class="field obs">
      <span>Observación</span>
      <textarea v-model="vp.ventaForm.observacion" rows="2" class="field-input" placeholder="Notas internas de esta venta (opcional)" />
    </label>

    <footer class="form-footer">
      <div class="totales">
        <div class="tot-line"><span>Subtotal</span><strong>{{ money(vp.subtotal) }}</strong></div>
        <div v-if="vp.envioAplica" class="tot-line"><span>Envío</span><strong>{{ money(vp.ventaForm.valorEnvio) }}</strong></div>
        <div class="tot-line total"><span>Total</span><strong>{{ money(vp.total) }}</strong></div>
      </div>
      <div class="footer-cta">
        <button class="btn-primary" :disabled="saving" @click="guardar">
          <i v-if="!saving" class="fa-solid fa-floppy-disk" />
          {{ saving ? 'Guardando…' : 'Guardar venta' }}
        </button>
        <p class="mail-note">Se envía un correo al admin (con costo y comisión) y un resumen al cliente.</p>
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

/* Divider caption that opens each block of fields. */
.group-label {
  display: flex;
  align-items: center;
  gap: $space-3;
  margin: $space-5 0 $space-3;
  color: $ink-400;
  font-size: 0.7rem;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;

  &::after {
    content: '';
    flex: 1;
    height: 1px;
    background: rgba($ink-500, 0.14);
  }

  &:first-of-type { margin-top: 0; }
}

.obs { margin-top: $space-5; }

.form-footer {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  gap: $space-5;
  margin-top: $space-5;
  padding-top: $space-4;
  border-top: 1px solid rgba($ink-500, 0.12);
  flex-wrap: wrap;
}
.totales { display: flex; flex-direction: column; gap: 4px; min-width: 200px; }
.tot-line {
  display: flex;
  justify-content: space-between;
  gap: $space-6;
  font-size: 0.85rem;
  color: $ink-400;

  strong { color: $ink-200; font-variant-numeric: tabular-nums; }

  &.total {
    margin-top: 4px;
    padding-top: 6px;
    border-top: 1px solid rgba($ink-500, 0.14);
    font-size: 1rem;

    span { color: $ink-200; font-weight: 600; }
    strong { color: $brand-orange-text; font-size: 1.5rem; line-height: 1.1; }
  }
}
.footer-cta { display: flex; flex-direction: column; align-items: flex-end; gap: 6px; }
.mail-note { margin: 0; color: $ink-400; font-size: 0.72rem; text-align: right; max-width: 340px; }

@media (max-width: 640px) {
  .form-footer { flex-direction: column; align-items: stretch; }
  .footer-cta { align-items: stretch; }
  .footer-cta .btn-primary { width: 100%; }
  .mail-note { text-align: left; max-width: none; }
}
</style>
