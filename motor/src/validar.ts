import type { Accion } from './acciones.ts'
import {
  activos, admiteTratos, bajada, costoLevantarDe, deTurno, faseDe, grupoConstruido, HOTEL, interes, jugador, liquidable, MAX_TRATOS_POR_TURNO,
  faseMesa, minimoPuja, nivelesDe, propiedadesDe, sitiosPara, tieneGrupo, titulo, tratosLibres, tratosPendientes,
} from './consultas.ts'
import { casillas, economia, esPropiedad, grupos, nombresGrupos, propiedad } from './datos.ts'
import type { Construccion, FaseDeuda, Lote, Propiedad, Vista } from './tipos.ts'

const SIN_EFECTIVO = 'No te alcanza el efectivo.'
export const totalDeuda = (f: FaseDeuda): number => f.partes.reduce((s, p) => s + p.monto, 0)

const propiedadEn = (casilla: number): Propiedad | null => {
  const c = casillas[casilla]
  return esPropiedad(c) ? c : null
}

/** ¿Puede ahora vender casas e hipotecar? En su turno, para su deuda o para pujar por una propiedad. */
function reunir(e: Vista, id: string): string | null {
  const f = faseDe(e, id)
  if (f.tipo === 'deuda') return f.deudor === id ? null : 'Espera a que se resuelva la deuda.'
  if (f.tipo === 'subasta') return f.objeto.clase === 'propiedad' && f.enPie.includes(id) ? null : 'Ahora no se puede en esta subasta.'
  if (f.tipo !== 'tirar' && f.tipo !== 'administrar' && f.tipo !== 'decidirCompra') return 'Espera a que se resuelva lo pendiente.'
  return deTurno(e).id === id ? null : 'No es tu turno.'
}
function turnoLibre(e: Vista, id: string): string | null {
  if (deTurno(e).id !== id) return 'No es tu turno.'
  const f = faseDe(e, id)
  return f.tipo === 'tirar' || f.tipo === 'administrar' ? null : 'Espera a que se resuelva lo pendiente.'
}

export function puedeProponer(e: Vista, id: string): string | null {
  const f = faseMesa(e), pendientes = tratosPendientes(e)
  const momento = admiteTratos(f) || (f.tipo === 'deuda' && f.deudor === id && !pendientes.length)
  if (!momento) return 'Ahora no es momento de negociar.'
  if (!tratosLibres(e) && deTurno(e).id !== id && f.tipo !== 'deuda') return `En esta mesa se propone en tu turno, o cuando ${deTurno(e).nombre} permita intercambios.`
  if (pendientes.some(t => t.de === id)) return 'Espera la respuesta a tu cambio, o retíralo.'
  return tope(e, id)
}
const tope = (e: Vista, id: string): string | null =>
  jugador(e, id).tratosEnTurno >= MAX_TRATOS_POR_TURNO ? `Ya propusiste ${MAX_TRATOS_POR_TURNO} tratos en este turno.` : null

/** Si ese jugador ya me propuso algo, se le contesta: no se cruzan dos ofertas. */
const yaPropuso = (e: Vista, de: string, para: string): boolean => tratosPendientes(e).some(t => t.de === de && t.para === para)

const vacio = (l: Lote): boolean => l.dinero === 0 && l.casillas.length === 0 && l.salvoconductos === 0

/** Comprueba el contenido de un trato. `null` si se puede aplicar tal cual en este momento. */
export function revisarTrato(e: Vista, de: string, para: string, doy: Lote, recibo: Lote): string | null {
  if (de === para) return 'No puedes negociar contigo.'
  const otro = e.jugadores.find(j => j.id === para)
  if (!otro?.activo) return 'Ese jugador ya no está en la partida.'
  if (vacio(doy) || vacio(recibo)) return 'Ambos deben ofrecer algo.'
  if (doy.dinero > 0 && recibo.dinero > 0) return 'Solo uno de los dos puede poner dinero.'
  const todas = [...doy.casillas, ...recibo.casillas]
  if (new Set(todas).size !== todas.length) return 'Hay propiedades repetidas.'
  for (const [id, lote] of [[de, doy], [para, recibo]] as const) {
    const j = jugador(e, id)
    for (const c of lote.casillas) {
      const p = propiedadEn(c)
      if (!p || titulo(e, c).dueno !== id) return `${j.nombre} no es el dueño de ${casillas[c]?.nombre ?? 'esa casilla'}.`
      if (grupoConstruido(e, p)) return `${p.nombre} tiene construcciones en su grupo: hay que venderlas antes.`
    }
    if (lote.salvoconductos > j.salvoconductos.length) return `${j.nombre} no tiene tantos salvoconductos.`
    if (j.efectivo < lote.dinero) return `A ${j.nombre} no le alcanza el efectivo.`
  }
  // Aparte: aquí ya se sabe que las casillas de los dos lados son propiedades.
  for (const [id, lote, recibido] of [[de, doy, recibo], [para, recibo, doy]] as const) {
    const j = jugador(e, id)
    const intereses = recibido.casillas.reduce((s, c) => s + (titulo(e, c).hipotecada ? interes(propiedad(c)) : 0), 0)
    if (j.efectivo - lote.dinero + recibido.dinero < intereses) return `A ${j.nombre} no le alcanza para el 10 % de lo hipotecado.`
    const debe = e.fases.some(f => f.tipo === 'deuda' && f.deudor === id)
    if (debe) {
      const valor = (l: Lote) => l.dinero + l.casillas.reduce((s, c) => s + (titulo(e, c).hipotecada ? 0 : propiedad(c).hipoteca), 0)
      if (valor(recibido) - intereses < valor(lote)) return `${j.nombre} tiene una deuda: no puede ceder algo por menos de lo que le daría el banco.`
    }
  }
  return null
}

export function revisarConstruir(e: Vista, id: string, casilla: number): string | null {
  const p = propiedadEn(casilla)
  if (p?.tipo !== 'predio') return 'Ahí no se puede construir.'
  if (titulo(e, casilla).dueno !== id) return 'Esa propiedad no es tuya.'
  if (!tieneGrupo(e, id, p.grupo)) return 'Primero necesitas el grupo completo.'
  const nivel = titulo(e, casilla).nivel
  if (nivel >= HOTEL) return 'Ya tiene hotel.'
  const clase: Construccion = nivel === HOTEL - 1 ? 'hotel' : 'casa'
  if (nivel > Math.min(...nivelesDe(e, p.grupo))) return 'Construye parejo: primero sube las otras del grupo.'
  if (!sitiosPara(e, id, clase).includes(casilla)) return 'Hay una hipoteca en el grupo.'
  if (clase === 'hotel' ? e.hotelesBanco < 1 : e.casasBanco < 1) return `El banco se quedó sin ${clase === 'hotel' ? 'hoteles' : 'casas'}.`
  if (jugador(e, id).efectivo < grupos[p.grupo].casa) return SIN_EFECTIVO
  return null
}

/** Única fuente de verdad sobre qué se puede hacer: `null` si la acción es válida; si no, el motivo. */
export function revisar(e: Vista, id: string, a: Accion): string | null {
  const j = e.jugadores.find(x => x.id === id)
  if (!j) return 'No estás en esta partida.'
  const f = faseDe(e, id)
  if (f.tipo === 'fin') return 'La partida ya terminó.'
  if (!j.activo) return 'Ya saliste de la partida.'
  const esTurno = deTurno(e).id === id

  switch (a.tipo) {
    case 'tirar':
      if (!esTurno) return 'No es tu turno.'
      return f.tipo === 'tirar' ? null : 'Ahora no toca tirar.'
    case 'pagarFianza':
    case 'usarSalvoconducto':
      if (!esTurno) return 'No es tu turno.'
      if (j.comisaria === null) return 'No estás en la Comisaría.'
      if (f.tipo !== 'tirar') return 'Eso se hace antes de tirar.'
      if (a.tipo === 'usarSalvoconducto') return j.salvoconductos.length ? null : 'No tienes salvoconducto.'
      return j.efectivo >= economia.fianza ? null : SIN_EFECTIVO
    case 'comprar':
    case 'rechazarCompra':
      if (!esTurno) return 'No es tu turno.'
      if (f.tipo !== 'decidirCompra') return 'No hay nada que comprar.'
      return a.tipo === 'rechazarCompra' || j.efectivo >= propiedad(f.casilla).precio ? null : SIN_EFECTIVO
    case 'pujar':
      if (f.tipo !== 'subasta' || !f.enPie.includes(id)) return 'No estás en una subasta.'
      if (f.lider === id) return 'Ya llevas la puja más alta.'
      if (a.monto < minimoPuja(f)) return `La puja mínima es S/ ${minimoPuja(f)}.`
      return j.efectivo >= a.monto ? null : SIN_EFECTIVO
    case 'retirarse':
      if (f.tipo !== 'subasta' || !f.enPie.includes(id)) return 'No estás en una subasta.'
      return f.lider === id ? 'Llevas la puja más alta: no puedes retirarte.' : null
    case 'construir':
      return turnoLibre(e, id) ?? revisarConstruir(e, id, a.casilla)
    case 'colocar':
      if (f.tipo !== 'colocar' || f.jugador !== id) return 'Eso no te toca ahora.'
      return sitiosPara(e, id, f.clase).includes(a.casilla) ? null : 'No puedes ponerla ahí.'
    case 'venderConstruccion': {
      const no = reunir(e, id)
      if (no) return no
      const p = propiedadEn(a.casilla)
      if (p?.tipo !== 'predio' || titulo(e, a.casilla).dueno !== id) return 'Esa propiedad no es tuya.'
      const nivel = titulo(e, a.casilla).nivel
      if (nivel === 0) return 'No hay construcciones que vender.'
      if (nivel < Math.max(...nivelesDe(e, p.grupo))) return 'Vende parejo: primero baja las otras del grupo.'
      return nivel === HOTEL && e.casasBanco < HOTEL - 1 ? 'El banco no tiene cuatro casas: vende todo el grupo.' : null
    }
    case 'venderGrupo': {
      const no = reunir(e, id)
      if (no) return no
      if (!tieneGrupo(e, id, a.grupo)) return 'Ese grupo no es tuyo.'
      return nivelesDe(e, a.grupo).some(n => n > 0) ? null : 'No hay construcciones que vender.'
    }
    case 'bajarGrupo': {
      const no = reunir(e, id)
      if (no) return no
      if (!tieneGrupo(e, id, a.grupo)) return 'Ese grupo no es tuyo.'
      return bajada(e, a.grupo) ? null : 'Ese grupo se vende casa por casa.'
    }
    case 'hipotecar': {
      const no = reunir(e, id)
      if (no) return no
      const p = propiedadEn(a.casilla)
      if (!p || titulo(e, a.casilla).dueno !== id) return 'Esa propiedad no es tuya.'
      if (titulo(e, a.casilla).hipotecada) return 'Ya está hipotecada.'
      return grupoConstruido(e, p) ? 'Primero vende las construcciones del grupo.' : null
    }
    case 'levantarHipoteca': {
      const no = turnoLibre(e, id)
      if (no) return no
      const p = propiedadEn(a.casilla)
      if (!p || titulo(e, a.casilla).dueno !== id) return 'Esa propiedad no es tuya.'
      if (!titulo(e, a.casilla).hipotecada) return 'No está hipotecada.'
      return j.efectivo >= costoLevantarDe(e, a.casilla) ? null : SIN_EFECTIVO
    }
    case 'permitirTratos': {
      const no = turnoLibre(e, id)
      if (no) return no
      return tratosLibres(e) ? 'Los intercambios ya están permitidos.' : null
    }
    case 'proponerTrato':
      return puedeProponer(e, id) ?? (yaPropuso(e, a.para, id) ? `${jugador(e, a.para).nombre} ya te propuso un cambio. Respóndele primero.` : revisarTrato(e, id, a.para, a.doy, a.recibo))
    case 'contraofertar':
    case 'aceptarTrato':
    case 'rechazarTrato':
    case 'retirarTrato': {
      const t = tratosPendientes(e).find(x => x.id === a.trato) // no la fase propia: quien tiene el turno puede contestar antes de lanzar
      if (a.tipo === 'retirarTrato') {
        if (t && t.de !== id) return 'Solo quien propuso el trato puede retirarlo.'
        return t ? null : 'El trato cambió. Revísalo de nuevo.'
      }
      if (!t) return tratosPendientes(e).some(x => x.para === id) ? 'El trato cambió. Revísalo de nuevo.' : 'Ningún trato espera tu respuesta.'
      if (t.para !== id) return 'Ningún trato espera tu respuesta.'
      if (a.tipo === 'contraofertar') return tope(e, id) ?? revisarTrato(e, id, t.de, a.doy, a.recibo)
      return a.tipo === 'aceptarTrato' ? revisarTrato(e, t.de, t.para, t.doy, t.recibo) : null
    }
    case 'pagarDeuda':
      if (f.tipo !== 'deuda' || f.deudor !== id) return 'No tienes una deuda pendiente.'
      return j.efectivo >= totalDeuda(f) ? null : SIN_EFECTIVO
    case 'declararBancarrota':
      if (f.tipo !== 'deuda' || f.deudor !== id) return 'No tienes una deuda pendiente.'
      return liquidable(e, id) < totalDeuda(f) ? null : 'Todavía puedes cubrir la deuda vendiendo o hipotecando.'
    case 'terminarTurno':
      if (f.tipo === 'deuda' && f.deudor === id) return 'Primero resuelve tu deuda.'
      if (!esTurno) return 'No es tu turno.'
      if (f.tipo === 'tirar') return 'Primero tienes que tirar.'
      return f.tipo === 'administrar' ? null : 'Espera a que se resuelva lo pendiente.'
  }
}

type ConParametros = 'pujar' | 'proponerTrato' | 'contraofertar'
export type AccionLista = Exclude<Accion, { tipo: ConParametros }>
/** Lo que un jugador puede hacer. Las que piden datos dicen con qué límites. */
export type Opcion =
  | AccionLista
  | { tipo: 'pujar'; minimo: number; maximo: number }
  | { tipo: 'proponerTrato'; con: string[] }
  | { tipo: 'contraofertar'; trato: number; con: string }

export function accionesPermitidas(e: Vista, id: string): Opcion[] {
  const j = e.jugadores.find(x => x.id === id)
  const f = faseDe(e, id)
  if (!j?.activo || f.tipo === 'fin') return []
  const mias = propiedadesDe(e, id).map(p => p.id)
  const tratos = tratosPendientes(e)
  const candidatas: AccionLista[] = [
    { tipo: 'tirar' }, { tipo: 'pagarFianza' }, { tipo: 'usarSalvoconducto' },
    { tipo: 'comprar' }, { tipo: 'rechazarCompra' }, { tipo: 'retirarse' },
    { tipo: 'pagarDeuda' }, { tipo: 'declararBancarrota' },
    ...tratos.flatMap(({ id: trato }): AccionLista[] => [{ tipo: 'aceptarTrato', trato }, { tipo: 'rechazarTrato', trato }, { tipo: 'retirarTrato', trato }]),
    { tipo: 'permitirTratos' }, { tipo: 'terminarTurno' },
    ...mias.flatMap((casilla): AccionLista[] => [
      { tipo: 'colocar', casilla }, { tipo: 'construir', casilla }, { tipo: 'venderConstruccion', casilla },
      { tipo: 'hipotecar', casilla }, { tipo: 'levantarHipoteca', casilla },
    ]),
    ...nombresGrupos.flatMap((grupo): AccionLista[] => [{ tipo: 'venderGrupo', grupo }, { tipo: 'bajarGrupo', grupo }]),
  ]
  const opciones: Opcion[] = candidatas.filter(a => revisar(e, id, a) === null)
  if (f.tipo === 'subasta') {
    const minimo = minimoPuja(f)
    if (revisar(e, id, { tipo: 'pujar', monto: minimo }) === null) opciones.push({ tipo: 'pujar', minimo, maximo: j.efectivo })
  }
  if (tope(e, id) === null) for (const t of tratos) if (t.para === id) opciones.push({ tipo: 'contraofertar', trato: t.id, con: t.de })
  if (puedeProponer(e, id) === null) opciones.push({ tipo: 'proponerTrato', con: activos(e).filter(x => x.id !== id && !yaPropuso(e, x.id, id)).map(x => x.id) })
  return opciones
}

/** Jugada prudente para quien está ausente o agotó su tiempo. `null` si no le toca nada. */
export function accionPorDefecto(e: Vista, id: string): Accion | null {
  const f = faseDe(e, id)
  switch (f.tipo) {
    case 'tirar': return deTurno(e).id === id ? { tipo: 'tirar' } : null
    case 'administrar': return deTurno(e).id === id ? { tipo: 'terminarTurno' } : null
    case 'decidirCompra': return deTurno(e).id === id ? { tipo: 'rechazarCompra' } : null
    case 'subasta': return f.enPie.includes(id) && f.lider !== id ? { tipo: 'retirarse' } : null
    case 'trato': return f.para === id ? { tipo: 'rechazarTrato', trato: f.id } : null
    case 'colocar': {
      const casilla = f.jugador === id ? sitiosPara(e, id, f.clase)[0] : undefined
      return casilla === undefined ? null : { tipo: 'colocar', casilla }
    }
    case 'deuda': {
      if (f.deudor !== id) return null
      const ops = accionesPermitidas(e, id)
      for (const tipo of ['pagarDeuda', 'declararBancarrota', 'hipotecar', 'venderConstruccion', 'bajarGrupo', 'venderGrupo'] as const) {
        const op = ops.find((o): o is AccionLista => o.tipo === tipo)
        if (op) return op
      }
      return null
    }
    default: return null
  }
}
