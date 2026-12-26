import { BANCO, POZO, casillas, tarjetas, type Evento, type Motivo, type Vista } from '@soles/motor'
import { soles } from '../comun/catalogo.ts'

let secuencia = 0

export interface Aviso { id: number; texto: string; tono: 'bien' | 'mal' | 'neutro'; /** Lo que pasa en la mesa pero no pide nada: calla mientras hay algo que decidir. */ deFondo?: true }

const MOTIVO: Partial<Record<Motivo, string>> = {
  vuelta: 'por pasar por la Plaza de Armas',
  alquiler: 'de alquiler',
  compra: 'por una propiedad',
  subasta: 'de una subasta',
  pago: '',
  tarjeta: 'de una tarjeta',
  fianza: 'de fianza',
  pozo: 'al pozo',
  construccion: 'por construir',
  ventaConstruccion: 'por vender construcciones',
  hipoteca: 'por una hipoteca',
  levantarHipoteca: 'por levantar una hipoteca',
  interesHipoteca: 'de interés de hipoteca',
  bancarrota: 'por la bancarrota',
}

/** Convierte un evento en una frase para el celular de `yo`. Los movimientos de dinero solo se cuentan si tocan a `yo`. */
export function avisoDe(ev: Evento, yo: string, nombre: (id: string) => string, vista?: Vista): Aviso | null {
  const quien = (id: string) => (id === yo ? 'Tú' : id === BANCO ? 'El banco' : id === POZO ? 'El pozo' : nombre(id))
  const motivo = (m: Motivo) => MOTIVO[m] ?? ''
  const id = ++secuencia
  switch (ev.tipo) {
    case 'dinero': {
      // «¡Trato hecho!» ya lo cuenta, con el dinero volando: decirlo otra vez en rojo parecería un cobro.
      if ((ev.de !== yo && ev.a !== yo) || ev.motivo === 'trato') return null
      const cobra = ev.a === yo
      const texto = cobra
        ? `${quien(ev.de)} te pagó ${soles(ev.monto)} ${motivo(ev.motivo)}`.replace(/\s+/g, ' ')
        : `Pagaste ${soles(ev.monto)} ${ev.a === BANCO ? 'al banco' : `a ${quien(ev.a)}`} ${motivo(ev.motivo)}`.replace(/\s+/g, ' ')
      return { id, texto: texto.trim(), tono: cobra ? 'bien' : 'mal' }
    }
    case 'dados':
      return ev.jugador === yo ? null : { id, texto: `${quien(ev.jugador)} sacó ${ev.dados[0] + ev.dados[1]}${ev.doble ? ', doble' : ''}`, tono: 'neutro', deFondo: true }
    case 'turno':
      return { id, texto: ev.jugador === yo ? 'Te toca jugar' : `Le toca a ${quien(ev.jugador)}`, tono: ev.jugador === yo ? 'bien' : 'neutro', deFondo: true }
    case 'propiedad': {
      if (!ev.a) return null
      const nombreCasilla = casillas[ev.casilla]?.nombre ?? ''
      return { id, texto: ev.a === yo ? `${ev.de ? 'Recibiste' : 'Compraste'} ${nombreCasilla}` : `${nombre(ev.a)} ${ev.de ? 'recibió' : 'compró'} ${nombreCasilla}`, tono: ev.a === yo ? 'bien' : 'neutro', ...(ev.a === yo ? {} : { deFondo: true }) }
    }
    case 'construccion': {
      const dueno = vista?.titulos[ev.casilla]?.dueno
      if (!dueno || dueno === yo) return null
      const obra = Math.max(ev.nivel, ev.antes) === 5 ? 'un hotel' : 'una casa'
      return { id, texto: `${nombre(dueno)} ${ev.nivel > ev.antes ? 'puso' : 'vendió'} ${obra} en ${casillas[ev.casilla]?.nombre}`, tono: 'neutro', deFondo: true }
    }
    case 'puja':
      return { id, texto: `${ev.jugador === yo ? 'Ofreces' : `${quien(ev.jugador)} ofrece`} ${soles(ev.monto)}`, tono: 'neutro', deFondo: true }
    case 'seRetira':
      return { id, texto: `${ev.jugador === yo ? 'Te retiraste' : `${quien(ev.jugador)} se retiró`} de la subasta`, tono: 'neutro', deFondo: true }
    case 'subastaCierra':
      return { id, texto: ev.ganador ? `${ev.ganador === yo ? 'Te llevaste' : `${quien(ev.ganador)} se llevó`} la subasta por ${soles(ev.monto)}` : 'Nadie compró en la subasta', tono: 'neutro' }
    case 'tarjeta': {
      // El texto de la carta le habla a quien la sacó: en otro celular parecería una orden propia.
      if (ev.jugador !== yo) return { id, texto: `${quien(ev.jugador)} sacó una carta de ${ev.mazo === 'feria' ? 'Feria' : 'Chasqui'}`, tono: 'neutro', deFondo: true }
      const t = tarjetas.get(ev.tarjeta)
      return t ? { id, texto: t.texto, tono: 'neutro' } : null
    }
    case 'tratosPermitidos':
      return ev.jugador === yo ? { id, texto: 'Todos pueden proponer cambios en este turno', tono: 'bien' } : { id, texto: `${quien(ev.jugador)} permite intercambios: ¡propón el tuyo!`, tono: 'bien' }
    case 'tratoPropuesto':
      return ev.trato.para === yo ? { id, texto: `${quien(ev.trato.de)} te propone un cambio`, tono: 'neutro', deFondo: true } : null
    case 'tratoCerrado':
      if (ev.trato.de !== yo && ev.trato.para !== yo && ev.como !== 'aceptado') return null
      if (ev.como === 'anulado') return { id, texto: `Se anuló tu cambio con ${quien(ev.trato.de === yo ? ev.trato.para : ev.trato.de)}: ya no se puede cumplir`, tono: 'neutro' }
      return { id, texto: `Trato ${ev.como === 'aceptado' ? 'aceptado' : ev.como === 'rechazado' ? 'rechazado' : 'cerrado'}`, tono: ev.como === 'aceptado' ? 'bien' : 'neutro' }
    case 'deuda':
      return ev.deudor === yo ? { id, texto: 'Te falta dinero: cúbrelo para seguir', tono: 'mal' } : null
    case 'eliminado':
      return { id, texto: ev.jugador === yo ? 'Quedaste fuera de la partida' : `${quien(ev.jugador)} quedó fuera`, tono: 'mal' }
    case 'ultimaRonda':
      return { id, texto: 'Última ronda: el tiempo se acabó', tono: 'neutro' }
    default:
      return null
  }
}
