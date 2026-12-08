import type { ClienteFacturable, EstadoSri } from '@/services/facturacion.api'

/** Valor centinela de `perfilId` mientras el counter escribe un perfil nuevo. */
export const NUEVO_PERFIL = '__nuevo__'

export function money(value: number) {
  return `$${(Number(value) || 0).toFixed(2)}`
}

/** Cómo se lee cada estado del SRI en pantalla. */
export const SRI_UI: Record<EstadoSri, { label: string; tono: 'ok' | 'proceso' | 'error' | 'neutro' }> = {
  autorizado: { label: 'Autorizada por el SRI', tono: 'ok' },
  enviado: { label: 'Enviada al SRI, esperando autorización', tono: 'proceso' },
  firmado: { label: 'Firmada, pendiente de envío', tono: 'proceso' },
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
