/**
 * Las prácticas de la guía. Cada una es una partida de mentira jugada con el motor de verdad:
 * lo que la guía deja hacer, lo que cuesta y el motivo de cada «no» son los mismos de la partida.
 */
import {
  alquiler, aplicar, cima, configInicial, crearPartida, sortearTurnos, casillas, grupos, minimoPuja, prediosDe, propiedades, tarjetas,
  type Accion, type Azar, type Config, type Estado, type Evento, type NombreGrupo,
} from '@soles/motor'
import { soles } from '../comun/catalogo.ts'

export const YO = 'yo', ROSA = 'rosa', BRUNO = 'bruno'
/** Ficha y color de quienes salen en los ejemplos. */
export const ELENCO: Record<string, { nombre: string; ficha: string; color: string }> = {
  [YO]: { nombre: 'Tú', ficha: 'alpaca', color: 'maiz' },
  [ROSA]: { nombre: 'Rosa', ficha: 'caballo', color: 'cantuta' },
  [BRUNO]: { nombre: 'Bruno', ficha: 'torito', color: 'turquesa' },
}
const medio: Azar = () => 0.5

function base(cambiar: (e: Estado) => void, config: Partial<Config> = {}): Estado {
  const { estado: e } = sortearTurnos(crearPartida({
    partida: 'guia', jugadores: Object.entries(ELENCO).map(([id, x]) => ({ id, nombre: x.nombre, ficha: x.ficha })), config: { ...configInicial, ...config },
  }, medio).estado, medio)
  e.turno = e.jugadores.findIndex(j => j.id === YO)
  cambiar(e)
  return e
}
export const jugadorDe = (e: Estado, id: string) => e.jugadores.find(j => j.id === id)!
const dar = (e: Estado, id: string, cuales: number[], nivel = 0) => {
  for (const c of cuales) e.titulos[c] = { dueno: id, hipotecada: false, nivel }
}
const deGrupo = (g: NombreGrupo): number[] => prediosDe(g).map(p => p.id)

// ───────────────────────────── Los dados

/** Todo es mío: así ninguna casilla detiene la práctica para decidir. */
export const mesaDados = (config: Config): Estado => base(e => { dar(e, YO, propiedades.map(p => p.id)) }, config)

/** Un lanzamiento y lo que pasó, contado en frases. */
export function lanzarPractica(antes: Estado, azar: Azar): { estado: Estado; dados: [number, number]; frases: string[] } {
  const r = aplicar(antes, YO, { tipo: 'tirar' }, azar)
  if (!r.ok) throw new Error(r.error)
  const e = r.estado
  const frases = r.eventos.flatMap((ev): string[] => {
    switch (ev.tipo) {
      case 'dados': return ev.doble ? [`¡Dobles! Sacaste ${ev.dados[0]} y ${ev.dados[1]}.`] : [`Sacaste ${ev.dados[0] + ev.dados[1]}.`]
      case 'mover': return [ev.pasos < 0 ? `Retrocedes a ${casillas[ev.hasta]!.nombre}.` : `Llegas a ${casillas[ev.hasta]!.nombre}.`]
      case 'tarjeta': return [`Carta: ${tarjetas.get(ev.tarjeta)!.orden}`]
      case 'dinero': return ev.motivo === 'vuelta' ? [`Pasaste por la Plaza de Armas: cobras ${soles(ev.monto)}.`]
        : ev.motivo === 'pago' || ev.motivo === 'fianza' ? [`Pagas ${soles(ev.monto)}.`] : []
      case 'entraComisaria': return ['Vas a la Comisaría.']
      case 'saleComisaria': return ['Sales de la Comisaría.']
      default: return []
    }
  })
  const f = cima(e)
  if (f.tipo === 'tirar') frases.push('Lanzas otra vez.')
  else { // Se acabó el turno: queda listo para el siguiente, sin esperar a nadie.
    if (jugadorDe(e, YO).comisaria) frases.push('Sin dobles, sigues dentro.')
    e.dobles = 0
    e.fases = [{ tipo: 'tirar' }]
  }
  return { estado: e, dados: e.dados!, frases }
}

// ───────────────────────────── La subasta

export const LOTE_SUBASTA = 6
/** Hasta dónde llega cada rival. */
const TOPE: Record<string, number> = { [ROSA]: 135, [BRUNO]: 80 }
export const mesaSubasta = (): Estado => base(e => {
  e.fases = [{ tipo: 'administrar' }, { tipo: 'subasta', objeto: { clase: 'propiedad', casilla: LOTE_SUBASTA }, enPie: [YO, ROSA, BRUNO], lider: null, puja: 0 }]
})
/** Lo que hace el rival al que le toca, o `null` si nadie tiene que contestar. */
export function respuestaRival(e: Estado): { id: string; accion: Accion } | null {
  const f = cima(e)
  if (f.tipo !== 'subasta') return null
  if (f.lider === null) return f.enPie.includes(YO) ? null : { id: ROSA, accion: { tipo: 'pujar', monto: minimoPuja(f) } }
  const id = [ROSA, BRUNO].find(x => f.enPie.includes(x) && x !== f.lider)
  if (!id) return null
  const monto = f.puja + 10
  return { id, accion: monto >= minimoPuja(f) && monto <= TOPE[id]! ? { tipo: 'pujar', monto } : { tipo: 'retirarse' } }
}

// ───────────────────────────── Casas y hotel

export const mesaObra = (g: NombreGrupo): Estado => base(e => {
  dar(e, YO, deGrupo(g))
  jugadorDe(e, YO).efectivo = prediosDe(g).length * 5 * grupos[g].casa + 100 // Alcanza justo para llenar de hoteles.
})

/** Lo mínimo que se paga al banco, con el grupo ya completo, para levantar el primer hotel. */
export function hastaHotel(g: NombreGrupo, casa: number): number {
  return (prediosDe(g).length * 4 + 1) * casa
}

// ───────────────────────────── Deuda y quiebra

export const CAIDA = 13
/** Caí donde Rosa. Con tres casas todavía lo cubro; con hotel, no. */
export const mesaDeuda = (alcanza: boolean): Estado => base(e => {
  const yo = jugadorDe(e, YO)
  dar(e, YO, deGrupo('norte'), 2)
  dar(e, YO, [5])
  dar(e, ROSA, deGrupo('selva'), alcanza ? 3 : 4)
  if (!alcanza) e.titulos[CAIDA]!.nivel = 5
  yo.efectivo = 120
  yo.casilla = CAIDA
  e.fases = [{ tipo: 'administrar' }, { tipo: 'deuda', deudor: YO, partes: [{ a: ROSA, monto: alquiler(e, CAIDA, 0) }], motivo: 'alquiler' }]
})

// ───────────────────────────── Patrimonio

export const mesaPatrimonio = (): Estado => base(e => {
  dar(e, YO, deGrupo('centro'), 2)
  jugadorDe(e, YO).efectivo = 260
  dar(e, ROSA, [5, 14, 28, 33])
  e.titulos[33]!.hipotecada = true
  jugadorDe(e, ROSA).efectivo = 640
  dar(e, BRUNO, [1, 3])
  jugadorDe(e, BRUNO).efectivo = 980
})

export function jugarPractica(e: Estado, id: string, accion: Accion): { estado: Estado; eventos: Evento[]; error: string | null } {
  const r = aplicar(e, id, accion, medio)
  return r.ok ? { estado: r.estado, eventos: r.eventos, error: null } : { estado: e, eventos: [], error: r.error }
}
