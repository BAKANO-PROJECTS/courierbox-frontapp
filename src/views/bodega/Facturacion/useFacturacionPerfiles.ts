import { ref, type ComputedRef, type Ref } from 'vue'
import {
  facturacionApi,
  type DatosPerfil,
  type PaqueteFacturable,
  type PerfilFacturacion,
  type ValidacionFactura,
} from '@/services/facturacion.api'
import { useToastStore } from '@/stores/toast.store'
import { errorMsg, NUEVO_PERFIL, type FormularioCliente } from './facturacion.ui'

interface Deps {
  validacion: Ref<ValidacionFactura | null>
  seleccionados: ComputedRef<PaqueteFacturable[]>
  paquetes: Ref<PaqueteFacturable[]>
  consumidorFinal: Ref<boolean>
  validar: () => Promise<void>
}

/** A quién se factura: los datos del cliente o uno de sus perfiles de facturación. */
export function useFacturacionPerfiles(deps: Deps) {
  const toast = useToastStore()
  const fail = (error: unknown, fallback: string) => toast.showNotification(errorMsg(error, fallback), 'error')
  const { validacion, seleccionados, paquetes, consumidorFinal, validar } = deps

  /** 'principal' (los datos del cliente), un perfil alterno, o NUEVO_PERFIL mientras se crea uno. */
  const perfilId = ref('principal')
  const perfiles = ref<PerfilFacturacion[]>([])
  const guardandoCliente = ref(false)

  /** Guarda lo que el counter completó (en el perfil elegido) y vuelve a validar con eso. */
  async function completarCliente(datos: Partial<FormularioCliente>): Promise<boolean> {
    if (perfilId.value !== 'principal' && perfilId.value !== NUEVO_PERFIL) {
      const actual = perfiles.value.find((p) => p.id === perfilId.value)
      return guardarPerfil(perfilId.value, {
        etiqueta: actual?.etiqueta ?? '',
        razonSocial: datos.nombreOficial ?? actual?.razonSocial ?? '',
        identificacion: datos.cedulaRuc ?? actual?.identificacion ?? '',
        email: datos.email ?? actual?.email ?? '',
        telefono: datos.telefono ?? actual?.telefono ?? '',
        direccion: datos.direccion ?? actual?.direccion ?? '',
      })
    }
    const clienteId = validacion.value?.cliente.id || seleccionados.value[0]?.masterClienteId?._id
    if (!clienteId) return false
    guardandoCliente.value = true
    try {
      const actualizado = await facturacionApi.completarCliente(clienteId, datos)
      // Que la lista también muestre el dato nuevo, sin volver a buscar.
      for (const p of paquetes.value) {
        if (p.masterClienteId?._id === actualizado.id) Object.assign(p.masterClienteId, actualizado)
      }
      toast.showNotification('Datos del cliente guardados', 'success')
      await validar()
      return true
    } catch (error) {
      fail(error, 'No se pudieron guardar los datos')
      return false
    } finally {
      guardandoCliente.value = false
    }
  }

  /** Cambia a quién se factura y vuelve a revisar qué falta con esos datos. */
  async function elegirPerfil(id: string) {
    perfilId.value = id
    consumidorFinal.value = false
    // Mientras se escribe un perfil nuevo no hay nada que validar todavía.
    if (id !== NUEVO_PERFIL) await validar()
  }

  /** Crea (perfilId vacío) o edita un perfil de facturación, y lo deja elegido. */
  async function guardarPerfil(id: string | null, datos: Partial<DatosPerfil>): Promise<boolean> {
    const clienteId = validacion.value?.cliente.id || seleccionados.value[0]?.masterClienteId?._id
    if (!clienteId) return false
    guardandoCliente.value = true
    try {
      const r = await facturacionApi.guardarPerfil(clienteId, id, datos)
      perfiles.value = r.perfiles
      perfilId.value = r.perfil.id
      if (r.perfil.principal) {
        for (const p of paquetes.value) {
          if (p.masterClienteId?._id === clienteId) Object.assign(p.masterClienteId, { nombreOficial: r.perfil.razonSocial, cedulaRuc: r.perfil.identificacion, email: r.perfil.email, telefono: r.perfil.telefono, direccion: r.perfil.direccion })
        }
      }
      toast.showNotification(id ? 'Datos de facturación guardados' : 'Datos de facturación agregados', 'success')
      await validar()
      return true
    } catch (error) {
      fail(error, 'No se pudieron guardar los datos de facturación')
      return false
    } finally {
      guardandoCliente.value = false
    }
  }

  async function eliminarPerfil(id: string): Promise<boolean> {
    const clienteId = validacion.value?.cliente.id
    if (!clienteId || id === 'principal') return false
    try {
      perfiles.value = await facturacionApi.eliminarPerfil(clienteId, id)
      if (perfilId.value === id) perfilId.value = 'principal'
      await validar()
      return true
    } catch (error) {
      fail(error, 'No se pudo eliminar')
      return false
    }
  }

  return { perfilId, perfiles, guardandoCliente, completarCliente, elegirPerfil, guardarPerfil, eliminarPerfil }
}
