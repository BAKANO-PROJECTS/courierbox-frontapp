import { computed, ref } from 'vue'
import type { PiezaForm } from '@/services/warehouse.api'

/**
 * La tabla de piezas del warehouse y sus totales en vivo. Misma cuenta que el
 * backend (warehouse.calculos.ts): medidas en pulgadas, el peso de cada línea
 * es peso × piezas, el volumen en ft³ y el peso volumétrico con divisor 166.
 */

export const DIVISOR_PESO_VOL = 166
const PULG3_POR_FT3 = 1728

const num = (v: unknown) => {
  const n = Number(String(v ?? '').replace(',', '.'))
  return Number.isFinite(n) && n > 0 ? n : 0
}
const r2 = (n: number) => Math.round(n * 100) / 100

export const piezaVacia = (): PiezaForm => ({ carrier: '', tracking: '', descripcion: '', valor: '', largo: '', ancho: '', alto: '', pesoLb: '', cantidad: 1 })

/** La línea en blanco que deja la pistola al final (Enter agrega otra): no cuenta ni se guarda. */
export const esVacia = (p: PiezaForm) =>
  ![p.carrier, p.tracking, p.descripcion, p.valor, p.largo, p.ancho, p.alto, p.pesoLb].some((v) => String(v ?? '').trim())

export function totalesDe(piezas: PiezaForm[]) {
  let total = 0
  let peso = 0
  let volumen = 0
  let pesoVol = 0
  for (const p of piezas) {
    if (esVacia(p)) continue
    const cant = Math.floor(num(p.cantidad))
    const pulg3 = num(p.largo) * num(p.ancho) * num(p.alto)
    total += cant
    peso += num(p.pesoLb) * cant
    volumen += (pulg3 / PULG3_POR_FT3) * cant
    pesoVol += (pulg3 / DIVISOR_PESO_VOL) * cant
  }
  return { piezas: total, pesoLb: r2(peso), volumenFt3: r2(volumen), pesoVolLb: r2(pesoVol) }
}

/** Qué le falta a una línea para guardarse; vacío si está completa. */
export function errorPieza(p: PiezaForm): string {
  if (!num(p.largo) || !num(p.ancho) || !num(p.alto)) return 'Faltan medidas (L, W, H)'
  if (!num(p.pesoLb)) return 'Falta el peso'
  if (!Number.isInteger(Number(p.cantidad)) || Number(p.cantidad) < 1) return 'Piezas debe ser 1 o más'
  return ''
}

export function usePiezas() {
  const piezas = ref<PiezaForm[]>([piezaVacia()])
  const totales = computed(() => totalesDe(piezas.value))

  function agregar() {
    piezas.value.push(piezaVacia())
  }

  function quitar(i: number) {
    if (piezas.value.length > 1) piezas.value.splice(i, 1)
  }

  function reiniciar() {
    piezas.value = [piezaVacia()]
  }

  return { piezas, totales, agregar, quitar, reiniciar }
}
