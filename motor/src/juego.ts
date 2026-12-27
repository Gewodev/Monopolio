import type { Accion } from './acciones.ts'
import { esquemaSolicitud } from './acciones.ts'
import {
  activos, admiteTratos, alquiler, bajada, cima, costoLevantarDe, deTurno, faseMesa, HOTEL, interes, jugador, lanzanAhora, MAX_INTENTOS_COMISARIA, minimoPuja, nivelesDe,
  liquidable, patrimonio, precioVenta, propiedadesDe, sitiosPara, titulo, tratosPendientes,
} from './consultas.ts'
import { casillas, COMISARIA, economia, esPropiedad, grupos, mazoDe, mazos, prediosDe, propiedad, propiedades, tarjetas } from './datos.ts'
import {
  BANCO, POZO,
  type Azar, type Config, type Construccion, type Cuenta, type Efecto, type Estado, type Evento, type Fase, type FaseDeuda, type FaseSorteo, type FaseSubasta,
  type Jugador, type Lote, type Motivo, type MotivoFin, type NombreMazo, type ObjetoSubasta, type Parte, type Trato, type Vista,
} from './tipos.ts'
import { revisar, revisarTrato } from './validar.ts'

export type Resultado = { ok: true; estado: Estado; eventos: Evento[] } | { ok: false; error: string }

/** Una jugada en curso: el estado que se está modificando y lo que va pasando. */
interface Jugada { e: Estado; ev: Evento[]; azar: Azar }

const clonar = (e: Estado): Estado => JSON.parse(JSON.stringify(e)) as Estado
const dado = (azar: Azar): number => 1 + Math.floor(azar() * 6)
const lanzar = (azar: Azar): [number, number] => [dado(azar), dado(azar)]
const N = casillas.length

// ───────────────────────────── Dinero

/** Todo movimiento de dinero pasa por aquí. */
function pagar(c: Jugada, de: Cuenta, a: Cuenta, monto: number, motivo: Motivo): void {
  if (!Number.isInteger(monto) || monto < 0) throw new Error(`Monto inválido: ${monto}`)
  if (monto === 0) return
  ajustar(c.e, de, -monto)
  ajustar(c.e, a, monto)
  c.ev.push({ tipo: 'dinero', de, a, monto, motivo })
}
function ajustar(e: Estado, cuenta: Cuenta, monto: number): void {
  if (cuenta === BANCO) { e.banco += monto; return }
  const queda = (cuenta === POZO ? e.pozo : jugador(e, cuenta).efectivo) + monto
  if (queda < 0) throw new Error(`${cuenta} quedaría en negativo`)
  if (cuenta === POZO) e.pozo = queda
  else jugador(e, cuenta).efectivo = queda
}
/** Pago obligatorio: si no alcanza, abre la fase de deuda. */
function exigir(c: Jugada, deudor: string, partes: Parte[], motivo: Motivo): void {
  const reales = partes.filter(p => p.monto > 0)
  const total = reales.reduce((s, p) => s + p.monto, 0)
  if (total === 0) return
  if (jugador(c.e, deudor).efectivo >= total) {
    for (const p of reales) pagar(c, deudor, p.a, p.monto, motivo)
    return
  }
  c.e.fases.push({ tipo: 'deuda', deudor, partes: reales, motivo })
  c.ev.push({ tipo: 'deuda', deudor, partes: reales, motivo })
}
const cajaMultas = (e: Vista): Cuenta => (e.config.pozoMirador ? POZO : BANCO)

// ───────────────────────────── Movimiento

function mover(c: Jugada, pasos: number, factorAlquiler = 1): void {
  const j = deTurno(c.e)
  const desde = j.casilla
  j.casilla = (desde + pasos + N) % N
  c.ev.push({ tipo: 'mover', jugador: j.id, desde, hasta: j.casilla, pasos })
  if (desde + pasos >= N) pagar(c, BANCO, j.id, c.e.config.vuelta, 'vuelta')
  caer(c, factorAlquiler)
}
const distancia = (desde: number, hasta: number): number => (hasta - desde + N) % N || N

function caer(c: Jugada, factorAlquiler: number): void {
  const j = deTurno(c.e)
  const donde = casillas[j.casilla]
  if (!donde) throw new Error(`Casilla ${j.casilla} fuera del tablero`)
  if (esPropiedad(donde)) {
    const { dueno } = titulo(c.e, donde.id)
    if (dueno === null) c.e.fases.push({ tipo: 'decidirCompra', casilla: donde.id })
    else if (dueno !== j.id) {
      const [d1, d2] = c.e.dados ?? [0, 0]
      exigir(c, j.id, [{ a: dueno, monto: alquiler(c.e, donde.id, d1 + d2) * factorAlquiler }], 'alquiler')
    }
    return
  }
  switch (donde.tipo) {
    case 'tarjeta': return sacarTarjeta(c, donde.mazo)
    case 'pago': return exigir(c, j.id, [{ a: cajaMultas(c.e), monto: donde.monto }], 'pago')
    case 'control': return entrarComisaria(c)
    case 'descanso': return pagar(c, POZO, j.id, c.e.pozo, 'pozo')
    case 'salida': case 'comisaria': return
  }
}

function entrarComisaria(c: Jugada): void {
  const j = deTurno(c.e)
  c.ev.push({ tipo: 'entraComisaria', jugador: j.id, desde: j.casilla })
  j.casilla = COMISARIA
  j.comisaria = 0
  c.e.dobles = 0
  c.e.fases[0] = { tipo: 'administrar' }
}
function salirComisaria(c: Jugada, como: 'dobles' | 'fianza' | 'salvoconducto'): void {
  const j = deTurno(c.e)
  j.comisaria = null
  c.ev.push({ tipo: 'saleComisaria', jugador: j.id, como })
}

function tirar(c: Jugada): void {
  const j = deTurno(c.e)
  const d = lanzar(c.azar)
  const doble = d[0] === d[1]
  const pasos = d[0] + d[1]
  c.e.dados = d
  c.ev.push({ tipo: 'dados', jugador: j.id, dados: d, doble })
  c.e.fases[0] = { tipo: 'administrar' }

  if (j.comisaria !== null) {
    if (doble) {
      salirComisaria(c, 'dobles')
      c.e.fases.push({ tipo: 'avanzar', pasos })
    } else if (++j.comisaria >= MAX_INTENTOS_COMISARIA) {
      salirComisaria(c, 'fianza')
      c.e.fases.push({ tipo: 'avanzar', pasos }) // Debajo de la deuda, si no le alcanza.
      exigir(c, j.id, [{ a: cajaMultas(c.e), monto: economia.fianza }], 'fianza')
    }
    return
  }
  if (doble && ++c.e.dobles === 3) return entrarComisaria(c)
  if (doble) c.e.fases[0] = { tipo: 'tirar' }
  c.e.fases.push({ tipo: 'avanzar', pasos })
}

function sacarTarjeta(c: Jugada, mazo: NombreMazo): void {
  const j = deTurno(c.e)
  const id = c.e.mazos[mazo].shift()
  const carta = id === undefined ? undefined : tarjetas.get(id)
  if (!carta) throw new Error(`Mazo ${mazo} vacío`)
  c.ev.push({ tipo: 'tarjeta', jugador: j.id, mazo, tarjeta: carta.id })
  if (carta.efecto.tipo === 'salvoconducto') j.salvoconductos.push(carta.id)
  else c.e.mazos[mazo].push(carta.id)
  aplicarEfecto(c, j, carta.efecto)
}

function aplicarEfecto(c: Jugada, j: Jugador, x: Efecto): void {
  const otros = activos(c.e).filter(o => o.id !== j.id)
  switch (x.tipo) {
    case 'irA': return mover(c, distancia(j.casilla, x.casilla))
    case 'irAlMasCercano': {
      const pasos = propiedades.filter(p => p.tipo === x.clase).map(p => distancia(j.casilla, p.id))
      return mover(c, Math.min(...pasos), x.factor)
    }
    case 'mover': return mover(c, x.pasos)
    case 'irAComisaria': return entrarComisaria(c)
    case 'salvoconducto': return
    case 'cobrar': return pagar(c, BANCO, j.id, x.monto, 'tarjeta')
    case 'pagar': return exigir(c, j.id, [{ a: cajaMultas(c.e), monto: x.monto }], 'tarjeta')
    case 'pagarACadaUno': return exigir(c, j.id, otros.map(o => ({ a: o.id, monto: x.monto })), 'tarjeta')
    case 'cobrarDeCadaUno':
      for (const o of otros) exigir(c, o.id, [{ a: j.id, monto: x.monto }], 'tarjeta')
      return
    case 'reparar': {
      const niveles = propiedadesDe(c.e, j.id).map(p => titulo(c.e, p.id).nivel)
      const monto = niveles.reduce((s, n) => s + (n === HOTEL ? x.hotel : n * x.casa), 0)
      return exigir(c, j.id, [{ a: cajaMultas(c.e), monto }], 'tarjeta')
    }
  }
}

// ───────────────────────────── Propiedades y construcciones

/** `costo` es lo que pagó quien la recibe; `null` si llegó en un cambio y no se le puede poner un solo precio. */
function entregar(c: Jugada, casilla: number, a: string | null, costo: number | null): void {
  const t = titulo(c.e, casilla)
  c.ev.push({ tipo: 'propiedad', casilla, de: t.dueno, a })
  t.dueno = a
  delete t.interesPagado
  if (a === null) delete t.costo
  else t.costo = costo
}
function nivelar(c: Jugada, casilla: number, nivel: number): void {
  const t = titulo(c.e, casilla)
  const antes = t.nivel
  const usa = (n: number) => (n === HOTEL ? { casas: 0, hoteles: 1 } : { casas: n, hoteles: 0 })
  c.e.casasBanco += usa(antes).casas - usa(nivel).casas
  c.e.hotelesBanco += usa(antes).hoteles - usa(nivel).hoteles
  t.nivel = nivel
  c.ev.push({ tipo: 'construccion', casilla, nivel, antes })
}
function construir(c: Jugada, id: string, casilla: number): void {
  const p = propiedad(casilla)
  if (p.tipo !== 'predio') return
  const costo = grupos[p.grupo].casa
  const clase: Construccion = titulo(c.e, casilla).nivel === HOTEL - 1 ? 'hotel' : 'casa'
  const quedan = clase === 'hotel' ? c.e.hotelesBanco : c.e.casasBanco
  const rivales = activos(c.e).filter(o =>
    o.id !== id && o.efectivo >= costo + economia.subastaIncremento && sitiosPara(c.e, o.id, clase).length > 0)
  if (quedan === 1 && rivales.length > 0) {
    const enPie = activos(c.e).filter(o => o.id === id || rivales.includes(o)).map(o => o.id)
    return abrirSubasta(c, { clase, casilla, solicitante: id }, enPie, id, costo)
  }
  pagar(c, id, BANCO, costo, 'construccion')
  nivelar(c, casilla, titulo(c.e, casilla).nivel + 1)
}
function venderGrupo(c: Jugada, id: string, grupo: Parameters<typeof prediosDe>[0]): void {
  const total = nivelesDe(c.e, grupo).reduce((s, n) => s + n, 0) * precioVenta(grupo)
  for (const p of prediosDe(grupo)) if (titulo(c.e, p.id).nivel > 0) nivelar(c, p.id, 0)
  pagar(c, BANCO, id, total, 'ventaConstruccion')
}

/** Baja hoteles aunque el banco no tenga cuatro casas: el grupo queda parejo con las que haya. */
function bajarGrupo(c: Jugada, id: string, grupo: Parameters<typeof prediosDe>[0]): void {
  const b = bajada(c.e, grupo)
  if (!b) return
  for (const [casilla, nivel] of b.niveles) if (titulo(c.e, casilla).nivel !== nivel) nivelar(c, casilla, nivel)
  pagar(c, BANCO, id, b.pago, 'ventaConstruccion')
}

// ───────────────────────────── Subastas

function abrirSubasta(c: Jugada, objeto: ObjetoSubasta, enPie: string[], lider: string | null = null, puja = 0): void {
  c.e.fases.push({ tipo: 'subasta', objeto, enPie, lider, puja })
  c.ev.push({ tipo: 'subastaAbre', objeto, enPie: [...enPie] })
}
/** Saca a quien ya no puede llegar al mínimo y cierra la subasta si solo queda quien va ganando. */
function atenderSubasta(c: Jugada, f: FaseSubasta): boolean {
  const alcance = (id: string) => (f.objeto.clase === 'propiedad' ? liquidable(c.e, id) : jugador(c.e, id).efectivo)
  for (const id of f.enPie.filter(id => id !== f.lider && alcance(id) < minimoPuja(f))) {
    f.enPie = f.enPie.filter(x => x !== id)
    c.ev.push({ tipo: 'seRetira', jugador: id })
  }
  if (f.enPie.some(id => id !== f.lider)) return false
  c.e.fases.pop()
  c.ev.push({ tipo: 'subastaCierra', objeto: f.objeto, ganador: f.lider, monto: f.puja })
  if (f.lider === null) return true
  if (f.objeto.clase === 'propiedad') {
    pagar(c, f.lider, BANCO, f.puja, 'subasta')
    entregar(c, f.objeto.casilla, f.lider, f.puja)
    return true
  }
  pagar(c, f.lider, BANCO, f.puja, 'construccion')
  const sitios = f.lider === f.objeto.solicitante ? [f.objeto.casilla] : sitiosPara(c.e, f.lider, f.objeto.clase)
  const unico = sitios.length === 1 ? sitios[0] : undefined
  if (unico !== undefined) nivelar(c, unico, titulo(c.e, unico).nivel + 1)
  else c.e.fases.push({ tipo: 'colocar', jugador: f.lider, clase: f.objeto.clase })
  return true
}

// ───────────────────────────── Tratos

function proponer(c: Jugada, de: string, para: string, doy: Lote, recibo: Lote, previas: Trato[] = []): void {
  jugador(c.e, de).tratosEnTurno++
  const trato: Trato = { id: c.e.siguienteTrato++, de, para, doy, recibo, ...(previas.length ? { previas } : {}) }
  c.e.fases.push({ tipo: 'trato', ...trato })
  c.ev.push({ tipo: 'tratoPropuesto', trato })
}
function cerrarTrato(c: Jugada, como: 'aceptado' | 'rechazado' | 'retirado' | 'anulado'): void {
  const f = c.e.fases.pop()
  if (f?.tipo !== 'trato') throw new Error('No hay trato que cerrar')
  const { tipo: _, ...trato } = f
  c.ev.push({ tipo: 'tratoCerrado', trato, como })
  if (como !== 'aceptado') return
  pagar(c, f.de, f.para, f.doy.dinero, 'trato')
  pagar(c, f.para, f.de, f.recibo.dinero, 'trato')
  for (const [de, a, lote, vuelta] of [[f.de, f.para, f.doy, f.recibo], [f.para, f.de, f.recibo, f.doy]] as const) {
    // Una sola carta por puro dinero es una compra: tiene precio
    const compra = lote.casillas.length === 1 && !lote.dinero && !lote.salvoconductos && !vuelta.casillas.length && !vuelta.salvoconductos
    jugador(c.e, a).salvoconductos.push(...jugador(c.e, de).salvoconductos.splice(0, lote.salvoconductos))
    for (const casilla of lote.casillas) entregar(c, casilla, a, compra ? vuelta.dinero : null)
  }
  for (const [a, lote] of [[f.para, f.doy], [f.de, f.recibo]] as const) cobrarIntereses(c, a, lote.casillas)
}
/**
 * Hace una jugada apartando los tratos que no tienen que ver con ella (`propio` es el que se contesta) y los repone después.
 * Con una subasta o una deuda de por medio esperan y vuelven solos; si lo jugado hizo imposible cumplirlos, se anulan.
 */
function conTratosAparte(c: Jugada, propio: number | null, jugada: () => void): void {
  const { e } = c
  const sueltos = admiteTratos(faseMesa(e)) ? tratosPendientes(e).filter(t => t.id !== propio) : []
  const quedan: Trato[] = [...(e.tratosEnEspera ?? []), ...sueltos.map(({ tipo: _, ...t }) => t)]
  e.fases = e.fases.filter(f => !sueltos.some(t => t === f))
  delete e.tratosEnEspera
  jugada()
  if (!quedan.length || cima(e).tipo === 'fin') return
  const ahora = admiteTratos(faseMesa(e)), siguen: Trato[] = []
  for (const t of quedan) {
    const vale = ahora ? revisarTrato(e, t.de, t.para, t.doy, t.recibo) === null : jugador(e, t.de).activo && jugador(e, t.para).activo
    if (vale) siguen.push(t)
    else c.ev.push({ tipo: 'tratoCerrado', trato: t, como: 'anulado' })
  }
  if (!ahora) { if (siguen.length) e.tratosEnEspera = siguen; return }
  // Los más antiguos van debajo del que se acaba de proponer
  e.fases.splice(e.fases.findLastIndex(f => f.tipo !== 'trato') + 1, 0, ...siguen.map((t): Fase => ({ tipo: 'trato', ...t })))
}
/** Quien recibe propiedades hipotecadas paga el 10 % en el momento. */
function cobrarIntereses(c: Jugada, id: string, recibidas: number[]): void {
  const monto = recibidas.reduce((s, x) => s + (titulo(c.e, x).hipotecada ? interes(propiedad(x)) : 0), 0)
  for (const x of recibidas) if (titulo(c.e, x).hipotecada) titulo(c.e, x).interesPagado = true
  exigir(c, id, [{ a: BANCO, monto }], 'interesHipoteca')
}

// ───────────────────────────── Sorteo de turnos

/** Tras tantos desempates se acepta el orden que haya. */
const MAX_RONDAS_SORTEO = 20

function tirarSorteo(c: Jugada, f: FaseSorteo): void {
  const jugador = deTurno(c.e).id
  const d = lanzar(c.azar)
  c.e.dados = d
  f.ronda.push({ jugador, dados: d })
  f.ultima[jugador] = d
  c.ev.push({ tipo: 'dados', jugador, dados: d, doble: false, sorteo: true })
}
/** Le toca al siguiente. Al cerrar una ronda separa por lo que sacó cada uno; los empatados vuelven a lanzar. `true`: hay que esperar una tirada. */
function seguirSorteo(c: Jugada, f: FaseSorteo): boolean {
  const { e } = c
  const [sigue] = lanzanAhora(f)
  if (sigue !== undefined) { e.turno = e.jugadores.findIndex(j => j.id === sigue); return true }
  const i = f.grupos.findIndex(g => g.length > 1)
  if (i >= 0 && f.rondas.length < MAX_RONDAS_SORTEO) {
    const suma = (id: string): number => { const [a, b] = f.ultima[id]!; return a + b }
    const valores = [...new Set(f.grupos[i]!.map(suma))].sort((a, b) => b - a)
    const partes = valores.map(v => f.grupos[i]!.filter(id => suma(id) === v))
    f.grupos.splice(i, 1, ...partes)
    f.rondas.push(f.ronda)
    f.ronda = []
    const empatados = f.grupos.find(g => g.length > 1)
    if (empatados) c.ev.push({ tipo: 'empate', jugadores: [...empatados] })
    return false
  }
  // Quien se fue durante el sorteo queda al final, fuera de la cola
  const orden = f.grupos.flat()
  const lugar = (id: string): number => (orden.includes(id) ? orden.indexOf(id) : orden.length)
  e.jugadores.sort((a, b) => lugar(a.id) - lugar(b.id))
  e.turno = 0
  e.dados = null
  e.fases = [{ tipo: 'tirar' }]
  c.ev.push({ tipo: 'orden', rondas: f.rondas, orden })
  for (const id of orden) pagar(c, BANCO, id, e.config.inicial, 'inicio')
  c.ev.push({ tipo: 'turno', jugador: deTurno(e).id })
  return false
}

// ───────────────────────────── Bancarrota y final

function eliminar(c: Jugada, id: string, partes: Parte[]): void {
  const { e } = c
  const j = jugador(e, id)
  const acreedores = partes.map(p => p.a).filter(a => e.jugadores.some(x => x.id === a && x.activo))
  const heredero = acreedores.length === 1 ? (acreedores[0] ?? null) : null
  const suyas = propiedadesDe(e, id)
  c.ev.push({ tipo: 'eliminado', jugador: id, acreedor: heredero })

  for (const g of new Set(suyas.flatMap(p => (p.tipo === 'predio' && titulo(e, p.id).nivel > 0 ? [p.grupo] : [])))) venderGrupo(c, id, g)
  if (acreedores.length === 0) pagar(c, id, partes.some(p => p.a === POZO) ? POZO : BANCO, j.efectivo, 'bancarrota')
  const total = j.efectivo
  acreedores.forEach((a, i) =>
    pagar(c, id, a, Math.floor(total / acreedores.length) + (i < total % acreedores.length ? 1 : 0), 'bancarrota'))

  j.activo = false
  j.comisaria = null
  e.eliminados.push(id)
  limpiarFases(c, id)

  if (heredero !== null) {
    jugador(e, heredero).salvoconductos.push(...j.salvoconductos.splice(0))
    for (const p of suyas) entregar(c, p.id, heredero, 0)
    cobrarIntereses(c, heredero, suyas.map(p => p.id))
  } else {
    for (const carta of j.salvoconductos.splice(0)) devolverTarjeta(e, carta)
    for (const p of suyas) {
      titulo(e, p.id).hipotecada = false
      entregar(c, p.id, null, null)
    }
    if (suyas.length && e.config.subastas) {
      // Debajo de lo que esté en curso: si no, quien va ganando una subasta podría gastar aquí lo que ya ofreció,
      // y quien debe, lo que debe. Pero antes de que nadie avance hacia una de estas casillas.
      const base = e.fases.findLastIndex((f, i) => i === 0 || f.tipo === 'avanzar' || f.tipo === 'remate')
      e.fases.splice(base + 1, 0, { tipo: 'remate', casillas: suyas.map(p => p.id) })
    }
  }
}
/** Quita de la pila todo lo que dependía de quien sale. */
function limpiarFases(c: Jugada, id: string): void {
  const esTurno = deTurno(c.e).id === id
  const quedan = activos(c.e).map(j => j.id)
  c.e.fases = c.e.fases.flatMap((f, i): Fase[] => {
    if (f.tipo === 'sorteo') return [{ ...f, grupos: f.grupos.map(g => g.filter(x => x !== id)).filter(g => g.length), ronda: f.ronda.filter(t => t.jugador !== id) }]
    if (i === 0) return [esTurno ? { tipo: 'pasarTurno' } : f]
    switch (f.tipo) {
      case 'decidirCompra': case 'avanzar': return esTurno ? [] : [f]
      case 'colocar': return f.jugador === id ? [] : [f]
      case 'deuda': {
        if (f.deudor === id) return []
        const partes = f.partes.filter(p => p.a !== id)
        return partes.length ? [{ ...f, partes }] : []
      }
      case 'trato': {
        if (f.de !== id && f.para !== id) return [f]
        const { tipo: _, ...trato } = f
        c.ev.push({ tipo: 'tratoCerrado', trato, como: 'anulado' })
        return []
      }
      case 'subasta': {
        if (f.objeto.clase !== 'propiedad' && (f.objeto.solicitante === id || f.lider === id)) {
          c.ev.push({ tipo: 'subastaCierra', objeto: f.objeto, ganador: null, monto: 0 })
          return []
        }
        if (f.lider !== id) return [{ ...f, enPie: f.enPie.filter(x => x !== id) }]
        c.ev.push({ tipo: 'subastaAbre', objeto: f.objeto, enPie: [...quedan] })
        return [{ ...f, enPie: quedan, lider: null, puja: 0 }]
      }
      default: return [f]
    }
  })
}
function devolverTarjeta(e: Estado, id: string): void {
  const mazo = mazoDe.get(id)
  if (!mazo) throw new Error(`Tarjeta desconocida: ${id}`)
  e.mazos[mazo].push(id)
}

function terminar(c: Jugada, motivo: MotivoFin): void {
  const valor = new Map(activos(c.e).map(j => [j.id, patrimonio(c.e, j.id)]))
  const orden = activos(c.e).sort((a, b) => (valor.get(b.id) ?? 0) - (valor.get(a.id) ?? 0) || b.efectivo - a.efectivo)
  const primero = orden[0]
  if (!primero) throw new Error('No queda nadie')
  const ganadores = orden.filter(j => valor.get(j.id) === valor.get(primero.id) && j.efectivo === primero.efectivo).map(j => j.id)
  const clasificacion = [...orden.map(j => j.id), ...[...c.e.eliminados].reverse()]
  c.e.fases = [{ tipo: 'fin', motivo, ganadores, clasificacion }]
  c.ev.push({ tipo: 'fin', ganadores, clasificacion, motivo })
}

function pasarTurno(c: Jugada): void {
  const { e } = c
  let i = e.turno
  let vuelta = false
  do {
    i = (i + 1) % e.jugadores.length
    if (i === 0) vuelta = true
  } while (!e.jugadores[i]?.activo)
  if (vuelta) e.ronda++
  if (vuelta && e.tiempoAgotado) return terminar(c, 'tiempo')
  for (const p of propiedadesDe(e, deTurno(e).id)) delete titulo(e, p.id).interesPagado
  e.turno = i
  e.numeroTurno++
  e.dobles = 0
  for (const j of e.jugadores) j.tratosEnTurno = 0
  e.fases = [{ tipo: 'tirar' }]
  c.ev.push({ tipo: 'turno', jugador: deTurno(e).id })
}

/** Resuelve los pasos automáticos hasta que haya que esperar a alguien. */
function continuar(c: Jugada): void {
  for (;;) {
    const f = cima(c.e)
    if (f.tipo === 'fin') return
    if (activos(c.e).length === 1) return terminar(c, 'bancarrota')
    switch (f.tipo) {
      case 'sorteo':
        if (seguirSorteo(c, f)) return
        break
      case 'avanzar':
        c.e.fases.pop()
        mover(c, f.pasos)
        break
      case 'remate': {
        const [casilla, ...resto] = f.casillas
        c.e.fases.pop()
        if (resto.length) c.e.fases.push({ tipo: 'remate', casillas: resto })
        if (casilla !== undefined) abrirSubasta(c, { clase: 'propiedad', casilla }, activos(c.e).map(j => j.id))
        break
      }
      case 'pasarTurno':
        pasarTurno(c)
        break
      case 'subasta':
        if (!atenderSubasta(c, f)) return
        break
      default: return
    }
  }
}

// ───────────────────────────── Entradas

function ejecutar(c: Jugada, id: string, a: Accion): void {
  const { e } = c
  const f = cima(e)
  switch (a.tipo) {
    case 'tirar': return f.tipo === 'sorteo' ? tirarSorteo(c, f) : tirar(c)
    case 'pagarFianza':
      pagar(c, id, cajaMultas(e), economia.fianza, 'fianza')
      return salirComisaria(c, 'fianza')
    case 'usarSalvoconducto': {
      const carta = jugador(e, id).salvoconductos.shift()
      if (carta) devolverTarjeta(e, carta)
      return salirComisaria(c, 'salvoconducto')
    }
    case 'comprar':
      if (f.tipo !== 'decidirCompra') return
      e.fases.pop()
      pagar(c, id, BANCO, propiedad(f.casilla).precio, 'compra')
      return entregar(c, f.casilla, id, propiedad(f.casilla).precio)
    case 'rechazarCompra':
      if (f.tipo !== 'decidirCompra') return
      e.fases.pop()
      if (e.config.subastas) abrirSubasta(c, { clase: 'propiedad', casilla: f.casilla }, activos(e).map(j => j.id))
      return
    case 'pujar':
      if (f.tipo !== 'subasta') return
      f.lider = id
      f.puja = a.monto
      c.ev.push({ tipo: 'puja', jugador: id, monto: a.monto })
      return
    case 'retirarse':
      if (f.tipo !== 'subasta') return
      f.enPie = f.enPie.filter(x => x !== id)
      c.ev.push({ tipo: 'seRetira', jugador: id })
      return
    case 'construir': return construir(c, id, a.casilla)
    case 'colocar':
      e.fases.pop()
      return nivelar(c, a.casilla, titulo(e, a.casilla).nivel + 1)
    case 'venderConstruccion': {
      const p = propiedad(a.casilla)
      if (p.tipo !== 'predio') return
      nivelar(c, a.casilla, titulo(e, a.casilla).nivel - 1)
      return pagar(c, BANCO, id, precioVenta(p.grupo), 'ventaConstruccion')
    }
    case 'venderGrupo': return venderGrupo(c, id, a.grupo)
    case 'bajarGrupo': return bajarGrupo(c, id, a.grupo)
    case 'hipotecar':
    case 'levantarHipoteca': {
      const p = propiedad(a.casilla)
      const hipotecada = a.tipo === 'hipotecar'
      const costo = costoLevantarDe(e, a.casilla)
      titulo(e, a.casilla).hipotecada = hipotecada
      delete titulo(e, a.casilla).interesPagado
      c.ev.push({ tipo: 'hipoteca', casilla: a.casilla, hipotecada })
      return hipotecada ? pagar(c, BANCO, id, p.hipoteca, 'hipoteca') : pagar(c, id, BANCO, costo, 'levantarHipoteca')
    }
    case 'proponerTrato': return proponer(c, id, a.para, a.doy, a.recibo)
    case 'contraofertar':
      if (f.tipo !== 'trato') return
      cerrarTrato(c, 'rechazado')
      return proponer(c, id, f.de, a.doy, a.recibo, [...(f.previas ?? []), { id: f.id, de: f.de, para: f.para, doy: f.doy, recibo: f.recibo }])
    case 'aceptarTrato': return cerrarTrato(c, 'aceptado')
    case 'rechazarTrato': return cerrarTrato(c, 'rechazado')
    case 'retirarTrato': return cerrarTrato(c, 'retirado')
    case 'pagarDeuda':
      if (f.tipo !== 'deuda') return
      e.fases.pop()
      exigir(c, id, f.partes, f.motivo)
      c.ev.push({ tipo: 'deudaPagada', deudor: id })
      return
    case 'declararBancarrota':
      if (f.tipo !== 'deuda') return
      e.fases.pop()
      return eliminar(c, id, f.partes)
    case 'terminarTurno':
      e.fases = [{ tipo: 'pasarTurno' }]
      return
  }
}

type Contesta = Extract<Accion, { trato: number }>
const contesta = (a: Accion): a is Contesta => 'trato' in a

/** Aplica una acción ya validada en su forma. No modifica el estado que recibe. */
export function aplicar(estado: Estado, id: string, accion: Accion, azar: Azar): Resultado {
  const error = revisar(estado, id, accion)
  if (error !== null) return { ok: false, error }
  const c: Jugada = { e: clonar(estado), ev: [], azar }
  const propio = contesta(accion) ? accion.trato : null
  // El que se contesta va arriba: ahí lo buscan las reglas
  const suyo = c.e.fases.findIndex(f => f.tipo === 'trato' && f.id === propio)
  if (suyo >= 0) c.e.fases.push(...c.e.fases.splice(suyo, 1))
  conTratosAparte(c, propio, () => { ejecutar(c, id, accion); continuar(c) })
  c.e.version++
  jugador(c.e, id).ultimaVersion = c.e.version
  return { ok: true, estado: c.e, eventos: c.ev }
}

const MAX_SOLICITUDES = 12
export type Respuesta = Resultado | { ok: true; estado: Estado; eventos: []; repetida: true }

/** Puerta de entrada para lo que llega de los celulares: valida la forma y descarta repetidos y desfasados. */
export function recibir(estado: Estado, mensaje: unknown, azar: Azar): Respuesta {
  const leido = esquemaSolicitud.safeParse(mensaje)
  if (!leido.success) return { ok: false, error: 'No se entendió la jugada.' }
  const s = leido.data
  if (s.partida !== estado.partida) return { ok: false, error: 'Ese mensaje es de otra partida.' }
  const j = estado.jugadores.find(x => x.id === s.jugador)
  if (!j) return { ok: false, error: 'No estás en esta partida.' }
  if (j.solicitudes.includes(s.id)) return { ok: true, estado, eventos: [], repetida: true }
  // Lo mandó antes de ver el resultado de su propia jugada anterior: es un doble toque.
  if (s.version < j.ultimaVersion) return { ok: false, error: 'La partida cambió. Mira de nuevo y repite.' }
  const r = aplicar(estado, s.jugador, s.accion, azar)
  if (r.ok) {
    const quien = jugador(r.estado, s.jugador)
    quien.solicitudes = [...quien.solicitudes, s.id].slice(-MAX_SOLICITUDES)
  }
  return r
}

/** El anfitrión saca a alguien que se fue. Lo suyo va a quien le debía, o a subasta. */
export function retirarJugador(estado: Estado, id: string): Resultado {
  const j = estado.jugadores.find(x => x.id === id)
  if (!j?.activo) return { ok: false, error: 'Ese jugador no está en la partida.' }
  const f = cima(estado)
  if (f.tipo === 'fin') return { ok: false, error: 'La partida ya terminó.' }
  const c: Jugada = { e: clonar(estado), ev: [], azar: () => { throw new Error('Retirar no usa azar') } }
  // Su deuda puede estar debajo de otra cosa: un trato que propuso para pagarla o la deuda de alguien más.
  const partes = estado.fases.findLast((x): x is FaseDeuda => x.tipo === 'deuda' && x.deudor === id)?.partes ?? []
  const salida = (): void => { eliminar(c, id, partes); continuar(c) }
  conTratosAparte(c, null, salida)
  c.e.version++
  return { ok: true, estado: c.e, eventos: c.ev }
}

/** Se cumplió el límite de tiempo: se completa la ronda y gana el mayor patrimonio. */
export function avisarTiempo(estado: Estado): Resultado {
  if (cima(estado).tipo === 'fin') return { ok: false, error: 'La partida ya terminó.' }
  if (estado.tiempoAgotado) return { ok: false, error: 'Ya es la última ronda.' }
  const e = clonar(estado)
  e.tiempoAgotado = true
  e.version++
  return { ok: true, estado: e, eventos: [{ tipo: 'ultimaRonda' }] }
}

/** La mesa decide parar aquí: gana el mayor patrimonio de este momento. */
export function acabarPartida(estado: Estado): Resultado {
  if (cima(estado).tipo === 'fin') return { ok: false, error: 'La partida ya terminó.' }
  const c: Jugada = { e: clonar(estado), ev: [], azar: () => { throw new Error('Terminar no usa azar') } }
  terminar(c, 'acuerdo')
  c.e.version++
  return { ok: true, estado: c.e, eventos: c.ev }
}

export interface OpcionesPartida {
  partida: string
  jugadores: { id: string; nombre: string; ficha: string }[]
  config?: Partial<Config>
}
export const configInicial: Config = {
  inicial: economia.inicial, vuelta: economia.vuelta, subastas: true, pozoMirador: false, limiteMinutos: null, segundosPorDecision: null,
  segundosSubasta: 20,
}

export function crearPartida(opciones: OpcionesPartida, azar: Azar): { estado: Estado; eventos: Evento[] } {
  const { partida, jugadores } = opciones
  const config: Config = { ...configInicial, ...opciones.config }
  const entre = (n: number, min: number, max: number) => Number.isInteger(n) && n >= min && n <= max
  if (!entre(jugadores.length, 2, 8)) throw new Error('Se juega de 2 a 8 personas.')
  if (jugadores.some(j => !j.id || j.id === BANCO || j.id === POZO)) throw new Error('Hay un id reservado o vacío.')
  for (const campo of ['id', 'ficha'] as const)
    if (new Set(jugadores.map(j => j[campo])).size !== jugadores.length) throw new Error(`Hay valores de «${campo}» repetidos.`)
  if (!entre(config.inicial, 100, 100_000)) throw new Error('El dinero inicial debe ir de 100 a 100 000.')
  if (!entre(config.vuelta, 0, 10_000)) throw new Error('El pago por vuelta debe ir de 0 a 10 000.')
  if (config.limiteMinutos !== null && !entre(config.limiteMinutos, 5, 600)) throw new Error('El límite debe ir de 5 a 600 minutos.')
  if (config.segundosPorDecision !== null && !entre(config.segundosPorDecision, 10, 600)) throw new Error('El tiempo por decisión debe ir de 10 a 600 segundos.')
  if (config.segundosSubasta !== null && !entre(config.segundosSubasta, 10, 120)) throw new Error('El reloj del remate debe ir de 10 a 120 segundos.')

  const ordenMazos = { chasqui: barajar(mazos.chasqui.map(t => t.id), azar), feria: barajar(mazos.feria.map(t => t.id), azar) }
  const e: Estado = {
    partida, version: 0, config,
    // En el orden en que se sentaron; el sorteo los acomoda
    jugadores: jugadores.map(({ id, nombre, ficha }) =>
      ({ id, nombre, ficha, efectivo: 0, casilla: 0, comisaria: null, salvoconductos: [], activo: true, tratosEnTurno: 0, ultimaVersion: 0, solicitudes: [] })),
    turno: 0, numeroTurno: 1, ronda: 1, dobles: 0, dados: null,
    titulos: Object.fromEntries(propiedades.map(p => [p.id, { dueno: null, hipotecada: false, nivel: 0 }])),
    mazos: ordenMazos,
    casasBanco: economia.casasBanco, hotelesBanco: economia.hotelesBanco, banco: 0, pozo: 0,
    fases: [{ tipo: 'sorteo', grupos: [jugadores.map(j => j.id)], ronda: [], ultima: {}, rondas: [] }], siguienteTrato: 1, tiempoAgotado: false, eliminados: [],
  }
  return { estado: e, eventos: [{ tipo: 'sorteo', jugadores: jugadores.map(j => j.id) }] }
}

function barajar<T>(xs: T[], azar: Azar): T[] {
  const r = [...xs]
  for (let i = r.length - 1; i > 0; i--) {
    const k = Math.floor(azar() * (i + 1));
    [r[i], r[k]] = [r[k]!, r[i]!]
  }
  return r
}
/** Hace el sorteo de una vez, sin esperar a nadie: para prácticas, demostraciones y pruebas. */
export function sortearTurnos(estado: Estado, azar: Azar): { estado: Estado; eventos: Evento[] } {
  const eventos: Evento[] = []
  while (cima(estado).tipo === 'sorteo') {
    const r = aplicar(estado, deTurno(estado).id, { tipo: 'tirar' }, azar)
    if (!r.ok) throw new Error(r.error)
    estado = r.estado
    eventos.push(...r.eventos)
  }
  return { estado, eventos }
}

export function vistaPublica(e: Estado): Vista {
  const { mazos: _, ...vista } = e
  return vista
}
