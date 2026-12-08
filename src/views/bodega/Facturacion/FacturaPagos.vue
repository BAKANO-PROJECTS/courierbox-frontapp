<script setup lang="ts">
/** Bloque "Pagos" del detalle de factura: nº de pagos, pagado, pendiente y cada pago con su estado. */
import type { FacturaDetalle } from '@/services/facturacion.api'
import { formatDate } from '@/utils/format'
import { tipoLabel } from '@/views/admin/Pagos/pagos.utils'
import { money } from './useFacturacion'

defineProps<{ factura: FacturaDetalle }>()

const ESTADO: Record<string, { label: string; tono: string }> = {
  por_verificar: { label: 'Por verificar', tono: 'proceso' },
  verificado: { label: 'Verificado', tono: 'ok' },
  devuelto: { label: 'Devuelto', tono: 'error' },
  anulado: { label: 'Anulado', tono: 'neutro' },
}
</script>

<template>
  <section class="bloque" data-test="factura-pagos">
    <h4>Pagos</h4>
    <dl class="resumen">
      <div><dt>N.º de pagos</dt><dd>{{ factura.resumenPagos?.numeroPagos ?? 0 }}</dd></div>
      <div><dt>Pagado</dt><dd class="ok">{{ money(factura.resumenPagos?.pagado ?? 0) }}</dd></div>
      <div v-if="factura.resumenPagos?.porVerificar"><dt>Por verificar</dt><dd>{{ money(factura.resumenPagos.porVerificar) }}</dd></div>
      <div><dt>Pendiente</dt><dd class="pendiente">{{ money(factura.resumenPagos?.pendiente ?? factura.totalGeneral) }}</dd></div>
    </dl>
    <table v-if="factura.pagos?.length" class="pagos">
      <thead><tr><th>Pago</th><th>Fecha</th><th>Estado</th><th>Tipo</th><th>Cuenta</th><th>Nota</th><th class="num">Monto</th></tr></thead>
      <tbody>
        <tr v-for="p in factura.pagos" :key="p._id">
          <th scope="row">{{ p.numero }}<small v-if="p.referencia">Ref. {{ p.referencia }}</small></th>
          <td>{{ formatDate(p.fecha) }}</td>
          <td><span class="pill" :class="`pill--${ESTADO[p.estado]?.tono ?? 'neutro'}`">{{ ESTADO[p.estado]?.label ?? p.estado }}</span></td>
          <td>{{ tipoLabel(p.tipo) }}</td>
          <td>{{ p.cuentaBancariaId ? `${p.cuentaBancariaId.banco} · ${p.cuentaBancariaId.numeroCuenta}` : '—' }}</td>
          <td>{{ p.nota || p.devueltoMotivo || p.anuladoMotivo || '—' }}</td>
          <td class="num">{{ money(p.montoAplicado) }}<small v-if="p.montoAplicado !== p.monto">de {{ money(p.monto) }}</small></td>
        </tr>
      </tbody>
    </table>
    <p v-else-if="factura.referenciaPago" class="legado">
      Referencia registrada antes de los pagos: <strong>{{ factura.referenciaPago }}</strong>
      <a v-if="factura.comprobanteUrl" :href="factura.comprobanteUrl" target="_blank" rel="noopener">Ver comprobante</a>
    </p>
  </section>
</template>

<style scoped lang="scss">
@use '@/styles/tokens/colors' as *;
@use '@/styles/tokens/space' as *;

.bloque { display: flex; flex-direction: column; gap: $space-3; h4 { margin: 0; font-size: 0.74rem; text-transform: uppercase; letter-spacing: 0.08em; color: $ink-400; } }
.resumen { display: flex; flex-wrap: wrap; gap: $space-4; margin: 0;
  > div { display: flex; flex-direction: column; gap: 2px; }
  dt { color: $ink-400; font-size: 0.72rem; text-transform: uppercase; letter-spacing: 0.05em; }
  dd { margin: 0; color: $fg-dark; font-variant-numeric: tabular-nums; font-weight: 600; }
  .ok { color: $signal-green-text; } .pendiente { color: $brand-orange-text; } }
.pagos { width: 100%; border-collapse: collapse; font-size: 0.84rem;
  th, td { padding: $space-2; text-align: left; vertical-align: top; border-bottom: 1px solid rgba($ink-500, 0.15); color: $fg-dark; }
  thead th { font-size: 0.68rem; text-transform: uppercase; letter-spacing: 0.06em; color: $ink-400; }
  small { display: block; color: $ink-400; font-size: 0.72rem; font-weight: 400; }
  .num { text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; } }
.pill { display: inline-block; padding: 0.15rem 0.5rem; border-radius: $radius-pill; font-size: 0.72rem; font-weight: 700; white-space: nowrap;
  &--ok { background: rgba($signal-green, 0.14); color: $signal-green-text; } &--proceso { background: rgba($signal-amber, 0.16); color: $signal-amber-text; }
  &--error { background: rgba($signal-red, 0.16); color: $signal-red-text; } &--neutro { background: rgba($ink-500, 0.25); color: $ink-300; } }
.legado { margin: 0; color: $ink-300; font-size: 0.86rem; a { margin-left: $space-2; color: $brand-orange-text; } }
</style>
