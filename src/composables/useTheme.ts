import { onScopeDispose, ref } from 'vue'

/**
 * Two-state light/dark toggle for the internal app. No stored value = follow
 * the system; toggling stores only an override that differs from the system,
 * and toggling back to the system's scheme clears it (so the OS keeps control).
 */
const KEY = 'cb-theme'
const APP_PATH = /^\/(admin|superadmin|bodega|asesor|motorizado)(\/|$)/

export function marcarArea(path: string) {
  document.documentElement.dataset.area = APP_PATH.test(path) ? 'app' : 'public'
}

function sistemaOscuro() {
  return window.matchMedia('(prefers-color-scheme: dark)').matches
}

function leer(): 'light' | 'dark' | null {
  try {
    const v = localStorage.getItem(KEY)
    return v === 'light' || v === 'dark' ? v : null
  } catch {
    return null
  }
}

export function useTheme() {
  const override = ref(leer())
  const sistema = ref<'light' | 'dark'>(sistemaOscuro() ? 'dark' : 'light')
  const actual = () => override.value ?? sistema.value
  const oscuro = ref(actual() === 'dark')

  function aplicar(v: 'light' | 'dark' | null) {
    override.value = v
    const root = document.documentElement
    if (v) root.dataset.theme = v
    else delete root.dataset.theme
    oscuro.value = actual() === 'dark'
  }

  function alternar() {
    const destino = actual() === 'dark' ? 'light' : 'dark'
    const guardado = destino === sistema.value ? null : destino
    try {
      if (guardado) localStorage.setItem(KEY, guardado)
      else localStorage.removeItem(KEY)
    } catch { /* storage blocked: still apply for this session */ }
    aplicar(guardado)
  }

  const mq = window.matchMedia('(prefers-color-scheme: dark)')
  const onSistema = (e: MediaQueryListEvent) => { sistema.value = e.matches ? 'dark' : 'light'; oscuro.value = actual() === 'dark' }
  const onStorage = (e: StorageEvent) => { if (e.key === KEY) aplicar(leer()) }
  mq.addEventListener('change', onSistema)
  window.addEventListener('storage', onStorage)
  onScopeDispose(() => {
    mq.removeEventListener('change', onSistema)
    window.removeEventListener('storage', onStorage)
  })

  return { oscuro, alternar }
}
