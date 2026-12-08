import type { Warehouse } from '@/services/paquetes.api'

/**
 * "Notificación WhatsApp" de TP sin API: un enlace wa.me con el mensaje listo
 * para que la bodega lo mande desde su teléfono.
 */

/** Sólo dígitos y con 593 si viene en formato local de Ecuador (09…); vacío si no sirve. */
export function telefonoWa(tel?: string | null): string {
  const d = String(tel ?? '').replace(/\D/g, '')
  if (/^0\d{9}$/.test(d)) return `593${d.slice(1)}`
  if (/^9\d{8}$/.test(d)) return `593${d}`
  return d.length >= 8 ? d : ''
}

/** El enlace para avisarle al destinatario; vacío si no tiene teléfono. */
export function avisoWhatsapp(p: Pick<Warehouse, 'wr' | 'pesoLb' | 'piezas' | 'masterClienteId'>): string {
  const tel = telefonoWa(p.masterClienteId?.telefono)
  if (!tel) return ''
  // Las cajas importadas del Excel no traen piezas: son una.
  const piezas = (p.piezas ?? []).reduce((s, x) => s + x.cantidad, 0) || 1
  const nombre = p.masterClienteId?.nombreOficial ?? ''
  const texto = `Hola ${nombre}, recibimos tu carga en Courier Box. Warehouse ${p.wr} · ${piezas} pieza(s) · ${(Number(p.pesoLb) || 0).toFixed(2)} lb.`
  return `https://wa.me/${tel}?text=${encodeURIComponent(texto)}`
}
