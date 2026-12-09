<script setup lang="ts">
/**
 * La tabla de piezas. Pensada para la pistola de códigos: la pistola escribe el
 * tracking y manda Enter, y Enter pasa al siguiente campo; en el último campo
 * de la última línea agrega una línea nueva y pone el foco en su tracking.
 */
import { computed, nextTick, onMounted, ref, useId, watch } from 'vue'
import AppSelect from '@/components/ui/AppSelect.vue'
import type { PiezaForm } from '@/services/warehouse.api'
import PlantillasModal from './PlantillasModal.vue'
import { errorPieza, esVacia, totalesDe, type usePiezas } from './usePiezas'
import { usePlantillas } from './usePlantillas'

const props = defineProps<{ ctl: ReturnType<typeof usePiezas>; mostrarErrores: boolean; bloqueada?: boolean }>()

// "Usar plantilla": llena la línea que acaba de escanear la pistola.
const plantillas = usePlantillas()
const gestionar = ref(false)
const elegida = ref('')
const opcionesPlantilla = computed(() =>
  plantillas.lista.value.map((p) => ({ value: p._id, label: p.nombre, hint: `${p.largo}×${p.ancho}×${p.alto} · ${p.pesoLb} lb` })),
)
watch(elegida, (id) => {
  const t = id && plantillas.lista.value.find((p) => p._id === id)
  if (!t) return
  const fila = props.ctl.aplicarPlantilla(t)
  elegida.value = ''
  void enfocarTracking(fila)
})
onMounted(plantillas.cargar)

const uid = useId()
const tabla = ref<HTMLTableElement | null>(null)

const NUMERICAS = [
  { key: 'valor', label: 'Valor $', titulo: 'Valor declarado (USD)' },
  { key: 'largo', label: 'L', titulo: 'Largo (pulgadas)' },
  { key: 'ancho', label: 'W', titulo: 'Ancho (pulgadas)' },
  { key: 'alto', label: 'H', titulo: 'Alto (pulgadas)' },
  { key: 'pesoLb', label: 'Wt lb', titulo: 'Peso por pieza (lb)' },
  { key: 'cantidad', label: 'Pcs', titulo: 'Número de piezas' },
] as const

const linea = (p: PiezaForm) => totalesDe([p])
const falta = (p: PiezaForm) => (props.mostrarErrores && !esVacia(p) ? errorPieza(p) : '')
const fmt = (n: number) => n.toFixed(2)

async function enfocarTracking(fila: number) {
  await nextTick()
  tabla.value?.querySelectorAll<HTMLInputElement>('input[data-col="tracking"]')[fila]?.focus()
}

async function agregar() {
  props.ctl.agregar()
  await enfocarTracking(props.ctl.piezas.value.length - 1)
}

function onEnter(e: KeyboardEvent) {
  if (e.isComposing) return
  e.preventDefault()
  const inputs = [...(tabla.value?.querySelectorAll<HTMLInputElement>('tbody input') ?? [])]
  const siguiente = inputs[inputs.indexOf(e.target as HTMLInputElement) + 1]
  if (siguiente) {
    siguiente.focus()
    siguiente.select()
  } else {
    void agregar()
  }
}

defineExpose({ enfocarTracking })
</script>

<template>
  <section class="pt" :aria-labelledby="`${uid}-cap`">
    <div class="pt__head">
      <div>
        <h2 :id="`${uid}-cap`">Piezas</h2>
        <p>Medidas en pulgadas. Con la pistola: escanea el tracking y Enter te lleva al siguiente campo.</p>
      </div>
      <div v-if="!bloqueada" class="pt__plantilla" data-test="usar-plantilla">
        <AppSelect
          v-model="elegida"
          :options="opcionesPlantilla"
          placeholder="Usar plantilla"
          size="sm"
          empty-text="Sin plantillas"
          action-label="Administrar plantillas"
          action-icon="fa-solid fa-gear"
          @action="gestionar = true"
        />
      </div>
    </div>
    <p v-if="bloqueada" class="pt__bloqueo" data-test="piezas-bloqueadas">
      <i class="fa-solid fa-lock" aria-hidden="true" /> Ya está facturado: las piezas no se pueden cambiar porque descuadran la factura emitida.
    </p>

    <fieldset class="pt__wrap" :disabled="bloqueada" tabindex="0" role="region" :aria-labelledby="`${uid}-cap`">
      <table ref="tabla" data-test="piezas">
        <thead>
          <tr>
            <th scope="col">#</th>
            <th scope="col">Carrier</th>
            <th scope="col">Tracking</th>
            <th scope="col">Descripción</th>
            <th v-for="c in NUMERICAS" :key="c.key" scope="col" class="num"><abbr :title="c.titulo">{{ c.label }}</abbr></th>
            <th scope="col" class="num"><abbr title="Volumen de la línea (pies cúbicos)">Vol ft³</abbr></th>
            <th scope="col" class="num"><abbr title="Peso volumétrico de la línea (L·W·H / 166)">PVol lb</abbr></th>
            <th scope="col"><span class="sr-only">Quitar</span></th>
          </tr>
        </thead>
        <tbody>
          <template v-for="(p, i) in ctl.piezas.value" :key="i">
            <tr :class="{ mal: falta(p) }">
              <th scope="row">{{ i + 1 }}</th>
              <td><input v-model="p.carrier" :aria-label="`Carrier pieza ${i + 1}`" maxlength="60" enterkeyhint="next" class="w-carrier" @keydown.enter="onEnter" /></td>
              <td>
                <input
                  v-model.trim="p.tracking"
                  data-col="tracking"
                  :aria-label="`Tracking pieza ${i + 1}`"
                  maxlength="120"
                  autocomplete="off"
                  autocapitalize="none"
                  autocorrect="off"
                  spellcheck="false"
                  enterkeyhint="next"
                  class="w-tracking mono"
                  @keydown.enter="onEnter"
                />
              </td>
              <td><input v-model="p.descripcion" :aria-label="`Descripción pieza ${i + 1}`" maxlength="300" enterkeyhint="next" class="w-desc" @keydown.enter="onEnter" /></td>
              <td v-for="c in NUMERICAS" :key="c.key">
                <input
                  v-model="p[c.key]"
                  :aria-label="`${c.titulo} pieza ${i + 1}`"
                  :inputmode="c.key === 'cantidad' ? 'numeric' : 'decimal'"
                  :aria-invalid="falta(p) && c.key !== 'valor' && !(Number(String(p[c.key]).replace(',', '.')) > 0) ? 'true' : undefined"
                  autocomplete="off"
                  enterkeyhint="next"
                  class="w-num"
                  @keydown.enter="onEnter"
                />
              </td>
              <td class="num calc">{{ fmt(linea(p).volumenFt3) }}</td>
              <td class="num calc">{{ fmt(linea(p).pesoVolLb) }}</td>
              <td>
                <button type="button" class="quitar" :disabled="ctl.piezas.value.length === 1" :aria-label="`Quitar pieza ${i + 1}`" @click="ctl.quitar(i)">
                  <i class="fa-solid fa-trash-can" aria-hidden="true" />
                </button>
              </td>
            </tr>
            <tr v-if="falta(p)" class="err">
              <td :colspan="13" role="alert">Pieza {{ i + 1 }}: {{ falta(p) }}</td>
            </tr>
          </template>
        </tbody>
        <tfoot>
          <tr>
            <td colspan="13">
              <button type="button" class="agregar" data-test="agregar-pieza" @click="agregar"><i class="fa-solid fa-plus" aria-hidden="true" /> Agregar pieza</button>
            </td>
          </tr>
        </tfoot>
      </table>
    </fieldset>

    <PlantillasModal :show="gestionar" :ctl="plantillas" @close="gestionar = false" />
  </section>
</template>

<style scoped lang="scss">
@use '@/styles/tokens/colors' as *;
@use '@/styles/tokens/space' as *;

.pt { display: flex; flex-direction: column; gap: $space-3; padding: $space-5; border-radius: $radius-lg; background: $ink-900; border: 1px solid rgba($ink-500, 0.15); min-width: 0; }
.pt__head { display: flex; justify-content: space-between; align-items: flex-end; gap: $space-3; flex-wrap: wrap;
  h2 { margin: 0; font-size: 1rem; } p { margin: 2px 0 0; color: $ink-400; font-size: 0.8rem; } }
.pt__plantilla { flex: 0 1 16rem; min-width: min(100%, 12rem); }
.pt__bloqueo { margin: 0; padding: $space-2 $space-3; border-radius: $radius-md; background: rgba($signal-amber, 0.12); border: 1px solid rgba($signal-amber, 0.4); color: $fg-dark; font-size: 0.85rem; i { color: $signal-amber-text; } }
.pt__wrap { margin: 0; padding: 0; min-width: 0; overflow-x: auto;
  &:disabled { opacity: 0.6; } border-radius: $radius-md; border: 1px solid rgba($ink-500, 0.15);
  &:focus-visible { outline: 2px solid rgba($brand-orange, 0.6); } }
table { width: 100%; border-collapse: collapse; font-size: 0.85rem; }
th, td { padding: $space-1 $space-2; text-align: left; white-space: nowrap; }
thead th { position: sticky; top: 0; background: $ink-850; color: $ink-400; font-weight: 600; font-size: 0.75rem; abbr { text-decoration: none; cursor: help; } }
tbody tr { border-top: 1px solid rgba($ink-500, 0.12); }
tbody th { color: $ink-400; font-weight: 600; }
tr.mal { background: rgba($signal-red, 0.06); }
tr.err td { color: $signal-red-text; font-size: 0.78rem; padding-top: 0; }
.num { text-align: right; }
.calc { color: $ink-300; font-variant-numeric: tabular-nums; }
.mono { font-family: 'JetBrains Mono', ui-monospace, monospace; }
input { min-height: 36px; padding: 0 $space-2; border-radius: $radius-sm; border: 1px solid rgba($ink-500, 0.25); background: $ink-850; color: $fg-dark; font: inherit;
  &:focus-visible { outline: 2px solid rgba($brand-orange, 0.6); outline-offset: 1px; }
  &[aria-invalid='true'] { border-color: $signal-red; } }
.w-carrier { width: 6rem; } .w-tracking { width: 11rem; } .w-desc { width: 10rem; } .w-num { width: 4rem; text-align: right; }
.quitar { width: 36px; height: 36px; border-radius: $radius-sm; border: 1px solid transparent; background: none; color: $ink-400; cursor: pointer;
  &:hover:not(:disabled) { color: $signal-red-text; border-color: rgba($signal-red, 0.4); } &:disabled { opacity: 0.3; cursor: not-allowed; } }
.agregar { display: inline-flex; align-items: center; gap: $space-2; min-height: 40px; padding: 0 $space-4; border-radius: $radius-md; border: 1px dashed rgba($ink-500, 0.4); background: none; color: $ink-200; font: inherit; cursor: pointer;
  &:hover { border-color: $brand-orange; color: $brand-orange-text; } }
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
</style>
