<script setup lang="ts">
/** La tabla de pagos como en Tracking Premium: número y acciones, facturas, cliente, montos y quién lo hizo. */
import AppSkeleton from '@/components/ui/AppSkeleton.vue'
import type { EstadoPago, PagoFactura } from '@/services/pagos_factura.api'
import { formatCurrency, formatDate } from '@/utils/format'
import { tipoLabel } from './pagos.utils'

export type AccionPago = 'verificar' | 'devolver' | 'anular'

const props = defineProps<{
  pagos: PagoFactura[]
  estado: EstadoPago
  cargando: boolean
  seleccion: string[]
  todos: boolean
  vacio: string
  /** El pago cuyo email se está enviando. */
  enviando?: string
}>()
const emit = defineEmits<{ alternar: [id: string]; alternarTodos: []; accion: [accion: AccionPago, pago: PagoFactura]; email: [pago: PagoFactura] }>()

const abierto = () => props.estado === 'por_verificar' || props.estado === 'verificado'
const motivo = (p: PagoFactura) => (p.estado === 'devuelto' ? p.devueltoMotivo : p.estado === 'anulado' ? p.anuladoMotivo : '')
</script>

<template>
  <div class="tabla-wrap" tabindex="0" role="region" aria-labelledby="pagos-caption" :aria-busy="cargando">
    <table class="tabla">
      <caption id="pagos-caption" class="sr-only">Pagos de facturas</caption>
      <thead>
        <tr>
          <th v-if="estado === 'por_verificar'" class="check">
            <input type="checkbox" :checked="todos" :disabled="!pagos.length" aria-label="Seleccionar todos" data-test="pagos-todos" @change="emit('alternarTodos')" />
          </th>
          <th>Número</th><th>Factura(s)</th><th>Cliente</th><th>Fecha</th><th>Tipo</th><th class="num">Monto</th>
          <th>Cuenta</th><th>Agente</th><th>Nota</th><th>Creado por</th><th class="acciones">Acciones</th>
        </tr>
      </thead>
      <tbody v-if="cargando && !pagos.length">
        <tr><td colspan="12"><AppSkeleton variant="table-row" :count="5" /></td></tr>
      </tbody>
      <tbody v-else-if="!pagos.length">
        <tr><td colspan="12" class="vacio">{{ vacio }}</td></tr>
      </tbody>
      <tbody v-else>
        <tr v-for="p in pagos" :key="p._id" :class="{ elegido: seleccion.includes(p._id) }">
          <td v-if="estado === 'por_verificar'" class="check">
            <input type="checkbox" :checked="seleccion.includes(p._id)" :aria-label="`Seleccionar ${p.numero}`" @change="emit('alternar', p._id)" />
          </td>
          <th scope="row" class="numero">
            {{ p.numero }}
            <small v-if="p.origen === 'portal'" class="chip">Portal</small>
            <a v-if="p.comprobanteUrl" :href="p.comprobanteUrl" target="_blank" rel="noopener" class="comprobante">Comprobante</a>
          </th>
          <td><span v-for="f in p.facturas" :key="f.facturaId" class="linea">{{ f.numeroFactura || '—' }} <small v-if="p.facturas.length > 1">{{ formatCurrency(f.monto) }}</small></span></td>
          <td>{{ p.clienteId?.nombreOficial || '—' }}<small class="linea muted">{{ p.clienteId?.codigoCasillero }}</small></td>
          <td class="nowrap">{{ formatDate(p.fecha) }}</td>
          <td>{{ tipoLabel(p.tipo) }}<small v-if="p.referencia" class="linea muted">Ref. {{ p.referencia }}</small></td>
          <td class="num">{{ formatCurrency(p.monto) }}<small v-if="p.moneda !== 'USD'" class="linea muted">{{ p.moneda }} · {{ p.tasa }}</small></td>
          <td>{{ p.cuentaBancariaId ? `${p.cuentaBancariaId.banco} · ${p.cuentaBancariaId.numeroCuenta}` : '—' }}</td>
          <td>{{ p.agenteId?.name || '—' }}</td>
          <td class="nota">{{ p.nota || '—' }}<small v-if="motivo(p)" class="linea motivo">Motivo: {{ motivo(p) }}</small></td>
          <td>{{ p.creadoPor?.name || (p.origen === 'portal' ? 'Cliente' : '—') }}</td>
          <td class="acciones">
            <RouterLink :to="{ name: 'ComprobantePagoPrint', params: { id: p._id } }" target="_blank" class="accion" :aria-label="`Imprimir ${p.numero}`" title="Imprimir comprobante" data-test="pago-imprimir">
              <i class="fa-solid fa-print" aria-hidden="true" />
            </RouterLink>
            <button
              type="button" class="accion" :disabled="!p.clienteId?.email || enviando === p._id" data-test="pago-email"
              :aria-label="`Enviar ${p.numero} por email`" :title="p.clienteId?.email ? `Enviar a ${p.clienteId.email}` : 'El cliente no tiene email'"
              @click="emit('email', p)"
            ><i :class="enviando === p._id ? 'fa-solid fa-circle-notch fa-spin' : 'fa-solid fa-envelope'" aria-hidden="true" /></button>
            <template v-if="abierto()">
            <button v-if="p.estado === 'por_verificar'" type="button" class="accion ok" :aria-label="`Verificar ${p.numero}`" title="Verificar" @click="emit('accion', 'verificar', p)"><i class="fa-solid fa-check" aria-hidden="true" /></button>
            <button type="button" class="accion" :aria-label="`Devolver ${p.numero}`" title="Devolver" @click="emit('accion', 'devolver', p)"><i class="fa-solid fa-rotate-left" aria-hidden="true" /></button>
            <button type="button" class="accion mal" :aria-label="`Anular ${p.numero}`" title="Anular" @click="emit('accion', 'anular', p)"><i class="fa-solid fa-ban" aria-hidden="true" /></button>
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

.tabla-wrap {
  overflow: auto;
  max-block-size: min(70vh, 900px);
  border-radius: $radius-md;
  border: 1px solid rgba($ink-500, 0.15);
  background: $ink-900;

  &:focus-visible { outline: 2px solid $brand-orange; outline-offset: 2px; }
}

.tabla {
  width: 100%;
  border-collapse: separate;
  border-spacing: 0;
  font-size: 0.86rem;

  thead { position: sticky; inset-block-start: 0; z-index: 1; }
  thead th {
    background: $ink-850;
    color: $ink-400;
    font-size: 0.7rem;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    white-space: nowrap;
  }
  th, td { padding: $space-3; text-align: left; vertical-align: top; border-bottom: 1px solid rgba($ink-500, 0.12); color: $fg-dark; }
  tbody tr.elegido td, tbody tr.elegido th { background: rgba($brand-orange, 0.07); }
}

.check { width: 2.5rem; input { width: 18px; height: 18px; accent-color: $brand-orange; cursor: pointer; } }
.numero { font-weight: 700; white-space: nowrap; font-variant-numeric: tabular-nums; }
.chip { margin-left: $space-1; padding: 0.05rem 0.45rem; border-radius: $radius-pill; background: rgba($signal-blue, 0.15); color: $signal-blue-text; font-size: 0.68rem; }
.comprobante { display: block; margin-top: 2px; color: $brand-orange-text; font-size: 0.74rem; font-weight: 500; }
.linea { display: block; }
small.linea, .muted { color: $ink-400; font-size: 0.74rem; }
.motivo { color: $signal-red-text; }
.num { text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; }
.nowrap { white-space: nowrap; }
.nota { min-width: 5.5rem; max-width: 220px; overflow-wrap: break-word; }
.vacio { text-align: center; color: $ink-400; padding: $space-8 $space-4; }

.acciones { white-space: nowrap; }
.accion {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  vertical-align: top;
  width: 44px;
  height: 44px;
  margin-right: $space-1;
  border-radius: $radius-sm;
  border: 1px solid rgba($ink-500, 0.25);
  background: transparent;
  color: $ink-300;
  cursor: pointer;

  &:hover:not(:disabled) { color: $fg-dark; border-color: rgba($ink-500, 0.5); }
  &:disabled { opacity: 0.4; cursor: not-allowed; }
  &:focus-visible { outline: 2px solid $brand-orange; outline-offset: 1px; }
  &.ok { color: $signal-green-text; border-color: rgba($signal-green, 0.4); }
  &.mal:hover { color: $signal-red-text; border-color: rgba($signal-red, 0.5); }
}

.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
</style>
