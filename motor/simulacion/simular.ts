import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import {
  accionPorDefecto, aplicar, type Azar, comprobarInvariantes, cima, crearPartida, sortearTurnos, esperandoA, type Estado,
  nombresGrupos, type NombreGrupo, prediosDe, titulo, vistaPublica,
} from '../src/index.ts'
import { decidir } from '../src/rival.ts'

/** Partidas de 2, 4, 6 y 8 jugadores con jugadores automáticos. Se corre con `pnpm simular`. */
const JUGADORES = [2, 4, 6, 8]
const TOPE_TURNOS = 1500
const FICHAS = ['alpaca', 'caballo', 'sombrero', 'torito', 'mototaxi', 'totora', 'cajon', 'gallito']
const PROCESOS = 3

export interface Resultado {
  n: number
  termina: boolean
  turnos: number
  /** Posición en el orden de turno de quien ganó (0 empieza). */
  ganador: number | null
  /** Para cada grupo que alguien llegó a completar: la posición de quien lo completó primero. */
  primeros: [NombreGrupo, number][]
}

/** Azar repetible (mulberry32). Cada partida tiene su semilla. */
function semilla(n: number): Azar {
  let a = n >>> 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Una partida completa con jugadores automáticos. Las cuentas se revisan después de cada jugada. */
export function jugarSimulada(n: number, seed: number): Resultado {
  const ids = Array.from({ length: n }, (_, i) => `j${i}`)
  const azar = semilla(seed * 131 + n)
  let e: Estado = sortearTurnos(crearPartida({
    partida: `s${n}-${seed}`,
    jugadores: ids.map((id, i) => ({ id, nombre: id, ficha: FICHAS[i]! })),
  }, azar).estado, azar).estado

  // Al terminar queda una sola persona con todo, así que se mira quién completó cada grupo primero.
  const primeros = new Map<NombreGrupo, number>()
  const registrar = (): void => {
    for (const g of nombresGrupos) {
      if (primeros.has(g)) continue
      const dueno = titulo(e, prediosDe(g)[0]!.id).dueno
      if (dueno !== null && prediosDe(g).every(p => titulo(e, p.id).dueno === dueno)) {
        primeros.set(g, e.jugadores.findIndex(j => j.id === dueno))
      }
    }
  }

  let pasos = 0
  while (cima(e).tipo !== 'fin' && e.numeroTurno <= TOPE_TURNOS) {
    if (++pasos > 400_000) throw new Error(`Partida ${n}-${seed} sin avanzar`)
    const v = vistaPublica(e)
    let hecha = false
    for (const id of esperandoA(v)) {
      const a = decidir(v, id) ?? accionPorDefecto(v, id)
      if (!a) continue
      const r = aplicar(e, id, a, azar)
      if (!r.ok) continue
      e = r.estado
      hecha = true
      break
    }
    if (!hecha) throw new Error(`Partida ${n}-${seed} atascada en ${cima(e).tipo}, turno ${e.numeroTurno}`)
    comprobarInvariantes(e)
    registrar()
  }

  const fase = cima(e)
  const lista = [...primeros.entries()]
  if (fase.tipo !== 'fin') return { n, termina: false, turnos: e.numeroTurno, ganador: null, primeros: lista }
  const ganador = fase.ganadores[0]
  const posicion = ganador === undefined ? null : e.jugadores.findIndex(j => j.id === ganador)
  return { n, termina: true, turnos: e.numeroTurno, ganador: posicion, primeros: lista }
}

const percentil = (xs: number[], p: number): number => {
  const orden = [...xs].sort((a, b) => a - b)
  return orden[Math.min(orden.length - 1, Math.floor((orden.length - 1) * p))] ?? 0
}

function resumir(resultados: Resultado[]): string {
  const lineas: string[] = []
  for (const n of JUGADORES) {
    const rs = resultados.filter(r => r.n === n)
    if (rs.length === 0) continue
    const fin = rs.filter(r => r.termina)
    const duracion = fin.map(r => r.turnos)
    const gana = (i: number): number => fin.filter(r => r.ganador === i).length / Math.max(1, fin.length)
    // Para cada grupo: de las partidas en que alguien lo completó, en cuántas ganó quien lo completó primero.
    const grupos = nombresGrupos.map(g => {
      const con = fin.filter(r => r.primeros.some(([x]) => x === g))
      const ganoConPrimero = con.filter(r => r.primeros.some(([x, quien]) => x === g && quien === r.ganador)).length
      return { g, p: con.length === 0 ? 0 : ganoConPrimero / con.length }
    }).sort((a, b) => b.p - a.p)
    lineas.push(
      `${n} jugadores (${rs.length} partidas):`,
      `  duración en turnos: mediana ${percentil(duracion, 0.5)}, p10 ${percentil(duracion, 0.1)}, p90 ${percentil(duracion, 0.9)}`,
      `  no termina en ${TOPE_TURNOS} turnos: ${(((rs.length - fin.length) / rs.length) * 100).toFixed(1)}%`,
      `  gana el primero ${(gana(0) * 100).toFixed(1)}%, el último ${(gana(n - 1) * 100).toFixed(1)}% (azar ${(100 / n).toFixed(1)}%)`,
      `  gana quien completó primero el grupo: ${grupos.map(x => `${x.g} ${(x.p * 100).toFixed(0)}%`).join(', ')}`,
    )
  }
  return lineas.join('\n')
}

/** Un proceso hijo: corre su parte de las partidas y devuelve los resultados en JSON. */
function trabajo(tareas: [number, number][]): void {
  process.stdout.write(JSON.stringify(tareas.map(([n, seed]) => jugarSimulada(n, seed))))
}

function principal(): void {
  const partidas = Number(process.env.PARTIDAS ?? 100)
  const tareas: [number, number][] = []
  for (const n of JUGADORES) for (let s = 1; s <= partidas; s++) tareas.push([n, s])
  const grupos: [number, number][][] = Array.from({ length: PROCESOS }, () => [])
  tareas.forEach((t, i) => grupos[i % PROCESOS]!.push(t))

  const inicio = Date.now()
  const archivo = fileURLToPath(import.meta.url)
  Promise.all(grupos.map(g => new Promise<Resultado[]>((ok, mal) => {
    const hijo = spawn(process.execPath, [archivo, '--trabajo', JSON.stringify(g)], { stdio: ['ignore', 'pipe', 'inherit'] })
    let texto = ''
    hijo.stdout.on('data', d => { texto += String(d) })
    hijo.on('exit', code => (code === 0 ? ok(JSON.parse(texto) as Resultado[]) : mal(new Error(`Proceso ${code}`))))
  }))).then(partes => {
    console.log(resumir(partes.flat()))
    console.log(`\n${tareas.length} partidas en ${((Date.now() - inicio) / 1000).toFixed(1)} s con ${PROCESOS} procesos.`)
  }, (x: unknown) => {
    console.error(x)
    process.exitCode = 1
  })
}

const idx = process.argv.indexOf('--trabajo')
if (idx >= 0) trabajo(JSON.parse(process.argv[idx + 1] ?? '[]') as [number, number][])
else principal()
