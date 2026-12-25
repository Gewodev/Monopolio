import {
  type Accion, accionesPermitidas, costoLevantar, deTurno, faseDe, grupos, jugador, minimoPuja, nombresGrupos,
  type Opcion, type ObjetoSubasta, type Lote, type Vista, prediosDe, propiedad, propiedadesDe, revisar, titulo,
} from '../src/index.ts'

/** Dinero que el bot deja libre para no quedar en deuda por un alquiler. */
export const RESERVA = 150
/** Dinero libre que pide para gastar en construir o levantar una hipoteca. */
const COLCHON = 300
const PREMIO_GRUPO = 1.3
const VALOR_PROPIEDAD = 0.9

/** Valor que el bot le da a una casilla: su precio, con prima si completa un grupo. */
function valorCasilla(v: Vista, id: string, casilla: number): number {
  const p = propiedad(casilla)
  if (p.tipo !== 'predio') return p.precio
  const completa = propiedadesDe(v, id).filter(q => q.tipo === 'predio' && q.grupo === p.grupo).length === prediosDe(p.grupo).length - 1
  return p.precio * (completa ? PREMIO_GRUPO : 1)
}

function valorLote(lote: Lote): number {
  return lote.dinero + lote.casillas.reduce((s, c) => s + propiedad(c).precio, 0) + lote.salvoconductos * 60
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

/** Un trato que completa un grupo: se paga un 15 % más del precio. */
function tratoParaCompletar(v: Vista, id: string, yoEfectivo: number): Accion | null {
  for (const g of nombresGrupos) {
    const predios = prediosDe(g)
    const mios = propiedadesDe(v, id).filter(q => q.tipo === 'predio' && q.grupo === g).length
    if (mios !== predios.length - 1) continue
    for (const p of predios) {
      const t = titulo(v, p.id)
      if (!t.dueno || t.dueno === id || t.nivel > 0 || t.hipotecada) continue
      const dinero = Math.round(p.precio * 1.15)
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
 */
export function decidir(v: Vista, id: string): Accion | null {
  const yo = jugador(v, id)
  const f = faseDe(v, id)
  const ops = accionesPermitidas(v, id)
  const tiene = (tipo: Opcion['tipo']): boolean => ops.some(o => o.tipo === tipo)
  const de = (tipo: Opcion['tipo']): Accion | null => {
    const op = ops.find(o => o.tipo === tipo)
    return op ? comoAccion(op) : null
  }

  switch (f.tipo) {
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
      const aceptar = valorLote(f.doy) >= valorLote(f.recibo)
      if (aceptar && tiene('aceptarTrato')) return { tipo: 'aceptarTrato', trato: f.id }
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
      const trato = tiene('proponerTrato') ? tratoParaCompletar(v, id, yo.efectivo) : null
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
