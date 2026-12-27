import { computed, signal } from '@preact/signals'
import { acabarPartida, avisarTiempo, crearPartida, sortearTurnos, economia, propiedad, type Estado, type Evento, type FaseFin, type Trato } from '@soles/motor'
import { ACABADOS, COLORES, FICHAS } from '../comun/catalogo.ts'
import type { Animador, Asiento, InfoSala } from '../comun/contrato.ts'
import type { MesaTableroRecuperable } from './anfitrion.ts'

/**
 * Tablero sin red, solo en desarrollo: `/tablero?demo=<escena>&n=<jugadores>`.
 * Escenas: sala, turno, compra, pobre, subasta, trato, tratolleno, varios, sorteo, aparte, suceso, deuda, colocar, ultima, fin (`window.mesa.terminar(motivo, empate)` lo anima desde el principio). `window.mesa.jugada(eventos, cambiar)` anima lo que haga falta.
 */
const NOMBRES = ['Gus', 'Rosa María', 'Luis', 'Marisol', 'Beto', 'Maximiliana P.', 'Julio', 'Yola']

export function crearMesaDemo(params: URLSearchParams): MesaTableroRecuperable {
  const escena = params.get('demo') || 'turno', n = Math.min(8, Math.max(0, Number(params.get('n') ?? 4)))
  const asientos: Asiento[] = NOMBRES.slice(0, n).map((nombre, i) => ({
    id: `a${i + 1}`, nombre, ficha: FICHAS[i]!.id, color: COLORES[(i + 1) % 8]!.id, acabado: ACABADOS[i % 3]!.id, conectado: i !== 3,
  }))
  let semilla = 7
  const azar = () => { semilla = (semilla * 16807) % 2147483647; return semilla / 2147483647 }
  const mesaDe = (): Estado => {
    const nueva = crearPartida({ partida: 'demo', jugadores: asientos.map(a => ({ id: a.id, nombre: a.nombre, ficha: a.ficha })) }, azar).estado
    if (escena === 'sorteo') return nueva
    const e = sortearTurnos(nueva, azar).estado
    const id = (k: number) => e.jugadores[k % n]!.id
    const lote: [number, number, number][] = [[1, 0, 2], [3, 0, 2], [5, 1, 0], [6, 1, 0], [8, 1, 0], [12, 2, 0], [14, 2, 0], [19, 0, 5], [21, 0, 4], [22, 0, 4], [24, 3, 0], [31, 1, 0]]
    for (const [casilla, k, nivel] of lote) if (e.titulos[casilla]) Object.assign(e.titulos[casilla]!, { dueno: id(k), nivel, costo: k === 2 ? null : propiedad(casilla).precio + (casilla % 3) * 15 })
    if (escena.startsWith('trato')) for (const t of Object.values(e.titulos)) t.nivel = 0
    e.jugadores.forEach((j, k) => { j.casilla = [4, 12, 21, 30, 7, 16, 25, 33][k]!; j.efectivo = [1240, 865, 12500, 95, 640, 1710, 330, 2050][k]! })
    e.turno = 0
    e.dados = [4, 3]
    const yo = e.jugadores[0]!, otro = e.jugadores[1]!
    const fase = {
      compra: { tipo: 'decidirCompra', casilla: 10 }, pobre: { tipo: 'decidirCompra', casilla: 35 },
      subasta: { tipo: 'subasta', objeto: { clase: 'propiedad', casilla: 10 }, enPie: e.jugadores.map(j => j.id), lider: otro.id, puja: 145 },
      trato: { tipo: 'trato', id: 1, de: yo.id, para: otro.id, doy: { dinero: 120, casillas: [1], salvoconductos: 0 }, recibo: { dinero: 0, casillas: [6, 8], salvoconductos: 1 } },
      tratolleno: { tipo: 'trato', id: 1, de: yo.id, para: otro.id, doy: { dinero: 1120, casillas: [1, 3, 19, 21, 22], salvoconductos: 0 }, recibo: { dinero: 0, casillas: [5, 6, 8, 31], salvoconductos: 2 } },
      deuda: { tipo: 'deuda', deudor: yo.id, partes: [{ a: otro.id, monto: 340 }], motivo: 'alquiler' },
      colocar: { tipo: 'colocar', jugador: yo.id, clase: 'casa' },
    }[escena]
    if (escena === 'compra') yo.casilla = 10
    if (escena === 'pobre') { yo.casilla = 35; yo.efectivo = 95 }
    if (escena.startsWith('ultima')) { e.tiempoAgotado = true; e.turno = Math.max(0, n - 2) }
    e.fases = fase ? [{ tipo: 'administrar' }, fase as Estado['fases'][number]] : [{ tipo: 'tirar' }]
    if (escena === 'aparte') e.fases.push({ tipo: 'trato', id: 1, de: otro.id, para: id(2), doy: { dinero: 120, casillas: [6], salvoconductos: 0 }, recibo: { dinero: 0, casillas: [12], salvoconductos: 0 } })
    if (escena.startsWith('varios')) { // varios (dos), varios3, varios4: hacen falta 8 jugadores
      e.fases = [{ tipo: 'administrar' }, ...[[0, 1, 120, [], [6, 8]], [2, 3, 0, [1, 3], [12]], [4, 5, 300, [], [21]], [6, 7, 0, [14], [5]]].slice(0, Number(escena.at(-1)) || 2)
        .map(([de, para, dinero, doy, recibo], i) => ({ tipo: 'trato' as const, id: i + 1, de: id(de as number), para: id(para as number), doy: { dinero: dinero as number, casillas: doy as number[], salvoconductos: 0 }, recibo: { dinero: 0, casillas: recibo as number[], salvoconductos: 0 } }))]
    }
    if (escena === 'fin') { const r = acabarPartida(e); if (r.ok) return r.estado }
    return e
  }
  const enSala = escena === 'sala', estado = signal<Estado | null>(enSala ? null : mesaDe()), animando = signal(false), mostrado = signal(estado.value)
  const info = signal<InfoSala>({
    sala: 'KTRM', partida: enSala ? null : 'demo', etapa: enSala ? 'sala' : escena === 'fin' ? 'fin' : 'jugando', asientos, pausada: false,
    config: { inicial: economia.inicial, vuelta: economia.vuelta, subastas: true, pozoMirador: false, limiteMinutos: null, segundosPorDecision: null } as InfoSala['config'],
  })
  // Tres ofertas de una misma negociación, para «¡Alto! Ocurrió algo mientras jugaban»
  const lote = (dinero: number, casillas: number[] = []) => ({ dinero, casillas, salvoconductos: 0 })
  const oferta = (id: number, de: number, para: number, doy: Trato['doy'], recibo: Trato['doy']): Trato => ({ id, de: `a${de}`, para: `a${para}`, doy, recibo })
  const porContar = signal<Trato[]>(escena !== 'suceso' ? [] : [{ ...oferta(3, 2, 3, lote(150, [6]), lote(0, [12])), previas: [oferta(1, 2, 3, lote(120), lote(0, [12])), oferta(2, 3, 2, lote(0, [12]), lote(150, [6]))] }])
  let animador: Animador | null = null
  const nada = () => undefined
  const mesa = {
    conexion: signal('lista' as const), info, estado, enlaces: signal(['http://192.168.1.5:8080/jugar?s=KTRM']), pines: signal(Object.fromEntries(asientos.map((a, i) => [a.id, String(1357 + i * 911)]))),
    ausentes: signal([]), limites: signal({ decision: escena.startsWith('trato') ? Date.now() + 60_000 : null, partida: null }), animando, mostrado, turno: computed(() => mostrado.value?.jugadores[mostrado.value.turno]?.id ?? null), porContar, contado: (id: number) => { porContar.value = porContar.value.filter(t => t.id !== id) }, guardada: signal(null),
    get escena() { return animador }, usarAnimador(a: Animador) { animador = a }, configurar: (c: object) => { info.value = { ...info.value, config: { ...info.value.config, ...c } } },
    sacarDeSala: nada, empezar: () => null, pausar: nada, jugarPor: nada, retirar: nada, liberar: nada, acabar: nada, otraPartida: nada, cerrar: nada, retomarGuardada: nada, descartarGuardada: nada,
    /** Anima el aviso de última ronda. */
    async ultimaRonda() { const r = avisarTiempo({ ...estado.value!, tiempoAgotado: false }); if (r.ok) await mesa.jugada(r.eventos, e => Object.assign(e, r.estado)) },
    /** Anima el final completo. En «bancarrota» quiebran todos menos quien va primero. */
    async terminar(motivo: FaseFin['motivo'] = 'tiempo', empate = false) {
      const e = structuredClone(estado.value!)
      e.fases = [{ tipo: 'administrar' }]
      const r = acabarPartida(e)
      const f = r.ok && r.estado.fases[0]
      if (!f || f.tipo !== 'fin') return
      const caen = motivo === 'bancarrota' ? f.clasificacion.slice(1) : []
      const fin: FaseFin = { ...f, motivo, ganadores: f.clasificacion.slice(0, empate ? 2 : 1) }
      await mesa.jugada([...caen.slice(0, 1).map(jugador => ({ tipo: 'eliminado' as const, jugador, acreedor: fin.ganadores[0]! })), fin], x => { x.fases = [fin]; x.eliminados = [...caen].reverse(); for (const j of x.jugadores) if (caen.includes(j.id)) { j.activo = false; j.efectivo = 0 } })
    },
    /** Anima `eventos` y deja la mesa como la ponga `cambiar`. */
    async jugada(eventos: Evento[], cambiar: (e: Estado) => void = nada, gesto?: { jugador: string; fuerza: number; angulo: number }) {
      const e = structuredClone(estado.value!)
      cambiar(e)
      e.version++
      if (gesto) animador?.gesto?.(gesto.jugador, gesto)
      estado.value = e
      animando.value = true
      await animador?.animar(eventos, e, asientos)
      mostrado.value = e
      animando.value = false
    },
  }
  ;(window as unknown as { mesa: unknown }).mesa = mesa
  return mesa as unknown as MesaTableroRecuperable
}
