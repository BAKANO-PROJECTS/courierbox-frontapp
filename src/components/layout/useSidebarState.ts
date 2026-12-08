import { onBeforeUnmount, onMounted, ref, watch, type Ref } from 'vue'

interface Group {
  label: string
  items: { match: (routePath: string) => boolean }[]
}

const SCROLL_KEY = 'cb.sidebar.navScroll'
const GROUPS_KEY = 'cb.sidebar.closedGroups'

function leerCerrados(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(GROUPS_KEY) || '[]')
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []
  } catch {
    return []
  }
}

/**
 * State of the nav rail that outlives a reload: which groups the user folded
 * and how far down the rail was scrolled.
 */
export function useSidebarState(
  navRef: Ref<HTMLElement | null>,
  groups: () => Group[],
  currentPath: () => string,
) {
  const cerrados = ref<string[]>(leerCerrados())

  function guardar() {
    try {
      localStorage.setItem(GROUPS_KEY, JSON.stringify(cerrados.value))
    } catch {
      /* storage blocked: the fold just won't survive a reload */
    }
  }

  const isGroupOpen = (label: string) => !cerrados.value.includes(label)

  function toggleGroup(label: string) {
    cerrados.value = isGroupOpen(label) ? [...cerrados.value, label] : cerrados.value.filter((l) => l !== label)
    guardar()
  }

  // Landing on a page inside a folded group unfolds it, so the active item is never hidden.
  watch(
    currentPath,
    (path) => {
      const activo = groups().find((g) => g.items.some((i) => i.match(path)))
      if (activo && !isGroupOpen(activo.label)) toggleGroup(activo.label)
    },
    { immediate: true },
  )

  /**
   * The rail scrolls on its own and a refresh resets an inner scroll container
   * to the top, so a user who had scrolled to a lower item lost their place on
   * every reload. The offset is kept per session.
   */
  function persistScroll() {
    if (!navRef.value) return
    try {
      sessionStorage.setItem(SCROLL_KEY, String(navRef.value.scrollTop))
    } catch {
      /* storage may be unavailable (private mode) — the rail just won't persist */
    }
  }

  onMounted(() => {
    if (!navRef.value) return
    try {
      const saved = Number(sessionStorage.getItem(SCROLL_KEY) || 0)
      if (saved > 0) navRef.value.scrollTop = saved
    } catch {
      /* ignore */
    }
  })

  onBeforeUnmount(persistScroll)

  return { isGroupOpen, toggleGroup, persistScroll }
}
