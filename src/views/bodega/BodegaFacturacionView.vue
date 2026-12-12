<script setup lang="ts">
/**
 * Counter invoicing — the step the proposal calls "facturar en el counter".
 * The client gets the invoice by email plus a ready-to-send WhatsApp message.
 */
import { computed, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import AppSelect from '@/components/ui/AppSelect.vue'
import AppConfirmModal from '@/components/ui/AppConfirmModal.vue'
import AppButton from '@/components/ui/AppButton.vue'
import { useAuthStore } from '@/stores/auth.store'
import DatosFacturacionModal from './Facturacion/DatosFacturacionModal.vue'
import FacturaDetalleModal from './Facturacion/FacturaDetalleModal.vue'
import PaqueteDetalleModal from './Facturacion/PaqueteDetalleModal.vue'
import AnularFacturaModal from './Facturacion/AnularFacturaModal.vue'
import NuevaFacturaModal from './Facturacion/NuevaFacturaModal.vue'
import type { FacturaHistorial, PaqueteFacturable } from '@/services/facturacion.api'
import FacturacionTotales from './Facturacion/FacturacionTotales.vue'
import FacturacionTabs from './Facturacion/FacturacionTabs.vue'
import FacturacionPendientes from './Facturacion/FacturacionPendientes.vue'
import FacturacionRecibo from './Facturacion/FacturacionRecibo.vue'
import FacturacionHistorial from './Facturacion/FacturacionHistorial.vue'
import { money, useFacturacion } from './Facturacion/useFacturacion'

const f = useFacturacion()
const route = useRoute()
const auth = useAuthStore()
const confirming = ref(false)

/** Cambiar el IVA es cosa de finanzas; el counter lo ve pero no lo toca. */
const puedeCambiarIva = computed(() => ['admin', 'gerencia', 'superadmin'].includes(auth.userRole ?? ''))

/** Opciones del selector propio de la app (nada de desplegables del navegador). */
const ivaOpciones = computed(() => f.ivaOpciones.value.map((pct) => ({ value: String(pct), label: `${pct} %` })))

function onCambiarIva(value: string) {
  const pct = Number(value)
  if (Number.isFinite(pct) && pct !== f.ivaPorcentaje.value) f.cambiarIva(pct)
}
const completando = ref(false)

/** Anular libera cajas ya cobrables: lo decide finanzas, no el counter. */
const puedeAnular = computed(() => ['admin', 'gerencia', 'superadmin'].includes(auth.userRole ?? ''))
const porAnular = ref<FacturaHistorial | null>(null)

async function onAnular(motivo: string) {
  if (porAnular.value && (await f.anular(porAnular.value._id, motivo))) porAnular.value = null
}

/** Hay una selección válida de un solo cliente, pero le falta algo obligatorio. */
const faltanDatos = computed(
  () => f.seleccionados.value.length > 0 && !f.clientesDistintos.value && !!f.validacion.value && f.faltantesRequeridos.value.length > 0,
)

/** «Emitir»: si falta algo, primero el formulario; si no, directo a confirmar. */
function onEmitirClick() {
  if (faltanDatos.value) abrirDatos(true)
  else confirming.value = true
}

/** Guardar un perfil (nuevo o editado) desde el modal de datos de facturación. */
async function onGuardarPerfil(perfilId: string | null, datos: Parameters<typeof f.guardarPerfil>[1]) {
  const ok = await f.guardarPerfil(perfilId, datos)
  if (ok && f.puedeFacturar.value && abiertoPorFalta.value) {
    completando.value = false
    confirming.value = true
  }
}

/** Si el modal se abrió porque faltaba algo, al resolverlo sigue solo a emitir. */
const abiertoPorFalta = ref(false)

function abrirDatos(porFalta: boolean) {
  abiertoPorFalta.value = porFalta
  completando.value = true
}

function continuarDesdeModal() {
  if (!f.puedeFacturar.value) return
  completando.value = false
  confirming.value = true
}

// Desde Ingreso de carga se llega con ?q=<casillero>&sel=<WR>: el cliente ya
// buscado y la caja marcada, para facturar sin volver a escribir nada.
onMounted(() => {
  const q = typeof route.query.q === 'string' ? route.query.q : ''
  const sel = typeof route.query.sel === 'string' ? route.query.sel : ''
  if (q || sel) f.iniciarDesde({ q, sel })
  else f.cargarPendientes()
  f.cargarHistorial()
})

/** Por qué no se puede emitir todavía, en una frase. */
const motivoBloqueo = computed(() => {
  if (!f.validacion.value) return ''
  if (f.validacion.value.yaFacturados.length) return `Ya tienen factura: ${f.validacion.value.yaFacturados.join(', ')}.`
  const req = f.faltantesRequeridos.value
  if (!req.length) return ''
  return req.length === 1 ? req[0]!.mensaje : `Faltan ${req.length} datos del cliente para poder emitir.`
})

/** «Nueva factura» (factura libre): al emitirse se ve en Facturadas, abierta en detalle. */
const nuevaAbierta = ref(false)
const iniciales = ref<PaqueteFacturable[]>([])
function onLibreEmitida(facturaId: string) {
  nuevaAbierta.value = false
  f.vista.value = 'facturadas'
  Promise.all([f.cargarHistorial(), f.cargarPendientes()])
  f.abrirFactura(facturaId)
}

/** Desde el detalle de una caja: la deja como única selección y va a emitir. */
function facturarDesdeDetalle(p: PaqueteFacturable) {
  f.paqueteAbierto.value = null
  f.limpiar()
  f.toggle(p._id)
  f.vista.value = 'pendientes'
}

const nombreEnFactura = computed(() => (f.consumidorFinal.value && f.sinIdentificacion.value ? 'Consumidor Final' : f.cliente.value.nombre))

/** Quitar un perfil de facturación del cliente pide confirmación antes. */
const perfilPorQuitar = ref<string | null>(null)
const quitandoPerfil = ref(false)
const perfilPorQuitarNombre = computed(() => f.perfiles.value.find((p) => p.id === perfilPorQuitar.value)?.razonSocial || 'este perfil')

async function onQuitarPerfil() {
  if (!perfilPorQuitar.value) return
  quitandoPerfil.value = true
  await f.eliminarPerfil(perfilPorQuitar.value)
  quitandoPerfil.value = false
  perfilPorQuitar.value = null
}

async function onEmitir() {
  if (await f.emitir()) confirming.value = false
}
</script>

<template>
  <div class="fact">
    <header class="head">
      <div>
        <h1 class="shell-dup">Facturación en counter</h1>
        <p>Selecciona los paquetes, revisa el total y emite la factura electrónica a Contifico.</p>
        <AppButton class="nueva" data-test="nueva-factura-btn" @click="iniciales = []; nuevaAbierta = true"><i class="fa-solid fa-plus" aria-hidden="true" /> Nueva factura</AppButton>
      </div>
      <div class="iva" data-test="iva-global">
        <span class="iva__label">IVA del flete</span>
        <AppSelect
          v-if="puedeCambiarIva"
          class="iva__select"
          :model-value="String(f.ivaPorcentaje.value)"
          :options="ivaOpciones"
          :disabled="f.guardandoIva.value"
          data-test="iva-select"
          @update:model-value="onCambiarIva"
        />
        <strong v-else class="iva__valor" data-test="iva-valor">{{ f.ivaPorcentaje.value }} %</strong>
        <small>Global: aplica a todas las facturas. El arancel no lleva IVA.</small>
      </div>
    </header>

    <FacturacionTabs :f="f" />

    <FacturacionPendientes :f="f" />

    <Transition name="bar">
      <FacturacionTotales
        v-if="f.seleccionados.value.length && f.vista.value === 'pendientes'"
        :cliente="f.cliente.value"
        :totales="f.totales.value"
        :clientes-distintos="f.clientesDistintos.value"
        :puede-facturar="f.puedeFacturar.value"
        :faltan-datos="faltanDatos"
        :validando="f.validando.value"
        :motivo-bloqueo="motivoBloqueo"
        :consumidor-final="f.consumidorFinal.value && f.sinIdentificacion.value"
        :iva-porcentaje="f.ivaPorcentaje.value"
        @editar="iniciales = f.seleccionados.value; nuevaAbierta = true"
        @emitir="onEmitirClick"
        @datos="abrirDatos(false)"
      />
    </Transition>

    <Transition name="bar">
      <FacturacionRecibo
        v-if="f.lastFactura.value"
        :factura="f.lastFactura.value"
        :sincronizando="f.sincronizando.value"
        @sri="f.actualizarSri"
      />
    </Transition>

    <DatosFacturacionModal
      :open="completando"
      v-model:consumidor-final="f.consumidorFinal.value"
      :perfiles="f.perfiles.value"
      :perfil-id="f.perfilId.value"
      :faltantes="f.faltantes.value"
      :consumidor-final-posible="f.consumidorFinalPosible.value"
      :guardando="f.guardandoCliente.value"
      :validando="f.validando.value"
      :listo="f.puedeFacturar.value"
      :total="money(f.totales.value.totalGeneral)"
      :casillero="f.cliente.value.casillero"
      @close="completando = false"
      @elegir="f.elegirPerfil"
      @guardar="onGuardarPerfil"
      @eliminar="perfilPorQuitar = $event"
      @continuar="continuarDesdeModal"
    />

    <FacturacionHistorial :f="f" :puede-anular="puedeAnular" @anular="porAnular = $event" />

    <AnularFacturaModal :factura="porAnular" :anulando="f.anulando.value" @close="porAnular = null" @confirmar="onAnular" />

    <FacturaDetalleModal
      :open="!!f.facturaAbierta.value || f.cargandoDetalle.value"
      :factura="f.facturaAbierta.value"
      :cargando="f.cargandoDetalle.value"
      :sincronizando="!!f.facturaAbierta.value && f.sincronizandoId.value === f.facturaAbierta.value._id"
      @close="f.facturaAbierta.value = null"
      @sri="f.facturaAbierta.value && f.actualizarSriDe(f.facturaAbierta.value._id)"
    />

    <NuevaFacturaModal :seleccion="iniciales" :open="nuevaAbierta" :tarifas="f.tarifas.value" @close="nuevaAbierta = false" @emitida="onLibreEmitida" />

    <PaqueteDetalleModal :paquete="f.paqueteAbierto.value" @close="f.paqueteAbierto.value = null" @facturar="facturarDesdeDetalle" />

    <AppConfirmModal
      :open="confirming"
      title="Emitir factura electrónica"
      :message="`Se emitirá una factura por ${money(f.totales.value.totalGeneral)} a nombre de ${nombreEnFactura} (IVA ${f.ivaPorcentaje.value} % sobre el flete). Se firma, se envía al SRI y no se puede deshacer desde aquí.`"
      confirm-label="Emitir factura"
      variant="info"
      loading-label="Emitiendo y enviando al SRI…"
      :confirm-loading="f.emitting.value"
      @cancel="confirming = false"
      @confirm="onEmitir"
    />

    <AppConfirmModal
      :open="!!perfilPorQuitar"
      title="Quitar datos de facturación"
      :message="`Se quitará «${perfilPorQuitarNombre}» de los datos de facturación del cliente. Las facturas ya emitidas no cambian.`"
      confirm-label="Quitar"
      loading-label="Quitando…"
      :confirm-loading="quitandoPerfil"
      @cancel="perfilPorQuitar = null"
      @confirm="onQuitarPerfil"
    />
  </div>
</template>

<style scoped lang="scss">
@use '@/styles/tokens/colors' as *;
@use '@/styles/tokens/space' as *;
@use '@/styles/tokens/motion' as *;

.fact {
  display: flex;
  flex-direction: column;
  gap: $space-5;
}

.head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: $space-4;
  flex-wrap: wrap;
  h1 { margin: 0 0 $space-1; font-size: 1.5rem; }
  p { margin: 0; color: $ink-400; font-size: 0.9rem; }
  .nueva { margin-top: $space-3; }
}

.iva {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: $space-3 $space-4;
  border-radius: $radius-md;
  border: 1px solid rgba($brand-orange, 0.3);
  background: rgba($brand-orange, 0.06);
  min-width: 220px;

  &__label { color: $ink-400; font-size: 0.72rem; text-transform: uppercase; letter-spacing: 0.06em; }
  &__select { width: 100%; }
  &__valor { font-size: 1.2rem; color: $brand-orange-text; }
  small { color: $ink-400; font-size: 0.74rem; }
}

.bar-enter-active, .bar-leave-active { transition: opacity $dur-fast ease, transform $dur-base $ease-out-expo; }
.bar-enter-from, .bar-leave-to { opacity: 0; transform: translateY(12px); }
@media (prefers-reduced-motion: reduce) { .bar-enter-active, .bar-leave-active { transition: none; } }
</style>
