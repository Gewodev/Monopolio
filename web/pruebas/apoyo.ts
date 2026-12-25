import type { Abridor, Almacen, Reloj } from '../src/tablero/anfitrion.ts'
import type { EventosSocket, Socket } from '../src/comun/red.ts'

/** Azar repetible (mulberry32). Los dados de las pruebas salen siempre igual. */
export function semilla(n: number): () => number {
  let a = n >>> 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Reloj de pruebas: el tiempo solo avanza con `avanzar`, y dispara los temporizadores en orden. */
export interface RelojFalso extends Reloj { avanzar(ms: number): void; pendientes(): number }
export function relojFalso(inicio = 1_000_000): RelojFalso {
  let ahora = inicio
  interface Tarea { en: number; fn: () => void; activa: boolean }
  const tareas: Tarea[] = []
  return {
    ahora: () => ahora,
    tras(ms, fn) {
      const t: Tarea = { en: ahora + ms, fn, activa: true }
      tareas.push(t)
      return () => { t.activa = false }
    },
    avanzar(ms) {
      const fin = ahora + ms
      for (;;) {
        let proxima: Tarea | undefined
        for (const t of tareas) if (t.activa && t.en <= fin && (!proxima || t.en < proxima.en)) proxima = t
        if (!proxima) break
        ahora = proxima.en
        proxima.activa = false
        proxima.fn()
      }
      ahora = fin
      for (let i = tareas.length - 1; i >= 0; i--) if (!tareas[i]!.activa) tareas.splice(i, 1)
    },
    pendientes: () => tareas.filter(t => t.activa).length,
  }
}

/** Almacén en memoria. `valor` deja ver lo guardado. */
export interface AlmacenFalso extends Almacen { valor: string | null; borrado: number }
export function almacenFalso(valor: string | null = null): AlmacenFalso {
  const a: AlmacenFalso = {
    valor,
    borrado: 0,
    leer: () => a.valor,
    escribir: t => { a.valor = t },
    borrar: () => { a.valor = null; a.borrado++ },
  }
  return a
}

/** Un enlace con el relevo: lo que el aparato envió y un modo de entregarle mensajes. */
export interface Enlace {
  url: string
  eventos: EventosSocket
  enviados: Record<string, unknown>[]
  cerrado: boolean
  /** Simula que el relevo manda algo a este aparato. */
  entrega(m: unknown): void
  /** Simula que se cae la conexión. */
  caer(): void
}

/** Relevo falso: no interpreta nada, solo registra lo que cada aparato envía. */
export interface RelevoFalso { abrir: Abridor; enlaces: Enlace[]; ultimo(): Enlace }
export function relevoFalso(): RelevoFalso {
  const enlaces: Enlace[] = []
  const abrir: Abridor = (url, eventos) => {
    const enlace: Enlace = {
      url,
      eventos,
      enviados: [],
      cerrado: false,
      entrega: m => eventos.mensaje(JSON.stringify(m)),
      caer: () => {
        if (enlace.cerrado) return
        enlace.cerrado = true
        eventos.cerrado()
      },
    }
    enlaces.push(enlace)
    const socket: Socket = {
      enviar: t => { enlace.enviados.push(JSON.parse(t) as Record<string, unknown>) },
      cerrar: () => enlace.caer(),
    }
    return socket
  }
  return { abrir, enlaces, ultimo: () => enlaces[enlaces.length - 1]! }
}

/** Lo último que el aparato envió con una forma dada (`t`, o `a` + `m`). */
export const ultimos = (enlace: Enlace, filtro: (m: Record<string, unknown>) => boolean): Record<string, unknown>[] =>
  enlace.enviados.filter(filtro)
