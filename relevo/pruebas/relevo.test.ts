import { mkdtempSync, writeFileSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, test } from 'vitest'
import { WebSocket } from 'ws'
import { crearRelevo, type Relevo } from '../src/relevo.ts'

let relevo: Relevo
let abiertos: WebSocket[] = []
let web: string
beforeEach(async () => {
  web = mkdtempSync(join(tmpdir(), 'web-'))
  mkdirSync(join(web, 'assets'))
  writeFileSync(join(web, 'index.html'), '<h1>hola</h1>')
  writeFileSync(join(web, 'assets', 'a-123.js'), 'let a')
  relevo = await crearRelevo({ puerto: 0, web })
})
afterEach(async () => { abiertos.forEach(w => w.terminate()); abiertos = []; await relevo.cerrar() })

type Msj = Record<string, unknown>
/** Conexión de prueba con cola de mensajes. */
async function conectar(origin?: string) {
  const ws = new WebSocket(`ws://127.0.0.1:${relevo.puerto}/ws`, origin ? { origin } : {})
  abiertos.push(ws)
  const cola: Msj[] = []
  const esperan: ((m: Msj) => void)[] = []
  ws.on('message', d => { const m = JSON.parse(String(d)) as Msj; const f = esperan.shift(); if (f) f(m); else cola.push(m) })
  await new Promise<void>((ok, mal) => { ws.once('open', () => ok()); ws.once('error', mal) })
  return {
    ws,
    enviar: (m: unknown) => ws.send(typeof m === 'string' ? m : JSON.stringify(m)),
    recibir: () => new Promise<Msj>((ok, mal) => {
      const m = cola.shift()
      if (m) return ok(m)
      const t = setTimeout(() => mal(new Error('No llegó nada')), 1500)
      esperan.push(x => { clearTimeout(t); ok(x) })
    }),
  }
}
async function mesa() {
  const tablero = await conectar()
  tablero.enviar({ t: 'abrir' })
  const abierta = await tablero.recibir()
  return { tablero, sala: String(abierta.sala), clave: String(abierta.clave), abierta }
}

test('el tablero abre una sala y recibe por dónde entrar', async () => {
  const { abierta } = await mesa()
  expect(abierta).toMatchObject({ t: 'abierta', sala: expect.stringMatching(/^[A-Z0-9]{4}$/), clave: expect.stringMatching(/^.{20,}$/), ips: expect.any(Array) })
})
test('pasa mensajes entre un celular y su tablero', async () => {
  const { tablero, sala } = await mesa()
  const cel = await conectar()
  cel.enviar({ t: 'entrar', sala })
  const { llega } = await tablero.recibir()
  expect(await cel.recibir()).toEqual({ t: 'conectado' })
  cel.enviar({ t: 'hola' })
  expect(await tablero.recibir()).toEqual({ de: llega, m: { t: 'hola' } })
  tablero.enviar({ a: llega, m: { t: 'sala' } })
  expect(await cel.recibir()).toEqual({ t: 'sala' })
})
test('dos salas no se cruzan', async () => {
  const m1 = await mesa(); const m2 = await mesa()
  const c1 = await conectar(); const c2 = await conectar()
  c1.enviar({ t: 'entrar', sala: m1.sala }); await c1.recibir(); await m1.tablero.recibir()
  c2.enviar({ t: 'entrar', sala: m2.sala }); await c2.recibir(); await m2.tablero.recibir()
  m1.tablero.enviar({ a: '*', m: { t: 'solo1' } })
  expect(await c1.recibir()).toEqual({ t: 'solo1' })
  await expect(c2.recibir()).rejects.toThrow('No llegó nada')
})
test('avisa cuando un celular se va y cuando la sala no existe', async () => {
  const { tablero, sala } = await mesa()
  const cel = await conectar()
  cel.enviar({ t: 'entrar', sala })
  const { llega } = await tablero.recibir()
  cel.ws.close()
  expect(await tablero.recibir()).toEqual({ seva: llega })
  const perdido = await conectar()
  perdido.enviar({ t: 'entrar', sala: 'ZZZZ' })
  expect(await perdido.recibir()).toEqual({ t: 'salaNoExiste' })
})
test('el tablero vuelve a su sala con su clave, y nadie más puede tomarla', async () => {
  const { tablero, sala, clave } = await mesa()
  const cel = await conectar()
  cel.enviar({ t: 'entrar', sala }); await cel.recibir()
  tablero.ws.close()
  expect(await cel.recibir()).toEqual({ t: 'sinTablero' })
  const intruso = await conectar()
  intruso.enviar({ t: 'abrir', sala, clave: 'x'.repeat(24) })
  expect(await intruso.recibir()).toEqual({ t: 'claveIncorrecta' })
  const vuelve = await conectar()
  vuelve.enviar({ t: 'abrir', sala, clave })
  expect(await vuelve.recibir()).toMatchObject({ t: 'abierta', sala })
  expect(await vuelve.recibir()).toMatchObject({ llega: expect.any(String) })
  expect(await cel.recibir()).toEqual({ t: 'conectado' })
})
test('si el servidor se reinició, el tablero recupera el mismo código', async () => {
  const t = await conectar()
  t.enviar({ t: 'abrir', sala: 'ACDE', clave: 'k'.repeat(24) })
  expect(await t.recibir()).toMatchObject({ t: 'abierta', sala: 'ACDE' })
})
test('ignora basura y rechaza páginas de otro origen', async () => {
  const { tablero, sala } = await mesa()
  const cel = await conectar()
  cel.enviar('{no es json'); cel.enviar('null'); cel.enviar({ a: '*', m: 1 })
  cel.enviar({ t: 'entrar', sala })
  expect(await tablero.recibir()).toMatchObject({ llega: expect.any(String) })
  await expect(conectar('http://malo.example')).rejects.toThrow()
})
test('comprime el texto para que cargue rápido en un hotspot lento', async () => {
  const largo = 'let a = 1;\n'.repeat(4000)
  writeFileSync(join(web, 'assets', 'b-456.js'), largo)
  const r = await fetch(`http://127.0.0.1:${relevo.puerto}/assets/b-456.js`, { headers: { 'accept-encoding': 'gzip' } })
  expect(r.headers.get('content-encoding')).toBe('gzip')
  expect(Number(r.headers.get('content-length'))).toBeLessThan(largo.length / 10)
  expect(await r.text()).toBe(largo)
})
test('sirve la web y no deja salir de su carpeta', async () => {
  const base = `http://127.0.0.1:${relevo.puerto}`
  expect(await (await fetch(`${base}/jugar?s=ABCD`)).text()).toContain('hola')
  const js = await fetch(`${base}/assets/a-123.js`)
  expect(js.headers.get('content-type')).toContain('javascript')
  expect(js.headers.get('cache-control')).toContain('immutable')
  expect((await fetch(`${base}/assets/no-existe.js`)).status).toBe(404)
  expect(await (await fetch(`${base}/..%2f..%2fpackage.json`)).text()).not.toContain('dependencies')
})

test('dos celulares nunca comparten identificador, ni siquiera tras reiniciar el servidor', async () => {
  const una = async () => {
    const tablero = await conectar()
    tablero.enviar({ t: 'abrir' })
    const { sala } = await tablero.recibir()
    const celular = await conectar()
    celular.enviar({ t: 'entrar', sala })
    return (await tablero.recibir()).llega
  }
  const antes = await una()
  await relevo.cerrar()
  relevo = await crearRelevo({ puerto: 0, web })
  const despues = await una()
  expect(typeof antes).toBe('string')
  expect(despues).not.toBe(antes)
})
