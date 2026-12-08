<script setup lang="ts">
/**
 * Fixed navigation rail shared by every authenticated shell (admin, asesor,
 * bodega). It renders whatever menu tree it is handed and reports clicks;
 * routing and role logic stay with the shell that owns them.
 *
 * Groups fold (remembered per browser) and unfold on their own when the page
 * you land on lives inside them. On mobile the rail is a drawer: Esc closes it
 * and, while it is shut, nothing in it can take focus.
 */
import { nextTick, ref, useId, watch } from 'vue'
import BrandMark from '@/components/ui/BrandMark.vue'
import { useSidebarState } from './useSidebarState'

export interface ShellMenuItem {
  path: string
  label: string
  icon: string
  match: (routePath: string) => boolean
}

export interface ShellMenuGroup {
  label: string
  items: ShellMenuItem[]
}

const props = defineProps<{
  groups: ShellMenuGroup[]
  currentPath: string
  expanded: boolean
  mobileOpen: boolean
  /** Shown under the wordmark, e.g. "Admin Panel" or "Panel asesor". */
  brandSubtitle: string
  userDisplayName: string
  userEmail: string
  userInitial: string
}>()

const emit = defineEmits<{ toggle: []; navigate: [path: string]; logout: []; close: [] }>()

const navRef = ref<HTMLElement | null>(null)
const uid = useId()
const { isGroupOpen, toggleGroup, persistScroll } = useSidebarState(
  navRef,
  () => props.groups,
  () => props.currentPath,
)

// Opening the drawer moves focus into it, so a keyboard user is not left behind the overlay.
watch(
  () => props.mobileOpen,
  async (open) => {
    if (!open) return
    await nextTick()
    navRef.value?.querySelector<HTMLElement>('.nav-item.active, .nav-item')?.focus()
  },
)

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape' && props.mobileOpen) emit('close')
}
</script>

<template>
  <aside
    class="sidebar"
    :class="{ 'mobile-open': mobileOpen, collapsed: !expanded }"
    aria-label="Barra de navegación"
    @keydown="onKeydown"
  >
    <div class="sidebar-brand">
      <BrandMark :size="30" :with-word="expanded" :subtitle="expanded ? brandSubtitle : ''" variant="plate" />
      <button
        type="button"
        class="collapse-btn"
        :aria-label="expanded ? 'Colapsar sidebar' : 'Expandir sidebar'"
        :aria-expanded="expanded"
        @click="emit('toggle')"
      >
        <i class="fa-solid fa-chevron-left" aria-hidden="true" :class="{ rotated: !expanded }" />
      </button>
    </div>

    <nav
      ref="navRef"
      class="sidebar-nav"
      aria-label="Secciones de administración"
      data-lenis-prevent
      data-lenis-prevent-wheel
      data-lenis-prevent-touch
      @scroll.passive="persistScroll"
    >
      <div v-for="(group, gi) in groups" :key="group.label" class="nav-group">
        <button
          v-show="expanded"
          type="button"
          class="nav-section-label"
          :aria-expanded="isGroupOpen(group.label)"
          :aria-controls="`${uid}-g${gi}`"
          @click="toggleGroup(group.label)"
        >
          <span>{{ group.label }}</span>
          <i class="fa-solid fa-chevron-down" :class="{ folded: !isGroupOpen(group.label) }" aria-hidden="true" />
        </button>
        <!-- The collapsed rail is icons only: every group shows so nothing is out of reach. -->
        <ul v-show="!expanded || isGroupOpen(group.label)" :id="`${uid}-g${gi}`" class="nav-group-items">
          <li v-for="item in group.items" :key="item.path">
            <button
              type="button"
              class="nav-item"
              :class="{ active: item.match(currentPath) }"
              :aria-current="item.match(currentPath) ? 'page' : undefined"
              :aria-label="!expanded ? item.label : undefined"
              :title="!expanded ? item.label : ''"
              @click="emit('navigate', item.path)"
            >
              <span class="nav-icon-wrapper"><i :class="item.icon" aria-hidden="true" /></span>
              <span v-show="expanded" class="nav-label">{{ item.label }}</span>
            </button>
          </li>
        </ul>
        <div v-if="gi < groups.length - 1" class="nav-divider" />
      </div>
    </nav>

    <div class="sidebar-footer">
      <div class="sidebar-user">
        <span class="user-avatar-mini" aria-hidden="true">{{ userInitial }}</span>
        <div v-show="expanded" class="user-info-text">
          <span class="user-name">{{ userDisplayName }}</span>
          <span class="user-email">{{ userEmail }}</span>
        </div>
      </div>
      <button type="button" class="logout-icon-btn" aria-label="Cerrar sesión" title="Cerrar sesión" @click="emit('logout')">
        <i class="fa-solid fa-right-from-bracket" aria-hidden="true" />
      </button>
    </div>
  </aside>
</template>

<style scoped lang="scss" src="./ShellSidebar.scss"></style>
