<script setup lang="ts">
/** "Paquetes predeterminados": crear, editar y borrar las plantillas de medidas. */
import { ref, useId } from 'vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppConfirmModal from '@/components/ui/AppConfirmModal.vue'
import AppModal from '@/components/ui/AppModal.vue'
import AppSkeleton from '@/components/ui/AppSkeleton.vue'
import type { Plantilla } from '@/services/warehouse.api'
import type { usePlantillas } from './usePlantillas'

defineProps<{ show: boolean; ctl: ReturnType<typeof usePlantillas> }>()
const emit = defineEmits<{ close: [] }>()

const formId = useId()
const borrando = ref<Plantilla | null>(null)
const MEDIDAS = [
  { key: 'largo', label: 'L (pulg)' },
  { key: 'ancho', label: 'W (pulg)' },
  { key: 'alto', label: 'H (pulg)' },
  { key: 'pesoLb', label: 'Peso (lb)' },
] as const
</script>

<template>
  <AppModal :show="show" title="Paquetes predeterminados" icon="fa-solid fa-box" max-width="640px" @close="emit('close')">
    <form :id="formId" class="pm__form" novalidate data-test="plantilla-form" @submit.prevent="ctl.guardar()">
      <label class="field pm__nombre">
        <span>Nombre</span>
        <input v-model="ctl.form.nombre" maxlength="60" autocomplete="off" placeholder="Ej.: Caja Amazon mediana" data-test="plantilla-nombre" />
      </label>
      <label v-for="m in MEDIDAS" :key="m.key" class="field pm__num">
        <span>{{ m.label }}</span>
        <input v-model="ctl.form[m.key]" inputmode="decimal" autocomplete="off" />
      </label>
      <p v-if="ctl.error.value" class="pm__error" role="alert">{{ ctl.error.value }}</p>
      <div class="pm__acciones">
        <AppButton v-if="ctl.editando.value" variant="ghost" size="sm" @click="ctl.editar(null)">Cancelar edición</AppButton>
        <AppButton type="submit" size="sm" :loading="ctl.guardando.value" data-test="plantilla-guardar">
          {{ ctl.editando.value ? 'Guardar cambios' : 'Agregar plantilla' }}
        </AppButton>
      </div>
    </form>

    <AppSkeleton v-if="ctl.cargando.value" variant="table-row" :count="3" />
    <p v-else-if="!ctl.lista.value.length" class="pm__vacio">Todavía no hay plantillas. Agrega las cajas que más recibes.</p>
    <ul v-else class="pm__lista" data-test="plantillas">
      <li v-for="p in ctl.lista.value" :key="p._id" :class="{ activa: ctl.editando.value === p._id }">
        <div>
          <strong>{{ p.nombre }}</strong>
          <small>{{ p.largo }} × {{ p.ancho }} × {{ p.alto }} pulg · {{ p.pesoLb }} lb</small>
        </div>
        <button type="button" class="pm__icono" :aria-label="`Editar ${p.nombre}`" @click="ctl.editar(p)"><i class="fa-solid fa-pen" aria-hidden="true" /></button>
        <button type="button" class="pm__icono mal" :aria-label="`Borrar ${p.nombre}`" @click="borrando = p"><i class="fa-solid fa-trash-can" aria-hidden="true" /></button>
      </li>
    </ul>

    <template #footer>
      <AppButton variant="ghost" @click="emit('close')">Cerrar</AppButton>
    </template>
  </AppModal>

  <AppConfirmModal
    :open="!!borrando"
    title="¿Borrar la plantilla?"
    :message="`«${borrando?.nombre}» deja de aparecer en «Usar plantilla». Las piezas ya guardadas no cambian.`"
    confirm-label="Borrar"
    variant="danger"
    @cancel="borrando = null"
    @confirm="ctl.borrar(borrando!).then(() => (borrando = null))"
  />
</template>

<style scoped lang="scss">
@use '@/styles/tokens/colors' as *;
@use '@/styles/tokens/space' as *;
@use '@/components/ui/tones' as *;
@use '../../Homologacion/homologacion-ui' as ui;
@include ui.fields;

.pm__form { display: flex; flex-wrap: wrap; gap: $space-3; margin-top: $space-4; padding-bottom: $space-4; border-bottom: 1px solid rgba($ink-500, 0.2); }
.pm__nombre { flex: 1 1 100%; }
.pm__num { flex: 1 1 calc(25% - #{$space-3}); min-width: 5.5rem; input { min-height: 44px; } }
.pm__error { flex: 1 1 100%; margin: 0; color: $danger-text; font-size: 0.85rem; }
.pm__acciones { flex: 1 1 100%; display: flex; justify-content: flex-end; flex-wrap: wrap; gap: $space-2; }
.pm__vacio { margin: $space-4 0 0; color: $ink-400; font-size: 0.88rem; }
.pm__lista { list-style: none; margin: $space-4 0 0; padding: 0; display: flex; flex-direction: column; gap: $space-2;
  li { display: flex; align-items: center; gap: $space-2; padding: $space-2 $space-3; border-radius: $radius-md; background: $ink-850; border: 1px solid rgba($ink-500, 0.2);
    &.activa { border-color: $brand-orange; }
    > div { flex: 1; min-width: 0; display: flex; flex-direction: column; }
    strong { color: $fg-dark; overflow-wrap: anywhere; } small { color: $ink-400; font-size: 0.78rem; } } }
.pm__icono { flex: none; width: 44px; height: 44px; border-radius: $radius-sm; border: 1px solid rgba($ink-500, 0.25); background: none; color: $ink-300; cursor: pointer;
  &:hover { color: $fg-dark; } &.mal:hover { color: $danger-text; border-color: currentColor; }
  &:focus-visible { outline: 2px solid $brand-orange; outline-offset: 1px; } }
</style>
