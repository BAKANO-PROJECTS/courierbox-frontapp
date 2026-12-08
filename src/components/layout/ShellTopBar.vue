<script setup lang="ts">
/** Sticky header: mobile menu trigger, the current page's name and the avatar. */
defineProps<{ title: string; subtitle: string; userDisplayName: string; userInitial: string }>()

const emit = defineEmits<{ 'open-sidebar': []; logout: [] }>()
import { useTheme } from '@/composables/useTheme'
const { oscuro, alternar } = useTheme()
</script>

<template>
  <header class="top-bar">
    <div class="top-bar-left">
      <button class="hamburger" aria-label="Abrir menú de navegación" @click="emit('open-sidebar')">
        <i class="fa-solid fa-bars" aria-hidden="true" />
      </button>
      <div class="page-title-group">
        <h1 class="page-title">{{ title }}</h1>
        <p class="page-subtitle">{{ subtitle }}</p>
      </div>
    </div>
    <div class="top-bar-right">
      <button
        type="button"
        class="theme-toggle"
        :aria-label="oscuro ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'"
        :title="oscuro ? 'Modo claro' : 'Modo oscuro'"
        @click="alternar"
      >
        <i class="fa-solid" :class="oscuro ? 'fa-sun' : 'fa-moon'" aria-hidden="true" />
      </button>
      <button
        type="button"
        class="user-avatar"
        :title="userDisplayName"
        aria-label="Abrir opciones de usuario"
        @click="emit('logout')"
      >
        {{ userInitial }}
      </button>
    </div>
  </header>
</template>

<style scoped lang="scss">
@use '@/styles/tokens/colors' as *;
@use '@/styles/tokens/space' as *;
@use '@/components/ui/tones' as *;

.top-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: $space-5 $space-8;
  border-bottom: 1px solid rgba($ink-500, 0.08);
  background: rgba($ink-1000, 0.72);
  backdrop-filter: blur(12px);
  position: sticky;
  top: 0;
  z-index: 30;

  @media (max-width: 768px) { padding: $space-4; }
}

.top-bar-right { display: flex; align-items: center; gap: $space-3; }

.theme-toggle {
  display: inline-flex;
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

  &:hover { color: $brand-orange; border-color: rgba($brand-orange, 0.5); }
  &:focus-visible { outline: 2px solid $brand-orange; outline-offset: 2px; }
}

.top-bar-left {
  display: flex;
  align-items: center;
  gap: $space-4;
}

.hamburger {
  display: none;

  @media (max-width: 768px) {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 36px;
    height: 36px;
    background: rgba($ink-800, 0.6);
    border: 1px solid rgba($ink-500, 0.25);
    border-radius: 10px;
    color: $fg-dark;
    cursor: pointer;
    font-size: 1rem;

    &:focus-visible { outline: 2px solid $brand-orange; outline-offset: 2px; }
  }
}

.page-title {
  font-size: 1.25rem;
  font-weight: 700;
  margin: 0;
  letter-spacing: -0.01em;
}

.page-subtitle {
  font-size: 0.8rem;
  color: $ink-400;
  margin: 2px 0 0;
}

.user-avatar {
  width: 36px;
  height: 36px;
  background: linear-gradient(135deg, $brand-orange, $brand-orange-deep);
  color: $on-orange;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: none;
  font: inherit;
  font-weight: 700;
  font-size: 0.85rem;
  cursor: pointer;

  &:focus-visible { outline: 2px solid $brand-orange; outline-offset: 2px; }
}
</style>
