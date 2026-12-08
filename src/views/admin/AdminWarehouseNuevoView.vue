<script setup lang="ts">
/**
 * Nuevo warehouse: el ingreso de carga caja por caja, hecho en CourierBox en
 * vez de "Crear Warehouse" de Tracking Premium. El número (WR) lo asigna el
 * backend al guardar, siguiendo la secuencia de TP.
 */
import { computed, nextTick, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AppButton from '@/components/ui/AppButton.vue'
import AppConfirmModal from '@/components/ui/AppConfirmModal.vue'
import AppModal from '@/components/ui/AppModal.vue'
import BasicosCard from './Warehouses/Nuevo/BasicosCard.vue'
import ClienteCard from './Warehouses/Nuevo/ClienteCard.vue'
import PiezasTabla from './Warehouses/Nuevo/PiezasTabla.vue'
import { useNuevoWarehouse } from './Warehouses/Nuevo/useNuevoWarehouse'
import type { Warehouse } from '@/services/paquetes.api'

const w = useNuevoWarehouse()
const route = useRoute()
const router = useRouter()
const listaUrl = computed(() => (route.path.startsWith('/bodega') ? '/bodega/warehouses' : '/admin/warehouses'))

const basicosRef = ref<InstanceType<typeof BasicosCard> | null>(null)
const shipperRef = ref<InstanceType<typeof ClienteCard> | null>(null)
const errorBox = ref<HTMLElement | null>(null)
const confirmarCancelar = ref(false)
const exito = ref(false)
/** El último guardado con «Guardar y nuevo», para imprimir su etiqueta sin buscarlo. */
const ultimo = ref<Warehouse | null>(null)

const sucio = computed(() => Boolean(w.shipper.value || w.destinatario.value || w.basicos.firmaNombre || w.piezas.piezas.value.some((p) => p.tracking || p.pesoLb || p.largo)))
const errorDe = (texto: string) => (w.intentado.value && w.error.value === texto ? texto : '')

async function guardar(yNuevo: boolean) {
  const p = await w.guardar()
  if (!p) {
    await nextTick()
    errorBox.value?.focus()
    return
  }
  if (!yNuevo) return void (exito.value = true)
  ultimo.value = p
  reiniciar()
}

function reiniciar() {
  w.nuevo()
  basicosRef.value?.limpiarFirma()
  exito.value = false
  nextTick(() => shipperRef.value?.focus())
}

function cancelar() {
  if (sucio.value) confirmarCancelar.value = true
  else router.push(listaUrl.value)
}
</script>

<template>
  <div class="nw">
    <header class="nw__head">
      <div>
        <h1 class="shell-dup">Nuevo warehouse</h1>
        <p>Ingreso de carga caja por caja. El número de warehouse se asigna al guardar.</p>
      </div>
      <div v-if="ultimo" class="nw__ultimo" role="status" data-test="ultimo">
        <span>Guardado <strong>{{ ultimo.wr }}</strong></span>
        <button type="button" class="nw__link" @click="w.imprimirEtiqueta(ultimo)"><i class="fa-solid fa-print" aria-hidden="true" /> Imprimir etiqueta</button>
      </div>
    </header>

    <form class="nw__form" novalidate @submit.prevent="guardar(false)">
      <div class="nw__clientes">
        <ClienteCard ref="shipperRef" v-model:cliente="w.shipper.value" v-model:notificar="w.notificarShipper.value" titulo="Shipper" :error="errorDe('Elige el shipper')" />
        <ClienteCard v-model:cliente="w.destinatario.value" v-model:notificar="w.notificarDestinatario.value" titulo="Destinatario" :error="errorDe('Elige el destinatario')" />
      </div>

      <BasicosCard ref="basicosRef" :basicos="w.basicos" :agentes="w.agentes.value" :agencias="w.agencias.value" :error-firma="errorDe('Indica la persona que firma')" />

      <PiezasTabla :ctl="w.piezas" :mostrar-errores="w.intentado.value" />

      <p v-if="w.error.value" ref="errorBox" class="nw__error" role="alert" tabindex="-1" data-test="error">
        <i class="fa-solid fa-circle-exclamation" aria-hidden="true" /> {{ w.error.value }}
      </p>

      <footer class="nw__foot">
        <dl class="nw__tot" aria-live="polite" data-test="totales">
          <div><dt>Piezas</dt><dd>{{ w.piezas.totales.value.piezas }}</dd></div>
          <div><dt>Peso</dt><dd>{{ w.piezas.totales.value.pesoLb.toFixed(2) }} lb</dd></div>
          <div><dt>Volumen</dt><dd>{{ w.piezas.totales.value.volumenFt3.toFixed(2) }} ft³</dd></div>
          <div><dt>Peso vol.</dt><dd>{{ w.piezas.totales.value.pesoVolLb.toFixed(2) }} lb</dd></div>
        </dl>
        <AppButton variant="ghost" @click="cancelar">Cancelar</AppButton>
        <AppButton variant="outline" :disabled="w.guardando.value" data-test="guardar-nuevo" @click="guardar(true)">Guardar y nuevo</AppButton>
        <AppButton type="submit" :loading="w.guardando.value" data-test="guardar">Guardar</AppButton>
      </footer>
    </form>

    <AppModal :show="exito && !!w.guardado.value" title="Warehouse guardado" icon="fa-solid fa-check" icon-variant="success" max-width="600px" fit-content @close="reiniciar">
      <p class="nw__exito" data-test="exito">
        Quedó con el número <strong>{{ w.guardado.value?.wr }}</strong> · {{ w.piezas.totales.value.piezas }} pieza(s) · {{ w.piezas.totales.value.pesoLb.toFixed(2) }} lb
      </p>
      <template #footer>
        <AppButton variant="ghost" :as="'router-link'" :to="listaUrl">Ver warehouses</AppButton>
        <AppButton variant="outline" @click="reiniciar">Nuevo warehouse</AppButton>
        <AppButton data-test="imprimir" @click="w.imprimirEtiqueta(w.guardado.value!)">Imprimir etiqueta</AppButton>
      </template>
    </AppModal>

    <AppConfirmModal
      :open="confirmarCancelar"
      title="¿Descartar este warehouse?"
      message="Lo que llenaste no se guardará."
      confirm-label="Descartar"
      cancel-label="Seguir editando"
      variant="warning"
      @cancel="confirmarCancelar = false"
      @confirm="router.push(listaUrl)"
    />
  </div>
</template>

<style scoped lang="scss">
@use '@/styles/tokens/colors' as *;
@use '@/styles/tokens/space' as *;

.nw { display: flex; flex-direction: column; gap: $space-5; padding-bottom: $space-8; }
.nw__head { display: flex; justify-content: space-between; align-items: flex-end; gap: $space-4; flex-wrap: wrap;
  h1 { margin: 0; font-size: 1.5rem; } p { margin: 4px 0 0; color: $ink-400; font-size: 0.9rem; } }
.nw__ultimo { display: flex; align-items: center; gap: $space-3; padding: $space-2 $space-4; border-radius: $radius-pill; background: rgba($signal-green, 0.12); border: 1px solid rgba($signal-green, 0.4); color: $ink-200; font-size: 0.85rem;
  strong { color: $fg-dark; font-family: 'JetBrains Mono', ui-monospace, monospace; } }
.nw__link { background: none; border: none; padding: 0; color: $brand-orange-text; font: inherit; font-weight: 600; cursor: pointer; &:hover { text-decoration: underline; } }
.nw__form { display: flex; flex-direction: column; gap: $space-4; }
.nw__clientes { display: grid; grid-template-columns: repeat(auto-fit, minmax(18rem, 1fr)); gap: $space-4; }
.nw__error { margin: 0; padding: $space-3 $space-4; border-radius: $radius-md; background: rgba($signal-red, 0.1); border: 1px solid rgba($signal-red, 0.4); color: $fg-dark; font-size: 0.9rem;
  i { color: $signal-red-text; } &:focus-visible { outline: 2px solid $signal-red; outline-offset: 2px; } }
.nw__foot { position: sticky; bottom: 0; z-index: 2; display: flex; justify-content: flex-end; align-items: center; gap: $space-3; flex-wrap: wrap; padding: $space-3 $space-4; border-radius: $radius-lg; background: $ink-900; border: 1px solid rgba($ink-500, 0.2); box-shadow: 0 -8px 24px rgba(0, 0, 0, 0.18); }
.nw__tot { display: flex; gap: $space-5; margin: 0 auto 0 0; flex-wrap: wrap;
  dt { color: $ink-400; font-size: 0.72rem; } dd { margin: 0; color: $fg-dark; font-weight: 700; font-variant-numeric: tabular-nums; } }
// Phone: totals on one line and the three actions side by side, so the sticky bar stays short.
@media (max-width: 560px) {
  .nw__foot { gap: $space-2; padding: $space-2 $space-3; > :not(dl) { flex: 1 1 0; min-width: 0; padding-inline: $space-2; } }
  .nw__tot { flex-basis: 100%; justify-content: space-between; gap: $space-3; }
}
.nw__exito { margin: $space-3 0 0; color: $ink-200; text-align: center; strong { color: $fg-dark; font-family: 'JetBrains Mono', ui-monospace, monospace; } }
</style>
