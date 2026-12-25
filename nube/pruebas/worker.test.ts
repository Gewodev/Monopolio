import { mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { afterAll, afterEach, beforeAll, expect, test } from 'vitest'
import { unstable_dev } from 'wrangler'
import { WebSocket } from 'ws'

/** Levanta el worker de verdad en local (workerd), sin cuenta de Cloudflare. */
let worker: Awaited<ReturnType<typeof unstable_dev>>
let abiertos: WebSocket[] = []
const ruta = (r: string) => fileURLToPath(new URL(r, import.meta.url))
beforeAll(async () => {
  process.env.WRANGLER_SEND_METRICS = 'false'
  mkdirSync(ruta('../../web/dist'), { recursive: true })   // wrangler exige la carpeta aunque la web no esté compilada
  worker = await unstable_dev(ruta('../worker.ts'), {
    config: ruta('../wrangler.jsonc'), ip: '127.0.0.1', port: 0, local: true, persist: false, logLevel: 'error',
    experimental: { disableExperimentalWarning: true },
  })
}, 30_000)
afterEach(() => { abiertos.forEach(w => w.terminate()); abiertos = [] })
afterAll(async () => { await worker.stop() })

type Msj = Record<string, unknown>
async function conectar(origin?: string) {
  const ws = new WebSocket(`ws://${worker.address}:${worker.port}/ws`, origin ? { origin } : {})
  abiertos.push(ws)
  const cola: Msj[] = []
  const esperan: ((m: Msj) => void)[] = []
  ws.on('message', d => { const m = JSON.parse(String(d)) as Msj; const f = esperan.shift(); if (f) f(m); else cola.push(m) })
  const cierre = new Promise<number>(ok => ws.once('close', codigo => ok(codigo)))
  await new Promise<void>((ok, mal) => { ws.once('open', () => ok()); ws.once('error', mal) })
  return {
    ws, cierre,
    enviar: (m: unknown) => ws.send(typeof m === 'string' ? m : JSON.stringify(m)),
    recibir: (ms = 1500) => new Promise<Msj>((ok, mal) => {
      const m = cola.shift()
      if (m) return ok(m)
      const f = (x: Msj) => { clearTimeout(t); ok(x) }
      const t = setTimeout(() => { esperan.splice(esperan.indexOf(f), 1); mal(new Error('No llegó nada')) }, ms)
      esperan.push(f)
    }),
  }
}
async function mesa() {
  const tablero = await conectar()
  tablero.enviar({ t: 'abrir' })
  const abierta = await tablero.recibir()
  return { tablero, sala: String(abierta.sala), clave: String(abierta.clave), abierta }
}
async function sentar(tablero: Awaited<ReturnType<typeof conectar>>, sala: string) {
  const cel = await conectar()
  cel.enviar({ t: 'entrar', sala })
  const id = String((await tablero.recibir()).llega)
  expect(await cel.recibir()).toEqual({ t: 'conectado' })
  return { cel, id }
}

test('abre sala, entra un celular y hablan en ambos sentidos', async () => {
  const { tablero, sala, abierta } = await mesa()
  expect(abierta).toMatchObject({ t: 'abierta', sala: expect.stringMatching(/^[A-Z0-9]{4}$/), clave: expect.stringMatching(/^.{20,64}$/), ips: [] })
  const { cel, id } = await sentar(tablero, sala.toLowerCase())
  cel.enviar({ t: 'hola' })
  expect(await tablero.recibir()).toEqual({ de: id, m: { t: 'hola' } })
  tablero.enviar({ a: id, m: { t: 'sala' } })
  expect(await cel.recibir()).toEqual({ t: 'sala' })
})

test("difunde con a:'*' solo dentro de su sala", async () => {
  const m1 = await mesa(), m2 = await mesa()
  const a = await sentar(m1.tablero, m1.sala), b = await sentar(m1.tablero, m1.sala), c = await sentar(m2.tablero, m2.sala)
  expect(a.id).not.toBe(b.id)
  m1.tablero.enviar({ a: '*', m: { t: 'todos' } })
  expect(await a.cel.recibir()).toEqual({ t: 'todos' })
  expect(await b.cel.recibir()).toEqual({ t: 'todos' })
  await expect(c.cel.recibir(500)).rejects.toThrow('No llegó nada')
})

test('un celular no puede hacerse pasar por el tablero ni por otro', async () => {
  const { tablero, sala } = await mesa()
  const a = await sentar(tablero, sala), b = await sentar(tablero, sala)
  a.cel.enviar({ a: '*', m: { t: 'falso' } })
  expect(await tablero.recibir()).toEqual({ de: a.id, m: { a: '*', m: { t: 'falso' } } })
  a.cel.enviar({ t: 'abrir', sala, de: b.id })
  expect(await tablero.recibir()).toMatchObject({ de: a.id })
  await expect(b.cel.recibir(500)).rejects.toThrow('No llegó nada')
})

test('sala inexistente y clave incorrecta; a los cinco fallos se corta', async () => {
  const { sala } = await mesa()
  const perdido = await conectar()
  perdido.enviar({ t: 'entrar', sala: 'ZZZZ' })
  expect(await perdido.recibir()).toEqual({ t: 'salaNoExiste' })
  const intruso = await conectar()
  for (let i = 0; i < 5; i++) {
    intruso.enviar({ t: 'abrir', sala, clave: 'x'.repeat(24) })
    expect(await intruso.recibir()).toEqual({ t: 'claveIncorrecta' })
  }
  expect(await intruso.cierre).toBe(1008)
})

test('avisa seva y sinTablero, y el tablero reabre con su clave', async () => {
  const { tablero, sala, clave } = await mesa()
  const a = await sentar(tablero, sala), b = await sentar(tablero, sala)
  b.cel.ws.close()
  expect(await tablero.recibir()).toEqual({ seva: b.id })
  tablero.ws.close()
  expect(await a.cel.recibir()).toEqual({ t: 'sinTablero' })
  const vuelve = await conectar()
  vuelve.enviar({ t: 'abrir', sala, clave })
  expect(await vuelve.recibir()).toMatchObject({ t: 'abierta', sala, clave })
  expect(await vuelve.recibir()).toEqual({ llega: a.id })
  expect(await a.cel.recibir()).toEqual({ t: 'conectado' })
  const otro = await conectar()
  otro.enviar({ t: 'abrir', sala, clave })
  expect(await vuelve.recibir()).toEqual({ t: 'reemplazado' })
})

test('corta los mensajes demasiado grandes', async () => {
  const { tablero, sala } = await mesa()
  const a = await sentar(tablero, sala)
  a.cel.enviar('x'.repeat(256 * 1024 + 1))
  expect(await a.cel.cierre).toBe(1009)
  expect(await tablero.recibir()).toEqual({ seva: a.id })
})

test('contesta los pulsos y corta a un celular con mensajes de más de 16 KB', async () => {
  const { tablero, sala } = await mesa()
  const a = await sentar(tablero, sala)
  a.cel.enviar({ t: 'pulso' })
  expect(await a.cel.recibir()).toEqual({ t: 'pulso' })
  tablero.enviar({ t: 'pulso' })
  expect(await tablero.recibir()).toEqual({ t: 'pulso' })
  a.cel.enviar({ t: 'jugada', relleno: 'x'.repeat(17 * 1024) })
  expect(await a.cel.cierre).toBe(1009)
})

test('rechaza un origen ajeno y acepta el propio', async () => {
  await expect(conectar('http://malo.example')).rejects.toThrow('403')
  await expect(conectar('null')).rejects.toThrow('403')
  await expect(conectar(`http://${worker.address}:${worker.port}`)).resolves.toBeDefined()
})

test('limita las conexiones por IP y las libera al cerrar', async () => {
  const muchas = await Promise.all(Array.from({ length: 100 }, () => conectar()))
  await expect(conectar()).rejects.toThrow('429')
  muchas[0]!.ws.close()
  await muchas[0]!.cierre
  await expect(conectar()).resolves.toBeDefined()
})
