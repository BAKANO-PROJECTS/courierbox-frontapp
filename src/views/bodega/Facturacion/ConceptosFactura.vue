<script setup lang="ts">
import { nextTick } from 'vue'
import type { FacturaLibre } from './useFacturaLibre'

const props = defineProps<{ n: FacturaLibre }>()
const opciones = [
  ['cajas', 'fa-box', 'Cajas y tarifas'],
  ['gestion', 'fa-bag-shopping', 'Gestión de compra'],
  ['delivery', 'fa-truck', 'Delivery'],
  ['servicio', 'fa-briefcase', 'Servicio'],
  ['item', 'fa-tag', 'Ítem'],
  ['seguro', 'fa-shield-halved', 'Seguro'],
] as const

async function elegir(tipo: typeof opciones[number][0]) {
  const n = props.n
  let selector = '#nf-seguro'
  if (tipo === 'cajas') {
    selector = n.cajasElegidas.value.length ? '[data-test="tarifas-invoice"]' : n.cliente.value ? '[data-test="nf-cajas"]' : '#nueva-factura input'
  } else if (tipo === 'gestion') {
    const gestion = n.habitualesVisibles.value.find(l => l.tipo === 'gestion')
    if (gestion) gestion.activo = true
    selector = '#precio-GCOMP01'
  } else if (tipo === 'delivery') {
    const delivery = n.habitualesVisibles.value.find(l => l.tipo === 'delivery')
    if (delivery) delivery.activo = true
    selector = '#precio-DLV001'
  } else if (tipo !== 'seguro') {
    n.agregarLinea(tipo)
    selector = '#nf-desc-' + n.lineas.value.at(-1)?.key
  }
  await nextTick()
  const destino = document.querySelector<HTMLElement>(selector)
  destino?.focus({ preventScroll: true })
  destino?.scrollIntoView({ block: 'center' })
}
</script>

<template>
  <section aria-label="Conceptos de la factura">
    <strong>¿Qué quieres facturar?</strong>
    <div class="opciones">
      <button v-for="[tipo, icono, nombre] in opciones" :key="tipo" type="button" @click="elegir(tipo)">
        <i :class="['fa-solid', icono]" aria-hidden="true" /> {{ nombre }}
      </button>
    </div>
  </section>
</template>

<style scoped lang="scss">
@use '@/styles/tokens/colors' as *;
.opciones { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; margin-top: 10px }
button {
  display: flex; gap: 7px; justify-content: center; align-items: center; min-height: 46px;
  color: $fg-dark; background: $ink-850; border: 1px solid rgba($ink-500,.4); border-radius: 9px;
  cursor: pointer; font: inherit; font-size: .88rem;
  i { color: $brand-orange-text }
  &:hover, &:focus-visible { border-color: $brand-orange }
}
@media (max-width: 640px) { .opciones { grid-template-columns: repeat(2, minmax(0, 1fr)) } }
</style>
