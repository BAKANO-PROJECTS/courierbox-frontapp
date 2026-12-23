<script setup lang="ts">
/** «Facturadas» y «Anuladas»: tarjetas por factura con su estado en el SRI. */
import AppSkeleton from '@/components/ui/AppSkeleton.vue'
import type { FacturaHistorial } from '@/services/facturacion.api'
import { formatDate } from '@/utils/format'
import { money, SRI_UI, type Facturacion } from './useFacturacion'
import { puedeConsultarSri } from './facturacion.ui'
import { estaVencida, vencimientoDe } from './facturaLibre.calculo'

defineProps<{ f: Facturacion; puedeAnular: boolean }>()
defineEmits<{ anular: [factura: FacturaHistorial] }>()

const anulable = (fx: FacturaHistorial) => fx.estado === 'pendiente' || fx.estado === 'verificando'
const tono = (fx: FacturaHistorial) => SRI_UI[fx.estadoSri]?.tono ?? 'neutro'

/** Con qué identificación salió: la registrada al emitir, si no la del cliente, si no consumidor final. */
function identificacionDe(fx: FacturaHistorial) {
  const id = fx.facturadoA?.identificacion || fx.masterClienteId?.cedulaRuc || ''
  if (id === '9999999999999') return 'Consumidor final'
  return id || (fx.totalGeneral <= 50 ? 'Consumidor final' : 'Sin identificación')
}
</script>

<template>
  <section v-show="f.vista.value === 'facturadas'" class="panel historial" data-test="historial">
    <div class="historial__head">
      <div>
        <h2>Facturas emitidas</h2>
        <p>Cada factura con sus cajas, su estado en el SRI y el PDF. Toca una caja facturada aquí y sabes a qué factura pertenece.</p>
      </div>
      <div class="search small">
        <i class="fa-solid fa-magnifying-glass" aria-hidden="true" />
        <input v-model="f.filtroHistorial.value" type="search" placeholder="Número, cliente, WR o tracking…" aria-label="Buscar facturas" data-test="buscar-facturas" />
      </div>
    </div>

    <div class="chips" role="group" aria-label="Filtrar por estado">
      <button type="button" class="chip" :class="{ active: f.filtroSri.value === 'todas' }" data-test="chip-todas" @click="f.filtroSri.value = 'todas'">Todas <b>{{ f.conteoSri.value.todas }}</b></button>
      <button type="button" class="chip ok" :class="{ active: f.filtroSri.value === 'autorizadas' }" data-test="chip-autorizadas" @click="f.filtroSri.value = 'autorizadas'"><i class="fa-solid fa-circle-check" aria-hidden="true" /> Autorizadas <b>{{ f.conteoSri.value.autorizadas }}</b></button>
      <button type="button" class="chip proceso" :class="{ active: f.filtroSri.value === 'proceso' }" data-test="chip-proceso" @click="f.filtroSri.value = 'proceso'"><i class="fa-solid fa-hourglass-half" aria-hidden="true" /> En proceso <b>{{ f.conteoSri.value.proceso }}</b></button>
      <button type="button" class="chip error" :class="{ active: f.filtroSri.value === 'rechazadas' }" data-test="chip-rechazadas" @click="f.filtroSri.value = 'rechazadas'"><i class="fa-solid fa-circle-xmark" aria-hidden="true" /> Rechazadas <b>{{ f.conteoSri.value.rechazadas }}</b></button>
      <button type="button" class="chip error" :class="{ active: f.filtroSri.value === 'vencidas' }" data-test="chip-vencidas" @click="f.filtroSri.value = 'vencidas'"><i class="fa-solid fa-clock" aria-hidden="true" /> Vencidas <b>{{ f.conteoSri.value.vencidas }}</b></button>
    </div>

    <div v-if="f.cargandoHistorial.value && !f.facturas.value.length" aria-busy="true"><AppSkeleton variant="card" height="120px" :count="3" gap="0.75rem" /></div>
    <p v-else-if="!f.errorHistorial.value && !f.facturasFiltradas.value.length" class="empty"><i class="fa-solid fa-file-invoice" aria-hidden="true" /> {{ f.facturas.value.length ? 'Ninguna factura con ese estado.' : 'Todavía no hay facturas emitidas.' }}</p>
    <TransitionGroup v-else name="lista" tag="ul" class="tarjetas">
      <li v-for="fx in f.facturasFiltradas.value" :key="fx._id" class="tarjeta" :class="`tono-${tono(fx)}`" :data-test="`factura-${fx._id}`">
        <div class="tarjeta__top">
          <button type="button" class="tarjeta__abrir" :data-test="`abrir-${fx._id}`" @click="f.abrirFactura(fx._id)">
            <span class="tarjeta__num">{{ fx.numeroFactura }} <i class="fa-solid fa-up-right-from-square" aria-hidden="true" /></span>
            <small>{{ formatDate(fx.createdAt) }} · vence {{ formatDate(vencimientoDe(fx)) }} · abrir detalle</small>
          </button>
          <span class="sri-pill" :class="`sri-pill--${tono(fx)}`">
            <i class="fa-solid" :class="tono(fx) === 'ok' ? 'fa-circle-check' : tono(fx) === 'error' ? 'fa-circle-xmark' : 'fa-hourglass-half'" aria-hidden="true" />
            {{ SRI_UI[fx.estadoSri]?.label ?? fx.estadoSri }}
          </span>
        </div>
        <div class="tarjeta__cliente">
          <strong>{{ fx.facturadoA?.razonSocial || fx.masterClienteId?.nombreOficial || '—' }}</strong>
          <small>{{ identificacionDe(fx) }}<template v-if="fx.masterClienteId?.codigoCasillero"> · casillero {{ fx.masterClienteId.codigoCasillero }}</template><template v-if="fx.masterClienteId?.nombreOficial && fx.facturadoA?.razonSocial && fx.facturadoA.razonSocial !== fx.masterClienteId.nombreOficial"> · cliente {{ fx.masterClienteId.nombreOficial }}</template></small>
        </div>
        <div class="tarjeta__cajas">
          <span v-for="p in fx.paquetes" :key="p._id" class="caja" :title="p.contenido">{{ p.wr || p.sh }}</span>
        </div>
        <div class="tarjeta__bottom">
          <span class="tarjeta__total">{{ money(fx.totalGeneral) }} <small v-if="fx.pesoTotalLb">{{ fx.pesoTotalLb.toFixed(2) }} lb</small><small v-if="fx.estado === 'pagada'" class="pagada"> · Pagada</small><small v-else-if="estaVencida(fx)" class="vencida" :data-test="`vencida-${fx._id}`"> · Vencida</small></span>
          <span class="tarjeta__acciones">
            <a v-if="fx.pdfUrl" :href="fx.pdfUrl" target="_blank" rel="noopener"><i class="fa-solid fa-file-pdf" aria-hidden="true" /> PDF</a>
            <a v-if="fx.xmlUrl" :href="fx.xmlUrl" target="_blank" rel="noopener"><i class="fa-solid fa-file-code" aria-hidden="true" /> XML</a>
            <button v-if="puedeConsultarSri(fx)" type="button" class="link" :disabled="f.sincronizandoId.value === fx._id" :data-test="`sri-${fx._id}`" @click="f.actualizarSriDe(fx._id)">
              <i class="fa-solid fa-rotate" :class="{ 'fa-spin': f.sincronizandoId.value === fx._id }" aria-hidden="true" /> Consultar SRI
            </button>
            <button v-if="puedeAnular && anulable(fx)" type="button" class="link link--peligro" :data-test="`anular-${fx._id}`" @click="$emit('anular', fx)">
              <i class="fa-solid fa-ban" aria-hidden="true" /> Anular
            </button>
          </span>
        </div>
      </li>
    </TransitionGroup>
  </section>

  <section v-show="f.vista.value === 'anuladas'" class="panel historial" data-test="anuladas">
    <div class="historial__head">
      <div>
        <h2>Facturas anuladas</h2>
        <p>Lo anulado en el sistema, con el motivo, quién lo hizo y cuándo. Sus cajas volvieron a «Por facturar».</p>
      </div>
    </div>
    <div v-if="f.cargandoHistorial.value && !f.anuladas.value.length" aria-busy="true"><AppSkeleton variant="card" height="120px" :count="2" gap="0.75rem" /></div>
    <p v-else-if="!f.errorHistorial.value && !f.anuladas.value.length" class="empty"><i class="fa-solid fa-ban" aria-hidden="true" /> No hay facturas anuladas.</p>
    <ul v-else class="tarjetas">
      <li v-for="fx in f.anuladas.value" :key="fx._id" class="tarjeta tono-neutro" :data-test="`anulada-${fx._id}`">
        <div class="tarjeta__top">
          <button type="button" class="tarjeta__abrir" @click="f.abrirFactura(fx._id)">
            <span class="tarjeta__num">{{ fx.numeroFactura }} <i class="fa-solid fa-up-right-from-square" aria-hidden="true" /></span>
            <small>Emitida {{ formatDate(fx.createdAt) }} · anulada {{ fx.anuladaEn ? formatDate(fx.anuladaEn) : '—' }}</small>
          </button>
          <span class="sri-pill sri-pill--error">Anulada</span>
        </div>
        <div class="tarjeta__cliente">
          <strong>{{ fx.facturadoA?.razonSocial || fx.masterClienteId?.nombreOficial || '—' }}</strong>
          <small>{{ fx.anuladaMotivo || 'Sin motivo' }}<template v-if="fx.anuladaPor?.name"> · {{ fx.anuladaPor.name }}</template></small>
        </div>
        <div class="tarjeta__bottom">
          <span class="tarjeta__total">{{ money(fx.totalGeneral) }} <small>{{ fx.pesoTotalLb.toFixed(2) }} lb · SRI: {{ SRI_UI[fx.estadoSri]?.label ?? fx.estadoSri }}</small></span>
          <span class="tarjeta__acciones">
            <a v-if="fx.pdfUrl" :href="fx.pdfUrl" target="_blank" rel="noopener"><i class="fa-solid fa-file-pdf" aria-hidden="true" /> PDF</a>
          </span>
        </div>
      </li>
    </ul>
  </section>
</template>

<style scoped lang="scss">
@use '@/styles/tokens/colors' as *;
@use '@/styles/tokens/space' as *;
@use '@/styles/tokens/motion' as *;
@use '@/components/ui/tones' as *;
@use './fact-shared';

.chips { display: flex; gap: $space-2; flex-wrap: wrap; }
.chip {
  display: inline-flex; align-items: center; gap: 6px; min-height: 36px; padding: 0 $space-3;
  border-radius: $radius-pill; border: 1px solid rgba($ink-500, 0.3); background: $ink-850; color: $ink-300;
  font: inherit; font-size: 0.84rem; font-weight: 600; cursor: pointer; transition: all $dur-fast ease;
  b { padding: 1px 8px; border-radius: $radius-pill; background: rgba($ink-500, 0.3); font-size: 0.76rem; color: $ink-200; }
  &.ok i { color: $signal-green-text; } &.proceso i { color: $signal-amber-text; } &.error i { color: $signal-red-text; }
  &.active { border-color: $brand-orange; background: rgba($brand-orange, 0.12); color: $fg-dark; b { background: $brand-orange; color: #06060A; } }
}

.tarjetas { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)); gap: $space-3; }
.tarjeta {
  display: flex; flex-direction: column; gap: $space-3; padding: $space-4;
  border-radius: $radius-lg; border: 1px solid rgba($ink-500, 0.2); background: $ink-850;
  border-left-width: 4px;
  &.tono-ok { border-left-color: $signal-green; } &.tono-proceso { border-left-color: $signal-amber; } &.tono-error { border-left-color: $signal-red; } &.tono-neutro { border-left-color: $ink-500; }
  &__top { display: flex; justify-content: space-between; gap: $space-3; align-items: flex-start; > div { display: flex; flex-direction: column; } small { color: $ink-400; font-size: 0.76rem; } }
  &__num { font-family: inherit; font-weight: 700; font-size: 1.05rem; color: $fg-dark; font-variant-numeric: tabular-nums; i { font-size: 0.7rem; color: $brand-orange-text; margin-left: 4px; } }
  &__abrir { display: flex; flex-direction: column; align-items: flex-start; background: none; border: none; padding: 0; font: inherit; text-align: left; cursor: pointer; small { color: $ink-400; font-size: 0.76rem; } &:hover .tarjeta__num { color: $brand-orange-text; } }
  &__cliente { strong { display: block; color: $fg-dark; font-size: 0.95rem; } small { color: $ink-400; font-size: 0.78rem; } }
  &__cajas { display: flex; flex-wrap: wrap; gap: 6px; .caja { font-size: 0.74rem; padding: 3px 8px; border-radius: $radius-sm; background: rgba($ink-500, 0.25); color: $ink-200; font-variant-numeric: tabular-nums; } }
  &__bottom { display: flex; justify-content: space-between; align-items: center; gap: $space-3; flex-wrap: wrap; border-top: 1px solid rgba($ink-500, 0.15); padding-top: $space-3; }
  &__total { color: $brand-orange-text; font-weight: 700; font-size: 1.1rem; font-variant-numeric: tabular-nums; small { color: $ink-400; font-weight: 400; font-size: 0.78rem; } .pagada { color: $signal-green-text; } .vencida { color: $danger-text; font-weight: 700; } }
  &__acciones { display: flex; gap: $space-3; align-items: center; a { color: $brand-orange-text; text-decoration: none; font-size: 0.84rem; display: inline-flex; gap: 5px; align-items: center; } }
}
.lista-enter-active { transition: opacity $dur-base ease, transform $dur-base $ease-spring; }
.lista-leave-active { transition: opacity $dur-fast ease; position: absolute; }
.lista-enter-from { opacity: 0; transform: translateY(6px); }
.lista-leave-to { opacity: 0; }

.historial {
  &__head { display: flex; align-items: flex-start; justify-content: space-between; gap: $space-4; flex-wrap: wrap;
    h2 { margin: 0 0 2px; font-size: 1.1rem; } p { margin: 0; color: $ink-400; font-size: 0.85rem; max-width: 60ch; } }
  .search.small { flex: 0 1 320px; input { min-height: 40px; } }
}
</style>
