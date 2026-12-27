import type { Accion } from './acciones.ts'
import { costoLevantar, deTurno, faseDe, jugador, minimoPuja, propiedadesDe, tieneGrupo, titulo } from './consultas.ts'
import { grupos, nombresGrupos, prediosDe, propiedad } from './datos.ts'
import type { Lote, ObjetoSubasta, Trato, Vista } from './tipos.ts'
import { accionesPermitidas, type Opcion, revisar } from './validar.ts'

/** Cómo juega un jugador automático: el de las salas en línea, la simulación y las pruebas. */
/** Dinero que el bot deja libre para no quedar en deuda por un alquiler. */
export const RESERVA = 150
/** Dinero libre que pide para gastar en construir o levantar una hipoteca. */
const COLCHON = 300
const PREMIO_GRUPO = 1.3
const PREMIO_TRATO = 1.4
const VALOR_PROPIEDAD = 0.9

/** Valor que el bot le da a una casilla: su precio, con prima si completa un grupo. */
function valorCasilla(v: Vista, id: string, casilla: number): number {
  const p = propiedad(casilla)
  if (p.tipo !== 'predio') return p.precio
  const completa = propiedadesDe(v, id).filter(q => q.tipo === 'predio' && q.grupo === p.grupo).length === prediosDe(p.grupo).length - 1
  return p.precio * (completa ? PREMIO_GRUPO : 1)
}

/** Lo que un lote vale para quien lo recibe: completar un color pesa más que su precio, y dárselo completo a otro, también. */
function valorLote(v: Vista, quien: string, lote: Lote): number {
  const junta = new Set(lote.casillas)
  return lote.dinero + lote.salvoconductos * 60 + lote.casillas.reduce((s, c) => {
    const p = propiedad(c)
    const completa = p.tipo === 'predio' && prediosDe(p.grupo).every(x => junta.has(x.id) || titulo(v, x.id).dueno === quien)
    return s + (p.precio - (titulo(v, c).hipotecada ? p.hipoteca * 1.1 : 0)) * (completa ? PREMIO_TRATO : 1)
  }, 0)
}

/** ¿Le conviene? Pide un poco más de lo que da, no rompe un color completo y no se queda sin efectivo. */
function acepta(v: Vista, id: string, t: Trato): boolean {
  if (jugador(v, id).efectivo + t.doy.dinero - t.recibo.dinero < RESERVA / 2) return false
  if (t.recibo.casillas.some(c => { const p = propiedad(c); return p.tipo === 'predio' && tieneGrupo(v, id, p.grupo) })) return false
  return valorLote(v, id, t.doy) >= valorLote(v, t.de, t.recibo)
}

function valorObjeto(v: Vista, id: string, o: ObjetoSubasta): number {
  if (o.clase === 'propiedad') return valorCasilla(v, id, o.casilla) * VALOR_PROPIEDAD
  const p = propiedad(o.casilla)
  return p.tipo === 'predio' ? grupos[p.grupo].casa * 0.7 : 0
}

/** Convierte una opción que no pide datos en una acción. Las que piden datos se arman aparte. */
function comoAccion(op: Opcion): Accion | null {
  if (op.tipo === 'pujar' || op.tipo === 'proponerTrato' || op.tipo === 'contraofertar') return null
  return op
}

/** Un trato que completa un grupo: se paga lo que pesa completarlo, que es lo que el otro pide. */
function tratoParaCompletar(v: Vista, id: string, yoEfectivo: number, pide: (casilla: number) => boolean): Accion | null {
  for (const g of nombresGrupos) {
    const predios = prediosDe(g)
    const mios = propiedadesDe(v, id).filter(q => q.tipo === 'predio' && q.grupo === g).length
    if (mios !== predios.length - 1) continue
    for (const p of predios) {
      const t = titulo(v, p.id)
      if (!t.dueno || t.dueno === id || t.nivel > 0 || t.hipotecada || !pide(p.id)) continue
      const dinero = Math.ceil(p.precio * PREMIO_TRATO)
      if (yoEfectivo - dinero < RESERVA) continue
      const a: Accion = {
        tipo: 'proponerTrato', para: t.dueno,
        doy: { dinero, casillas: [], salvoconductos: 0 },
        recibo: { dinero: 0, casillas: [p.id], salvoconductos: 0 },
      }
      if (revisar(v, id, a) === null) return a
    }
  }
  return null
}

/**
 * Decide la jugada de `id` en el estado actual, o `null` si no le toca nada.
 * Usa solo lo que ve un celular, así el mismo criterio sirve a la simulación y a las pruebas.
 * `pide` evita que insista con un terreno que ya le negaron.
 */
export function decidir(v: Vista, id: string, pide: (casilla: number) => boolean = () => true): Accion | null {
  const yo = jugador(v, id)
  const f = faseDe(v, id)
  const ops = accionesPermitidas(v, id)
  const tiene = (tipo: Opcion['tipo']): boolean => ops.some(o => o.tipo === tipo)
  const de = (tipo: Opcion['tipo']): Accion | null => {
    const op = ops.find(o => o.tipo === tipo)
    return op ? comoAccion(op) : null
  }

  switch (f.tipo) {
    case 'sorteo': return de('tirar')
    case 'tirar': {
      if (yo.comisaria !== null) {
        if (yo.salvoconductos.length > 0 && tiene('usarSalvoconducto')) return { tipo: 'usarSalvoconducto' }
        if (tiene('pagarFianza') && yo.efectivo >= 50 + RESERVA / 3) return { tipo: 'pagarFianza' }
      }
      return de('tirar')
    }
    case 'decidirCompra': {
      const p = propiedad(f.casilla)
      if (yo.efectivo - p.precio >= RESERVA && tiene('comprar')) return { tipo: 'comprar' }
      return de('rechazarCompra')
    }
    case 'subasta': {
      if (!f.enPie.includes(id) || f.lider === id) return null
      const minimo = minimoPuja(f)
      if (minimo <= valorObjeto(v, id, f.objeto) && minimo <= yo.efectivo && tiene('pujar')) return { tipo: 'pujar', monto: minimo }
      return de('retirarse')
    }
    case 'trato': {
      if (f.para !== id) return null
      if (acepta(v, id, f) && tiene('aceptarTrato')) return { tipo: 'aceptarTrato', trato: f.id }
      return de('rechazarTrato') ?? { tipo: 'rechazarTrato', trato: f.id }
    }
    case 'deuda': {
      if (f.deudor !== id) return null
      for (const tipo of ['pagarDeuda', 'hipotecar', 'venderConstruccion', 'venderGrupo', 'declararBancarrota'] as const) {
        const a = de(tipo)
        if (a) return a
      }
      return null
    }
    case 'colocar':
      return f.jugador === id ? de('colocar') : null
    case 'administrar': {
      if (deTurno(v).id !== id) return null
      const trato = tiene('proponerTrato') ? tratoParaCompletar(v, id, yo.efectivo, pide) : null
      if (trato) return trato
      const construir = ops
        .filter((o): o is Extract<Opcion, { casilla: number }> & { tipo: 'construir' } => o.tipo === 'construir')
        .sort((a, b) => titulo(v, a.casilla).nivel - titulo(v, b.casilla).nivel)
      for (const o of construir) {
        const p = propiedad(o.casilla)
        if (p.tipo === 'predio' && yo.efectivo - grupos[p.grupo].casa >= COLCHON) return { tipo: 'construir', casilla: o.casilla }
      }
      for (const o of ops) {
        if (o.tipo !== 'levantarHipoteca') continue
        if (yo.efectivo - costoLevantar(propiedad(o.casilla)) >= COLCHON) return { tipo: 'levantarHipoteca', casilla: o.casilla }
      }
      return de('terminarTurno')
    }
    default:
      return null
  }
}
