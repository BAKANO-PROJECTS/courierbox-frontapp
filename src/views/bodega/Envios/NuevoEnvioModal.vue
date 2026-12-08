<script setup lang="ts">
/** Crear un envío, en blanco o a partir de una compra recibida en bodega (`desde`). */
import { ref, watch } from 'vue'
import AppSelect from '@/components/ui/AppSelect.vue'
import AppOverlay from '@/components/ui/AppOverlay.vue'
import AppMargenLive from '@/components/ui/AppMargenLive.vue'
import { enviosApi, type Motorizado } from '@/services/envios.api'
import type { Proveedor } from '@/services/proveedores.api'
import type { GestionCompra } from '@/services/gestiones_compra.api'
import { useToastStore } from '@/stores/toast.store'

const props = defineProps<{ open: boolean; desde: GestionCompra | null; motorizados: Motorizado[]; proveedores: Proveedor[] }>()
const emit = defineEmits<{ close: []; created: [] }>()

const toast = useToastStore()
const saving = ref(false)
const error = ref('')
const guiaFile = ref<File | null>(null)
const guiaFileName = ref('')
const linkedGestionId = ref('')

const vacio = () => ({
  modo: 'local' as 'local' | 'interprovincial',
  clienteNombre: '', clienteTelefono: '', clienteEmail: '', clienteDireccion: '',
  valorCobrado: '', asignadoA: '', proveedorNombre: '', costoProveedor: '', notas: '',
})
const form = ref(vacio())

// Cada vez que se abre: en blanco, o con los datos del cliente de la compra recibida.
watch(
  () => props.open,
  (open) => {
    if (!open) return
    const g = props.desde
    const c = g && typeof g.contactoId === 'object' && g.contactoId ? g.contactoId : null
    linkedGestionId.value = g ? String(g._id) : ''
    form.value = g
      ? { ...vacio(), clienteNombre: c?.nombre ?? '', clienteTelefono: (c as any)?.telefono ?? '', clienteEmail: (c as any)?.email ?? '', notas: `Compra: ${g.paginaCompra || ''}`.trim() }
      : vacio()
    guiaFile.value = null
    guiaFileName.value = ''
    error.value = ''
  },
)

function onGuia(e: Event) {
  const f = (e.target as HTMLInputElement).files?.[0]
  guiaFile.value = f ?? null
  guiaFileName.value = f?.name ?? ''
}

async function create() {
  if (!form.value.clienteNombre.trim() || !form.value.clienteDireccion.trim()) {
    error.value = 'Cliente y dirección son obligatorios'
    return
  }
  saving.value = true
  error.value = ''
  try {
    const created = await enviosApi.create({
      modo: form.value.modo,
      gestionCompraId: linkedGestionId.value || undefined,
      clienteNombre: form.value.clienteNombre.trim(),
      clienteTelefono: form.value.clienteTelefono.trim(),
      clienteEmail: form.value.clienteEmail.trim(),
      clienteDireccion: form.value.clienteDireccion.trim(),
      valorCobrado: Number(form.value.valorCobrado) || 0,
      asignadoA: form.value.modo === 'local' && form.value.asignadoA ? form.value.asignadoA : undefined,
      proveedorUtilizado: form.value.modo === 'interprovincial' ? form.value.proveedorNombre : undefined,
      trayectoLocal: form.value.modo === 'interprovincial'
        ? { proveedorNombre: form.value.proveedorNombre, costo: Number(form.value.costoProveedor) || 0 }
        : undefined,
      notas: form.value.notas.trim() || undefined,
    })
    // Upload guide if provided (interprovincial)
    if (form.value.modo === 'interprovincial' && guiaFile.value) {
      try { await enviosApi.uploadArchivo(created.envio._id, 'guia', guiaFile.value) } catch { /* opcional */ }
    }
    toast.showNotification('Envío creado y cliente notificado', 'success')
    emit('created')
  } catch (e: any) {
    error.value = e?.message ?? 'No se pudo crear el envío'
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <AppOverlay :open="open" label="Crear envío" :persistent="saving" @close="emit('close')">
    <div class="card-modal">
      <div class="cm-head">
        <h3>Nuevo envío</h3>
        <button class="close" @click="emit('close')"><i class="fa-solid fa-xmark" /></button>
      </div>

      <div class="form">
        <div v-if="linkedGestionId" class="linked-banner">
          <i class="fa-solid fa-link" aria-hidden="true" /> Envío generado desde una compra recibida en bodega. Completa la dirección y asigna el motorizado.
        </div>
        <div class="modo-cards">
          <button class="modo-card" :class="{ selected: form.modo === 'local' }" @click="form.modo = 'local'">
            <i class="fa-solid fa-motorcycle" /> <span>Local (motorizado)</span>
          </button>
          <button class="modo-card" :class="{ selected: form.modo === 'interprovincial' }" @click="form.modo = 'interprovincial'">
            <i class="fa-solid fa-route" /> <span>Interprovincial (proveedor)</span>
          </button>
        </div>

        <div class="row">
          <div class="fg"><label>Cliente *</label><input v-model="form.clienteNombre" placeholder="Nombre del cliente" /></div>
          <div class="fg"><label>Teléfono</label><input v-model="form.clienteTelefono" placeholder="09..." /></div>
        </div>
        <div class="row">
          <div class="fg"><label>Correo (para avisarle)</label><input v-model="form.clienteEmail" type="email" placeholder="cliente@correo.com" /></div>
          <div class="fg"><label>Valor cobrado *</label><input v-model="form.valorCobrado" type="number" min="0" step="0.01" placeholder="0.00" /></div>
        </div>
        <div class="fg"><label>Dirección de entrega *</label><input v-model="form.clienteDireccion" placeholder="Dirección o link de ubicación" /></div>

        <!-- Local -->
        <div v-if="form.modo === 'local'" class="fg">
          <label>Asignar motorizado</label>
          <AppSelect v-model="form.asignadoA" :options="[{ value: '', label: '— Asignar después —' }, ...motorizados.map((m) => ({ value: m._id, label: m.name }))]" />
        </div>

        <!-- Interprovincial -->
        <template v-else>
          <div class="row">
            <div class="fg">
              <label>Proveedor / transportadora</label>
              <AppSelect v-model="form.proveedorNombre" placeholder="— Selecciona —" :options="proveedores.map((p) => ({ value: p.nombre, label: p.nombre }))" clearable />
            </div>
            <div class="fg"><label>Costo del proveedor</label><input v-model="form.costoProveedor" type="number" min="0" step="0.01" placeholder="0.00" /></div>
          </div>
          <div class="fg">
            <label>Guía del proveedor (foto/archivo)</label>
            <input type="file" accept="image/*,application/pdf" @change="onGuia" />
            <span v-if="guiaFileName" class="file-name">{{ guiaFileName }}</span>
          </div>
        </template>

        <div class="fg"><label>Notas / instrucciones</label><textarea v-model="form.notas" rows="2" placeholder="Referencias, horarios..."></textarea></div>

        <p v-if="error" class="err">{{ error }}</p>

        <AppMargenLive :cobrado="form.valorCobrado" :costo="form.costoProveedor" />
      </div>

      <div class="cm-foot">
        <button class="btn ghost" @click="emit('close')">Cancelar</button>
        <button class="btn primary" :disabled="saving" @click="create">{{ saving ? 'Guardando...' : 'Crear envío' }}</button>
      </div>
    </div>
  </AppOverlay>
</template>

<style scoped lang="scss">
@use '@/styles/tokens/colors' as *;
@use '@/styles/tokens/space' as *;

.linked-banner { display: flex; align-items: flex-start; gap: $space-2; background: rgba($signal-blue, 0.1); border: 1px solid rgba($signal-blue, 0.3); border-radius: 10px; padding: $space-3 $space-4; color: $ink-300; font-size: 0.85rem; line-height: 1.4; i { color: $signal-blue-text; margin-top: 2px; } }
.btn { display: inline-flex; align-items: center; gap: $space-2; border-radius: 12px; padding: $space-3 $space-4; font-weight: 700; cursor: pointer; border: 1px solid transparent; }
.btn.primary { background: $brand-orange; color: #06060A; &:disabled { opacity: 0.5; cursor: not-allowed; } }
.btn.ghost { background: transparent; border-color: rgba($ink-500, 0.5); color: $ink-300; }

.card-modal { width: min(620px, 100%); max-height: 92vh; overflow: auto; background: $ink-900; border: 1px solid $ink-700; border-radius: 20px; padding: $space-5; display: flex; flex-direction: column; gap: $space-4; }
.cm-head { display: flex; align-items: center; justify-content: space-between; }
.cm-head h3 { margin: 0; color: $fg-dark; }
.close { background: transparent; border: 1px solid $ink-600; color: $ink-300; border-radius: 10px; width: 34px; height: 34px; cursor: pointer; }
.form { display: flex; flex-direction: column; gap: $space-3; }
.modo-cards { display: flex; gap: $space-3; }
.modo-card { flex: 1; display: flex; align-items: center; justify-content: center; gap: $space-2; padding: $space-3; border-radius: 12px; border: 2px solid $ink-600; background: $ink-1000; color: $fg-dark; cursor: pointer; font-weight: 700; i { color: $brand-orange-text; } &.selected { border-color: $brand-orange; background: rgba($brand-orange, 0.08); } }
.row { display: flex; gap: $space-3; }
.fg { display: flex; flex-direction: column; gap: 6px; flex: 1; min-width: 0; }
.fg label { color: $ink-300; font-size: 0.82rem; font-weight: 600; }
.fg input, .fg select, .fg textarea { background: $ink-1000; border: 1px solid $ink-600; border-radius: 10px; color: $fg-dark; padding: $space-3; font-family: inherit; outline: none; &:focus { border-color: $brand-orange; } }
.file-name { color: $ink-400; font-size: 0.8rem; }
.err { color: $signal-red-text; font-size: 0.85rem; margin: 0; }
.cm-foot { display: flex; justify-content: flex-end; gap: $space-3; }

@media (max-width: 640px) { .row, .modo-cards { flex-direction: column; } }
</style>
