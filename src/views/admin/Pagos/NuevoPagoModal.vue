<script setup lang="ts">
/** "Nuevo pago" (multipago): un cliente, una o varias de sus facturas con saldo, y los datos del depósito. */
import { watch } from 'vue'
import type { PagoFactura } from '@/services/pagos_factura.api'
import AppModal from '@/components/ui/AppModal.vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppSelect from '@/components/ui/AppSelect.vue'
import AppDatePicker from '@/components/ui/AppDatePicker.vue'
import AppFileUpload from '@/components/ui/AppFileUpload.vue'
import AppSkeleton from '@/components/ui/AppSkeleton.vue'
import { formatCurrency, formatDate } from '@/utils/format'
import { TIPOS } from './pagos.utils'
import { useNuevoPago } from './useNuevoPago'

const props = defineProps<{ show: boolean; cuentas: { value: string; label: string }[] }>()
const emit = defineEmits<{ close: []; creado: [pago: PagoFactura] }>()

const n = useNuevoPago()
watch(() => props.show, (abierto) => abierto && n.reiniciar())

async function guardar() {
  const pago = await n.guardar()
  if (pago) emit('creado', pago)
}
</script>

<template>
  <AppModal :show="show" title="Nuevo pago" icon="fa-solid fa-money-bill-transfer" max-width="760px" :disable-close="n.guardando.value" prevent-close-on-overlay @close="emit('close')">
    <form id="nuevo-pago" class="np" @submit.prevent="guardar">
      <section class="paso">
        <h4>1 · Cliente</h4>
        <div v-if="n.cliente.value" class="cliente-elegido">
          <strong>{{ n.cliente.value.nombreOficial }}</strong>
          <span>{{ n.cliente.value.codigoCasillero }}</span>
          <button type="button" class="link" @click="n.elegirCliente(null)">Cambiar</button>
        </div>
        <template v-else>
          <input v-model="n.q.value" class="campo" type="search" placeholder="Nombre, casillero, cédula o número de factura" aria-label="Buscar cliente" data-test="np-buscar" />
          <ul v-if="n.clientes.value.length" class="clientes">
            <li v-for="c in n.clientes.value" :key="c._id">
              <button type="button" @click="n.elegirCliente(c)"><strong>{{ c.nombreOficial }}</strong> <span>{{ c.codigoCasillero }} · {{ c.cedulaRuc || 'sin cédula' }}</span></button>
            </li>
          </ul>
          <p v-else-if="n.q.value.trim().length >= 2 && !n.buscando.value" class="muted">Ningún cliente con facturas por cobrar.</p>
        </template>
      </section>

      <section v-if="n.cliente.value" class="paso">
        <h4>2 · Facturas pendientes</h4>
        <AppSkeleton v-if="n.cargandoFacturas.value" variant="table-row" :count="3" />
        <p v-else-if="!n.facturas.value.length" class="muted">Este cliente no tiene facturas con saldo.</p>
        <table v-else class="facturas">
          <thead><tr><th>Factura</th><th>Fecha</th><th class="num">Total</th><th class="num">Pendiente</th><th class="num">A pagar</th></tr></thead>
          <tbody>
            <tr v-for="f in n.facturas.value" :key="f._id">
              <th scope="row">{{ f.numeroFactura || '—' }}</th>
              <td>{{ formatDate(f.createdAt) }}</td>
              <td class="num">{{ formatCurrency(f.totalGeneral) }}</td>
              <td class="num">{{ formatCurrency(f.saldo) }}</td>
              <td class="num">
                <input v-model.number="n.montos[f._id]" type="number" min="0" :max="f.saldo" step="0.01" inputmode="decimal" class="monto" :aria-label="`Monto para ${f.numeroFactura}`" />
                <button type="button" class="link" @click="n.saldoCompleto(f)">Todo</button>
              </td>
            </tr>
          </tbody>
          <tfoot><tr><td colspan="5"><div class="suma"><span>Total del pago</span><span class="num total">{{ formatCurrency(n.reparto.value.total) }}</span></div></td></tr></tfoot>
        </table>
      </section>

      <section v-if="n.facturas.value.length" class="paso">
        <h4>3 · Datos del pago</h4>
        <div class="grilla">
          <AppSelect v-model="n.datos.cuentaBancariaId" :options="[{ value: '', label: 'Sin cuenta (efectivo)' }, ...cuentas]" label="Cuenta bancaria" />
          <AppSelect v-model="n.datos.tipo" :options="TIPOS" label="Tipo de pago" :allow-empty="false" />
          <AppDatePicker v-model="n.datos.fecha" label="Fecha" />
          <label class="etiqueta">Referencia<input v-model="n.datos.referencia" class="campo" maxlength="120" placeholder="N.º de transferencia o depósito" /></label>
        </div>
        <label class="etiqueta">Nota<textarea v-model="n.datos.nota" class="campo" rows="2" maxlength="500" /></label>
        <AppFileUpload v-model="n.comprobante.value" label="Comprobante (opcional)" accept="image/*,application/pdf" variant="proof" />
      </section>

      <p v-if="n.error.value" class="error" role="alert">{{ n.error.value }}</p>
    </form>

    <template #footer>
      <AppButton variant="ghost" size="sm" :disabled="n.guardando.value" @click="emit('close')">Cancelar</AppButton>
      <AppButton type="submit" form="nuevo-pago" size="sm" :loading="n.guardando.value" :disabled="!n.facturas.value.length || !!n.reparto.value.error">
        Registrar pago {{ n.reparto.value.total ? formatCurrency(n.reparto.value.total) : '' }}
      </AppButton>
    </template>
  </AppModal>
</template>

<style scoped lang="scss">
@use '@/styles/tokens/colors' as *;
@use '@/styles/tokens/space' as *;

.np { display: flex; flex-direction: column; gap: $space-5; }
.paso { display: flex; flex-direction: column; gap: $space-3;
  h4 { margin: 0; font-size: 0.74rem; text-transform: uppercase; letter-spacing: 0.08em; color: $ink-400; } }
.campo { width: 100%; min-height: 44px; padding: $space-2 $space-3; border-radius: $radius-sm; border: 1px solid rgba($ink-500, 0.3); background: $ink-850; color: $fg-dark; font: inherit;
  &:focus-visible { outline: 2px solid $brand-orange; outline-offset: 1px; } }
textarea.campo { resize: vertical; }
.etiqueta { display: flex; flex-direction: column; gap: 6px; color: $ink-400; font-size: 0.8rem; }
.grilla { display: flex; flex-wrap: wrap; gap: $space-3; > * { flex: 1 1 220px; min-width: 0; } }
.clientes { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: $space-1; max-height: 220px; overflow-y: auto;
  button { width: 100%; text-align: left; padding: $space-2 $space-3; border-radius: $radius-sm; border: 1px solid rgba($ink-500, 0.2); background: $ink-850; color: $fg-dark; font: inherit; cursor: pointer;
    span { color: $ink-400; font-size: 0.8rem; } &:hover, &:focus-visible { border-color: $brand-orange; } } }
.cliente-elegido { display: flex; align-items: baseline; gap: $space-3; padding: $space-3; border-radius: $radius-sm; background: rgba($brand-orange, 0.08); border: 1px solid rgba($brand-orange, 0.3);
  span { color: $ink-400; font-size: 0.85rem; } .link { margin-left: auto; } }
.link { background: none; border: 0; padding: 0 $space-1; color: $brand-orange-text; font: inherit; font-size: 0.8rem; cursor: pointer; text-decoration: underline; }
.facturas { width: 100%; border-collapse: collapse; font-size: 0.86rem;
  th, td { padding: $space-2; text-align: left; border-bottom: 1px solid rgba($ink-500, 0.15); color: $fg-dark; }
  thead th { font-size: 0.7rem; text-transform: uppercase; letter-spacing: 0.05em; color: $ink-400; }
  .num { text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; }
  tfoot td { border-bottom: 0; font-weight: 600; } .suma { display: flex; justify-content: space-between; align-items: baseline; } .total { color: $brand-orange-text; font-size: 1.05rem; }
  // Phone: Fecha and Total make way for what is being paid.
  @media (max-width: 560px) { :is(th, td):is(:nth-child(2), :nth-child(3)):not([colspan]) { display: none; } } }
.monto { width: 7rem; min-height: 36px; padding: 0 $space-2; text-align: right; border-radius: $radius-sm; border: 1px solid rgba($ink-500, 0.3); background: $ink-850; color: $fg-dark; font: inherit; }
.muted { margin: 0; color: $ink-400; font-size: 0.86rem; }
.error { margin: 0; padding: $space-3; border-radius: $radius-sm; background: rgba($signal-red, 0.12); color: $signal-red-text; font-size: 0.86rem; }
</style>
