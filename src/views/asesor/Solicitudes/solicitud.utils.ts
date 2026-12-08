import { whatsappUrl } from '@/config/contact'
import type { Solicitud } from '@/services/solicitudes.api'

export const estadoLabels: Record<Solicitud['estado'], string> = {
  nueva: 'Nueva',
  contactada: 'Contactada',
  convertida: 'Convertida',
  descartada: 'Descartada',
}

export function money(n: number) {
  return `$${(Number(n) || 0).toFixed(2)}`
}

export function folio(id: string) {
  return id.slice(-8).toUpperCase()
}

export function fecha(iso: string) {
  return new Date(iso).toLocaleString('es-EC', { dateStyle: 'medium', timeStyle: 'short' })
}

export function contactar(s: Solicitud) {
  return whatsappUrl(
    `Hola ${s.clienteNombre}, soy de Courier Box. Recibimos tu solicitud #${folio(s._id)} por ${money(s.totalEstimado)}. Te confirmo disponibilidad.`,
  )
}
