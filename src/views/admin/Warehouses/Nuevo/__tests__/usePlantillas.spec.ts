import { beforeEach, describe, expect, it, vi } from 'vitest'

const m = vi.hoisted(() => ({ plantillas: vi.fn(), guardarPlantilla: vi.fn(), borrarPlantilla: vi.fn() }))
vi.mock('@/services/warehouse.api', () => ({ warehouseApi: m }))

import { errorPlantilla, usePlantillas } from '../usePlantillas'

const chica = { _id: 'p1', nombre: 'Chica', largo: 12, ancho: 10, alto: 8, pesoLb: 2 }

beforeEach(() => vi.clearAllMocks())

describe('plantillas de paquete', () => {
  it('dice qué le falta al formulario', () => {
    expect(errorPlantilla({ nombre: ' ', largo: 1, ancho: 1, alto: 1, pesoLb: 1 })).toBe('Ponle un nombre a la plantilla')
    expect(errorPlantilla({ nombre: 'A', largo: '0', ancho: 1, alto: 1, pesoLb: 1 })).toMatch(/medidas/)
    expect(errorPlantilla({ nombre: 'A', largo: '1,5', ancho: 1, alto: 1, pesoLb: '' })).toBe('El peso debe ser mayor que 0')
    expect(errorPlantilla({ nombre: 'A', largo: '1,5', ancho: 1, alto: 1, pesoLb: 1 })).toBe('')
  })

  it('no llama a la API si el formulario está incompleto', async () => {
    const t = usePlantillas()
    expect(await t.guardar()).toBe(false)
    expect(t.error.value).toBe('Ponle un nombre a la plantilla')
    expect(m.guardarPlantilla).not.toHaveBeenCalled()
  })

  it('crea con decimales con coma y mantiene la lista ordenada', async () => {
    m.plantillas.mockResolvedValue([{ ...chica, _id: 'p2', nombre: 'Zeta' }])
    m.guardarPlantilla.mockResolvedValue(chica)
    const t = usePlantillas()
    await t.cargar()
    Object.assign(t.form, { nombre: ' Chica ', largo: '12', ancho: 10, alto: 8, pesoLb: '2,0' })
    expect(await t.guardar()).toBe(true)
    expect(m.guardarPlantilla).toHaveBeenCalledWith({ nombre: 'Chica', largo: '12', ancho: '10', alto: '8', pesoLb: '2.0' }, undefined)
    expect(t.lista.value.map((p) => p.nombre)).toEqual(['Chica', 'Zeta'])
    expect(t.form.nombre).toBe('')
  })

  it('edita la elegida y la borra', async () => {
    m.plantillas.mockResolvedValue([chica])
    const t = usePlantillas()
    await t.cargar()
    t.editar(chica)
    t.form.pesoLb = 3
    m.guardarPlantilla.mockResolvedValue({ ...chica, pesoLb: 3 })
    await t.guardar()
    expect(m.guardarPlantilla).toHaveBeenCalledWith(expect.objectContaining({ pesoLb: '3' }), 'p1')
    expect(t.lista.value).toEqual([{ ...chica, pesoLb: 3 }])
    await t.borrar(chica)
    expect(m.borrarPlantilla).toHaveBeenCalledWith('p1')
    expect(t.lista.value).toEqual([])
  })

  it('muestra el error del backend', async () => {
    m.guardarPlantilla.mockRejectedValue({ data: { error: 'Ya existe una plantilla con ese nombre' } })
    const t = usePlantillas()
    Object.assign(t.form, { nombre: 'Chica', largo: 1, ancho: 1, alto: 1, pesoLb: 1 })
    expect(await t.guardar()).toBe(false)
    expect(t.error.value).toBe('Ya existe una plantilla con ese nombre')
  })
})
