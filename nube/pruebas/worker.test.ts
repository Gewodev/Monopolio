import { mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { afterAll, afterEach, beforeAll, expect, test } from 'vitest'
import { unstable_dev } from 'wrangler'
import { WebSocket } from 'ws'
import { origenDe } from '../origen.ts'

/** Levanta el worker de verdad en local (workerd), sin cuenta de Cloudflare. */
let worker: Awaited<ReturnType<typeof unstable_dev>>
let abiertos: WebSocket[] = []
const ruta = (r: string) => fileURLToPath(new URL(r, import.meta.url))
beforeAll(async () => {
  process.env.WRANGLER_SEND_METRICS = 'false'
  mkdirSync(ruta('../../web/dist'), { recursive: true })   // wrangler exige la carpeta aunque la web no esté compilada
  worker = await unstable_dev(ruta('../worker.ts'), {
    config: ruta('../wrangler.jsonc'), ip: '127.0.0.1', port: 0, local: true, persist: false, vars: { MUDO_MS: '2000' }, logLevel: 'error',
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

// Va primero: las pruebas de abajo gastan a propósito los intentos por minuto de esta misma dirección
test('una sala en línea se crea, se entra con seis números y vive en el servidor', async () => {
  const creador = await conectar()
  creador.enviar({ t: 'crear' })
  const { t, sala } = await creador.recibir()
  expect(t).toBe('creada')
  expect(sala).toMatch(/^[1-9]\d{5}$/)
  const cel = await conectar()
  cel.enviar({ t: 'entrar', sala })
  expect(await cel.recibir()).toEqual({ t: 'conectado' })
  cel.enviar({ t: 'hola' })
  let m = await cel.recibir()
  while (m.t !== 'sala') m = await cel.recibir()
  expect(m.info).toMatchObject({ sala, etapa: 'sala', asientos: [] })
  const perdido = await conectar()
  perdido.enviar({ t: 'entrar', sala: sala === '999999' ? '999998' : '999999' })
  expect(await perdido.recibir()).toEqual({ t: 'salaNoExiste' })
})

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

test('un celular que calla sin cerrar se da por ido; el que manda pulsos sigue', async () => {
  const { tablero, sala } = await mesa()
  const vivo = await sentar(tablero, sala), mudo = await sentar(tablero, sala)
  const late = setInterval(() => { vivo.cel.enviar({ t: 'pulso' }); tablero.ws.send('{"t":"pulso"}') }, 300)
  try {
    expect(await mudo.cel.cierre).toBe(1001)
    let m: Msj
    do m = await tablero.recibir(); while (m.t === 'pulso')
    expect(m).toEqual({ seva: mudo.id })
    expect(vivo.cel.ws.readyState).toBe(WebSocket.OPEN)
  } finally { clearInterval(late) }
}, 10_000)

test('un tablero que calla deja la sala esperando y puede volver con su clave', async () => {
  const { tablero, sala, clave } = await mesa()
  const a = await sentar(tablero, sala)
  const late = setInterval(() => a.cel.enviar({ t: 'pulso' }), 300)
  try {
    expect(await tablero.cierre).toBe(1001)
    let m: Msj
    do m = await a.cel.recibir(); while (m.t === 'pulso')
    expect(m).toEqual({ t: 'sinTablero' })
    const vuelve = await conectar()
    vuelve.enviar({ t: 'abrir', sala, clave })
    expect(await vuelve.recibir()).toMatchObject({ t: 'abierta', sala })
  } finally { clearInterval(late) }
}, 12_000)

test('una misma casa puede abrir 20 mesas a la vez, no más', async () => {
  for (let i = 0; i < 20; i++) expect((await mesa()).abierta.t).toBe('abierta')
  const otra = await conectar()
  otra.enviar({ t: 'abrir' })
  expect(await otra.recibir()).toEqual({ t: 'lleno' })
})

test('corta a quien inunda de mensajes', async () => {
  const { tablero, sala } = await mesa()
  const a = await sentar(tablero, sala)
  const inunda = setInterval(() => { for (let i = 0; i < 40; i++) if (a.cel.ws.readyState === WebSocket.OPEN) a.cel.enviar({ t: 'hola' }) }, 200)
  try { expect(await a.cel.cierre).toBe(1008) } finally { clearInterval(inunda) }
}, 10_000)

// Al final: gasta los fallos permitidos a esta IP en el minuto
test('los fallos de los celulares de una casa no impiden que vuelva su tablero', async () => {
  for (let n = 0; n < 18; n++) {
    const c = await conectar()
    for (let i = 0; i < 5; i++) c.enviar({ t: 'entrar', sala: 'ZZZZ' })
    await c.cierre
  }
  const t = await conectar()
  t.enviar({ t: 'abrir', sala: 'ACDE', clave: 'k'.repeat(24) })
  expect(await t.recibir()).toMatchObject({ t: 'abierta', sala: 'ACDE' })
})

test('las IPv6 de una casa cuentan como un solo origen', () => {
  expect(origenDe('2001:0db8:1:2:aaaa::1')).toBe(origenDe('2001:db8:1:2::9'))
  expect(origenDe('2001:db8:1:3::9')).not.toBe(origenDe('2001:db8:1:2::9'))
  expect(origenDe('2001:db8::9')).toBe('2001:db8:0:0')
  expect(origenDe('190.12.3.4')).toBe('190.12.3.4')
})

test('un archivo que falta da 404 sin guardarse, nunca la página del juego', async () => {
  const r = await fetch(`http://${worker.address}:${worker.port}/assets/no-existe.js`)
  expect(r.status).toBe(404)
  expect(r.headers.get('cache-control')).toBe('no-store')
})
