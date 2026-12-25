import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { comprobarInvariantes, type Estado } from '@soles/motor'
import { decidir } from '../../../motor/simulacion/bot.ts'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { crearRelevo, type Relevo } from '../../../relevo/src/relevo.ts'
import { crearMesaCelular, type Socket } from '../../src/comun/red.ts'
import type { MesaCelular, Perfil } from '../../src/comun/contrato.ts'
import { type Abridor, crearMesaTablero, type MesaTableroRecuperable } from '../../src/tablero/anfitrion.ts'
import { almacenFalso, semilla } from '../apoyo.ts'

const PERFILES: Perfil[] = [
  { nombre: 'Ana', ficha: 'alpaca', color: 'carmin', acabado: 'oro' },
  { nombre: 'Beto', ficha: 'caballo', color: 'anil', acabado: 'plata' },
  { nombre: 'Carla', ficha: 'sombrero', color: 'maiz', acabado: 'pintado' },
  { nombre: 'Dani', ficha: 'torito', color: 'hoja', acabado: 'pintado' },
  { nombre: 'Elena', ficha: 'mototaxi', color: 'cantuta', acabado: 'oro' },
  { nombre: 'Fito', ficha: 'totora', color: 'turquesa', acabado: 'plata' },
  { nombre: 'Gaby', ficha: 'cajon', color: 'naranja', acabado: 'pintado' },
  { nombre: 'Hugo', ficha: 'gallito', color: 'morado', acabado: 'oro' },
]

const dormir = (ms: number): Promise<void> => new Promise(r => setTimeout(r, ms))

/** Conexión real con el relevo. Guarda los sockets para poder cortarlos a propósito. */
function abridorReal(todos: Socket[]): Abridor {
  return (url, eventos) => {
    const ws = new WebSocket(url)
    ws.onopen = () => eventos.abierto()
    ws.onmessage = e => eventos.mensaje(String(e.data))
    ws.onclose = () => eventos.cerrado()
    ws.onerror = () => ws.close()
    const socket: Socket = {
      enviar: t => { if (ws.readyState === WebSocket.OPEN) ws.send(t) },
      cerrar: () => ws.close(),
    }
    todos.push(socket)
    return socket
  }
}

interface Bot { mesa: MesaCelular; activo: boolean; jugadas: number }

interface Escenario {
  jugadores: number
  /** Cortes, dobles toques y recargas durante la partida. */
  caos: boolean
  /**
   * Desde este turno el anfitrión va retirando gente hasta que quede uno. Una partida entre bots puede
   * alargarse sin que nada esté mal: así la prueba siempre termina y solo falla si algo se traba.
   */
  turnosLibres: number
  tiempoLimite: number
}

async function jugarPartida(relevo: Relevo, esc: Escenario) {
  const url = `ws://127.0.0.1:${relevo.puerto}/ws`
  const sockets: Socket[] = []
  const abrir = abridorReal(sockets)
  const almacenTablero = almacenFalso()
  let mesa: MesaTableroRecuperable = crearMesaTablero({ abrir, almacen: almacenTablero, url, azar: semilla(esc.jugadores * 97) })
  await esperarHasta(() => mesa.conexion.value === 'lista')
  const sala = mesa.info.value.sala
  expect(sala).toMatch(/^[A-Z0-9]{4}$/)

  const bots: Bot[] = []
  for (let i = 0; i < esc.jugadores; i++) {
    // Algunos celulares reenvían rápido: así se prueban los duplicados.
    const rapido = esc.caos && i % 3 === 1
    const socketPropio: Socket[] = []
    const mesaCelular = crearMesaCelular(sala, {
      abrir: abridorReal(socketPropio),
      almacen: almacenFalso(),
      url,
      tiempoRespuesta: rapido ? 30 : 2000,
      reenvios: rapido ? 5 : 3,
    })
    bots.push({ mesa: mesaCelular, activo: true, jugadas: 0 })
    sockets.push(...socketPropio)
  }

  const resultados = await Promise.all(bots.map((b, i) => b.mesa.entrar(PERFILES[i]!)))
  expect(resultados.every(r => r.ok)).toBe(true)
  expect(mesa.empezar()).toBeNull()
  expect(mesa.info.value.etapa).toBe('jugando')

  // Quién juega: cada bot mira su vista y actúa cuando le toca y no hay una jugada en vuelo.
  let fin = false
  const bucle = bots.map(async b => {
    while (!fin && b.activo) {
      const vista = b.mesa.vista.value
      const yo = b.mesa.yo.value
      if (vista && yo && b.mesa.opciones.value.length && !b.mesa.enviando.value && !b.mesa.animando.value) {
        const a = decidir(vista, yo)
        if (a) {
          await b.mesa.jugar(a)
          b.jugadas++
          if (esc.caos && Math.random() < 0.1) void b.mesa.jugar(a) // doble toque
        }
      }
      await dormir(8)
    }
  })

  const diagnostico = (): string => {
    const e = mesa.estado.value
    const t = `tablero: etapa=${mesa.info.value.etapa} conexion=${mesa.conexion.value} version=${e?.version} fases=${e ? JSON.stringify(e.fases) : "-"} ausentes=${JSON.stringify(mesa.ausentes.value)} animando=${mesa.animando.value}`
    const celulares = bots.map((b, i) => `c${i + 1}[${b.mesa.conexion.value} yo=${b.mesa.yo.value ? "si" : "no"} enviando=${b.mesa.enviando.value} animando=${b.mesa.animando.value} ops=${b.mesa.opciones.value.map(o => o.tipo).join(",")} v=${b.mesa.vista.value?.version}]`)
    return `${t} | ${celulares.join(" ")}`
  }

  // Escenario de caos: cortes, retiro y recarga del tablero en momentos fijos.
  let cortes = 0
  let ultimoCorte = -1
  let recargado = false
  let retirado = false
  let ultimoCierre = 0
  const turnoDe = () => (mesa.estado.value as Estado | null)?.numeroTurno ?? 0
  const vigilar = async () => {
    const limite = Date.now() + esc.tiempoLimite
    while (mesa.info.value.etapa !== 'fin') {
      if (Date.now() > limite) throw new Error(`La partida no terminó: turno ${turnoDe()}, ${cortes} cortes. ${diagnostico()}`)
      const e = mesa.estado.value
      if (e) comprobarInvariantes(e)
      if (esc.caos) {
        if (turnoDe() % 9 === 0 && turnoDe() > 0 && turnoDe() !== ultimoCorte && cortes < turnoDe() / 3) {
          ultimoCorte = turnoDe()
          sockets[Math.floor(Math.random() * sockets.length)]?.cerrar()
          cortes++
        }
        if (!retirado && turnoDe() >= 30 && e) {
          retirado = true
          mesa.retirar(e.jugadores[e.jugadores.length - 1]!.id)
        }
        if (!recargado && turnoDe() >= 60) {
          recargado = true
          mesa.cerrar()
          mesa = crearMesaTablero({ abrir, almacen: almacenTablero, url, azar: semilla(5) })
          expect(mesa.guardada.value).not.toBeNull()
          mesa.retomarGuardada()
        }
      }
      const actual = mesa.estado.value
      if (actual && turnoDe() >= esc.turnosLibres && turnoDe() >= ultimoCierre + 4 && mesa.info.value.etapa === 'jugando') {
        ultimoCierre = turnoDe()
        mesa.retirar(actual.jugadores.findLast(j => j.activo)!.id)
      }
      await dormir(40)
    }
  }
  await vigilar()
  fin = true
  await Promise.all(bucle)

  const e = mesa.estado.value!
  comprobarInvariantes(e)
  const info = mesa.info.value
  const expulsados = bots.filter(b => b.mesa.conexion.value === 'fuera').length
  for (const b of bots) b.mesa.cerrar()
  mesa.cerrar()
  for (const s of sockets) s.cerrar()
  return { e, info, cortes, expulsados, jugadas: bots.reduce((n, b) => n + b.jugadas, 0), retirado, recargado }
}

async function esperarHasta(cond: () => boolean, ms = 5000): Promise<void> {
  const limite = Date.now() + ms
  while (!cond()) {
    if (Date.now() > limite) throw new Error('Tiempo agotado esperando al tablero')
    await dormir(10)
  }
}

describe('integración con el relevo real', () => {
  let relevo: Relevo
  beforeAll(async () => {
    relevo = await crearRelevo({ puerto: 0, web: mkdtempSync(join(tmpdir(), 'soles-web-')) })
  })
  afterAll(async () => {
    await relevo.cerrar()
  })

  it('juega una partida completa con 4 celulares', async () => {
    const r = await jugarPartida(relevo, { jugadores: 4, caos: false, turnosLibres: 200, tiempoLimite: 90_000 })
    expect(r.info.etapa).toBe('fin')
    expect(r.expulsados).toBe(0)
  }, 150_000)

  it('juega una partida con 8 celulares, cortes, dobles toques, retiro y recarga del tablero', async () => {
    const r = await jugarPartida(relevo, { jugadores: 8, caos: true, turnosLibres: 120, tiempoLimite: 120_000 })
    expect(r.info.etapa).toBe('fin')
    expect(r.recargado).toBe(true)
    expect(r.retirado).toBe(true)
    expect(r.cortes).toBeGreaterThan(0)
    expect(r.expulsados).toBe(0)
  }, 240_000)
})
