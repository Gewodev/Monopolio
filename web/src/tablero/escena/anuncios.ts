import { alquiler, casillas, economia, HOTEL, propiedad, propiedadesDe, tieneGrupo, titulo, type Cuenta, type Estado, type Evento, type MotivoFin, type Trato } from '@soles/motor'
import { soles } from '../../comun/catalogo.ts'

/** Un trozo de frase: texto suelto o el nombre de un jugador, que se pinta con su color. */
export type Trozo = string | { jugador: string }

/** Cómo le cae la casilla a quien llega: le favorece, la puede comprar, le cuesta, o ninguna de las tres. */
export type Signo = 'bien' | 'libre' | 'mal' | 'nada'
export interface Destino {
  casilla: number
  nombre: string
  signo: Signo
  texto: string
}

/** Lo que la escena cuenta con palabras mientras anima. La interfaz lo dibuja; la escena decide cuándo. */
export type Anuncio =
  | { tipo: 'turno'; jugador: string }
  /** Estos sacaron lo mismo al sortear los turnos y vuelven a lanzar. */
  | { tipo: 'empate'; jugadores: string[] }
  /** Terminó el sorteo: la cola, del primero al último. */
  | { tipo: 'orden'; orden: string[] }
  /** Lo que salió en los dados y, si la ficha va a avanzar, dónde cae y cómo le va. Sin dados, el viaje lo manda una carta. */
  | { tipo: 'suma'; jugador: string; dados: [number, number] | null; doble: boolean; destino: Destino | null; enCamino: boolean }
  | { tipo: 'cobro'; de: string; a: string; casilla: number; monto: number; detalle: string }
  /** Un cambio que se acaba de cerrar: las cosas cruzan de un lado al otro. */
  | { tipo: 'trato'; trato: Trato }
  /** Última ronda, con quienes faltan jugar en orden. Si queda uno, es la última jugada de la partida. */
  | { tipo: 'ultima'; faltan: string[] }
  /** «¡Se acabó!»: `carga` va de 0 a 1 mientras se cuenta lo de cada uno. `solo` es quien quedó en pie. */
  | { tipo: 'acabo'; motivo: MotivoFin; solo: string | null; carga: number }
  /** Quién va en ese puesto del podio; `total` es `null` si quebró. Con 0, todavía no se dice nada. */
  | { tipo: 'puesto'; puesto: number; jugadores: { id: string; total: number | null }[] }

const casas = (n: number): string => `${n} ${n === 1 ? 'casa' : 'casas'}`
const quien = (c: Cuenta): Trozo => (c === 'banco' ? 'el banco' : c === 'pozo' ? 'el pozo' : { jugador: c })
const nombreDe = (casilla: number): string => casillas[casilla]?.nombre ?? ''

/** Por qué se cobra ese alquiler: «Con 2 casas», «Grupo completo», «Con 3 terminales»… */
export function detalleAlquiler(e: Estado, casilla: number, monto?: number): string {
  const p = propiedad(casilla), t = titulo(e, casilla)
  if (!t.dueno) return 'Alquiler'
  const normal = alquiler(e, casilla, e.dados ? e.dados[0] + e.dados[1] : 0)
  const doble = monto !== undefined && normal > 0 && monto === normal * 2 ? ', el doble por la carta' : ''
  if (p.tipo !== 'predio') {
    const n = propiedadesDe(e, t.dueno).filter(x => x.tipo === p.tipo).length
    if (p.tipo === 'servicio') return `Los dados por ${economia.multiplicadorServicio[n - 1] ?? 4}${doble}`
    return `Con ${n} ${n === 1 ? 'terminal' : 'terminales'}${doble}`
  }
  const base = t.nivel >= HOTEL ? 'Con hotel' : t.nivel > 0 ? `Con ${casas(t.nivel)}` : tieneGrupo(e, t.dueno, p.grupo) ? 'Grupo completo' : 'Terreno sin casas'
  return base + doble
}

/** La frase que resume lo que está pasando; `null` si no hay nada que contar. Solo hechos, sin adelantar nada. */
export function relatar(ev: Evento): Trozo[] | null {
  switch (ev.tipo) {
    case 'sorteo': return ['A lanzar: el número más alto empieza']
    case 'dados': return ev.doble ? [{ jugador: ev.jugador }, ` sacó doble ${ev.dados[0]}`] : [{ jugador: ev.jugador }, ` sacó ${ev.dados[0] + ev.dados[1]}`]
    case 'mover': return [{ jugador: ev.jugador }, ` ${ev.pasos < 0 ? 'retrocede' : 'va'} a ${nombreDe(ev.hasta)}`]
    case 'entraComisaria': return [{ jugador: ev.jugador }, ' va a la Comisaría']
    case 'saleComisaria': return [{ jugador: ev.jugador }, ' sale de la Comisaría', { dobles: ' con dobles', fianza: ' con fianza', salvoconducto: ' con su carta para salir libre' }[ev.como]]
    case 'tarjeta': return [{ jugador: ev.jugador }, ' saca una carta']
    case 'dinero': {
      if (ev.monto <= 0 || ev.motivo === 'inicio' || ev.motivo === 'bancarrota') return null
      if (ev.motivo === 'vuelta') return [quien(ev.a), ` pasó por la Plaza de Armas: + ${soles(ev.monto)}`]
      if (ev.de === 'banco' || ev.de === 'pozo') return [quien(ev.a), ` recibe ${soles(ev.monto)}`]
      return [quien(ev.de), ` ${ev.motivo === 'alquiler' ? 'paga alquiler:' : 'paga'} ${soles(ev.monto)} ${ev.a === 'banco' || ev.a === 'pozo' ? 'al' : 'a'} `, ev.a === 'banco' || ev.a === 'pozo' ? ev.a : quien(ev.a)]
    }
    case 'propiedad': return ev.a ? [{ jugador: ev.a }, ` ${ev.de === null ? 'compra' : 'recibe'} ${nombreDe(ev.casilla)}`] : null
    case 'hipoteca': return [`${nombreDe(ev.casilla)} ${ev.hipotecada ? 'queda hipotecada' : 'ya no está hipotecada'}`]
    case 'construccion': return [ev.nivel >= HOTEL ? `Hotel en ${nombreDe(ev.casilla)}` : ev.nivel === 0 ? `${nombreDe(ev.casilla)} queda sin casas` : `${nombreDe(ev.casilla)}: ${casas(ev.nivel)}`]
    case 'subastaAbre': return [ev.objeto.clase === 'propiedad' ? `Se subasta ${nombreDe(ev.objeto.casilla)}` : ev.objeto.clase === 'casa' ? 'Se subasta la última casa' : 'Se subasta el último hotel']
    case 'puja': return [{ jugador: ev.jugador }, ` ofrece ${soles(ev.monto)}`]
    case 'seRetira': return [{ jugador: ev.jugador }, ' se retira de la subasta']
    case 'subastaCierra': return ev.ganador ? [{ jugador: ev.ganador }, ` gana la subasta con ${soles(ev.monto)}`] : ['Nadie se la llevó']
    case 'tratoPropuesto': return [{ jugador: ev.trato.de }, ' le propone un trato a ', { jugador: ev.trato.para }]
    case 'tratoCerrado': return ev.como === 'aceptado' ? [{ jugador: ev.trato.de }, ' y ', { jugador: ev.trato.para }, ' cierran el trato'] : ['No hubo trato']
    case 'deuda': return [{ jugador: ev.deudor }, ` debe ${soles(ev.partes.reduce((s, p) => s + p.monto, 0))}`]
    case 'deudaPagada': return [{ jugador: ev.deudor }, ' pagó su deuda']
    case 'eliminado': return [{ jugador: ev.jugador }, ' queda fuera']
    case 'ultimaRonda': return ['Se acabó el tiempo: última ronda']
    default: return null
  }
}

/** Qué le espera a `jugador` en `casilla`. `siguen` son los eventos que vienen después de llegar. */
export function destinoDe(jugador: string, casilla: number, despues: Estado, siguen: Evento[], nombre: (id: string) => string): Destino {
  const c = casillas[casilla]!
  const es = (signo: Signo, texto: string): Destino => ({ casilla, nombre: c.nombre, signo, texto })
  // Solo cuenta lo que pasa en esta casilla, no lo que venga tras otra jugada
  const corte = siguen.findIndex(x => x.tipo === 'mover' || x.tipo === 'dados' || x.tipo === 'turno')
  const aqui = corte < 0 ? siguen : siguen.slice(0, corte)
  const pago = (motivo: string): number | undefined => {
    for (const x of aqui) {
      if (x.tipo === 'dinero' && x.motivo === motivo && x.de === jugador) return x.monto
      if (x.tipo === 'deuda' && x.motivo === motivo && x.deudor === jugador) return x.partes.reduce((s, p) => s + p.monto, 0)
    }
    return undefined
  }
  switch (c.tipo) {
    case 'predio': case 'terminal': case 'servicio': {
      const t = titulo(despues, casilla)
      if (!t.dueno || aqui.some(x => x.tipo === 'propiedad' && x.casilla === casilla && x.de === null)) return es('libre', `Libre: cuesta ${soles(c.precio)}`)
      if (t.dueno === jugador) return es('bien', 'Ya es suyo: no paga')
      if (t.hipotecada) return es('bien', `De ${nombre(t.dueno)}, hipotecado: no cobra`)
      const monto = pago('alquiler') ?? alquiler(despues, casilla, despues.dados ? despues.dados[0] + despues.dados[1] : 0)
      return es('mal', `De ${nombre(t.dueno)}: cobra ${soles(monto)}`)
    }
    case 'pago': return es('mal', `Paga ${soles(pago('pago') ?? c.monto)}`)
    case 'control': return es('mal', 'Va a la Comisaría')
    case 'tarjeta': return es('nada', 'Saca una carta')
    case 'salida': return es('bien', 'Cobra su vuelta')
    case 'comisaria': return es('nada', 'Solo de visita')
    default: return es('nada', 'Descansa')
  }
}

/** En qué terreno cayó y de quién es. */
export const relatarLlegada = (jugador: string, casilla: number, dueno: string, hipotecada: boolean): Trozo[] => dueno === jugador
  ? [{ jugador }, ` cayó en su terreno: ${nombreDe(casilla)}`]
  : [{ jugador }, ` cayó en ${nombreDe(casilla)}, de `, { jugador: dueno }, hipotecada ? ': hipotecado, no cobra' : '']

/** Índice del último evento que mueve a alguien o le da una carta; -1 si no hay ninguno. Si la partida acaba, es el final: antes contaría quién ganó. */
export const ultimaLlegada = (eventos: Evento[]): number => eventos.findLastIndex(e => e.tipo === 'fin') >= 0 ? eventos.findLastIndex(e => e.tipo === 'fin') : eventos.findLastIndex(e => e.tipo === 'dados' || e.tipo === 'mover' || e.tipo === 'tarjeta' || e.tipo === 'entraComisaria' || e.tipo === 'orden')
