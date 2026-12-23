<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import AppSkeleton from '@/components/ui/AppSkeleton.vue'
import { recepciones, type DetalleRecepcion, type ListaRecepciones } from '@/services/recepciones.api'
import { formatCurrency, formatDateTime } from '@/utils/format'
import CajasRecepcion from './CajasRecepcion.vue'

const route = useRoute()
const numero = computed(() => String(route.query.numero ?? ''))
const buscar = ref('')
const pagina = ref(1)
const lista = ref<ListaRecepciones>()
const detalle = ref<DetalleRecepcion>()
const costo = ref('')
const guardando = ref(false)
const cargando = ref(false)
const error = ref('')
const errorCosto = ref('')
const aviso = ref('')
let solicitud = 0
const importe = computed(() => Number(costo.value.trim().replace(',', '.')))
const valido = computed(() => /^\d{1,10}([.,]\d{1,2})?$/.test(costo.value.trim()))
const mensaje = (e: unknown) => (e as { message?: string })?.message || 'No se pudo completar la operación.'

async function cargar() {
  const id = ++solicitud
  cargando.value = true
  detalle.value = undefined
  lista.value = undefined
  error.value = errorCosto.value = aviso.value = ''
  try {
    if (numero.value) {
      const data = await recepciones.detalle(numero.value)
      if (id !== solicitud) return
      detalle.value = data
      costo.value = data.costo?.toFixed(2) ?? ''
    } else {
      const datos = await recepciones.listar(buscar.value.trim(), pagina.value)
      if (id === solicitud) lista.value = datos
    }
  } catch (e) {
    if (id === solicitud) error.value = mensaje(e)
  } finally {
    if (id === solicitud) cargando.value = false
  }
}

function filtrar(n = 1) {
  pagina.value = n
  cargar()
}

async function guardar() {
  const actual = detalle.value
  if (!actual || !valido.value || guardando.value || importe.value === actual.costo) return
  guardando.value = true
  errorCosto.value = aviso.value = ''
  try {
    await recepciones.guardar(actual, importe.value)
    if (actual !== detalle.value) return
    await cargar()
    if (detalle.value?.numero === actual.numero) aviso.value = 'Costo guardado'
  } catch (e) {
    if (actual === detalle.value) errorCosto.value = mensaje(e)
  } finally {
    guardando.value = false
  }
}
watch(numero, cargar, { immediate: true })
</script>

<template>
  <div class="control">
    <div class="fila">
      <RouterLink v-if="numero" class="volver" to="/admin/recepciones">
        <i class="fa-solid fa-arrow-left" aria-hidden="true" /> Todas las recepciones
      </RouterLink>
      <form v-else class="fila" @submit.prevent="filtrar()">
        <input v-model="buscar" type="search" aria-label="Número de recepción" placeholder="Número de recepción" maxlength="60" />
        <button class="principal" :disabled="cargando">Buscar</button>
      </form>
      <button type="button" :disabled="cargando || guardando" @click="cargar">
        <i class="fa-solid fa-rotate" aria-hidden="true" /> Actualizar
      </button>
    </div>
    <AppSkeleton v-if="cargando" variant="card" height="98px" :count="3" />
    <p v-else-if="error" role="alert" class="panel peligro">{{ error }}</p>
    <template v-else-if="lista">
      <section v-if="!lista.lista.length" class="panel">
        <h2>{{ buscar ? 'Sin coincidencias' : 'Aún no hay recepciones numeradas' }}</h2>
        <p>Escribe el número de recepción en Ingreso de carga al registrar las cajas.</p>
        <RouterLink to="/admin/ingreso-carga">Ir a Ingreso de carga</RouterLink>
      </section>
      <template v-else>
        <p>Abre una recepción para registrar su costo y comparar las libras recibidas con las facturadas.</p>
        <section class="panel listado" aria-label="Recepciones">
          <RouterLink v-for="r in lista.lista" :key="r.numero" :to="{ query: { numero: r.numero } }" class="registro">
            <div><strong>{{ r.numero }}</strong><small>{{ formatDateTime(r.fecha) }} · {{ r.cajas }} cajas</small></div>
            <b :class="{ pendiente: r.costo === null }">{{ r.costo === null ? 'Sin costo registrado' : formatCurrency(r.costo) }}</b>
            <i class="fa-solid fa-chevron-right" aria-hidden="true" />
          </RouterLink>
        </section>
        <nav v-if="lista.total > 20" class="fila" aria-label="Páginas">
          <button :disabled="pagina === 1" @click="filtrar(pagina - 1)">Anterior</button>
          {{ pagina }} / {{ Math.ceil(lista.total / 20) }}
          <button :disabled="pagina * 20 >= lista.total" @click="filtrar(pagina + 1)">Siguiente</button>
        </nav>
      </template>
    </template>
    <template v-else-if="detalle">
      <section class="panel resumen">
        <header class="fila">
          <div>
            <h2>Recepción {{ detalle.numero }}</h2>
            <small>{{ formatDateTime(detalle.fecha) }} · {{ detalle.filas.length }} cajas</small>
          </div>
          <span v-if="detalle.pendientes" class="pendiente">Provisional · {{ detalle.pendientes }} por facturar</span>
        </header>
        <div class="metricas">
          <div><small>Facturado sin IVA</small><strong>{{ formatCurrency(detalle.facturado) }}</strong>
            <small v-if="detalle.conIva != null">{{ formatCurrency(detalle.conIva) }} con IVA</small>
          </div>
          <div><small>Costo total</small><strong>{{ formatCurrency(detalle.costo) }}</strong></div>
          <div><small>Utilidad bruta</small><strong>{{ formatCurrency(detalle.utilidad) }}</strong></div>
          <div><small>Margen bruto</small><strong :class="{ peligro: detalle.alerta, bien: !detalle.alerta && detalle.margen !== null }">
            {{ detalle.margen === null ? '—' : detalle.margen.toFixed(2) + ' %' }}
          </strong></div>
        </div>
        <p v-if="detalle.costo === null">Registra el costo total para calcular la utilidad y el margen.</p>
        <p v-else-if="detalle.alerta" role="status" class="peligro">
          <i class="fa-solid fa-triangle-exclamation" aria-hidden="true" />
          {{ detalle.facturado === 0 ? 'Sin venta neta.' : (detalle.utilidad ?? 0) < 0 ? 'Pérdida.' : 'Margen del 30 % o menor.' }}
          Revisa las libras y tarifas. La meta es superar el 30 %.
        </p>
        <p v-else-if="detalle.margen !== null" class="bien">El margen supera el 30 %.</p>
        <p v-else>Sin venta neta para calcular el margen.</p>
        <div class="libras">
          <b>{{ detalle.recibidoLb }} lb recibidas</b>
          <b>{{ detalle.facturadoLb }} lb facturadas</b>
          <span> Diferencia de {{ Math.abs(detalle.recibidoLb - detalle.facturadoLb).toFixed(2) }} lb</span>
        </div>
        <form @submit.prevent="guardar">
          <div class="fila">
            <label>Costo de la recepción (USD)
              <input v-model="costo" inputmode="decimal" placeholder="0.00" :disabled="guardando" @input="aviso = errorCosto = ''" />
            </label>
            <button class="principal" :disabled="guardando || !valido || importe === detalle.costo">Guardar costo</button>
            <span role="status" class="bien">{{ aviso }}</span>
          </div>
          <p v-if="costo && !valido" class="peligro">Usa un importe positivo o cero, con hasta dos decimales.</p>
          <p v-if="errorCosto" role="alert" class="peligro">{{ errorCosto }}</p>
        </form>
      </section>
      <CajasRecepcion :filas="detalle.filas" />
    </template>
  </div>
</template>

<style scoped lang="scss" src="./control.scss"></style>
