import { batch, signal, type ReadonlySignal } from '@preact/signals'
import { casillas, type Evento, type NombreMazo, type Trato, type Vista } from '@soles/motor'
import type { MesaCelular } from '../comun/contrato.ts'
import { CARTA, COMPRA, DADOS, EMPATE, OBRA, ORDEN, PAGO, pasoDe, recorrido, SALTO, SE_VE, SORTEO, tandas, TRUEQUE } from './ritmo.ts'

/**
 * En línea cada celular es su propio tablero. El servidor manda el resultado y lo ocurrido de una vez; aquí se cuenta en orden:
 * primero los dados, luego la ficha casilla por casilla, después el dinero. Nada se adelanta y, si se junta mucho, se apura.
 */
type Dinero = Extract<Evento, { tipo: 'dinero' }>
export type Momento = { id: number } & (
  | { tipo: 'sorteo' }
  | { tipo: 'empate'; jugadores: string[] }
  | { tipo: 'orden'; ev: Extract<Evento, { tipo: 'orden' }> }
  | { tipo: 'dados'; jugador: string; dados: [number, number]; doble: boolean }
  | { tipo: 'carta'; jugador: string; mazo: NombreMazo; tarjeta: string }
  | { tipo: 'pago'; movidas: Dinero[]; casilla: number | null }
  | { tipo: 'compra'; jugador: string; casilla: number }
  | { tipo: 'trueque'; trato: Trato }
)
/** Lo que se ve ahora mismo sobre el tablero. */
export interface Vivo {
  casilla: Record<string, number>
  preso: Record<string, boolean>
  efectivo: Record<string, number>
  dueno: Record<number, string | null>
  nivel: Record<number, number>
  turno: string | null
  dados: [number, number] | null
  /** Casilla que la cámara mira de cerca mientras alguien avanza. */
  foco: number | null
}
export interface Cola {
  /** La partida hasta la última jugada que ya se contó. */
  readonly vista: ReadonlySignal<Vista | null>
  readonly vivo: ReadonlySignal<Vivo>
  readonly momento: ReadonlySignal<Momento | null>
  /** Se está contando algo: todavía no toca decidir. */
  readonly ocupada: ReadonlySignal<boolean>
  /** Se llama cuando empieza a contarse cada jugada, con lo que trae. */
  alContar(cb: (ev: Evento, vista: Vista) => void): () => void
  /** Deja de leer la carta o el aviso y sigue. */
  seguir(): void
  cerrar(): void
}

const COMISARIA = casillas.find(c => c.tipo === 'comisaria')!.id

export function vivoDe(v: Vista): Vivo {
  const por = <T>(f: (j: Vista['jugadores'][number]) => T) => Object.fromEntries(v.jugadores.map(j => [j.id, f(j)]))
  const titulos = Object.entries(v.titulos)
  return {
    casilla: por(j => j.casilla), preso: por(j => j.comisaria !== null), efectivo: por(j => j.efectivo),
    dueno: Object.fromEntries(titulos.map(([c, t]) => [c, t.dueno])), nivel: Object.fromEntries(titulos.map(([c, t]) => [c, t.nivel])),
    turno: v.jugadores[v.turno]?.id ?? null, dados: v.dados, foco: null,
  }
}
const NADA: Vivo = { casilla: {}, preso: {}, efectivo: {}, dueno: {}, nivel: {}, turno: null, dados: null, foco: null }

export function crearCola(mesa: Pick<MesaCelular, 'alPasar' | 'vista'>): Cola {
  const vista = signal<Vista | null>(mesa.vista.value)
  const vivo = signal<Vivo>(vista.value ? vivoDe(vista.value) : NADA)
  const momento = signal<Momento | null>(null), ocupada = signal(false)
  const oyentes = new Set<(ev: Evento, vista: Vista) => void>()
  const fila: { eventos: Evento[]; vista: Vista }[] = []
  let cerrada = false, serie = 0, soltar: (() => void) | null = null, corriendo = false

  /** Con otra jugada esperando, todo va más rápido. */
  const espera = (ms: number): Promise<void> => new Promise(r => {
    if (cerrada || document.hidden) return r()
    const id = setTimeout(listo, ms * (fila.length > 1 ? 0.35 : fila.length ? 0.65 : 1))
    function listo(): void { clearTimeout(id); soltar = null; r() }
    soltar = listo
  })
  const cambiar = (c: Partial<Vivo>) => { vivo.value = { ...vivo.value, ...c } }
  const mover = (quien: string, a: number) => cambiar({ casilla: { ...vivo.value.casilla, [quien]: a } })

  async function contar(tanda: Evento[], v: Vista): Promise<void> {
    const ev = tanda[0]!, id = ++serie
    for (const e of tanda) for (const cb of oyentes) cb(e, v)
    switch (ev.tipo) {
      case 'sorteo': momento.value = { id, tipo: 'sorteo' }; return espera(SORTEO)
      case 'empate': momento.value = { id, tipo: 'empate', jugadores: ev.jugadores }; return espera(EMPATE)
      case 'orden': momento.value = { id, tipo: 'orden', ev }; return espera(ORDEN)
      case 'turno': cambiar({ turno: ev.jugador, dados: null }); return
      case 'dados': batch(() => { cambiar({ dados: ev.dados, turno: vivo.value.turno ?? ev.jugador }); momento.value = { id, tipo: 'dados', jugador: ev.jugador, dados: ev.dados, doble: ev.doble } }); return espera(DADOS)
      case 'mover':
        for (const casilla of recorrido(ev)) { if (cerrada || document.hidden) break; mover(ev.jugador, casilla); cambiar({ foco: casilla }); await espera(pasoDe(ev.pasos)) }
        mover(ev.jugador, ev.hasta)
        await espera(220)
        return cambiar({ foco: null })
      case 'entraComisaria': batch(() => { mover(ev.jugador, COMISARIA); cambiar({ preso: { ...vivo.value.preso, [ev.jugador]: true } }) }); return espera(SALTO)
      case 'saleComisaria': cambiar({ preso: { ...vivo.value.preso, [ev.jugador]: false } }); return
      case 'tarjeta': momento.value = { id, tipo: 'carta', jugador: ev.jugador, mazo: ev.mazo, tarjeta: ev.tarjeta }; return espera(CARTA)
      case 'dinero': {
        const efectivo = { ...vivo.value.efectivo }, movidas = tanda as Dinero[]
        for (const m of movidas) { if (m.de in efectivo) efectivo[m.de]! -= m.monto; if (m.a in efectivo) efectivo[m.a]! += m.monto }
        const paga = movidas.length === 1 ? ev.de : vivo.value.turno
        batch(() => { cambiar({ efectivo }); if (SE_VE.has(ev.motivo)) momento.value = { id, tipo: 'pago', movidas, casilla: paga ? vivo.value.casilla[paga] ?? null : null } })
        return SE_VE.has(ev.motivo) ? espera(PAGO) : undefined
      }
      case 'propiedad': {
        cambiar({ dueno: { ...vivo.value.dueno, [ev.casilla]: ev.a } })
        if (!ev.a || ev.de !== null) return
        momento.value = { id, tipo: 'compra', jugador: ev.a, casilla: ev.casilla }
        return espera(COMPRA)
      }
      case 'construccion': cambiar({ nivel: { ...vivo.value.nivel, [ev.casilla]: ev.nivel } }); return espera(OBRA)
      case 'tratoCerrado': if (ev.como !== 'aceptado') return; momento.value = { id, tipo: 'trueque', trato: ev.trato }; return espera(TRUEQUE)
    }
  }

  async function correr(): Promise<void> {
    if (corriendo) return
    corriendo = true
    for (let paso = fila.shift(); paso && !cerrada; paso = fila.shift()) {
      const { eventos, vista: v } = paso
      if (!vista.value) batch(() => { vista.value = v; vivo.value = vivoDe(v) })
      // Lo que quedó muy atrás, o pasó con el celular guardado, ya no se cuenta: se muestra cómo quedó.
      if (fila.length < 3 && !document.hidden) for (const t of tandas(eventos)) { await contar(t, v); if (cerrada) return }
      else for (const e of eventos) for (const cb of oyentes) cb(e, v)
      if (!mesa.vista.value) break // volvieron a la sala mientras se contaba
      batch(() => { vista.value = v; vivo.value = { ...vivoDe(v), dados: v.dados ?? vivo.value.dados }; momento.value = null; ocupada.value = fila.length > 0 })
    }
    corriendo = false
  }
  const dejar = mesa.alPasar((eventos, v) => {
    fila.push({ eventos, vista: v })
    ocupada.value = true
    void correr()
  })
  const alCambiar = mesa.vista.subscribe(v => { if (!v) { fila.length = 0; soltar?.(); batch(() => { vista.value = null; vivo.value = NADA; momento.value = null; ocupada.value = false }) } })
  // Al volver a mirar el celular no hay que ver pasar lo que ya pasó.
  const alVer = () => { if (document.hidden) soltar?.() }
  document.addEventListener('visibilitychange', alVer)
  return {
    vista, vivo, momento, ocupada,
    alContar(cb) { oyentes.add(cb); return () => { oyentes.delete(cb) } },
    seguir() { soltar?.() },
    cerrar() { cerrada = true; dejar(); alCambiar(); soltar?.(); document.removeEventListener('visibilitychange', alVer) },
  }
}
