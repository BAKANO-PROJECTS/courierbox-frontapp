<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useRegisterSW } from 'virtual:pwa-register/vue'

/** Every minute the worker asks the server whether a new build exists, so a
 *  deploy reaches open tabs without waiting for the user to navigate. */
const UPDATE_CHECK_MS = 60_000

let swRegistration: ServiceWorkerRegistration | undefined

// Activar la versión en segundo plano sin descartar formularios abiertos.
const actualizacion = ref(false)
let intervalo: number | undefined
useRegisterSW({
  onNeedReload() {
    actualizacion.value = true
  },
  onRegisteredSW(_url, registration) {
    if (!registration) return
    swRegistration = registration
    intervalo = window.setInterval(() => registration.update().catch(() => {}), UPDATE_CHECK_MS)
  },
  onRegisterError(error: unknown) {
    console.warn('[pwa] service worker registration failed', error)
  },
})

const online = ref(true)
const wasOffline = ref(false)


function sync() {
  const next = navigator.onLine
  if (!next) wasOffline.value = true
  online.value = next
  // Keep the "back online" note briefly, then let it go.
  if (next && wasOffline.value) {
    window.setTimeout(() => (wasOffline.value = false), 3500)
  }
}

function recargar() {
  window.location.reload()
}

// Coming back to a tab that sat open during a deploy should show the update
// gate right away, not on the next one-minute tick.
function checkOnReturn() {
  if (document.visibilityState === 'visible') swRegistration?.update().catch(() => {})
}

onMounted(() => {
  sync()
  window.addEventListener('online', sync)
  window.addEventListener('offline', sync)
  document.addEventListener('visibilitychange', checkOnReturn)
})

onBeforeUnmount(() => {
  window.clearInterval(intervalo)
  window.removeEventListener('online', sync)
  window.removeEventListener('offline', sync)
  document.removeEventListener('visibilitychange', checkOnReturn)
})
</script>

<template>
  <div class="pwa-status" aria-live="polite">
    <Transition name="pwa-slide">
      <div v-if="!online" class="pwa-pill is-offline" role="status">
        <i class="fa-solid fa-wifi" aria-hidden="true" />
        <span>Sin conexión — verás los últimos datos guardados</span>
      </div>
      <div v-else-if="wasOffline" class="pwa-pill is-online" role="status">
        <i class="fa-solid fa-circle-check" aria-hidden="true" />
        <span>Conexión restablecida</span>
      </div>
      <div v-else-if="actualizacion" class="pwa-pill" role="status">
        <span>Nueva versión lista. Guarda tu trabajo antes de recargar.</span>
        <button type="button" @click="recargar">Recargar</button>
        <button type="button" aria-label="Cerrar aviso de actualización" @click="actualizacion = false">
          <i class="fa-solid fa-xmark" aria-hidden="true" />
        </button>
      </div>
    </Transition>
  </div>
</template>

<style scoped lang="scss">
@use '@/styles/tokens/colors' as *;
@use '@/components/ui/tones' as *;
@use '@/styles/tokens/space' as *;
@use '@/styles/tokens/motion' as *;

.pwa-status {
  position: fixed;
  left: 50%;
  bottom: max($space-4, env(safe-area-inset-bottom));
  transform: translateX(-50%);
  z-index: 1200;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: $space-2;
  pointer-events: none;
  width: min(calc(100vw - 2rem), 520px);
}

.pwa-pill {
  pointer-events: auto;
  display: flex;
  align-items: center;
  gap: $space-3;
  padding: $space-3 $space-4;
  border-radius: $radius-pill;
  background: rgba($ink-800, 0.95);
  border: 1px solid rgba($ink-500, 0.3);
  backdrop-filter: blur(10px);
  box-shadow: 0 12px 30px $shadow-pop;
  color: $ink-100;
  font-size: 0.85rem;

  > span {
    flex: 1 1 auto;
  }

  &.is-offline {
    border-color: rgba($signal-amber, 0.45);
    color: $signal-amber-text;
  }

  &.is-online {
    border-color: rgba($signal-green, 0.45);
    color: $signal-green-text;
  }

  @media (max-width: 480px) {
    flex-wrap: wrap;
    border-radius: $radius-lg;
  }
}

.pwa-pill button {
  min-height: 44px;
  min-width: 44px;
  border: 0;
  background: transparent;
  color: $brand-orange-text;
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}

.pwa-slide-enter-active,
.pwa-slide-leave-active {
  transition: opacity $dur-fast ease, transform $dur-base $ease-out-expo;
}

.pwa-slide-enter-from,
.pwa-slide-leave-to {
  opacity: 0;
  transform: translateY(14px);
}

@media (prefers-reduced-motion: reduce) {
  .pwa-slide-enter-active,
  .pwa-slide-leave-active {
    transition-duration: 0.01ms;
    transform: none;
  }
}
</style>
