<script setup lang="ts">
/**
 * Ingreso de carga.
 *
 * El manifiesto por vuelo llega en Excel, una fila por caja, con el cliente
 * escrito a mano. Aquí se sube ese archivo y cada caja queda colgada de su
 * cliente: si el nombre ya existe se reutiliza, si no, se crea. Elegir el
 * archivo muestra primero qué va a pasar; donde el nombre no cuadró solo, el
 * operador lo vincula a mano; nada se escribe hasta confirmar.
 */
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import AppConfirmModal from '@/components/ui/AppConfirmModal.vue'
import type { FilaIngreso } from '@/services/ingreso_carga.api'
import AppFileUpload from '@/components/ui/AppFileUpload.vue'
import AppSkeleton from '@/components/ui/AppSkeleton.vue'
import CajaManualModal from './IngresoCarga/CajaManualModal.vue'
import IngresoCargaStats from './IngresoCarga/IngresoCargaStats.vue'
import IngresoCargaTabla from './IngresoCarga/IngresoCargaTabla.vue'
import VincularClienteModal from './IngresoCarga/VincularClienteModal.vue'
import { useIngresoCarga } from './IngresoCarga/useIngresoCarga'

const props = defineProps<{ esBodega?: boolean }>()
const facturacion = computed(() => props.esBodega ? '/bodega/facturacion' : '/admin/facturacion')
const ic = useIngresoCarga()
const router = useRouter()
const hayPendientes = computed(() => ic.resumen.value.sinCliente > 0 || ic.resumen.value.errores.length > 0 || !ic.resumen.value.cajas)

/** A Facturación con el cliente ya buscado y esa caja marcada. */
function facturar(fila: FilaIngreso) {
  router.push({ path: facturacion.value, query: { q: fila.casillero, sel: fila.wr } })
}

function irAFacturacion() {
  router.push({ path: facturacion.value })
}

/** Las cajas que quedaron guardadas en este ingreso, para sacar sus etiquetas de una. */
const idsGuardados = computed(() => (ic.vista.value?.filas ?? []).map((f) => f.paqueteId).filter((id): id is string => !!id))

function imprimirEtiquetas() {
  if (!idsGuardados.value.length) return
  const url = router.resolve({ name: 'EtiquetasPrint', query: { ids: idsGuardados.value.join(',') } }).href
  window.open(url, '_blank', 'noopener')
}

// Before applying, starting over throws away the preview, manual boxes and hand-made links.
const descartando = ref(false)
function empezarDeNuevo() {
  if (ic.aplicado.value) ic.reiniciar()
  else descartando.value = true
}

function mensajeConfirmacion() {
  const r = ic.resumen.value
  const partes = [
    r.paquetesActualizados
      ? `Se registran ${r.paquetesNuevos} cajas nuevas y se actualizan ${r.paquetesActualizados} que ya existían (no se duplican)`
      : `Se registran ${r.cajas} cajas`,
    r.clientesCreados ? `se crean ${r.clientesCreados} clientes nuevos` : '',
    r.vinculados ? `${r.vinculados} quedan vinculadas a mano` : '',
    r.sinCliente ? `${r.sinCliente} van a Homologación` : '',
  ].filter(Boolean)
  const destino = ic.numero.value ? `Recepción ${ic.numero.value}.` : 'Las cajas nuevas quedarán sin recepción.'
  return `${destino} ${partes.join(', ')}. Esta acción escribe en la base de clientes y paquetes.`
}
</script>

<template>
  <div class="ingreso">
    <header class="head">
      <div v-if="!ic.aplicado.value" class="recepcion">
        <label class="field">
          <span>Número de recepción (opcional)</span>
          <input
            v-model="ic.recepcion.value"
            type="text"
            autocomplete="off"
            placeholder="Ej. 0001"
            data-test="recepcion-numero"
            :disabled="ic.cargando.value || ic.aplicando.value || ic.confirmando.value"
            :aria-invalid="!!ic.errorRecepcion.value"
            aria-describedby="ayuda-recepcion"
            @blur="ic.recepcion.value = ic.numero.value"
          />
        </label>
        <p id="ayuda-recepcion" aria-live="polite">
          <strong v-if="ic.errorRecepcion.value">{{ ic.errorRecepcion.value }}</strong>
          <template v-else>Usa el mismo número para todas las cajas de esta entrega. Administración registra el costo en Recepciones.</template>
        </p>
        <button
          v-if="ic.revisarNumero.value" type="button" class="btn ghost" data-test="revisar-recepcion"
          :disabled="!!ic.errorRecepcion.value || ic.cargando.value" @click="ic.previsualizar(true)"
        >
          Revisar cajas con el nuevo número
        </button>
      </div>
      <div class="head__acciones">
        <button v-if="!ic.aplicado.value" type="button" class="btn primary" data-test="abrir-manual" :disabled="ic.cargando.value || ic.aplicando.value" @click="ic.cajaModalAbierta.value = true">
          <i class="fa-solid fa-plus" aria-hidden="true" /> Ingresar caja una a una
        </button>
        <Transition name="fade-up">
          <button v-if="ic.archivo.value || ic.cajasManuales.value.length || ic.aplicado.value" type="button" class="btn ghost" data-test="nuevo-ingreso" :disabled="ic.cargando.value || ic.aplicando.value" @click="empezarDeNuevo">
            <i class="fa-solid fa-rotate-left" aria-hidden="true" /> {{ ic.aplicado.value ? 'Nuevo ingreso' : 'Empezar de nuevo' }}
          </button>
        </Transition>
      </div>
    </header>

    <Transition name="fade-up" mode="out-in">
      <section v-if="!ic.aplicado.value && ic.modo.value === 'archivo'" class="panel" key="upload">
        <AppFileUpload
          v-model="ic.archivo.value"
          label="Manifiesto de ingreso de carga"
          hint="Excel TMA (Shipper | Name y Consignee Name) o Ingreso de carga (BOX ID y CLIENTE). Sube el archivo original sin cambiar las columnas."
          accept=".xlsx,.xls"
          :disabled="ic.cargando.value || ic.aplicando.value"
          :error="ic.errorArchivo.value"
        />
      </section>
    </Transition>

    <Transition name="fade-up">
      <section v-if="ic.modo.value === 'manual' && !ic.aplicado.value && ic.cajasManuales.value.length" class="banner manual" data-test="manual-resumen">
        <i class="fa-solid fa-pen-to-square" aria-hidden="true" />
        <div>
          <strong>{{ ic.cajasManuales.value.length }} caja(s) ingresadas a mano.</strong>
          <span v-if="ic.vista.value">Revisa las cajas y sus clientes antes de confirmar.</span>
          <span class="banner__acciones">
            <button v-if="!ic.vista.value" type="button" class="btn ghost sm" data-test="revisar-lote"
              :disabled="ic.cargando.value" @click="ic.previsualizarManual()">
              Revisar cajas
            </button>
            <button type="button" class="btn ghost sm" :disabled="ic.cargando.value || ic.aplicando.value" @click="ic.cajaModalAbierta.value = true">
              <i class="fa-solid fa-plus" aria-hidden="true" /> Agregar otra caja
            </button>
          </span>
        </div>
      </section>
    </Transition>

    <div v-if="ic.cargando.value" aria-busy="true">
      <AppSkeleton variant="card" height="88px" :count="4" gap="0.75rem" />
    </div>

    <Transition name="fade-up" appear>
      <div v-if="!ic.cargando.value && ic.vista.value" class="resultado">
        <Transition name="fade-up">
          <section
            v-if="ic.aplicado.value"
            class="banner"
            :class="{ 'con-pendientes': hayPendientes }"
            data-test="banner-aplicado"
          >
            <i class="fa-solid" :class="hayPendientes ? 'fa-triangle-exclamation' : 'fa-circle-check'" aria-hidden="true" />
            <div>
              <strong>{{ ic.resumen.value.cajas ? 'Carga ingresada.' : 'No se registraron cajas.' }}</strong>
              <template v-if="ic.numero.value && idsGuardados.length">
                <span v-if="esBodega">Recepción {{ ic.numero.value }}</span>
                <RouterLink v-else :to="{ path: '/admin/recepciones', query: { numero: ic.numero.value } }" data-test="ver-recepcion">
                  Ver recepción {{ ic.numero.value }}
                </RouterLink>
              </template>
              {{ ic.resumen.value.cajas }} cajas registradas y {{ ic.resumen.value.clientesCreados }} clientes nuevos<template v-if="ic.resumen.value.vinculados">, {{ ic.resumen.value.vinculados }} vinculadas a mano</template>.
              <template v-if="ic.resumen.value.sinCliente > 0">
                {{ ic.resumen.value.sinCliente }} cajas venían sin nombre de cliente y esperan en
                <span v-if="esBodega">Homologación</span>
                <RouterLink v-else to="/admin/homologacion">Homologación</RouterLink>.
              </template>
              <span class="banner__acciones">
                <button v-if="idsGuardados.length" type="button" class="btn primary sm" data-test="imprimir-etiquetas" @click="imprimirEtiquetas">
                  <i class="fa-solid fa-print" aria-hidden="true" /> Imprimir {{ idsGuardados.length }} etiqueta(s)
                </button>
                <button type="button" class="btn primary sm" data-test="ir-facturacion" @click="irAFacturacion">
                  <i class="fa-solid fa-file-invoice-dollar" aria-hidden="true" /> Ir a Facturación
                </button>
                <small>O pulsa «Facturar» en la caja que quieras: te lleva con el cliente ya buscado.</small>
              </span>
            </div>
          </section>
        </Transition>

        <Transition name="fade-up">
          <section v-if="!ic.aplicado.value && ic.resumen.value.paquetesActualizados > 0" class="banner con-pendientes" data-test="aviso-duplicados">
            <i class="fa-solid fa-triangle-exclamation" aria-hidden="true" />
            <div>
              <strong>{{ ic.resumen.value.paquetesActualizados }} de {{ ic.resumen.value.totalFilas }} cajas ya estaban registradas.</strong>
              <template v-if="ic.resumen.value.paquetesNuevos === 0">Este archivo ya se cargó antes.</template>
              <template v-else>Parte de este archivo ya se cargó antes.</template>
              Están marcadas como <em>Ya registrada</em>: al confirmar se actualizan con lo que trae el Excel, <strong>no se duplican</strong>. Si ya tienen factura, no se tocan.
            </div>
          </section>
        </Transition>

        <IngresoCargaStats :resumen="ic.resumen.value" :aplicado="ic.aplicado.value" />

        <ul v-if="ic.resumen.value.errores.length" class="errores" data-test="errores">
          <li v-for="(e, i) in ic.resumen.value.errores" :key="i"><i class="fa-solid fa-circle-exclamation" aria-hidden="true" /> {{ e }}</li>
        </ul>

        <IngresoCargaTabla
          :filas="ic.vista.value.filas"
          :aplicado="ic.aplicado.value"
          :resaltada="ic.recienCambiada.value"
          @vincular="ic.abrirVincular"
          @facturar="facturar"
        />

        <Transition name="fade-up">
          <footer v-if="!ic.aplicado.value" class="acciones">
            <p v-if="ic.revisarNumero.value || ic.errorRecepcion.value">Revisa el número de recepción antes de confirmar el ingreso.</p>
            <p v-else-if="!ic.resumen.value.cajas">No hay cajas disponibles para ingresar.</p>
            <p v-else>
              Al confirmar se crean <strong>{{ ic.resumen.value.clientesCreados }}</strong> clientes y se registran
              <strong>{{ ic.resumen.value.cajas }}</strong> cajas<template v-if="ic.numero.value"> en la recepción <strong>{{ ic.numero.value }}</strong></template><template v-if="ic.resumen.value.vinculados">, {{ ic.resumen.value.vinculados }} vinculadas a mano</template>.
            </p>
            <button
              type="button"
              class="btn primary"
              :disabled="!ic.puedeAplicar.value"
              data-test="confirmar"
              @click="ic.confirmando.value = true"
            >
              <i class="fa-solid fa-file-import" aria-hidden="true" />
              Confirmar ingreso
            </button>
          </footer>
        </Transition>
      </div>
    </Transition>


    <CajaManualModal
      :open="ic.cajaModalAbierta.value"
      :cajas="ic.cajasManuales.value"
      @close="ic.cajaModalAbierta.value = false"
      @agregar="ic.agregarCajaManual"
      @quitar="ic.quitarCajaManual"
      @ver="() => { ic.cajaModalAbierta.value = false; ic.previsualizarManual() }"
    />

    <VincularClienteModal
      :fila="ic.filaEnEdicion.value"
      @close="ic.cerrarVincular"
      @vincular="(c) => ic.filaEnEdicion.value && ic.vincular(ic.filaEnEdicion.value, c)"
      @crear="() => ic.filaEnEdicion.value && ic.marcarComoNuevo(ic.filaEnEdicion.value)"
    />

    <AppConfirmModal
      :open="ic.confirmando.value"
      title="¿Ingresar esta carga?"
      :message="mensajeConfirmacion()"
      confirm-label="Sí, ingresar"
      loading-label="Ingresando…"
      variant="info"
      :confirm-loading="ic.aplicando.value"
      @cancel="ic.confirmando.value = false"
      @confirm="ic.aplicar"
    />

    <AppConfirmModal
      :open="descartando"
      title="¿Empezar de nuevo?"
      message="Se descartan el número de recepción, la vista previa, las cajas ingresadas a mano y los clientes que vinculaste en esta pantalla. Nada de esto se guardó todavía."
      confirm-label="Sí, descartar"
      variant="warning"
      @cancel="descartando = false"
      @confirm="() => { descartando = false; ic.reiniciar() }"
    />
  </div>
</template>

<style scoped lang="scss">
@use './IngresoCarga/ingreso-carga-view';
</style>
