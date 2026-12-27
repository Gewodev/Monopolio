import { expect } from 'vitest'
import {
  aplicar, BANCO, comprobarInvariantes, crearPartida, grupos, prediosDe, sortearTurnos,
  type Accion, type Azar, type Config, type Estado, type Evento, type Fase, type NombreGrupo,
} from '../src/index.ts'

/** Azar repetible (mulberry32). */
export function semilla(n: number): Azar {
  let a = n >>> 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Azar que hace salir exactamente estos dados. */
export function dados(...caras: number[]): Azar {
  const cola = [...caras]
  return () => {
    const cara = cola.shift()
    if (cara === undefined) throw new Error('La prueba no esperaba más dados')
    return (cara - 0.5) / 6
  }
}
const sinAzar = dados()

/** Partida con jugadores a, b, c... en ese orden de turno y con el turno de «a». */
export function partida(n = 3, config: Partial<Config> = {}): Estado {
  const ids = [...'abcdefgh'].slice(0, n)
  const azar = semilla(7)
  const { estado } = sortearTurnos(crearPartida(
    { partida: 'P1', jugadores: ids.map(id => ({ id, nombre: id.toUpperCase(), ficha: `ficha-${id}` })), config },
    azar,
  ).estado, azar)
  estado.version = 0
  for (const j of estado.jugadores) j.ultimaVersion = 0
  estado.jugadores.sort((x, y) => x.id.localeCompare(y.id))
  return estado
}

export const jug = (e: Estado, id: string) => {
  const j = e.jugadores.find(x => x.id === id)
  if (!j) throw new Error(`No hay jugador ${id}`)
  return j
}
export const cima = (e: Estado): Fase => e.fases.at(-1)!

/** Prepara el tablero sin romper las cuentas. */
export function efectivo(e: Estado, id: string, monto: number) {
  e.banco += jug(e, id).efectivo - monto
  jug(e, id).efectivo = monto
}
export function dar(e: Estado, id: string, ...casillas: number[]) {
  for (const c of casillas) e.titulos[c]!.dueno = id
}
export function darGrupo(e: Estado, id: string, g: NombreGrupo, nivel = 0) {
  const predios = prediosDe(g)
  dar(e, id, ...predios.map(p => p.id))
  for (const p of predios) nivelar(e, p.id, nivel)
  return predios.map(p => p.id)
}
export function nivelar(e: Estado, casilla: number, nivel: number) {
  const t = e.titulos[casilla]!
  if (t.nivel === 5) e.hotelesBanco++; else e.casasBanco += t.nivel
  t.nivel = nivel
  if (nivel === 5) e.hotelesBanco--; else e.casasBanco -= nivel
}
/** Pone una tarjeta como la siguiente del mazo. */
export function encima(e: Estado, mazo: 'chasqui' | 'feria', id: string) {
  e.mazos[mazo] = [id, ...e.mazos[mazo].filter(x => x !== id)]
}

export interface Paso { e: Estado; ev: Evento[] }
/** Aplica una acción que debe funcionar y revisa las cuentas. */
export function hacer(e: Estado, id: string, accion: Accion, azar: Azar = sinAzar): Paso {
  const r = aplicar(e, id, accion, azar)
  if (!r.ok) throw new Error(`${id} ${accion.tipo}: ${r.error}`)
  comprobarInvariantes(r.estado)
  return { e: r.estado, ev: r.eventos }
}
/** Comprueba que una acción se rechace y que el estado quede intacto. */
export function falla(e: Estado, id: string, accion: Accion, motivo: RegExp) {
  const antes = JSON.stringify(e)
  const r = aplicar(e, id, accion, sinAzar)
  expect(r.ok ? 'aceptada' : r.error).toMatch(motivo)
  expect(JSON.stringify(e)).toBe(antes)
}
export const pagos = (ev: Evento[]) =>
  ev.filter(x => x.tipo === 'dinero').map(x => [x.de, x.a, x.monto, x.motivo] as const)
export const casa = (g: NombreGrupo) => grupos[g].casa
export { BANCO }
