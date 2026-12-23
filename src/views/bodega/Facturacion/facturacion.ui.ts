import type { ClienteFacturable, EstadoCorreo, EstadoSri, FacturaEmitida } from '@/services/facturacion.api'

/** Valor centinela de `perfilId` mientras el counter escribe un perfil nuevo. */
export const NUEVO_PERFIL = '__nuevo__'

export function money(value: number) {
  return `$${(Number(value) || 0).toFixed(2)}`
}

/** Cómo se lee cada estado del SRI en pantalla. */
export const SRI_UI: Record<EstadoSri, { label: string; tono: 'ok' | 'proceso' | 'error' | 'neutro' }> = {
  autorizado: { label: 'Autorizada por el SRI', tono: 'ok' },
  enviado: { label: 'Enviada al SRI, esperando autorización', tono: 'proceso' },
  firmado: { label: 'Firmada, a la espera de actualización', tono: 'proceso' },
  sin_enviar: { label: 'Registrada, sin enviar al SRI', tono: 'proceso' },
  rechazado: { label: 'Rechazada por el SRI', tono: 'error' },
  error: { label: 'No se pudo consultar el SRI', tono: 'error' },
  simulado: { label: 'Simulada: Contifico no está configurado', tono: 'neutro' },
}

export type FormularioCliente = Pick<ClienteFacturable, 'nombreOficial' | 'cedulaRuc' | 'email' | 'telefono' | 'direccion'>

/** Error de la API a texto: el mensaje del servidor si lo hay, si no el genérico. */
export function errorMsg(error: unknown, fallback: string) {
  const e = error as { data?: { error?: string }; message?: string }
  return e?.data?.error || e?.message || fallback
}

/**
 * Teléfono del cliente para wa.me: sólo dígitos y con código de país. Un
 * celular ecuatoriano guardado como 09XXXXXXXX pasa a 5939XXXXXXXX; lo que ya
 * trae código (593…, 1…) se deja igual. Vacío si no hay número.
 */
export function telefonoWhatsapp(raw: unknown) {
  const d = String(raw ?? '').replace(/\D+/g, '')
  if (/^0\d{9}$/.test(d)) return `593${d.slice(1)}`
  if (/^9\d{8}$/.test(d)) return `593${d}`
  return d.length >= 8 ? d : ''
}

export function puedeConsultarSri(f: Pick<FacturaEmitida, 'estadoSri' | 'pdfUrl' | 'xmlUrl'>) {
  return f.estadoSri !== 'simulado' && (f.estadoSri !== 'autorizado' || !f.pdfUrl || !f.xmlUrl)
}

export const ESTADO_CORREO: Record<EstadoCorreo, string> = {
  enviado: 'El proveedor aceptó el correo. La entrega en el buzón aún no está confirmada.',
  pendiente: 'Comprobando el envío del correo.',
  sin_confirmar: 'No se pudo confirmar el envío del correo. Revisa el destinatario en el detalle y reenvía el correo si hace falta, sin emitir otra factura.',
  fallido: 'Falló el envío por correo. Puedes reenviarlo desde el detalle sin emitir otra factura.',
  sin_correo: 'Sin correo registrado. Puedes indicar un destinatario en el detalle.',
  omitido: 'El envío por correo quedó desactivado para esta factura.',
}
