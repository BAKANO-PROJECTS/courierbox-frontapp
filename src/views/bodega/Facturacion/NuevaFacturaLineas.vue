<script setup lang="ts">
/** «Incluir servicio» / «Incluir ítem», más descuento, seguro y vencimiento. */
import ServicioEnvio from './ServicioEnvio.vue'
import { porUnidad } from './envio'
import AppButton from '@/components/ui/AppButton.vue'
import AppDatePicker from '@/components/ui/AppDatePicker.vue'
import { hoyEcuador } from './facturaLibre.calculo'
import type { FacturaLibre } from './useFacturaLibre'

defineProps<{ n: FacturaLibre }>()

const ETIQUETA = { courier: 'Envío', servicio: 'Servicio', item: 'Ítem', delivery: 'Delivery' } as const
</script>

<template>
  <fieldset class="bloque" data-test="nf-lineas">
    <legend>Servicios e ítems</legend>
    <p v-if="!n.lineas.value.length" class="vacio">Agrega aquí otros servicios o ítems.</p>
    <ul class="lineas">
      <li v-for="(l, i) in n.lineas.value" :key="l.key" class="linea" :data-test="`nf-linea-${i}`">
        <ServicioEnvio v-if="l.tipo === 'courier'" :envio="l.envio" declarado @cambio="n.cambiarEnvio(l, $event)" />
        <div v-else class="campo linea__desc">
          <label :for="`nf-desc-${l.key}`">{{ ETIQUETA[l.tipo] }} {{ i + 1 }} · descripción</label>
          <select v-if="l.tipo === 'delivery'" :id="`nf-desc-${l.key}`" v-model="l.descripcion" required @change="l.gravaIva = l.descripcion !== 'Delivery'">
            <option value="Delivery">DLV001 · Delivery · IVA 0 %</option>
            <option>DELIVERY AIRPORT</option>
            <option>ALMACENAJE APROX + DELIVERY</option>
          </select>
          <input v-else :id="`nf-desc-${l.key}`" v-model="l.descripcion" type="text" maxlength="200" required enterkeyhint="next" />
        </div>
        <div class="campo linea__num">
          <label :for="`nf-cant-${l.key}`">{{ l.tipo === 'courier' ? porUnidad(l.envio.mercaderia) ? 'Unidades' : 'Libras' : 'Cantidad' }}</label>
          <input :id="`nf-cant-${l.key}`" v-model="l.cantidad" type="text" inputmode="decimal" autocomplete="off" required />
        </div>
        <div class="campo linea__num">
          <label :for="`nf-precio-${l.key}`">{{ l.tipo === 'courier' ? porUnidad(l.envio.mercaderia) ? 'Tarifa ($/unidad)' : 'Tarifa ($/lb)' : 'Precio unit. ($)' }}</label>
          <input :id="`nf-precio-${l.key}`" v-model="l.precioUnitario" type="text" inputmode="decimal" autocomplete="off" placeholder="0.00" required />
        </div>
        <strong v-if="l.tipo === 'delivery' && l.descripcion === 'Delivery'" class="check">IVA 0 %</strong>
        <label v-else class="check"><input v-model="l.gravaIva" type="checkbox" /> IVA {{ n.ivaPorcentaje.value }} %</label>
        <button type="button" class="quitar" :aria-label="`Quitar ${ETIQUETA[l.tipo].toLowerCase()} ${i + 1}`" @click="n.quitarLinea(l.key)">
          <i class="fa-solid fa-trash" aria-hidden="true" />
        </button>
      </li>
    </ul>
    <div class="acciones">
      <AppButton variant="outline" size="sm" @click="n.agregarLinea('courier')">Otro envío</AppButton>
      <AppButton variant="outline" size="sm" @click="n.agregarLinea('delivery')">Otro delivery</AppButton>
      <AppButton variant="outline" size="sm" data-test="nf-incluir-servicio" @click="n.agregarLinea('servicio')"><i class="fa-solid fa-plus" aria-hidden="true" /> Incluir servicio</AppButton>
      <AppButton variant="outline" size="sm" data-test="nf-incluir-item" @click="n.agregarLinea('item')"><i class="fa-solid fa-plus" aria-hidden="true" /> Incluir ítem</AppButton>
    </div>
  </fieldset>

  <fieldset class="bloque">
    <legend>Descuento, seguro y vencimiento</legend>
    <div class="fila">
      <div class="campo">
        <label for="nf-descuento">Descuento (%)</label>
        <input id="nf-descuento" v-model="n.descuento.value" type="text" inputmode="decimal" autocomplete="off" placeholder="0" aria-describedby="nf-descuento-h" data-test="nf-descuento" />
        <small id="nf-descuento-h" class="hint">Se aplica a todas las líneas.</small>
      </div>
      <div class="campo">
        <label for="nf-seguro">Seguro ($)</label>
        <input id="nf-seguro" v-model="n.seguro.monto" type="text" inputmode="decimal" autocomplete="off" placeholder="0.00" data-test="nf-seguro" />
        <label class="check"><input v-model="n.seguro.gravaIva" type="checkbox" /> Con IVA</label>
      </div>
      <div class="campo">
        <span>Vence</span>
        <AppDatePicker v-model="n.vencimiento.value" :min="hoyEcuador()" data-test="nf-vence" />
      </div>
    </div>
  </fieldset>
</template>

<style scoped lang="scss">
@use '@/styles/tokens/colors' as *;
@use '@/styles/tokens/space' as *;
@use './factura-libre';

.lineas { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: $space-3; }
.linea {
  display: flex; flex-wrap: wrap; gap: $space-2 $space-3; align-items: flex-end;
  padding: $space-3; border-radius: $radius-md; background: $ink-850; border: 1px solid rgba($ink-500, 0.15);
  &__desc { flex: 1 1 100%; min-width: 0; }
  select {
    width: 100%; min-width: 0; min-height: 46px; padding: $space-2;
    border: 1px solid rgba($ink-500, .5); border-radius: $radius-sm;
    color: $fg-dark; background: $ink-900; font: inherit;
    &:focus-visible { outline: 2px solid $brand-orange; }
  }
  &__num { flex: 1 1 110px; }
}
.quitar {
  width: 48px; height: 48px; flex: 0 0 auto; margin-inline-start: auto;
  border-radius: $radius-sm; border: 1px solid rgba($ink-500, 0.25); background: transparent; color: $ink-300; cursor: pointer;
  &:hover, &:focus-visible { color: $signal-red-text; border-color: $signal-red; }
}
.acciones { display: flex; flex-wrap: wrap; gap: $space-2; }
.hint { color: $ink-500; font-size: 0.74rem; }
</style>
