import { reactive, ref } from 'vue'
import { warehouseApi, type Plantilla, type PlantillaForm } from '@/services/warehouse.api'

/** Los "paquetes predeterminados": la lista para el selector y su alta, edición y borrado. */

const vacia = (): PlantillaForm => ({ nombre: '', largo: '', ancho: '', alto: '', pesoLb: '' })
const positivo = (v: unknown) => Number(String(v ?? '').replace(',', '.')) > 0

/** Qué le falta al formulario; vacío si se puede guardar (el backend vuelve a validar). */
export function errorPlantilla(f: PlantillaForm): string {
  if (!f.nombre.trim()) return 'Ponle un nombre a la plantilla'
  if (![f.largo, f.ancho, f.alto].every(positivo)) return 'Las medidas (L, W, H) deben ser mayores que 0'
  if (!positivo(f.pesoLb)) return 'El peso debe ser mayor que 0'
  return ''
}

export function usePlantillas() {
  const lista = ref<Plantilla[]>([])
  const cargando = ref(false)
  const guardando = ref(false)
  const error = ref('')
  const editando = ref<string | null>(null)
  const form = reactive(vacia())

  const mensaje = (e: any, def: string) => e?.data?.error || e?.message || def

  async function cargar() {
    cargando.value = true
    try {
      lista.value = await warehouseApi.plantillas()
    } catch (e) {
      error.value = mensaje(e, 'No se pudieron cargar las plantillas')
    } finally {
      cargando.value = false
    }
  }

  function editar(p: Plantilla | null) {
    editando.value = p?._id ?? null
    Object.assign(form, p ? { nombre: p.nombre, largo: p.largo, ancho: p.ancho, alto: p.alto, pesoLb: p.pesoLb } : vacia())
    error.value = ''
  }

  async function guardar() {
    error.value = errorPlantilla(form)
    if (error.value) return false
    guardando.value = true
    try {
      const num = (v: number | string) => String(v).replace(',', '.')
      const p = await warehouseApi.guardarPlantilla({ nombre: form.nombre.trim(), largo: num(form.largo), ancho: num(form.ancho), alto: num(form.alto), pesoLb: num(form.pesoLb) }, editando.value ?? undefined)
      lista.value = [...lista.value.filter((x) => x._id !== p._id), p].sort((a, b) => a.nombre.localeCompare(b.nombre))
      editar(null)
      return true
    } catch (e) {
      error.value = mensaje(e, 'No se pudo guardar la plantilla')
      return false
    } finally {
      guardando.value = false
    }
  }

  async function borrar(p: Plantilla) {
    try {
      await warehouseApi.borrarPlantilla(p._id)
      lista.value = lista.value.filter((x) => x._id !== p._id)
      if (editando.value === p._id) editar(null)
    } catch (e) {
      error.value = mensaje(e, 'No se pudo borrar la plantilla')
    }
  }

  return { lista, cargando, guardando, error, editando, form, cargar, editar, guardar, borrar }
}
