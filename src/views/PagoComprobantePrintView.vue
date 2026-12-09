<script setup lang="ts">
/**
 * Comprobante de un pago de facturas ("imprimir" de Pagos en Tracking
 * Premium). Se abre en otra pestaña; negro sobre blanco con cualquier tema,
 * para la impresora o para guardar como PDF desde el teléfono.
 */
import { onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { pagosFacturaApi, type PagoFactura } from '@/services/pagos_factura.api'
import { formatCurrency, formatDate, formatDateTime } from '@/utils/format'
import { tipoLabel } from './admin/Pagos/pagos.utils'

const ESTADO: Record<string, string> = { por_verificar: 'Por verificar', verificado: 'Verificado', devuelto: 'Devuelto', anulado: 'Anulado' }

const route = useRoute()
const pago = ref<PagoFactura | null>(null)
const error = ref('')
const imprimir = () => window.print()

onMounted(async () => {
  try {
    pago.value = await pagosFacturaApi.detalle(String(route.params.id))
  } catch (e: any) {
    error.value = e?.data?.error || e?.message || 'No se pudo cargar el pago'
  }
})
</script>

<template>
  <div class="hoja">
    <div class="barra no-print">
      <strong>Comprobante de pago</strong>
      <button type="button" class="barra__btn" :disabled="!pago" data-test="imprimir-pago" @click="imprimir">
        <i class="fa-solid fa-print" aria-hidden="true" /> Imprimir
      </button>
    </div>

    <p v-if="error" class="aviso aviso--error" role="alert">{{ error }}</p>
    <p v-else-if="!pago" class="aviso" role="status">Cargando…</p>

    <article v-else class="comp" data-test="comprobante">
      <header class="comp__head">
        <div>
          <strong class="comp__marca">Courier Box Logistics</strong>
          <h1>Comprobante de pago</h1>
        </div>
        <div class="comp__num">
          <strong>{{ pago.numero }}</strong>
          <span>{{ ESTADO[pago.estado] ?? pago.estado }}</span>
        </div>
      </header>

      <dl class="comp__datos">
        <div><dt>Cliente</dt><dd>{{ pago.clienteId?.nombreOficial || '—' }}</dd></div>
        <div><dt>Casillero</dt><dd>{{ pago.clienteId?.codigoCasillero || '—' }}</dd></div>
        <div v-if="pago.clienteId?.cedulaRuc"><dt>Cédula / RUC</dt><dd>{{ pago.clienteId.cedulaRuc }}</dd></div>
        <div><dt>Fecha del pago</dt><dd>{{ formatDate(pago.fecha) }}</dd></div>
        <div><dt>Forma de pago</dt><dd>{{ tipoLabel(pago.tipo) }}</dd></div>
        <div v-if="pago.referencia"><dt>Referencia</dt><dd>{{ pago.referencia }}</dd></div>
        <div v-if="pago.cuentaBancariaId"><dt>Cuenta</dt><dd>{{ pago.cuentaBancariaId.banco }} · {{ pago.cuentaBancariaId.numeroCuenta }}</dd></div>
        <div v-if="pago.moneda !== 'USD'"><dt>Moneda · tasa</dt><dd>{{ pago.moneda }} · {{ pago.tasa }}</dd></div>
      </dl>

      <table class="comp__facturas">
        <thead><tr><th scope="col">Factura</th><th scope="col" class="num">Aplicado</th></tr></thead>
        <tbody>
          <tr v-for="f in pago.facturas" :key="f.facturaId"><td>{{ f.numeroFactura || '—' }}</td><td class="num">{{ formatCurrency(f.monto) }}</td></tr>
        </tbody>
        <tfoot><tr><th scope="row">Total pagado</th><td class="num">{{ formatCurrency(pago.monto) }}</td></tr></tfoot>
      </table>

      <p v-if="pago.nota" class="comp__nota"><strong>Nota:</strong> {{ pago.nota }}</p>
      <p v-if="pago.estado === 'por_verificar'" class="comp__nota">El pago se aplica a las facturas cuando se verifica en el banco.</p>

      <footer class="comp__pie">
        <span>Registrado {{ formatDateTime(pago.createdAt) }}<template v-if="pago.creadoPor?.name"> por {{ pago.creadoPor.name }}</template></span>
        <span>courierboxlogistics.com</span>
      </footer>
    </article>
  </div>
</template>

<style scoped lang="scss">
// Fondo propio + color-scheme fijo: el comprobante se lee igual con el tema oscuro de la app.
.hoja { color-scheme: only light; min-height: 100vh; background: #fff; color: #000; font-family: Arial, Helvetica, sans-serif; }

.barra { position: sticky; top: 0; z-index: 2; display: flex; align-items: center; justify-content: space-between; gap: 16px; flex-wrap: wrap; padding: 12px 16px; background: #000; color: #fff;
  &__btn { min-height: 44px; padding: 0 20px; border: none; border-radius: 8px; background: #ff9400; color: #06060a; font: inherit; font-weight: 700; cursor: pointer; display: inline-flex; gap: 8px; align-items: center;
    &:disabled { opacity: 0.5; cursor: not-allowed; }
    &:focus-visible { outline: 2px solid #fff; outline-offset: 2px; } } }

.aviso { padding: 24px 16px; text-align: center; &--error { color: #b00020; } }

.comp { max-width: 40rem; margin: 0 auto; padding: 24px 16px; overflow-wrap: anywhere; }
.comp__head { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; flex-wrap: wrap; padding-bottom: 12px; border-bottom: 2px solid #000;
  h1 { margin: 2px 0 0; font-size: 1.4rem; } }
.comp__marca { font-size: 0.85rem; text-transform: uppercase; letter-spacing: 0.08em; }
.comp__num { display: flex; flex-direction: column; align-items: flex-end; strong { font-size: 1.1rem; font-variant-numeric: tabular-nums; } span { font-size: 0.85rem; } }
.comp__datos { display: flex; flex-wrap: wrap; gap: 12px 24px; margin: 16px 0;
  > div { flex: 1 1 14rem; min-width: 0; }
  dt { font-size: 0.75rem; color: #444; text-transform: uppercase; letter-spacing: 0.04em; }
  dd { margin: 2px 0 0; font-size: 0.95rem; } }
.comp__facturas { width: 100%; border-collapse: collapse; font-size: 0.95rem;
  th, td { padding: 8px 0; text-align: left; border-bottom: 1px solid #ccc; }
  thead th { font-size: 0.75rem; color: #444; text-transform: uppercase; letter-spacing: 0.04em; }
  tfoot th, tfoot td { border-top: 2px solid #000; border-bottom: none; font-weight: 700; font-size: 1.1rem; }
  .num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; } }
.comp__nota { margin: 12px 0 0; font-size: 0.9rem; }
.comp__pie { display: flex; justify-content: space-between; gap: 12px; flex-wrap: wrap; margin-top: 32px; padding-top: 8px; border-top: 1px solid #ccc; font-size: 0.8rem; color: #444; }

@media print {
  .no-print { display: none !important; }
  .comp { max-width: none; padding: 0; }
}
</style>
