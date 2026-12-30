<script setup lang="ts">
/**
 * «Nueva factura» (Crear factura de Tracking Premium): cliente → warehouses
 * pendientes y/o servicios e ítems → descuento, seguro, vencimiento → revisar
 * con el servidor → emitir a Contifico.
 */
import AutorizacionEnvio from './AutorizacionEnvio.vue'
import AsesorFactura from './AsesorFactura.vue'
import HabitualesFactura from './HabitualesFactura.vue'
import ConceptosFactura from './ConceptosFactura.vue'
import TarifasInvoice from './TarifasInvoice.vue'
import type { FacturaEmitida, PaqueteFacturable } from '@/services/facturacion.api'
import { nextTick, ref, watch } from 'vue'
import AppModal from '@/components/ui/AppModal.vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppSkeleton from '@/components/ui/AppSkeleton.vue'
import AppConfirmModal from '@/components/ui/AppConfirmModal.vue'
import type { Tarifas } from '@/services/facturacion.api'
import ClienteCard from '@/views/admin/Warehouses/Nuevo/ClienteCard.vue'
import DatosFacturacionModal from './DatosFacturacionModal.vue'
import NuevaFacturaLineas from './NuevaFacturaLineas.vue'
import NuevaFacturaResumen from './NuevaFacturaResumen.vue'
import { money } from './facturacion.ui'
import { useFacturaLibre } from './useFacturaLibre'

const props = defineProps<{ open: boolean; tarifas: Tarifas; seleccion?: PaqueteFacturable[] }>()
const emit = defineEmits<{ close: []; emitida: [factura: FacturaEmitida] }>()

const n = useFacturaLibre(() => props.tarifas)
watch(() => props.open, abierto => {
  if (abierto && props.seleccion?.length) n.iniciar(props.seleccion)
})
const confirmando = ref(false)
const datosAbiertos = ref(false)

function cerrar() {
  if (n.emitiendo.value) return
  n.reiniciar()
  emit('close')
}

async function onSubmit() {
  if (n.preview.value) {
    if (n.puedeEmitir.value) confirmando.value = true
    else datosAbiertos.value = true
    return
  }
  if (await n.revisar()) {
    await nextTick()
    document.querySelector('#nf-resumen-t')?.scrollIntoView({ block: 'center' })
  }
}

async function onEmitir() {
  const r = await n.emitir()
  confirmando.value = false
  if (!r) return
  n.reiniciar()
  emit('emitida', r.factura)
}

const nombreCaja = (p: { wr: string; sh: string; trackingOriginal: string }) => p.wr || p.sh || p.trackingOriginal
</script>

<template>
  <AppModal :show="open" :title="seleccion?.length ? 'Elegir qué facturar' : 'Nueva factura'" icon="fa-solid fa-file-invoice-dollar" max-width="760px" :prevent-close-on-overlay="n.emitiendo.value || datosAbiertos || confirmando" @close="cerrar">
    <form id="nueva-factura" class="nf" novalidate data-test="nueva-factura" @submit.prevent="onSubmit">
      <ConceptosFactura :n="n" />
      <ClienteCard v-model:cliente="n.cliente.value" ocultar-aviso titulo="Cliente" />

      <AsesorFactura v-if="n.cliente.value" :asesor="n.asesor" />
      <fieldset v-if="n.cliente.value" class="bloque" data-test="nf-cajas">
        <legend>Cajas del cliente · {{ n.seleccion.value.size }} seleccionadas</legend>
        <AppSkeleton v-if="n.cargandoCajas.value && !n.cajas.value.length" variant="card" height="56px" :count="2" gap="0.5rem" />
        <p v-else-if="!n.cajas.value.length" class="vacio">Este cliente no tiene warehouses por facturar.</p>
        <ul v-else class="cajas">
          <li v-for="p in n.cajas.value" :key="p._id">
            <label class="caja" :class="{ on: n.seleccion.value.has(p._id) }">
              <input type="checkbox" :checked="n.seleccion.value.has(p._id)" :data-test="`nf-caja-${p._id}`" @change="n.toggleCaja(p._id)" />
              <span class="caja__txt">
                <strong>{{ nombreCaja(p) }}</strong>
                <small>{{ p.contenido || 'Sin descripción' }}</small>
              </span>
              <span class="caja__peso">{{ (Number(p.pesoLb) || 0).toFixed(2) }} lb</span>
            </label>
          </li>
        </ul>
      </fieldset>

      <TarifasInvoice v-if="n.cajasElegidas.value.length" :ajustes="n.ajustes" />
      <HabitualesFactura :n="n" />
      <NuevaFacturaLineas :n="n" />
      <NuevaFacturaResumen :n="n" @datos="datosAbiertos = true" />

      <label v-if="n.preview.value" class="aviso">
        <input :checked="n.notificar.value && !!n.preview.value.cliente.email" @change="n.notificar.value = ($event.target as HTMLInputElement).checked" type="checkbox" data-test="nf-notificar" :disabled="!n.preview.value.cliente.email" />
        <span v-if="n.preview.value.cliente.email">Enviar la factura a {{ n.preview.value.cliente.email }}</span>
        <span v-else>Sin correo en los datos de facturación. Puedes agregarlo antes de emitir.</span>
      </label>

      <p v-if="n.error.value" class="error" role="alert">{{ n.error.value }}</p>
      <p v-else-if="n.bloqueo.value && n.cliente.value" class="pista" role="status">{{ n.bloqueo.value }}</p>
      <AutorizacionEnvio v-if="n.requiereAutorizacion.value" :n="n" />
    </form>

    <template #footer>
      <div class="pie">
        <AppButton variant="ghost" :disabled="n.emitiendo.value" @click="cerrar">Cancelar</AppButton>
        <AppButton type="submit" form="nueva-factura" :loading="n.revisando.value" :disabled="!!n.bloqueo.value" data-test="nf-submit">
          {{ !n.preview.value ? 'Revisar factura' : n.puedeEmitir.value ? `Emitir ${money(n.preview.value.totales.total)}` : 'Completar datos' }}
        </AppButton>
      </div>
    </template>
  </AppModal>

  <DatosFacturacionModal
    :open="datosAbiertos"
    v-model:consumidor-final="n.consumidorFinal.value"
    :perfiles="n.preview.value?.perfiles ?? []"
    :perfil-id="n.perfilId.value"
    :faltantes="n.preview.value?.faltantes ?? []"
    :consumidor-final-posible="n.preview.value?.consumidorFinalPosible ?? false"
    :guardando="n.guardandoPerfil.value"
    :validando="n.revisando.value"
    :listo="n.puedeEmitir.value"
    :total="money(n.preview.value?.totales.total ?? n.totales.value.total)"
    :casillero="n.cliente.value?.codigoCasillero ?? ''"
    @close="datosAbiertos = false"
    @elegir="n.elegirPerfil"
    @guardar="n.guardarPerfil"
    @eliminar="n.eliminarPerfil"
    @continuar="datosAbiertos = false; confirmando = n.puedeEmitir.value"
  />

  <AppConfirmModal
    :open="confirmando"
    title="Emitir factura electrónica"
    :message="`Se emitirá una factura por ${money(n.preview.value?.totales.total ?? 0)} a nombre de ${n.consumidorFinal.value && n.sinIdentificacion.value ? 'Consumidor Final' : n.preview.value?.cliente.nombreOficial ?? ''}. Se firma, se envía al SRI y no se puede deshacer desde aquí.`"
    confirm-label="Emitir factura"
    variant="info"
    loading-label="Emitiendo y enviando al SRI…"
    :confirm-loading="n.emitiendo.value"
    @cancel="confirmando = false"
    @confirm="onEmitir"
  />
</template>

<style scoped lang="scss">
@use '@/styles/tokens/colors' as *;
@use '@/styles/tokens/space' as *;
@use '@/components/ui/tones' as *;
@use './factura-libre';

.aviso { display: flex; align-items: center; gap: $space-2; min-height: 44px; overflow-wrap: anywhere;
  input { width: 18px; height: 18px; flex-shrink: 0; accent-color: $brand-orange; }
}
.nf { display: flex; flex-direction: column; gap: $space-5; min-width: 0; text-align: start; }
.cajas { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: $space-2; max-height: 260px; overflow-y: auto; overscroll-behavior: contain; }
.caja {
  display: flex; align-items: center; gap: $space-3; min-height: 56px; padding: $space-2 $space-3;
  border-radius: $radius-md; border: 1px solid rgba($ink-500, 0.2); background: $ink-850; cursor: pointer;
  input { width: 20px; height: 20px; flex: 0 0 auto; accent-color: $brand-orange; }
  &.on { border-color: $brand-orange; background: rgba($brand-orange, 0.08); }
  &__txt { display: flex; flex-direction: column; min-width: 0; flex: 1;
    strong { color: $fg-dark; font-size: 0.9rem; } small { color: $ink-400; font-size: 0.78rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } }
  &__peso { color: $ink-200; font-variant-numeric: tabular-nums; white-space: nowrap; }
}
.error { margin: 0; color: $danger-text; font-size: 0.88rem; }
.pista { margin: 0; color: $ink-400; font-size: 0.84rem; }
.pie { display: flex; justify-content: flex-end; gap: $space-3; flex-wrap: wrap; width: 100%; }
</style>
