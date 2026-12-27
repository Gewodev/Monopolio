import { economia, grupos, prediosDe, propiedad, propiedades } from './datos.ts'
import type { Construccion, Fase, FaseSorteo, FaseSubasta, Jugador, NombreGrupo, Propiedad, Titulo, Trato, Vista } from './tipos.ts'

export const HOTEL = 5
export const MAX_TRATOS_POR_TURNO = 5
export const MAX_INTENTOS_COMISARIA = 3

export function cima(e: Vista): Fase {
  const f = e.fases.at(-1)
  if (!f) throw new Error('La partida no tiene fase')
  return f
}
export function jugador(e: Vista, id: string): Jugador {
  const j = e.jugadores.find(x => x.id === id)
  if (!j) throw new Error(`No existe el jugador ${id}`)
  return j
}
export function deTurno(e: Vista): Jugador {
  const j = e.jugadores[e.turno]
  if (!j) throw new Error('Turno fuera de rango')
  return j
}
export const activos = (e: Vista): Jugador[] => e.jugadores.filter(j => j.activo)
export function titulo(e: Vista, casilla: number): Titulo {
  const t = e.titulos[casilla]
  if (!t) throw new Error(`La casilla ${casilla} no tiene título`)
  return t
}
export const propiedadesDe = (e: Vista, id: string): Propiedad[] => propiedades.filter(p => titulo(e, p.id).dueno === id)

export const nivelesDe = (e: Vista, g: NombreGrupo): number[] => prediosDe(g).map(p => titulo(e, p.id).nivel)
export const tieneGrupo = (e: Vista, id: string, g: NombreGrupo): boolean =>
  prediosDe(g).every(p => titulo(e, p.id).dueno === id)
export const grupoConstruido = (e: Vista, p: Propiedad): boolean =>
  p.tipo === 'predio' && nivelesDe(e, p.grupo).some(n => n > 0)

export const precioVenta = (g: NombreGrupo): number => Math.floor(grupos[g].casa * economia.devolucionConstruccion)
export const interes = (p: Propiedad): number => Math.ceil(p.hipoteca * economia.interesHipoteca)
export const costoLevantar = (p: Propiedad): number => p.hipoteca + interes(p)
/** Lo que cuesta levantar esta hipoteca ahora: sin el 10 % si su dueño acaba de pagarlo al recibirla. */
export function costoLevantarDe(e: Vista, casilla: number): number {
  const p = propiedad(casilla)
  return titulo(e, casilla).interesPagado ? p.hipoteca : costoLevantar(p)
}

/**
 * Cuando el banco no tiene cuatro casas para bajar un hotel, el grupo entero baja parejo hasta donde alcancen.
 * Devuelve el nivel en que queda cada predio y lo que paga el banco, o `null` si no corresponde.
 */
export function bajada(e: Vista, g: NombreGrupo): { niveles: Map<number, number>; pago: number } | null {
  const predios = prediosDe(g)
  const antes = nivelesDe(e, g)
  if (!antes.includes(HOTEL) || e.casasBanco >= HOTEL - 1) return null
  const casas = e.casasBanco + antes.reduce((s, n) => s + (n === HOTEL ? 0 : n), 0)
  if (casas === 0) return null
  const parejo = Math.floor(casas / predios.length)
  const niveles = new Map(predios.map((p, i) => [p.id, parejo + (i < casas % predios.length ? 1 : 0)]))
  const vendidos = antes.reduce((s, n) => s + n, 0) - casas
  return { niveles, pago: vendidos * precioVenta(g) }
}

/** Alquiler que cobraría hoy el dueño. `suma` es la tirada, que solo importa en los servicios. */
export function alquiler(e: Vista, casilla: number, suma: number): number {
  const t = titulo(e, casilla)
  const p = propiedad(casilla)
  if (!t.dueno || t.hipotecada) return 0
  const dueno = t.dueno
  if (p.tipo === 'predio') {
    const base = p.alquiler[t.nivel] ?? 0
    return t.nivel === 0 && tieneGrupo(e, dueno, p.grupo) ? base * 2 : base
  }
  const cuantos = propiedadesDe(e, dueno).filter(x => x.tipo === p.tipo).length
  if (p.tipo === 'terminal') return economia.alquilerTerminal[cuantos - 1] ?? 0
  return suma * (economia.multiplicadorServicio[cuantos - 1] ?? 0)
}

/** Efectivo más todo lo que el banco le daría por vender e hipotecar. */
export function liquidable(e: Vista, id: string): number {
  return propiedadesDe(e, id).reduce((total, p) => {
    const t = titulo(e, p.id)
    const casas = p.tipo === 'predio' ? t.nivel * precioVenta(p.grupo) : 0
    return total + casas + (t.hipotecada ? 0 : p.hipoteca)
  }, jugador(e, id).efectivo)
}

/** Riqueza con la que se decide una partida con límite de tiempo. */
export function patrimonio(e: Vista, id: string): number {
  const b = balance(e, id)
  return b.dinero + b.terrenos + b.obras
}

/** De qué está hecho el patrimonio. `terrenos` y `obras` son valores en soles; `cuantos`, `casas` y `hoteles`, piezas. */
export interface Balance { dinero: number; terrenos: number; obras: number; cuantos: number; casas: number; hoteles: number }
export function balance(e: Vista, id: string): Balance {
  const b: Balance = { dinero: jugador(e, id).efectivo, terrenos: 0, obras: 0, cuantos: 0, casas: 0, hoteles: 0 }
  for (const p of propiedadesDe(e, id)) {
    const t = titulo(e, p.id)
    b.cuantos++
    b.terrenos += t.hipotecada ? p.precio - p.hipoteca : p.precio
    if (p.tipo !== 'predio') continue
    b.obras += t.nivel * grupos[p.grupo].casa
    if (t.nivel === HOTEL) b.hoteles++; else b.casas += t.nivel
  }
  return b
}

/**
 * Quién va antes al contar: más patrimonio; si es igual, más dinero, luego más terrenos y al final quien
 * jugaba más tarde en la ronda, que tuvo la desventaja de no empezar. Nunca da empate.
 */
const CRITERIOS = {
  patrimonio: patrimonio,
  dinero: (e: Vista, id: string) => jugador(e, id).efectivo,
  terrenos: (e: Vista, id: string) => propiedadesDe(e, id).length,
  turno: (e: Vista, id: string) => e.jugadores.findIndex(j => j.id === id),
}
export type Criterio = keyof typeof CRITERIOS
const ORDEN: Criterio[] = ['patrimonio', 'dinero', 'terrenos', 'turno']
/** Qué separa a dos jugadores en la cuenta final. */
export const criterioEntre = (e: Vista, a: string, b: string): Criterio => ORDEN.find(c => CRITERIOS[c](e, a) !== CRITERIOS[c](e, b)) ?? 'turno'
/** Negativo si `a` queda delante de `b`. */
export const compararFinal = (e: Vista, a: string, b: string): number => {
  const c = CRITERIOS[criterioEntre(e, a, b)]
  return c(e, b) - c(e, a)
}

/** En la última ronda, a quiénes les falta jugar contando a quien tiene el turno. Vacía si todavía no es la última. Uno solo: es la última jugada. */
export const faltanPorJugar = (e: Vista): string[] =>
  !e.tiempoAgotado || cima(e).tipo === 'fin' ? [] : e.jugadores.slice(e.turno).filter(j => j.activo).map(j => j.id)

export const minimoPuja = (f: FaseSubasta): number =>
  f.lider === null ? economia.subastaMinima : f.puja + economia.subastaIncremento

/** Dónde podría poner este jugador una casa u hotel, sin mirar su efectivo ni lo que queda en el banco. */
export function sitiosPara(e: Vista, id: string, clase: Construccion): number[] {
  return (Object.keys(grupos) as NombreGrupo[]).flatMap(g => {
    if (!tieneGrupo(e, id, g) || prediosDe(g).some(p => titulo(e, p.id).hipotecada)) return []
    const minimo = Math.min(...nivelesDe(e, g))
    if (clase === 'hotel' ? minimo !== HOTEL - 1 : minimo >= HOTEL - 1) return []
    return prediosDe(g).filter(p => titulo(e, p.id).nivel === minimo).map(p => p.id)
  })
}

/** Quiénes faltan lanzar en esta ronda del sorteo, en orden; el primero es quien lanza ahora. */
export function lanzanAhora(f: FaseSorteo): string[] {
  const grupo = f.grupos.find(g => g.length > 1) ?? []
  return grupo.filter(id => !f.ronda.some(t => t.jugador === id))
}
export interface PuestoSorteo { id: string; suma: number | null; dados: [number, number] | null; /** Sacó lo mismo que otro y vuelve a lanzar. */ empatado: boolean }
/** Cómo va la cola del sorteo, del primero al último: los que ya lanzaron por lo que sacaron y detrás los que faltan. */
export function colaSorteo(f: FaseSorteo): PuestoSorteo[] {
  const suma = (d: [number, number] | undefined): number | null => (d ? d[0] + d[1] : null)
  const lanzando = f.grupos.find(g => g.length > 1)
  return f.grupos.flatMap(g => {
    const vale = (id: string): number | null => suma(g === lanzando ? f.ronda.find(t => t.jugador === id)?.dados : f.ultima[id])
    return [...g].sort((a, b) => (vale(b) ?? 0) - (vale(a) ?? 0)).map(id => {
      const falta = g === lanzando && vale(id) === null
      // Fuera del desempate en curso se ve la primera tirada: así los números bajan de izquierda a derecha
      const primera = g === lanzando ? undefined : f.rondas[0]?.find(t => t.jugador === id)?.dados
      return { id, suma: suma(primera ?? f.ultima[id]), dados: f.ultima[id] ?? null, empatado: g.length > 1 && f.ultima[id] !== undefined && (falta || g !== lanzando) }
    })
  })
}

/** Los tratos que esperan respuesta, del más antiguo al más nuevo. Van juntos al final de la pila. */
export function tratosPendientes(e: Vista): (Trato & { tipo: 'trato' })[] {
  return e.fases.slice(e.fases.findLastIndex(f => f.tipo !== 'trato') + 1).filter(f => f.tipo === 'trato')
}
/** Lo que pasa en la mesa, sin contar los tratos. */
export const faseMesa = (e: Vista): Fase => e.fases.findLast(f => f.tipo !== 'trato') ?? cima(e)
/** En estos momentos se puede negociar, y los tratos corren sin detener el turno. */
export const admiteTratos = (f: Fase): boolean => f.tipo === 'tirar' || f.tipo === 'administrar' || f.tipo === 'decidirCompra'

/**
 * La fase que le toca a este jugador. Los tratos no detienen a quien tiene el turno: para él sigue valiendo
 * lo que hay debajo, aunque participe. Solo si le proponen algo, lo contesta antes de terminar.
 * Los demás ven primero lo que les propusieron y después lo que propusieron ellos.
 */
export function faseDe(e: Vista, id: string): Fase {
  const tratos = tratosPendientes(e), mesa = faseMesa(e)
  if (!tratos.length) return cima(e)
  const paraMi = tratos.find(t => t.para === id)
  if (deTurno(e).id === id && admiteTratos(mesa)) return mesa.tipo === 'administrar' ? paraMi ?? mesa : mesa
  return paraMi ?? tratos.find(t => t.de === id) ?? cima(e)
}
/** Lo que se decide en el turno, aunque haya un trato en camino. */
export const faseDelTurno = (e: Vista): Fase => faseDe(e, deTurno(e).id)
/** ¿Hay un trato pendiente que no detiene el turno? */
export const tratoAparte = (e: Vista): boolean => cima(e).tipo === 'trato' && faseDelTurno(e).tipo !== 'trato'
/** ¿Ese trato es entre dos que no tienen el turno? */
export const tratoDeOtros = (e: Vista, t: Trato): boolean => t.de !== deTurno(e).id && t.para !== deTurno(e).id

/** A quiénes les toca hacer algo ahora mismo. */
export function esperandoA(e: Vista): string[] {
  const f = cima(e)
  switch (f.tipo) {
    case 'sorteo': case 'tirar': case 'administrar': case 'decidirCompra': return [deTurno(e).id]
    case 'subasta': return f.enPie.filter(id => id !== f.lider)
    case 'deuda': return [f.deudor]
    case 'trato': return admiteTratos(faseMesa(e)) ? [...new Set([deTurno(e).id, ...tratosPendientes(e).map(t => t.para)])] : [f.para]
    case 'colocar': return [f.jugador]
    default: return []
  }
}
