import { computed, signal } from '@preact/signals'
import {
  accionesPermitidas, accionPorDefecto, aplicar, COMISARIA, configInicial, crearPartida, sortearTurnos, cima, esperandoA,
  prediosDe, propiedad, propiedades, vistaPublica, type Accion, type Estado, type Evento, type Vista,
} from '@soles/motor'
import type { Acabado, Asiento, Gesto, InfoSala, MesaCelular, Perfil } from '../comun/contrato.ts'

/**
 * Mesa de mentira para ver cada situación sin tablero: el motor real corre en memoria.
 * Solo se usa en desarrollo (`/jugar?demo=compra`). Jugador "yo" es quien mira; los demás juegan solos.
 */
export const ESCENARIOS = ['sorteo', 'compra', 'subasta', 'deuda', 'trato', 'comisaria', 'rica', 'sala', 'fin', 'segundo', 'acabo', 'ultima', 'colocar', 'partida', 'cobro', 'pago', 'carta', 'espera', 'cambio', 'ideas', 'propio', 'peaje', 'debes', 'corto', 'puja', 'sinefectivo', 'truque', 'quiebra', 'cierres', 'corte', 'propuesto'] as const
export type Escenario = (typeof ESCENARIOS)[number]

const COLOR_DE: Record<string, string> = { yo: 'carmin', rosa: 'anil', bruno: 'maiz', tito: 'hoja' }
const ACABADO: Acabado = 'pintado'
const PERSONAS = [
  { id: 'yo', nombre: 'Ana', ficha: 'alpaca' },
  { id: 'rosa', nombre: 'Rosa', ficha: 'caballo' },
  { id: 'bruno', nombre: 'Bruno', ficha: 'torito' },
  { id: 'tito', nombre: 'Tito', ficha: 'cajon' },
]

// `&n=8` llena la mesa, solo para el sorteo
const OTROS = [['luis', 'Luis', 'sombrero', 'cantuta'], ['marisol', 'Marisol', 'mototaxi', 'turquesa'], ['beto', 'Beto', 'totora', 'naranja'], ['yola', 'Yola', 'gallito', 'morado']] as const
for (const [id, nombre, ficha, color] of OTROS.slice(0, Math.max(0, +(new URLSearchParams(globalThis.location?.search ?? '').get('n') ?? 4) - 4))) { PERSONAS.push({ id, nombre, ficha }); COLOR_DE[id] = color }

const idCasillas = propiedades.filter(p => p.tipo === 'predio').map(p => p.id)
const primeraDe = (grupo: string): number => prediosDe(grupo as Parameters<typeof prediosDe>[0])[0]?.id ?? idCasillas[0]!

function asientosIniciales(): Asiento[] {
  return PERSONAS.map(p => ({ id: p.id, nombre: p.nombre, ficha: p.ficha, color: COLOR_DE[p.id]!, acabado: ACABADO, conectado: true }))
}

/** Pone la partida en la situación pedida tocando el estado (solo demo). */
function preparar(escenario: Escenario, e: Estado): void {
  const yo = e.jugadores.find(j => j.id === 'yo')!
  const idx = (id: string) => e.jugadores.findIndex(j => j.id === id)
  const poseer = (id: string, casillas: number[], nivel = 0) => {
    for (const c of casillas) e.titulos[c] = { dueno: id, hipotecada: false, nivel, costo: c % 4 === 0 ? null : propiedad(c).precio + (c % 3) * 15 }
  }
  yo.efectivo = 900
  switch (escenario) {
    case 'compra':
      e.turno = idx('yo'); yo.casilla = idCasillas[1]!
      e.fases = [{ tipo: 'decidirCompra', casilla: idCasillas[1]! }]
      break
    case 'subasta':
      e.turno = idx('rosa')
      e.fases = [{ tipo: 'subasta', objeto: { clase: 'propiedad', casilla: idCasillas[2]! }, enPie: ['yo', 'rosa', 'bruno'], lider: null, puja: 0 }]
      break
    case 'deuda':
      e.turno = idx('yo'); yo.efectivo = 40
      poseer('yo', [idCasillas[0]!, idCasillas[3]!, primeraDe('selva')])
      e.fases = [{ tipo: 'deuda', deudor: 'yo', partes: [{ a: 'rosa', monto: 180 }], motivo: 'alquiler' }]
      break
    case 'trato': {
      e.turno = idx('rosa')
      const casilla = idCasillas[4]!
      poseer('rosa', [casilla])
      poseer('yo', [idCasillas[5]!])
      e.fases = [{ tipo: 'tirar' }, {
        tipo: 'trato', id: 1, de: 'rosa', para: 'yo',
        doy: { dinero: 0, casillas: [casilla], salvoconductos: 0 },
        recibo: { dinero: 120, casillas: [], salvoconductos: 0 },
      }]
      break
    }
    // Yo propuse y me toca lanzar: el aviso acompaña sin estorbar.
    case 'propuesto': {
      e.turno = idx('yo')
      poseer('rosa', [idCasillas[4]!]); poseer('yo', [idCasillas[5]!])
      e.fases = [{ tipo: 'tirar' }, { tipo: 'trato', id: 1, de: 'yo', para: 'rosa', doy: { dinero: 120, casillas: [], salvoconductos: 0 }, recibo: { dinero: 0, casillas: [idCasillas[4]!], salvoconductos: 0 } }]
      break
    }
    // Un cambio cargado: hipoteca, dinero y grupos que se completan de los dos lados.
    case 'truque': {
      e.turno = idx('rosa')
      const [n, s] = [prediosDe('norte').map(p => p.id), prediosDe('selva').map(p => p.id)]
      poseer('yo', [...n.slice(0, 1), s[0]!, idCasillas[0]!]); poseer('rosa', [...n.slice(1), ...s.slice(1)]); e.titulos[n[1]!]!.hipotecada = true
      e.fases = [{ tipo: 'tirar' }, { tipo: 'trato', id: 1, de: 'rosa', para: 'yo', doy: { dinero: 60, casillas: n.slice(1), salvoconductos: 0 }, recibo: { dinero: 0, casillas: [s[0]!, idCasillas[0]!], salvoconductos: 0 } }]
      break
    }
    case 'puja': case 'sinefectivo':
      e.turno = idx('rosa')
      poseer('yo', [idCasillas[3]!, idCasillas[0]!, primeraDe('misti')])
      if (escenario === 'sinefectivo') yo.efectivo = 60
      e.fases = [{ tipo: 'subasta', objeto: { clase: 'propiedad', casilla: idCasillas[4]! }, enPie: ['yo', 'rosa', 'tito'], lider: 'rosa', puja: 85 }]
      break
    case 'quiebra':
      e.turno = idx('yo'); yo.efectivo = 40; yo.salvoconductos = ['ch07']
      poseer('yo', [idCasillas[0]!, idCasillas[3]!])
      e.fases = [{ tipo: 'deuda', deudor: 'yo', partes: [{ a: 'rosa', monto: 750 }], motivo: 'alquiler' }]
      break
    case 'comisaria':
      e.turno = idx('yo'); yo.casilla = COMISARIA; yo.comisaria = 1
      e.fases = [{ tipo: 'tirar' }]
      break
    case 'rica':
      e.turno = idx('yo'); yo.efectivo = 4200
      poseer('yo', idCasillas.slice(0, 9), 2)
      e.fases = [{ tipo: 'tirar' }]
      break
    // Mi turno, sin nada pendiente y con muchas cartas: para ver Cambiar lleno.
    case 'cambio':
      e.turno = idx('yo')
      poseer('yo', idCasillas.slice(0, 11)); poseer('rosa', idCasillas.slice(11, 18)); yo.salvoconductos = ['ch07']
      poseer('bruno', prediosDe('centro').slice(1, 2).map(p => p.id)); poseer('rosa', prediosDe('selva').slice(2).map(p => p.id))
      e.fases = [{ tipo: 'administrar' }]
      break
    // A una carta de completar: para ver las ideas de Cambiar. Con `ideas` es el turno de otra persona.
    case 'ideas':
      e.turno = idx('rosa')
      poseer('yo', [...prediosDe('norte').slice(0, 2), ...prediosDe('centro').slice(0, 1)].map(p => p.id))
      poseer('rosa', [...prediosDe('norte').slice(2), ...prediosDe('centro').slice(1), ...prediosDe('altiplano')].map(p => p.id))
      e.fases = [{ tipo: 'tirar' }]
      break
    case 'espera':
    case 'cobro':
      e.turno = idx('rosa'); yo.efectivo = 942; e.jugadores[idx('rosa')]!.casilla = idCasillas[4]!
      poseer('yo', prediosDe('norte').map(p => p.id), 2)
      poseer('yo', [...prediosDe('centro').slice(0, 2).map(p => p.id), 5, prediosDe('capital')[0]!.id])
      poseer('rosa', [prediosDe('centro')[2]!.id, ...prediosDe('misti').map(p => p.id)])
      yo.salvoconductos = ['ch07']
      break
    case 'pago': case 'carta':
      e.turno = idx('yo'); yo.casilla = idCasillas[5]!
      poseer('rosa', [idCasillas[5]!], 0); poseer('yo', [idCasillas[0]!])
      e.fases = [{ tipo: 'administrar' }]
      break
    // Cayó en lo suyo; en un pago fijo; donde no le alcanza; en uno libre sin efectivo.
    case 'propio': case 'peaje':
      e.turno = idx('yo'); yo.casilla = escenario === 'propio' ? idCasillas[5]! : 4
      poseer('yo', [idCasillas[5]!])
      e.fases = [{ tipo: 'administrar' }]
      break
    case 'debes':
      e.turno = idx('yo'); yo.casilla = idCasillas[5]!; yo.efectivo = 40
      poseer('rosa', [idCasillas[5]!], 2); poseer('yo', [idCasillas[0]!, idCasillas[3]!])
      e.fases = [{ tipo: 'deuda', deudor: 'yo', partes: [{ a: 'rosa', monto: 180 }], motivo: 'alquiler' }]
      break
    case 'corto':
      e.turno = idx('yo'); yo.casilla = idCasillas[1]!; yo.efectivo = 45
      poseer('yo', [idCasillas[3]!, idCasillas[5]!])
      e.fases = [{ tipo: 'decidirCompra', casilla: idCasillas[1]! }]
      break
    case 'colocar':
      e.turno = idx('yo')
      poseer('yo', prediosDe('desierto').map(p => p.id), 4)
      e.fases = [{ tipo: 'colocar', jugador: 'yo', clase: 'hotel' }]
      break
    case 'ultima':
      e.turno = e.jugadores.length - 1; e.tiempoAgotado = true
      // Me toca al final: se cambia de sitio a quien iba último
      ;[e.jugadores[idx('yo')], e.jugadores[e.turno]] = [e.jugadores[e.turno]!, yo]
      e.fases = [{ tipo: 'tirar' }]
      break
    case 'fin': case 'segundo': {
      const orden = escenario === 'segundo' ? ['rosa', 'yo', 'bruno', 'tito'] : ['yo', 'rosa', 'bruno', 'tito']
      poseer(orden[0]!, prediosDe('imperial').map(p => p.id), 3); poseer(orden[0]!, [idCasillas[0]!]); poseer(orden[1]!, prediosDe('norte').map(p => p.id), 1)
      e.jugadores.forEach(j => { j.efectivo = { [orden[0]!]: 1240, [orden[1]!]: 865, bruno: 410 }[j.id] ?? 0 })
      Object.assign(e.jugadores[idx('tito')]!, { activo: false }); e.eliminados = ['tito']
      e.fases = [{ tipo: 'fin', motivo: 'tiempo', ganadores: [orden[0]!], clasificacion: orden }]
      break
    }
    default:
      break
  }
  // El motor espera una fase base bajo las de la escena; sin ella, al resolver la pila queda vacía.
  if (e.fases[0]?.tipo !== 'fin' && e.fases[0]?.tipo !== 'administrar' && e.fases[0]?.tipo !== 'tirar') e.fases = [{ tipo: 'tirar' }, ...e.fases]
}

export function crearMesaDemo(escenario: string): MesaCelular {
  const sel: Escenario = (ESCENARIOS as readonly string[]).includes(escenario) ? (escenario as Escenario) : 'partida'
  const enSala = sel === 'sala'
  const azar = Math.random
  let estado: Estado | null = null
  if (!enSala) {
    const nueva = crearPartida({ partida: 'DEMO', jugadores: PERSONAS, config: configInicial }, azar).estado
    const e = sel === 'sorteo' ? nueva : sortearTurnos(nueva, azar).estado
    if (sel !== 'sorteo') preparar(sel, e)
    estado = e
  }

  const estadoS = signal<Estado | null>(estado)
  const asientos = signal<Asiento[]>(asientosIniciales().filter(a => !(enSala && a.id === 'yo')))
  const yo = signal<string | null>(enSala ? null : 'yo')
  const pin = signal<string | null>('4821')
  const vence = signal<number | null>(null)
  const animando = signal<string | null>(null), acabando = signal(escenario === 'acabo')
  const enviando = signal(false)
  const escuchas = new Set<(ev: Evento[], v: Vista) => void>()
  let temporizador: ReturnType<typeof setTimeout> | null = null
  let pasos = 0

  const vista = computed<Vista | null>(() => (estadoS.value ? vistaPublica(estadoS.value) : null))
  const info = computed<InfoSala>(() => ({
    sala: 'DEMO',
    partida: estadoS.value ? 'DEMO' : null,
    etapa: estadoS.value ? (estadoS.value.fases.at(-1)?.tipo === 'fin' ? 'fin' : 'jugando') : 'sala',
    asientos: asientos.value,
    config: estadoS.value?.config ?? configInicial,
    pausada: false,
  }))
  const esperando = computed(() => (vista.value ? esperandoA(vista.value) : []))
  const opciones = computed(() => (vista.value && yo.value ? accionesPermitidas(vista.value, yo.value) : []))

  function emitir(eventos: Evento[]): void {
    const v = estadoS.value ? vistaPublica(estadoS.value) : null
    if (v) for (const cb of escuchas) cb(eventos, v)
  }

  /** Aplica una acción en nombre de `id`. Único punto de cambio del estado. */
  function aplicarEn(id: string, a: Accion): { ok: boolean; error?: string } {
    const e = estadoS.value
    if (!e) return { ok: false, error: 'No hay partida.' }
    const r = aplicar(e, id, a, azar)
    if (!r.ok) {
      console.warn(`[demo] ${id}: ${r.error}`)
      return { ok: false, error: r.error }
    }
    estadoS.value = r.estado
    emitir(r.eventos)
    return { ok: true }
  }

  /** Los demás juegan solos, con la opción prudente, hasta que te toque. */
  function jugarLosDemas(): void {
    if (temporizador !== null) return
    const tick = (): void => {
      temporizador = null
      const e = estadoS.value
      if (!e || pasos++ > 300) return
      const v = vistaPublica(e)
      const quienes = esperandoA(v)
      if (cima(v).tipo === 'fin' || quienes.length === 0 || quienes.includes('yo')) return
      const id = quienes[0]!
      const a = accionPorDefecto(v, id)
      if (!a) return
      animando.value = id
      try {
        aplicarEn(id, a)
      } catch (err) {
        console.error(err)
        return
      }
      temporizador = setTimeout(() => { animando.value = null; tick() }, 700)
    }
    temporizador = setTimeout(tick, 700)
  }
  if (!enSala && sel !== 'espera') jugarLosDemas()
  // Eventos sueltos para ver las pantallas de cobro, pago y carta sin esperar a que salgan en la partida.
  const fingido: Evento[] = sel === 'cobro' ? [{ tipo: 'dinero', de: 'rosa', a: 'yo', monto: 250, motivo: 'alquiler' }]
    : sel === 'pago' ? [{ tipo: 'dinero', de: 'yo', a: 'rosa', monto: 28, motivo: 'alquiler' }]
    : sel === 'propio' ? [{ tipo: 'mover', jugador: 'yo', desde: 4, hasta: idCasillas[5]!, pasos: 7 }]
    : sel === 'peaje' ? [{ tipo: 'dinero', de: 'yo', a: 'banco', monto: 80, motivo: 'pago' }]
    : sel === 'debes' ? [{ tipo: 'deuda', deudor: 'yo', partes: [{ a: 'rosa', monto: 180 }], motivo: 'alquiler' }]
    : sel === 'carta' ? [{ tipo: 'tarjeta', jugador: 'yo', mazo: 'chasqui', tarjeta: 'ch08' }, { tipo: 'dinero', de: 'banco', a: 'yo', monto: 150, motivo: 'tarjeta' }]
    : sel === 'cierres' ? [
      { tipo: 'subastaCierra', objeto: { clase: 'propiedad', casilla: idCasillas[4]! }, ganador: 'rosa', monto: 120 },
      { tipo: 'tratoCerrado', como: 'aceptado', trato: { id: 1, de: 'rosa', para: 'yo', doy: { dinero: 0, casillas: [], salvoconductos: 0 }, recibo: { dinero: 0, casillas: [], salvoconductos: 0 } } },
      { tipo: 'eliminado', jugador: 'bruno', acreedor: 'rosa' },
    ] : []
  if (fingido.length) {
    if (sel === 'cobro') estado!.jugadores.find(j => j.id === 'rosa')!.casilla = prediosDe('norte')[1]!.id
    setTimeout(() => emitir(fingido), 500)
  }

  return {
    conexion: signal<'lista' | 'caida'>(sel === 'corte' ? 'caida' : 'lista'),
    motivoFuera: signal<string | null>(null),
    espera: signal(null),
    info,
    yo,
    pin,
    vista,
    opciones,
    esperando,
    vence,
    animando,
    acabando,
    contando: signal(false),
    sacadas: signal([]),
    enviando,
    alPasar(cb) {
      escuchas.add(cb)
      return () => escuchas.delete(cb)
    },
    async entrar(p: Perfil) {
      if (asientos.value.some(a => a.ficha === p.ficha)) return { ok: false as const, motivo: 'Esa ficha ya la eligió alguien.', campo: 'ficha' }
      if (asientos.value.some(a => a.color === p.color)) return { ok: false as const, motivo: 'Ese color ya está en la mesa.', campo: 'color' }
      asientos.value = [...asientos.value, { id: 'yo', nombre: p.nombre, ficha: p.ficha, color: p.color, acabado: p.acabado, conectado: true }]
      yo.value = 'yo'
      return { ok: true as const }
    },
    async perfil(p: Partial<Perfil>) {
      asientos.value = asientos.value.map(a => (a.id === 'yo' ? { ...a, ...p } : a))
      return { ok: true as const }
    },
    async retomar(asiento: string, codigo: string) {
      if (codigo !== '4821') return { ok: false as const, motivo: 'El PIN no coincide.', campo: 'pin' }
      yo.value = asiento
      return { ok: true as const }
    },
    mandar: () => undefined,
    alNegar: () => () => undefined,
    saludar: () => undefined,
    alSaludar: () => () => undefined,
    async jugar(a: Accion, _gesto?: Gesto) {
      if (!yo.value) return { ok: false, error: 'Todavía no tienes asiento.' }
      enviando.value = true
      await new Promise(r => setTimeout(r, 160))
      enviando.value = false
      let r: { ok: boolean; error?: string }
      try {
        r = aplicarEn(yo.value, a)
      } catch (err) {
        r = { ok: false, error: String(err) }
      }
      jugarLosDemas()
      return r
    },
    salir() {
      yo.value = null
    },
    reintentar() {},
    cerrar() {
      if (temporizador !== null) clearTimeout(temporizador)
      escuchas.clear()
    },
  }
}
