import { randomBytes, randomInt, timingSafeEqual } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { readFile, stat } from 'node:fs/promises'
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import type { AddressInfo } from 'node:net'
import { networkInterfaces } from 'node:os'
import { extname, join, normalize, sep } from 'node:path'
import { promisify } from 'node:util'
import { gzip } from 'node:zlib'
import { WebSocket, WebSocketServer } from 'ws'
import { depositoEnMemoria, Linea, type Conexion } from '../../web/src/enlinea/servidor.ts'

/**
 * Sirve la página y pasa mensajes entre el tablero y los celulares. No conoce las reglas del juego:
 * en las salas en línea, que no tienen tablero, la partida la lleva `Linea`.
 *
 * Tablero → relevo: `{t:'abrir', sala?, clave?}` y luego `{a: conexión | '*', m}`.
 * Relevo → tablero: `{t:'abierta', sala, clave, ips}`, `{llega}`, `{seva}`, `{de, m}`.
 * Celular → relevo: `{t:'entrar', sala}` y luego lo que quiera, que llega tal cual al tablero.
 * Celular → relevo: `{t:'crear'}` abre una sala en línea y contesta `{t:'creada', sala}`; con seis números, `entrar` va a esas salas.
 * Relevo → celular: `{t:'conectado' | 'sinTablero' | 'salaNoExiste' | 'lleno'}` y lo que mande el tablero.
 * Cualquiera → relevo: `{t:'pulso'}`, y contesta lo mismo. Así notan pronto una conexión perdida.
 */
export interface Relevo { puerto: number; cerrar(): Promise<void> }
interface Sala { codigo: string; clave: string; tablero: WebSocket | null; celulares: Map<string, WebSocket>; sinTableroDesde: number }

const LETRAS = 'ACDEFGHJKLMNPRTUVWXY34679'
const MAX_SALAS = 40
const MAX_CELULARES = 24
const MAX_MENSAJES_POR_SEGUNDO = 60
/** Una jugada ocupa menos de 2 KB; el tablero sí manda mensajes grandes. */
const MAX_LARGO_CELULAR = 16 * 1024
const MAX_FALLOS = 5
/** Códigos o claves que fallan por minuto desde un mismo aparato: deja reconectar y frena a quien prueba a ciegas. */
const MAX_FALLOS_POR_MINUTO = 90
const MAX_POR_IP = 100
/** Tiempo para decir quién es. */
const TOPE_PRESENTARSE = 15_000
/** Un celular que no recibe acumula mensajes en memoria: se corta y vuelve a entrar al día. */
const MAX_ATRASO = 2 * 1024 * 1024
/** La página solo carga lo suyo y nadie la puede meter en un marco. */
const CABECERAS = {
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
  'permissions-policy': 'camera=(), microphone=(), geolocation=()',
  'content-security-policy': "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' ws: wss: data: blob:; worker-src 'self' blob:; media-src 'self' data: blob:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
}
const TIPOS: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json',
  '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2',
  '.glb': 'model/gltf-binary', '.ico': 'image/x-icon',
}

/** Direcciones de esta máquina en la red local; primero las de Wi-Fi o cable, al final las virtuales. */
export function direcciones(): string[] {
  const virtual = /virtual|vethernet|vmware|vbox|wsl|docker|hyper-v|loopback|tailscale|zerotier|bluetooth/i
  return Object.entries(networkInterfaces())
    .flatMap(([nombre, xs]) => (xs ?? []).filter(x => x.family === 'IPv4' && !x.internal && !x.address.startsWith('169.254.')).map(x => ({ nombre, ip: x.address })))
    .sort((a, b) => Number(virtual.test(a.nombre)) - Number(virtual.test(b.nombre)))
    .map(x => x.ip)
}

const objeto = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x)
const iguales = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b))
const enviar = (ws: WebSocket | null | undefined, m: unknown) => enviarTexto(ws, JSON.stringify(m))
const enviarTexto = (ws: WebSocket | null | undefined, texto: string) => {
  if (ws?.readyState !== WebSocket.OPEN) return
  if (ws.bufferedAmount > MAX_ATRASO) ws.terminate()
  else ws.send(texto)
}

export async function crearRelevo({ puerto, web }: { puerto: number; web: string }): Promise<Relevo> {
  const salas = new Map<string, Sala>()
  const linea = new Linea({ deposito: depositoEnMemoria() })

  const http = createServer((req, res) => { servir(web, req, res).catch(() => { if (!res.headersSent) res.writeHead(500); res.end() }) })
  const wss = new WebSocketServer({ noServer: true, maxPayload: 256 * 1024 })
  http.on('upgrade', (req, socket, cabeza) => {
    // Una página de otro sitio abierta en el celular no debe poder hablar con la mesa.
    const origen = req.headers.origin
    let mismo = false
    try { mismo = !origen || new URL(origen).host === req.headers.host } catch { /* origen inválido */ }
    if (!mismo || new URL(req.url ?? '/', 'http://x').pathname !== '/ws') { socket.end('HTTP/1.1 403 Forbidden\r\n\r\n'); return }
    const ip = req.socket.remoteAddress ?? ''
    if ((porIp.get(ip) ?? 0) >= MAX_POR_IP) { socket.end('HTTP/1.1 429 Too Many Requests\r\n\r\n'); return }
    wss.handleUpgrade(req, socket, cabeza, ws => {
      porIp.set(ip, (porIp.get(ip) ?? 0) + 1)
      ws.once('close', () => {
        const n = (porIp.get(ip) ?? 1) - 1
        if (n > 0) porIp.set(ip, n)
        else porIp.delete(ip)
      })
      atender(ws, ip)
    })
  })

  const vivos = new WeakSet<WebSocket>()
  const porIp = new Map<string, number>()
  /** Intentos fallidos de cada aparato en el minuto en curso. */
  let fallosPorIp = new Map<string, number>()
  let minuto = 0
  function anotarFallo(ip: string): void {
    fallosPorIp.set(ip, (fallosPorIp.get(ip) ?? 0) + 1)
  }
  function frenado(ip: string): boolean {
    const ahora = Math.floor(Date.now() / 60_000)
    if (ahora !== minuto) { minuto = ahora; fallosPorIp = new Map() }
    return (fallosPorIp.get(ip) ?? 0) >= MAX_FALLOS_POR_MINUTO
  }

  function atender(ws: WebSocket, ip: string) {
    vivos.add(ws)
    ws.on('pong', () => vivos.add(ws))
    ws.on('error', () => ws.terminate())
    let papel: { sala: Sala; id: string | null } | null = null // `id` nulo: es el tablero
    let enLinea: Conexion | null = null
    let ventana = 0
    let cuenta = 0
    let fallos = 0
    const presentarse = setTimeout(() => ws.close(1008, 'Sin presentarse'), TOPE_PRESENTARSE)

    ws.on('message', datos => {
      const ahora = Math.floor(Date.now() / 1000)
      if (ahora !== ventana) { ventana = ahora; cuenta = 0 }
      if (++cuenta > MAX_MENSAJES_POR_SEGUNDO && papel?.id !== null) return
      if (papel?.id !== null && (datos as Buffer).length > MAX_LARGO_CELULAR) { ws.close(1009, 'Mensaje demasiado grande'); return }
      let m: unknown
      try { m = JSON.parse(String(datos)) } catch { return }
      if (!objeto(m)) return
      if (m.t === 'pulso') { enviar(ws, { t: 'pulso' }); return }

      if (enLinea) { enLinea.mensaje(m); return }
      if (papel === null) {
        if (m.t === 'crear') {
          if (frenado(ip)) { ws.close(1008, 'Demasiados intentos'); return }
          anotarFallo(ip)
          const sala = linea.crear(ip)
          enviar(ws, sala ? { t: 'creada', sala } : { t: 'lleno' })
          return
        }
        if (m.t !== 'abrir' && m.t !== 'entrar') return
        // El tablero no se frena: su clave no se adivina, y los fallos pueden ser de celulares que lo esperan
        if (m.t === 'entrar' && frenado(ip)) { ws.close(1008, 'Demasiados intentos'); return }
        if (m.t === 'entrar' && typeof m.sala === 'string' && /^\d{6}$/.test(m.sala)) {
          const c = linea.entrar(m.sala, texto => enviarTexto(ws, texto))
          if (c === null || c === 'lleno') enviar(ws, { t: c ?? 'salaNoExiste' })
          else enLinea = c
        } else papel = m.t === 'abrir' ? abrir(ws, m) : entrar(ws, m)
        if (papel || enLinea) { clearTimeout(presentarse); return }
        anotarFallo(ip)
        if (++fallos >= MAX_FALLOS) ws.close(1008, 'Demasiados intentos')
      } else if (papel.id === null) {
        if (papel.sala.tablero !== ws) return
        if (m.a === '*') for (const c of papel.sala.celulares.values()) enviar(c, m.m)
        else if (typeof m.a === 'string') enviar(papel.sala.celulares.get(m.a), m.m)
      } else enviar(papel.sala.tablero, { de: papel.id, m })
    })
    ws.on('close', () => {
      clearTimeout(presentarse)
      enLinea?.irse()
      if (!papel) return
      const { sala, id } = papel
      if (id !== null) {
        if (sala.celulares.get(id) === ws) sala.celulares.delete(id)
        enviar(sala.tablero, { seva: id })
      } else if (sala.tablero === ws) {
        sala.tablero = null
        sala.sinTableroDesde = Date.now()
        for (const c of sala.celulares.values()) enviar(c, { t: 'sinTablero' })
      }
    })
  }

  function abrir(ws: WebSocket, m: Record<string, unknown>) {
    const pide = typeof m.sala === 'string' && /^[A-Z0-9]{4}$/.test(m.sala) ? m.sala : null
    const trae = typeof m.clave === 'string' && m.clave.length >= 20 && m.clave.length <= 64 ? m.clave : null
    let sala = pide ? salas.get(pide) : undefined
    if (sala && !(trae && iguales(trae, sala.clave))) { enviar(ws, { t: 'claveIncorrecta' }); return null }
    if (!sala) {
      if (salas.size >= MAX_SALAS) { enviar(ws, { t: 'lleno' }); return null }
      let codigo = pide && trae ? pide : ''
      while (!codigo || salas.has(codigo)) codigo = Array.from({ length: 4 }, () => LETRAS[randomInt(LETRAS.length)]).join('')
      sala = { codigo, clave: trae && codigo === pide ? trae : randomBytes(18).toString('base64url'), tablero: null, celulares: new Map(), sinTableroDesde: 0 }
      salas.set(codigo, sala)
    }
    const anterior = sala.tablero
    sala.tablero = ws
    if (anterior && anterior !== ws) { enviar(anterior, { t: 'reemplazado' }); anterior.close() }
    enviar(ws, { t: 'abierta', sala: sala.codigo, clave: sala.clave, ips: direcciones() })
    for (const [id, c] of sala.celulares) { enviar(ws, { llega: id }); enviar(c, { t: 'conectado' }) }
    return { sala, id: null }
  }
  function entrar(ws: WebSocket, m: Record<string, unknown>) {
    const sala = typeof m.sala === 'string' ? salas.get(m.sala.toUpperCase()) : undefined
    if (!sala) { enviar(ws, { t: 'salaNoExiste' }); return null }
    if (sala.celulares.size >= MAX_CELULARES) { enviar(ws, { t: 'lleno' }); return null }
    // Al azar y no en serie: tras reiniciar el servidor, un número repetido podría confundirse con el celular de otra persona
    const id = `c${randomBytes(9).toString('base64url')}`
    sala.celulares.set(id, ws)
    enviar(sala.tablero, { llega: id })
    enviar(ws, { t: sala.tablero ? 'conectado' : 'sinTablero' })
    return { sala, id }
  }

  // Un celular que se apaga no siempre cierra la conexión: se nota porque deja de responder.
  const pulso = setInterval(() => {
    for (const ws of wss.clients) {
      if (!vivos.has(ws)) { ws.terminate(); continue }
      vivos.delete(ws)
      ws.ping()
    }
    for (const s of salas.values())
      if (!s.tablero && s.celulares.size === 0 && Date.now() - s.sinTableroDesde > 30 * 60_000) salas.delete(s.codigo)
  }, 6000)

  await new Promise<void>((ok, mal) => { http.once('error', mal); http.listen(puerto, '0.0.0.0', () => ok()) })
  return {
    puerto: (http.address() as AddressInfo).port,
    cerrar: () => new Promise(ok => {
      clearInterval(pulso)
      linea.cerrar()
      for (const ws of wss.clients) ws.terminate()
      http.close(() => ok())
      http.closeAllConnections()
    }),
  }
}

const comprimir = promisify(gzip)
/** Textos ya comprimidos, por ruta y versión del archivo. Son pocos y chicos: caben en memoria. */
const comprimidos = new Map<string, Promise<Buffer>>()

async function servir(web: string, req: IncomingMessage, res: ServerResponse) {
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405).end(); return }
  let ruta: string
  try { ruta = decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname) } catch { res.writeHead(400).end(); return }
  const base = normalize(web)
  let archivo = normalize(join(base, ruta))
  if (!(archivo + sep).startsWith(base + sep)) { res.writeHead(404).end(); return }
  let info = await stat(archivo).catch(() => null)
  if (!info?.isFile()) {
    if (extname(ruta)) { res.writeHead(404).end(); return }
    archivo = join(base, 'index.html') // /tablero, /jugar y /linea son la misma página
    info = await stat(archivo).catch(() => null)
    if (!info) { res.writeHead(503, { 'content-type': 'text/plain; charset=utf-8' }).end('Falta compilar la web: pnpm build'); return }
  }
  const etag = `"${info.size.toString(36)}-${Math.floor(info.mtimeMs).toString(36)}"`
  const cabeceras = {
    'content-type': TIPOS[extname(archivo)] ?? 'application/octet-stream',
    'cache-control': ruta.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache',
    ...CABECERAS,
    etag,
  }
  if (req.headers['if-none-match'] === etag) { res.writeHead(304, cabeceras).end(); return }
  if (/\.(js|css|html|svg|json|webmanifest)$/.test(archivo) && info.size > 1024 && /\bgzip\b/.test(String(req.headers['accept-encoding'] ?? ''))) {
    const llave = `${archivo}${etag}`
    let listo = comprimidos.get(llave)
    if (!listo) comprimidos.set(llave, (listo = readFile(archivo).then(b => comprimir(b, { level: 9 }))))
    const cuerpo = await listo
    res.writeHead(200, { ...cabeceras, 'content-encoding': 'gzip', vary: 'accept-encoding', 'content-length': cuerpo.length })
    res.end(req.method === 'HEAD' ? undefined : cuerpo)
    return
  }
  res.writeHead(200, { ...cabeceras, 'content-length': info.size })
  if (req.method === 'HEAD') { res.end(); return }
  createReadStream(archivo).on('error', () => res.destroy()).pipe(res)
}
