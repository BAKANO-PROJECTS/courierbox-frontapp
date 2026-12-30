import type { DatosEnvio } from '@/services/facturaLibre.api'
import { hoyEcuador } from './facturaLibre.calculo'

export const servicios = [
  { value: 'sin_apuro', label: 'Sin apuro' },
  { value: 'estandar', label: 'Estándar' },
  { value: 'prioritario', label: 'Prioritario' },
]

export const mercaderias = [
  { value: 'variada', label: 'Carga variada' },
  { value: 'splash_cremas', label: 'Splash y cremas' },
  { value: 'perfumes', label: 'Perfumes' },
  { value: 'electrodomesticos', label: 'Electrodomésticos' },
  { value: 'consolas', label: 'Consolas' },
  { value: 'celulares', label: 'Celulares' },
  { value: 'laptops', label: 'Laptops' },
  { value: 'otra', label: 'Otra mercadería' },
]

export const porUnidad = (m?: string) => m === 'celulares' || m === 'laptops'
export const requiereServicio = () => hoyEcuador() >= '2027-01-01'

export function descripcionEnvio(d: DatosEnvio) {
  return [
    servicios.find(s => s.value === d.servicio)?.label,
    d.detalleMercaderia || mercaderias.find(m => m.value === d.mercaderia)?.label,
  ].filter(Boolean).join(' · ')
}

export function validarEnvio(d: DatosEnvio, cantidad: number, tarifa: number) {
  if (!d.servicio) return 'Elige el tipo de servicio de cada envío.'
  if (d.servicio === 'prioritario' && !d.mercaderia) return 'Elige la mercadería de cada envío prioritario.'
  if (d.mercaderia === 'otra' && !d.detalleMercaderia?.trim()) return 'Describe la mercadería para solicitar autorización.'
  if (porUnidad(d.mercaderia) && (!Number.isInteger(cantidad) || cantidad < 1)) return 'Indica el número de unidades.'
  if (tarifa <= 0) return 'Indica la tarifa cobrada de cada envío.'
  if (d.valorDeclarado !== undefined && (!Number.isFinite(d.valorDeclarado) || d.valorDeclarado < 0)) return 'Revisa el valor declarado.'
  return ''
}
