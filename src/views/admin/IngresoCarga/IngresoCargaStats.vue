<script setup lang="ts">
/** KPI cards of an ingreso: what the manifest holds and what will happen to its clients. */
import type { useIngresoCarga } from './useIngresoCarga'

defineProps<{ resumen: ReturnType<typeof useIngresoCarga>['resumen']['value']; aplicado: boolean }>()
</script>

<template>
  <section class="stats">
    <article class="stat">
      <span>Cajas en el archivo</span>
      <strong>{{ resumen.totalFilas }}</strong>
      <small>{{ resumen.paquetesNuevos }} nuevas · {{ resumen.paquetesActualizados }} ya registradas</small>
    </article>
    <article class="stat ok">
      <span>Clientes existentes</span>
      <Transition name="num" mode="out-in"><strong :key="resumen.clientesExistentes">{{ resumen.clientesExistentes }}</strong></Transition>
      <small>Reconocidos por nombre o alias</small>
    </article>
    <article class="stat nuevo" :class="{ 'is-zero': resumen.clientesCreados === 0 }">
      <span>{{ aplicado ? 'Clientes creados' : 'Clientes a crear' }}</span>
      <Transition name="num" mode="out-in"><strong :key="resumen.clientesCreados" data-test="stat-crear">{{ resumen.clientesCreados }}</strong></Transition>
      <small>Con casillero asignado</small>
    </article>
    <article class="stat aviso" :class="{ 'is-zero': resumen.aproximados === 0 }">
      <span>Parecidos</span>
      <Transition name="num" mode="out-in"><strong :key="resumen.aproximados">{{ resumen.aproximados }}</strong></Transition>
      <small>Nombre casi igual a un cliente; revísalos</small>
    </article>
    <article class="stat ok" :class="{ 'is-zero': resumen.vinculados === 0 }">
      <span>Vinculados a mano</span>
      <Transition name="num" mode="out-in"><strong :key="resumen.vinculados" data-test="stat-vinculados">{{ resumen.vinculados }}</strong></Transition>
      <small>Decididos en esta pantalla</small>
    </article>
    <article class="stat" :class="{ 'is-zero': resumen.sinCliente === 0 }">
      <span>Sin cliente</span>
      <Transition name="num" mode="out-in"><strong :key="resumen.sinCliente">{{ resumen.sinCliente }}</strong></Transition>
      <small>Van a Homologación</small>
    </article>
  </section>
</template>

<style scoped lang="scss">
@use '@/styles/tokens/colors' as *;
@use '@/styles/tokens/space' as *;
@use '@/styles/tokens/motion' as *;

.stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
  gap: $space-3;
}

.stat {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: $space-4;
  border-radius: $radius-lg;
  border: 1px solid rgba($ink-500, 0.15);
  background: $ink-900;
  transition: border-color $dur-base ease;

  span { color: $ink-400; font-size: 0.72rem; text-transform: uppercase; letter-spacing: 0.06em; }
  strong { font-size: 1.7rem; color: $fg-dark; font-variant-numeric: tabular-nums; display: block; }
  small { color: $ink-400; font-size: 0.76rem; }

  &.ok strong { color: $signal-green-text; }
  &.nuevo strong { color: $brand-orange-text; }
  &.aviso strong { color: $signal-amber-text; }
  &.is-zero strong { color: $ink-400; }
}

// Los números se cruzan al cambiar.
.num-enter-active { transition: opacity $dur-base ease, transform $dur-base $ease-spring; }
.num-leave-active { transition: opacity $dur-fast ease, transform $dur-fast ease; }
.num-enter-from { opacity: 0; transform: translateY(8px); }
.num-leave-to { opacity: 0; transform: translateY(-8px); }

@media (prefers-reduced-motion: reduce) {
  .num-enter-active, .num-leave-active, .stat { transition: none; }
}
</style>
