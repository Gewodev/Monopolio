import {
  alquiler, casillas, economia, faseDe, grupos, nombresGrupos, prediosDe, propiedad, propiedades, tieneGrupo, titulo,
  type Fase, type Opcion, type Propiedad, type Vista,
} from '@soles/motor'
import { soles } from '../comun/catalogo.ts'

export type Pestana = 'cartas' | 'cambiar' | 'tablero' | 'jugadores'
export type OpcionDe<T extends Opcion['tipo']> = Extract<Opcion, { tipo: T }>

/** Primera opción de ese tipo, si la hay. Nunca se dibuja algo que no esté aquí. */
export const opcion = <T extends Opcion['tipo']>(ops: readonly Opcion[], tipo: T): OpcionDe<T> | undefined =>
  ops.find((o): o is OpcionDe<T> => o.tipo === tipo)

/** Opción de ese tipo para una casilla concreta. */
export const opcionEn = <T extends Opcion['tipo']>(ops: readonly Opcion[], tipo: T, casilla: number): OpcionDe<T> | undefined =>
  ops.find((o): o is OpcionDe<T> => o.tipo === tipo && 'casilla' in o && o.casilla === casilla)

export const nombreDe = (v: Vista | null, id: string, yo: string): string =>
  id === yo ? 'Tú' : (v?.jugadores.find(j => j.id === id)?.nombre ?? id)

/** Lista corta en español: «Ana, Bruno y Tito». */
export function unir(nombres: string[]): string {
  if (nombres.length <= 1) return nombres[0] ?? ''
  return `${nombres.slice(0, -1).join(', ')} y ${nombres.at(-1)}`
}

export const lugar = (casilla: number): string => casillas[casilla]?.nombre ?? ''

/** Tinta oscura o papel, lo que se lea mejor sobre ese color. */
export function tintaSobre(hex: string): string {
  const [r, g, b] = [1, 3, 5].map(i => {
    const x = parseInt(hex.slice(i, i + 2), 16) / 255
    return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4
  }) as [number, number, number]
  const l = 0.2126 * r + 0.7152 * g + 0.0722 * b
  // Contraste con --tinta (luminancia 0.009) frente a contraste con blanco.
  return (l + 0.05) / 0.059 >= 1.05 / (l + 0.05) ? 'var(--tinta)' : 'var(--claro)'
}

/** Un grupo del archivador: los ocho barrios, los terminales y los servicios. */
export interface Serie { clave: string; nombre: string; color: string; tinta: string; ids: number[] }
const serie = (clave: string, nombre: string, color: string, ids: number[]): Serie => ({ clave, nombre, color, tinta: tintaSobre(color), ids })
export const SERIES: readonly Serie[] = [
  ...nombresGrupos.map(g => serie(g, grupos[g].nombre, grupos[g].color, prediosDe(g).map(p => p.id))),
  serie('terminal', 'Terminales', '#F3EBD8', propiedades.filter(p => p.tipo === 'terminal').map(p => p.id)),
  serie('servicio', 'Servicios', '#C9C0DC', propiedades.filter(p => p.tipo === 'servicio').map(p => p.id)),
]
export const serieDe = (id: number): Serie => SERIES.find(s => s.ids.includes(id)) ?? SERIES[0]!

/** Mis series ordenadas: completas, a un paso de completarse y el resto. */
export function misSeries(vista: Vista, de: string): (Serie & { mias: number[] })[] {
  return SERIES
    .map(s => ({ ...s, mias: s.ids.filter(id => titulo(vista, id).dueno === de) }))
    .filter(s => s.mias.length > 0)
    .sort((a, b) => (a.ids.length - a.mias.length) - (b.ids.length - b.mias.length) || b.mias.length - a.mias.length)
}

/** Lo que cobra hoy una propiedad, tal como está. Sin dueño, lo que cobraría recién comprada. */
export function cobraHoy(vista: Vista, id: number): string {
  const p = propiedad(id), t = titulo(vista, id)
  if (t.hipotecada) return 'No cobra'
  if (p.tipo === 'servicio') return `Dados × ${t.dueno ? alquiler(vista, id, 1) : economia.multiplicadorServicio[0]}`
  if (t.dueno) return soles(alquiler(vista, id, 0))
  return soles(p.tipo === 'terminal' ? economia.alquilerTerminal[0]! : p.alquiler[0]!)
}

/** Con qué fila del título se cobra ahora, en palabras: «con 2 casas». */
export function motivoAlquiler(vista: Vista, p: Propiedad): string {
  const t = titulo(vista, p.id)
  if (p.tipo === 'predio') {
    if (t.nivel === 5) return 'Alquiler con hotel'
    if (t.nivel > 0) return `Alquiler con ${t.nivel} ${t.nivel === 1 ? 'casa' : 'casas'}`
    return t.dueno && tieneGrupo(vista, t.dueno, p.grupo) ? 'Alquiler con el grupo completo' : 'Alquiler del terreno'
  }
  const n = propiedades.filter(x => x.tipo === p.tipo && titulo(vista, x.id).dueno === t.dueno).length
  return p.tipo === 'terminal' ? `Pasaje con ${n} ${n === 1 ? 'terminal' : 'terminales'}` : `Recibo con ${n} ${n === 1 ? 'servicio' : 'servicios'}`
}

/** Fila del título que se está cobrando: 0 terreno, 1 grupo completo, 2 a 5 casas, 6 hotel. En terminales y servicios, cuántos tiene. */
export function filaAlquiler(vista: Vista, id: number): number {
  const p = propiedad(id), t = titulo(vista, id)
  if (p.tipo === 'predio') return t.nivel > 0 ? t.nivel + 1 : t.dueno && tieneGrupo(vista, t.dueno, p.grupo) ? 1 : 0
  return Math.max(0, propiedades.filter(x => x.tipo === p.tipo && t.dueno && titulo(vista, x.id).dueno === t.dueno).length - 1)
}

export function contar(vista: Vista, de: string): { terrenos: number; casas: number; hoteles: number; salvos: number } {
  const mias = propiedades.filter(p => titulo(vista, p.id).dueno === de).map(p => titulo(vista, p.id).nivel)
  return {
    terrenos: mias.length,
    casas: mias.reduce((s, n) => s + (n < 5 ? n : 0), 0),
    hoteles: mias.filter(n => n === 5).length,
    salvos: vista.jugadores.find(j => j.id === de)?.salvoconductos.length ?? 0,
  }
}

/** Qué hace quien juega, en palabras de mesa. */
export function haciendo(f: Fase, vista: Vista): string {
  switch (f.tipo) {
    case 'tirar': return vista.dobles ? 'sacó dobles y lanza otra vez' : 'va a lanzar los dados'
    case 'decidirCompra': return `piensa si compra ${lugar(f.casilla)}`
    case 'administrar': return 'organiza sus terrenos'
    case 'subasta': return `disputa ${f.objeto.clase === 'propiedad' ? lugar(f.objeto.casilla) : f.objeto.clase === 'hotel' ? 'el último hotel' : 'la última casa'}`
    case 'deuda': return 'junta dinero para pagar'
    case 'trato': return 'piensa un trato'
    case 'colocar': return 'elige dónde construir'
    default: return 'está jugando'
  }
}

/** Cómo estoy yo, en la cabecera. Nunca contradice de quién es el turno. */
export function miEstado(vista: Vista, yo: string, esperando: readonly string[]): string {
  const f = faseDe(vista, yo), j = vista.jugadores.find(x => x.id === yo), mio = vista.jugadores[vista.turno]?.id === yo
  if (f.tipo === 'fin') return 'Partida terminada'
  if (!j?.activo) return 'Fuera de la partida'
  if (f.tipo === 'subasta' && f.enPie.includes(yo)) return f.lider === yo ? 'Vas ganando la subasta' : 'Estás en la subasta'
  if (esperando.includes(yo)) return mio ? 'Es tu turno' : 'Te toca responder'
  if (mio) return 'Tu turno, en espera'
  return j.comisaria !== null ? 'En la Comisaría' : 'Esperas tu turno'
}

/** Cuántos turnos faltan para el mío. */
export function turnosHasta(vista: Vista, yo: string): number {
  const n = vista.jugadores.length
  let cuenta = 0
  for (let i = 0; i < n; i++) {
    const j = vista.jugadores[(vista.turno + i) % n]!
    if (j.id === yo) return cuenta
    if (j.activo) cuenta++
  }
  return cuenta
}

/** La situación que pide una pantalla propia. Cambia de clave cuando es otra decisión, no mientras se resuelve la misma. */
export function claveEscena(vista: Vista, yo: string, esperando: string[]): string | null {
  const f = faseDe(vista, yo)
  switch (f.tipo) {
    case 'tirar': return esperando.includes(yo) ? `tirar-${vista.numeroTurno}-${vista.dobles}` : null
    case 'decidirCompra': return esperando.includes(yo) ? `compra-${vista.numeroTurno}-${f.casilla}` : null
    case 'colocar': return f.jugador === yo ? `colocar-${f.clase}-${vista.version}` : null
    case 'deuda': return f.deudor === yo ? `deuda-${vista.numeroTurno}-${f.motivo}-${f.partes.map(p => p.a + p.monto).join()}` : null
    case 'subasta': return f.enPie.includes(yo) ? `subasta-${vista.numeroTurno}-${f.objeto.clase}-${f.objeto.casilla}` : null
    case 'trato': return f.para === yo || f.de === yo ? `trato-${f.id}-${f.de}` : null
    case 'fin': return 'fin'
    default: return null
  }
}
