import { computed, reactive, ref } from 'vue'
import { adminApi } from '@/services/admin.api'

export interface ProductoInventario {
  _id: string
  nombre: string
  descripcion?: string
  precio: number
  precioMayorista: number
  costo: number
  comision: number
  stock: number
  activo: boolean
}

export interface ClienteLite {
  _id: string
  nombreOficial: string
  codigoCasillero?: string
  email?: string
  telefono?: string
}

export interface NuevoClientePayload {
  nombreOficial: string
  cedulaRuc?: string
  email?: string
  telefono?: string
  codigoCasillero?: string
}

export interface Vendedor {
  _id: string
  name?: string
  email: string
}

export interface Cuota {
  fecha: string
  monto: number
  pagada?: boolean
}

export type VentaEstadoPago = 'pendiente' | 'parcial' | 'pagado'

export const METODOS_ABONO = ['efectivo', 'transferencia', 'tarjeta', 'deposito', 'otro'] as const
export type MetodoAbono = (typeof METODOS_ABONO)[number]

/** One payment against a sale, as the API returns it. */
export interface Abono {
  _id: string
  monto: number
  fecha: string
  metodo: MetodoAbono
  referencia: string
  notas: string
  registradoPorNombre: string
  createdAt: string
}

export interface Venta {
  _id: string
  fecha: string
  clienteNombre: string
  productoNombre: string
  cantidad: number
  metodoPago: string
  subtotal: number
  costoUnitario: number
  comisionUnitaria: number
  total: number
  valorPagado: number
  saldo: number
  estadoPago: VentaEstadoPago
  esCredito: boolean
  abonos: Abono[]
  cuotas: Cuota[]
  vendedorNombre: string
  /** Ventas con varios items; las viejas no lo traen. */
  items?: { productoNombre: string; cantidad: number; precioUnitario: number; subtotal: number }[]
}

/** Totals for the whole filtered set, not just the page of rows on screen. */
export interface ResumenVentas {
  ventas: number
  total: number
  cobrado: number
  pendiente: number
  conSaldo: number
  costo: number
  comision: number
  /** Subtotal (sin envío) − costo − comisión, del rango filtrado. */
  margen: number
  /** Lo vendido en productos, sin envío. */
  vendido?: number
}

/** Una fila del resumen por producto: lo vendido, lo que se va en costo y comisión, y lo que queda. */
export interface MargenProducto {
  producto: string
  unidades: number
  vendido: number
  costo: number
  comision: number
  margen: number
}

/** Primer y último día de un mes 'YYYY-MM', como los pide el filtro desde/hasta. */
export function rangoDeMes(mes: string) {
  const [y = 0, m = 0] = mes.split('-').map(Number)
  const ultimo = new Date(Date.UTC(y, m, 0)).getUTCDate()
  return { desde: `${mes}-01`, hasta: `${mes}-${String(ultimo).padStart(2, '0')}` }
}

/** Margen de una venta: precio de los productos (sin envío) − costo − comisión. */
export const margenVenta = (v: Pick<Venta, 'subtotal' | 'cantidad' | 'costoUnitario' | 'comisionUnitaria'>) =>
  (Number(v.subtotal) || 0) - ((Number(v.costoUnitario) || 0) + (Number(v.comisionUnitaria) || 0)) * (Number(v.cantidad) || 0)

export type FiltroCobro = 'todas' | 'con_saldo' | 'pagado'

export function nuevoAbonoForm() {
  return {
    monto: 0,
    fecha: new Date().toISOString().slice(0, 10),
    metodo: 'efectivo' as MetodoAbono,
    referencia: '',
    notas: '',
  }
}

export function nuevoProductoForm() {
  return { nombre: '', descripcion: '', precio: 0, precioMayorista: 0, costo: 0, comision: 0, stock: 0 }
}

/** Un item del formulario de venta. */
export function nuevaLinea() {
  return { productoId: '', cantidad: 1, precioModo: 'automatico' as 'automatico' | 'manual', precioUnitario: 0 }
}
export type LineaForm = ReturnType<typeof nuevaLinea>

export function nuevaVentaForm() {
  return {
    fecha: new Date().toISOString().slice(0, 10),
    vendedorNombre: '',
    vendedorId: '',
    clienteId: '',
    clienteNombre: '',
    clienteEmail: '',
    items: [nuevaLinea()] as LineaForm[],
    metodoEntrega: 'retiro_oficina' as 'retiro_oficina' | 'envio',
    valorEnvio: 0,
    metodoPago: '',
    pagoConfirmado: false,
    esCredito: false,
    abono: 0,
    cuotas: [] as Cuota[],
    observacion: '',
  }
}

export function useVentasProductos() {
  const inventario = ref<ProductoInventario[]>([])
  const ventas = ref<Venta[]>([])
  const resumen = ref<ResumenVentas>({ ventas: 0, total: 0, cobrado: 0, pendiente: 0, conSaldo: 0, costo: 0, comision: 0, margen: 0 })
  const porProducto = ref<MargenProducto[]>([])
  const filtroCobro = ref<FiltroCobro>('todas')
  /** Rango del reporte (YYYY-MM-DD); vacío = sin límite. */
  const desde = ref('')
  const hasta = ref('')
  /** Texto del buscador: cliente, item o asesor. */
  const busqueda = ref('')
  /** Producto que se está editando en el formulario de inventario. */
  const editandoId = ref<string | null>(null)
  const recordatorios = ref<any[]>([])
  const vendedores = ref<Vendedor[]>([])
  const clientesResultados = ref<ClienteLite[]>([])
  const loading = ref(false)
  const buscandoCliente = ref(false)

  const productoForm = reactive(nuevoProductoForm())
  const ventaForm = reactive(nuevaVentaForm())

  const productoDe = (id: string) => inventario.value.find((p) => p._id === id) || null

  /** Precio aplicado de un item: del inventario si es automático, el escrito si es manual. */
  function precioLinea(l: LineaForm) {
    if (l.precioModo === 'manual') return Number(l.precioUnitario) || 0
    return Number(productoDe(l.productoId)?.precio) || 0
  }
  const subtotal = computed(() => ventaForm.items.reduce((a, l) => a + precioLinea(l) * (Number(l.cantidad) || 0), 0))
  const envioAplica = computed(() => ventaForm.metodoEntrega === 'envio')
  const total = computed(() => subtotal.value + (envioAplica.value ? Number(ventaForm.valorEnvio) || 0 : 0))
  const saldoCredito = computed(() =>
    ventaForm.esCredito ? Math.max(total.value - (Number(ventaForm.abono) || 0), 0) : 0,
  )
  const cuotasSuman = computed(() => ventaForm.cuotas.reduce((a, c) => a + (Number(c.monto) || 0), 0))

  function queryFiltro() {
    const q = new URLSearchParams()
    if (filtroCobro.value === 'con_saldo') q.set('estadoPago', 'con_saldo')
    if (filtroCobro.value === 'pagado') q.set('estadoPago', 'pagado')
    if (desde.value) q.set('desde', desde.value)
    if (hasta.value) q.set('hasta', hasta.value)
    if (busqueda.value.trim()) q.set('q', busqueda.value.trim())
    const s = q.toString()
    return s ? `&${s}` : ''
  }

  /** Baja un Excel del API y lo guarda con ese nombre. */
  async function guardarArchivo(endpoint: string, nombre: string) {
    const blob: Blob = await adminApi.downloadData(endpoint)
    if (!blob.size) throw new Error('El servidor devolvió un archivo vacío')
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = nombre
    document.body.appendChild(a)
    a.click()
    a.remove()
    // Revocar enseguida puede cancelar la descarga en algunos navegadores.
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  async function descargarVentas() {
    if (!resumen.value.ventas) throw new Error('No hay ventas en ese rango para descargar')
    await guardarArchivo(`v1/ventas-productos/export?x=1${queryFiltro()}`, `ventas_${desde.value || 'inicio'}_a_${hasta.value || 'hoy'}.xlsx`)
  }

  const descargarStock = () => guardarArchivo('v1/ventas-productos/inventario/export', `stock_${new Date().toISOString().slice(0, 10)}.xlsx`)

  /** Reload only the sales list — a payment does not change stock or sellers. */
  async function recargarVentas() {
    const vts = await adminApi.getData(`v1/ventas-productos?limit=200${queryFiltro()}`)
    ventas.value = vts.items || []
    resumen.value = vts.resumen || resumen.value
    porProducto.value = vts.porProducto || []
  }

  async function setFiltroCobro(valor: FiltroCobro) {
    filtroCobro.value = valor
    await recargarVentas()
  }

  async function loadAll() {
    loading.value = true
    try {
      const [inv, vts, rec, us] = await Promise.all([
        adminApi.getData('v1/ventas-productos/inventario?activos=false'),
        adminApi.getData(`v1/ventas-productos?limit=200${queryFiltro()}`),
        adminApi.getData('v1/ventas-productos/recordatorios?dias=30'),
        adminApi.getUsers().catch(() => ({ users: [] })),
      ])
      inventario.value = inv.items || []
      ventas.value = vts.items || []
      resumen.value = vts.resumen || resumen.value
      porProducto.value = vts.porProducto || []
      recordatorios.value = rec.items || []
      vendedores.value = us.users || us || []
    } finally {
      loading.value = false
    }
  }

  let clienteTimer: ReturnType<typeof setTimeout> | null = null
  function buscarCliente(q: string) {
    if (clienteTimer) clearTimeout(clienteTimer)
    if (!q || q.trim().length < 2) {
      clientesResultados.value = []
      buscandoCliente.value = false
      return
    }
    // Flagged before the debounce so the form does not flash "sin resultados"
    // while the request is still pending.
    buscandoCliente.value = true
    clienteTimer = setTimeout(async () => {
      try {
        const res = await adminApi.getData(`v1/ventas-productos/clientes?q=${encodeURIComponent(q.trim())}`)
        clientesResultados.value = res.clientes || []
      } finally {
        buscandoCliente.value = false
      }
    }, 300)
  }

  /** Register a master client from the sale form and return it ready to select. */
  async function crearCliente(payload: NuevoClientePayload): Promise<ClienteLite> {
    const res = await adminApi.postData('v1/ventas-productos/clientes', payload)
    const cliente = res.cliente as ClienteLite
    clientesResultados.value = [cliente]
    return cliente
  }

  /** Crea, o guarda los cambios del producto que se está editando. */
  async function crearProducto() {
    if (editandoId.value) {
      const res = await adminApi.patchData(`v1/ventas-productos/inventario/${editandoId.value}`, { ...productoForm })
      const i = inventario.value.findIndex((p) => p._id === editandoId.value)
      if (res.item && i >= 0) inventario.value.splice(i, 1, res.item)
    } else {
      const res = await adminApi.postData('v1/ventas-productos/inventario', { ...productoForm })
      if (res.item) inventario.value.push(res.item)
    }
    cancelarEdicion()
  }

  function editarProducto(p: ProductoInventario) {
    editandoId.value = p._id
    Object.assign(productoForm, {
      nombre: p.nombre,
      descripcion: p.descripcion || '',
      precio: p.precio,
      precioMayorista: p.precioMayorista,
      costo: p.costo,
      comision: p.comision,
      stock: Math.max(p.stock, 0),
    })
  }

  function cancelarEdicion() {
    editandoId.value = null
    Object.assign(productoForm, nuevoProductoForm())
  }

  /** Reemplaza todo el stock con el Excel subido. Devuelve el resumen del API. */
  async function reiniciarStock(archivo: File) {
    const fd = new FormData()
    fd.append('archivo', archivo)
    const res = await adminApi.postData('v1/ventas-productos/inventario/reiniciar', fd)
    cancelarEdicion()
    inventario.value = (await adminApi.getData('v1/ventas-productos/inventario?activos=false')).items || []
    return res as { creados: number; actualizados: number; eliminados: number }
  }

  /** Borra todo el stock (solo admin). */
  async function vaciarStock() {
    const res = await adminApi.deleteData('v1/ventas-productos/inventario')
    cancelarEdicion()
    inventario.value = []
    return res as { eliminados: number }
  }

  async function toggleProducto(p: ProductoInventario) {
    const res = await adminApi.patchData(`v1/ventas-productos/inventario/${p._id}`, { activo: !p.activo })
    if (res.item) p.activo = res.item.activo
  }

  async function crearVenta() {
    const payload = {
      ...ventaForm,
      items: ventaForm.items.map((l) => ({ ...l, precioUnitario: precioLinea(l) })),
      abono: ventaForm.esCredito ? Number(ventaForm.abono) || 0 : 0,
      cuotas: ventaForm.esCredito ? ventaForm.cuotas : [],
    }
    const res = await adminApi.postData('v1/ventas-productos', payload)
    Object.assign(ventaForm, nuevaVentaForm())
    clientesResultados.value = []
    await loadAll()
    return res
  }

  /**
   * Record money received against a sale. The reminders list is refreshed too:
   * settling a balance is exactly what should take a client off the chase list.
   */
  async function registrarAbono(ventaId: string, payload: ReturnType<typeof nuevoAbonoForm>) {
    const res = await adminApi.postData(`v1/ventas-productos/${ventaId}/abonos`, payload)
    await loadAll()
    return res.item as Venta
  }

  /** Undo a payment entered wrong — the correction half of editing pagos. */
  async function eliminarAbono(ventaId: string, abonoId: string) {
    const res = await adminApi.deleteData(`v1/ventas-productos/${ventaId}/abonos/${abonoId}`)
    await loadAll()
    return res.item as Venta
  }

  // Wrapped in reactive() so that when the whole object is handed to child
  // components as a single prop, its refs and computeds auto-unwrap in their
  // templates (nested refs on a plain prop object would not).
  return reactive({
    inventario, ventas, resumen, porProducto, filtroCobro, desde, hasta, busqueda, editandoId, recordatorios, vendedores, clientesResultados,
    loading, buscandoCliente, productoForm, ventaForm, productoDe,
    precioLinea, subtotal, envioAplica, total, saldoCredito, cuotasSuman,
    loadAll, recargarVentas, setFiltroCobro, buscarCliente, crearCliente, crearProducto,
    toggleProducto, crearVenta, registrarAbono, eliminarAbono,
    descargarVentas, descargarStock, editarProducto, cancelarEdicion, reiniciarStock, vaciarStock,
  })
}
