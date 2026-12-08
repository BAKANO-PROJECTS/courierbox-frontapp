<script setup lang="ts">
/** Sun/moon switch for the internal app's light and dark themes. */
import { useTheme } from '@/composables/useTheme'

const { oscuro, alternar } = useTheme()
</script>

<template>
  <button
    type="button"
    class="theme-toggle"
    :aria-label="oscuro ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'"
    :title="oscuro ? 'Modo claro' : 'Modo oscuro'"
    @click="alternar"
  >
    <i class="fa-solid" :class="oscuro ? 'fa-sun' : 'fa-moon'" aria-hidden="true" />
  </button>
</template>

<style scoped lang="scss">
@use '@/styles/tokens/colors' as *;

.theme-toggle {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border-radius: 12px;
  border: 1px solid rgba($ink-500, 0.25);
  background: rgba($ink-800, 0.6);
  color: $ink-300;
  cursor: pointer;
  transition: color .15s ease, border-color .15s ease;

  &:hover { color: $brand-orange-text; border-color: rgba($brand-orange, 0.5); }
  &:focus-visible { outline: 2px solid $brand-orange; outline-offset: 2px; }
}
</style>
