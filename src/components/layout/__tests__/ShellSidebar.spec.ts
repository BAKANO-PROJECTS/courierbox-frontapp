import { beforeEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import ShellSidebar from '../ShellSidebar.vue'

const groups = [
  {
    label: 'Privado',
    items: [
      { path: '/admin', label: 'Dashboard', icon: 'fa-solid fa-chart-line', match: (p: string) => p === '/admin' },
      { path: '/admin/caja', label: 'Caja', icon: 'fa-solid fa-coins', match: (p: string) => p.startsWith('/admin/caja') },
    ],
  },
]

const grupos = [
  ...groups,
  { label: 'Finanzas', items: [{ path: '/admin/reportes', label: 'Reportes', icon: 'fa-solid fa-file', match: (p: string) => p.startsWith('/admin/reportes') }] },
]

function montar(expanded: boolean, extra: Record<string, unknown> = {}) {
  return mount(ShellSidebar, {
    props: {
      groups,
      currentPath: '/admin',
      expanded,
      mobileOpen: false,
      ...extra,
      brandSubtitle: 'Admin',
      userDisplayName: 'Ana',
      userEmail: 'ana@x.com',
      userInitial: 'A',
    },
    global: { stubs: { BrandMark: true } },
  })
}

describe('ShellSidebar', () => {
  beforeEach(() => localStorage.clear())

  it('lleva la clase collapsed en el propio <aside> cuando no está expandida', () => {
    // El estado colapsado vive en el aside (no en el shell padre): con
    // :global(.sidebar-collapsed) & el compilador scoped tiraba el selector y la
    // barra se quedaba en 280px mientras el contenido quedaba en 0px de ancho.
    const w = montar(false)
    expect(w.get('aside.sidebar').classes()).toContain('collapsed')
    expect(w.get('.nav-label').attributes('style')).toContain('display: none')
    expect(w.get('.nav-item').attributes('title')).toBe('Dashboard')
  })

  it('sin la clase collapsed cuando está expandida, con etiquetas visibles', () => {
    const w = montar(true)
    expect(w.get('aside.sidebar').classes()).not.toContain('collapsed')
    expect(w.get('.nav-label').attributes('style') ?? '').not.toContain('display: none')
  })

  it('emite toggle al pulsar el botón de colapsar', async () => {
    const w = montar(true)
    await w.get('.collapse-btn').trigger('click')
    expect(w.emitted('toggle')).toHaveLength(1)
  })

  it('pliega un grupo al pulsar su título y lo recuerda', async () => {
    const w = montar(true, { groups: grupos })
    const titulo = w.findAll('.nav-section-label')[1]!
    expect(titulo.attributes('aria-expanded')).toBe('true')
    await titulo.trigger('click')
    expect(titulo.attributes('aria-expanded')).toBe('false')
    expect(w.findAll('.nav-group-items')[1]!.attributes('style')).toContain('display: none')
    expect(JSON.parse(localStorage.getItem('cb.sidebar.closedGroups')!)).toEqual(['Finanzas'])
  })

  it('despliega solo el grupo plegado donde está la página actual', async () => {
    localStorage.setItem('cb.sidebar.closedGroups', JSON.stringify(['Finanzas']))
    const w = montar(true, { groups: grupos })
    expect(w.findAll('.nav-section-label')[1]!.attributes('aria-expanded')).toBe('false')
    await w.setProps({ currentPath: '/admin/reportes' })
    expect(w.findAll('.nav-section-label')[1]!.attributes('aria-expanded')).toBe('true')
  })

  it('con la barra colapsada muestra los íconos de todos los grupos', () => {
    localStorage.setItem('cb.sidebar.closedGroups', JSON.stringify(['Finanzas']))
    const w = montar(false, { groups: grupos })
    expect(w.findAll('.nav-group-items')[1]!.attributes('style') ?? '').not.toContain('display: none')
  })

  it('Esc cierra el cajón en móvil', async () => {
    const w = montar(true, { mobileOpen: true })
    await w.get('aside').trigger('keydown', { key: 'Escape' })
    expect(w.emitted('close')).toHaveLength(1)
  })
})
