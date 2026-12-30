<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import ServicioEnvio from './ServicioEnvio.vue'
import { porUnidad } from './envio'
import AppSelect from '@/components/ui/AppSelect.vue'
import { facturaLibreApi, type TarifaInvoice } from '@/services/facturaLibre.api'
import { useAuthStore } from '@/stores/auth.store'
import type { useTarifasInvoice } from './useTarifasInvoice'
import { money, errorMsg } from './facturacion.ui'
import { aNumero } from './facturaLibre.calculo'

const props = defineProps<{ ajustes: ReturnType<typeof useTarifasInvoice> }>()
const auth = useAuthStore()
const admin = computed(() => ['admin', 'superadmin', 'gerencia'].includes(auth.userRole || ''))
const catalogo = ref({ tarifas: [] as TarifaInvoice[], version: '' })
const cargando = ref(false)
const error = ref('')
const anterior = ref('')
const formulario = ref<{ nombre: string; flete: string; arancel: string } | null>(null)
const opciones = computed(() => [
  { value: 'base', label: 'Tarifa original' },
  ...catalogo.value.tarifas.map(t => ({ value: 't-' + t.nombre, label: t.nombre, hint: money(t.fleteLb) + '/lb' })),
])
const conceptos = [{ campo: 'fleteLb', nombre: 'Courier Services · CATB01' }, { campo: 'arancelLb', nombre: 'Arancel · Reembolso de impuestos · REEMB' }] as const
const campos = [
  ['pesoLb', 'A cobrar (lb)'], ['fleteLb', 'Tarifa ($/lb)'], ['arancelLb', 'Arancel ($/lb)'],
] as const
const buscar = (v: string) => catalogo.value.tarifas.find(t => 't-' + t.nombre === v)
function global(v: string) {
  for (const { p, cargo } of props.ajustes.filas.value) {
    if (!porUnidad(cargo.mercaderia)) props.ajustes.aplicar(p, buscar(v))
  }
}
function abrir(t?: TarifaInvoice) {
  anterior.value = t?.nombre ?? ''
  formulario.value = { nombre: anterior.value, flete: String(t?.fleteLb ?? ''), arancel: String(t?.arancelLb ?? '') }
  error.value = ''
}
async function cargar() {
  cargando.value = true
  error.value = ''
  try { catalogo.value = await facturaLibreApi.catalogo() }
  catch { error.value = 'No se pudo cargar el catálogo de tarifas.' }
  finally { cargando.value = false }
}
async function guardar() {
  const f = formulario.value
  if (!f || cargando.value) return
  const tarifa = { nombre: f.nombre.trim(), fleteLb: aNumero(f.flete), arancelLb: f.arancel.trim() ? aNumero(f.arancel) : null }
  if (!tarifa.nombre || !f.flete.trim() || [tarifa.fleteLb, tarifa.arancelLb ?? 0].some(n => !Number.isFinite(n) || n < 0)) {
    error.value = 'Escribe un nombre y precios válidos.'
    return
  }
  cargando.value = true
  error.value = ''
  try {
    catalogo.value = await facturaLibreApi.guardarTarifa(tarifa, anterior.value, catalogo.value.version)
    formulario.value = null
    global('t-' + tarifa.nombre)
  } catch (e) { error.value = errorMsg(e, 'No se guardó la tarifa.') }
  finally { cargando.value = false }
}
onMounted(cargar)
</script>

<template>
  <fieldset class="bloque" data-test="tarifas-invoice">
    <legend>Flete y arancel por caja</legend>
    <p>Marca los cargos que vas a cobrar. Al emitir, la caja quedará facturada aunque excluyas un cargo.</p>
    <AppSelect v-if="ajustes.filas.value.some(({ cargo }) => !porUnidad(cargo.mercaderia))" model-value="" allow-empty label="Tarifa global por libra" placeholder="Aplicar a las cajas por libra"
      :disabled="cargando" :options="opciones" @update:model-value="global" />
    <details v-if="admin && catalogo.tarifas.length">
      <summary>Agregar o editar tarifas</summary>
      <div class="acciones">
      <button class="link" type="button" @click="abrir()"><i class="fa-solid fa-plus" aria-hidden="true" /> Agregar tarifa</button>
      <AppSelect model-value="" allow-empty placeholder="Editar tarifa del catálogo" size="sm"
        :options="opciones.slice(1)" @update:model-value="abrir(buscar($event))" />
    </div>
    <div v-if="formulario" class="caja" @keydown.enter.prevent="guardar">
      <strong>{{ anterior ? 'Editar tarifa' : 'Agregar tarifa' }}</strong>
      <label class="campo"><span>Nombre</span><input v-model="formulario.nombre" type="text" maxlength="60" /></label>
      <div class="campos">
        <label class="campo"><span>Flete ($/lb)</span><input v-model="formulario.flete" type="text" inputmode="decimal" /></label>
        <label class="campo"><span>Arancel ($/lb)</span><input v-model="formulario.arancel" type="text" inputmode="decimal" placeholder="Original" /></label>
      </div>
      <p>Se guarda para todo el equipo y se aplica a las cajas seleccionadas. Deja el arancel vacío para conservar el de cada caja.</p>
      <div class="acciones">
        <button class="link" type="button" :disabled="cargando" @click="guardar">Guardar y aplicar</button>
        <button class="link" type="button" :disabled="cargando" @click="formulario = null; error = ''">Cancelar</button>
      </div>
    </div>
    </details>
    <p v-if="cargando" role="status">Actualizando tarifas…</p>
    <p v-if="error" role="alert">{{ error }} <button v-if="!formulario" type="button" class="link" @click="cargar">Reintentar</button></p>
    <article v-for="{ p, cargo } in ajustes.filas.value" :key="p._id" class="caja">
      <strong>{{ p.wr || p.sh || p.trackingOriginal }} · {{ p.pesoLb }} lb reales</strong>
      <div class="conceptos">
        <label v-for="k in conceptos" :key="k.campo" class="check">
          <input type="checkbox" :checked="ajustes.incluido(p._id, k.campo)" @change="ajustes.alternar(p._id, k.campo)" />
          {{ k.nombre }}
        </label>
      </div>
      <ServicioEnvio :envio="cargo" @cambio="ajustes.cambiarServicio(p, $event)" />
      <AppSelect v-if="!porUnidad(cargo.mercaderia)" label="Tarifa de esta caja" :model-value="!ajustes.cambios.value[p._id] ? 'base' : buscar('t-' + cargo.nombre) ? 't-' + cargo.nombre : ''"
        :options="opciones" :placeholder="cargo.nombre" allow-empty size="sm"
        @update:model-value="$event && ajustes.aplicar(p, buscar($event))" />
      <div class="campos">
        <label v-if="porUnidad(cargo.mercaderia)" class="campo">
          <span>Unidades</span>
          <input type="text" inputmode="numeric" :value="cargo.cantidad"
            @change="ajustes.editar(p, 'cantidad', ($event.target as HTMLInputElement).value)" />
        </label>
        <label v-for="[key, label] in campos" :key="key" class="campo">
          <span>{{ key === 'fleteLb' && porUnidad(cargo.mercaderia) ? 'Tarifa ($/unidad)' : label }}</span>
          <input type="text" inputmode="decimal" :data-test="key"
            :disabled="key !== 'pesoLb' && !ajustes.incluido(p._id, key)"
            :value="key !== 'pesoLb' && !ajustes.incluido(p._id, key) ? '0' : Number.isFinite(cargo[key]) ? cargo[key] : ''"
            @change="ajustes.editar(p, key, ($event.target as HTMLInputElement).value)"
            @keydown.enter.prevent="($event.target as HTMLInputElement).blur()" />
        </label>
      </div>
      <div class="acciones">
        <span v-if="!ajustes.invalido.value">Antes de IVA y descuentos · {{ money((cargo.cantidad ?? cargo.pesoLb) * (ajustes.incluido(p._id, 'fleteLb') ? cargo.fleteLb : 0) + cargo.pesoLb * (ajustes.incluido(p._id, 'arancelLb') ? cargo.arancelLb : 0)) }}</span>
        <button type="button" class="link" @click="ajustes.aplicar(p)">Restablecer</button>
      </div>
    </article>
  </fieldset>
</template>

<style scoped lang="scss">
@use '@/styles/tokens/colors' as *;
@use './factura-libre';
summary { cursor: pointer; color: $brand-orange-text; padding-block: 8px; font-size: .9rem }
.conceptos { display: flex; flex-wrap: wrap; gap: 22px }
.campo input:disabled { opacity: .5 }
.caja { display: flex; flex-direction: column; gap: 12px; padding: 14px; border: 1px solid rgba($ink-500, .32); border-radius: 12px; min-width: 0; }
p, .acciones { font-size: .85rem; margin: 0; line-height: 1.5; overflow-wrap: anywhere }
.acciones { display: flex; gap: 10px; align-items: center; justify-content: space-between; flex-wrap: wrap }
.acciones > * { max-width: 100% }
.campos { display: flex; flex-wrap: wrap; gap: 10px }
.campos > * { flex: 1 1 110px }
.campo input { box-sizing: border-box; min-width: 0 }
.link { color: $brand-orange; min-height: 40px; background: transparent; border: 0; cursor: pointer; font-weight: 600 }
</style>
