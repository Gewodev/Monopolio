/**
 * PERUPOLY en Cloudflare. Sirve la web y pasa mensajes entre el tablero y los celulares con el mismo
 * protocolo que `relevo/src/relevo.ts`. En casa la partida vive en el tablero; en las salas en línea, aquí, en `Linea`.
 */
import { Linea, type Conexion, type Deposito } from '../web/src/enlinea/servidor.ts'
import { origenDe } from './origen.ts'

interface Entorno { WEB: Fetcher; SALAS: DurableObjectNamespace; /** Solo para las pruebas: acorta la espera de un celular mudo. */ MUDO_MS?: string }
interface Sala { codigo: string; clave: string; ip: string; tablero: WebSocket | null; celulares: Map<string, WebSocket>; sinTableroDesde: number }
type Papel = { sala: Sala; id: string | null }

const LETRAS = 'ACDEFGHJKLMNPRTUVWXY34679'
const MAX_SALAS = 400, MAX_CELULARES = 24, MAX_POR_SEGUNDO = 60, MAX_LARGO = 256 * 1024
// Todos los de una mesa salen por la misma IP (hasta 25); el margen es para varias mesas y reconexiones.
const MAX_POR_IP = 100, MAX_SALAS_POR_IP = 20, MAX_FALLOS = 5
// Una jugada ocupa menos de 2 KB. Los fallos por minuto dejan reconectar a una mesa entera y frenan a quien prueba códigos.
const MAX_LARGO_CELULAR = 16 * 1024, MAX_FALLOS_POR_MINUTO = 90, TOPE_PRESENTARSE = 15_000
// Segundos seguidos pasándose del límite de mensajes antes de cortar: lo que se descarta también gasta el cupo del día.
const MAX_EXCESOS = 3
// Los aparatos mandan un pulso cada 4 s. Quien calla este rato se fue sin avisar: batería, túnel, pantalla apagada.
// Al tablero se le espera más: en una ventana tapada, el navegador solo lo deja hablar una vez por minuto.
const CELULAR_MUDO = 45_000, TABLERO_MUDO = 100_000
// En línea los demás esperan a quien se fue sin que haya una pantalla que lo cuente: se nota antes.
const LINEA_MUDO = 20_000

/** El navegador manda `Origin`; «null» u otra basura cuentan como ajeno. */
function mismoOrigen(origen: string | null, url: string): boolean {
  if (origen === null) return true
  try { return new URL(origen).host === new URL(url).host } catch { return false }
}

export default {
  async fetch(req, env): Promise<Response> {
    const { pathname } = new URL(req.url)
    if (pathname !== '/ws') {
      const r = await env.WEB.fetch(req)
      if (r.status !== 404) return r
      // Un archivo que falta es un 404 que no se guarda: recién publicado puede tardar unos segundos en aparecer.
      if (/\.\w+$/.test(pathname)) return new Response('No existe', { status: 404, headers: { 'cache-control': 'no-store' } })
      return env.WEB.fetch(new Request(new URL('/', req.url), req)) // /tablero y /jugar son la misma página
    }
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('Aquí solo se conecta el juego.', { status: 426 })
    // Solo la propia web puede abrir la conexión
    if (!mismoOrigen(req.headers.get('Origin'), req.url)) return new Response('Origen no permitido', { status: 403 })
    // Queda donde se cree la primera vez, y en Sudamérica no hay: el este de Estados Unidos es lo más cerca del Perú.
    return env.SALAS.get(env.SALAS.idFromName('mesas-perupoly'), { locationHint: 'enam' }).fetch(req)
  },
} satisfies ExportedHandler<Entorno>

const objeto = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x)
const enviar = (ws: WebSocket | null | undefined, m: unknown): void => enviarTexto(ws, JSON.stringify(m))
function enviarTexto(ws: WebSocket | null | undefined, texto: string): void {
  try { ws?.send(texto) } catch { /* ya se fue */ }
}
/** Compara sin revelar por el tiempo cuántas letras coinciden. */
function iguales(a: string, b: string): boolean {
  let d = a.length ^ b.length
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i % Math.max(1, b.length))
  return d === 0
}
function azar(n: number): number {
  const tope = Math.floor(0x1_0000_0000 / n) * n
  for (;;) {
    const v = crypto.getRandomValues(new Uint32Array(1))[0]!
    if (v < tope) return v % n
  }
}
const nuevaClave = (): string => [...crypto.getRandomValues(new Uint8Array(18))].map(b => b.toString(16).padStart(2, '0')).join('')

/** Las salas en línea sobreviven a un reinicio o a una publicación en la base del propio objeto. */
function depositoSql(estado: DurableObjectState): Deposito {
  const sql = estado.storage.sql
  sql.exec('CREATE TABLE IF NOT EXISTS linea (sala TEXT PRIMARY KEY, texto TEXT NOT NULL, cuando INTEGER NOT NULL) WITHOUT ROWID')
  return {
    leer: sala => { const [f] = sql.exec<{ texto: string }>('SELECT texto FROM linea WHERE sala = ?', sala).toArray(); return f?.texto ?? null },
    escribir: (sala, texto) => { sql.exec('INSERT INTO linea VALUES (?1, ?2, ?3) ON CONFLICT(sala) DO UPDATE SET texto = ?2, cuando = ?3', sala, texto, Date.now()) },
    borrar: sala => { sql.exec('DELETE FROM linea WHERE sala = ?', sala) },
    limpiar: antes => { sql.exec('DELETE FROM linea WHERE cuando < ?', antes) },
  }
}

/** Todas las salas de casa, en memoria. Si Cloudflare la reinicia, el tablero la vuelve a abrir con su código y su clave. */
export class Salas implements DurableObject {
  private salas = new Map<string, Sala>()
  private porIp = new Map<string, number>()
  private ultimoDe = new WeakMap<WebSocket, number>()
  private fallosPorIp = new Map<string, number>()
  private minuto = 0
  /** Cómo cortar cada conexión con papel. */
  private cortarA = new Map<WebSocket, (codigo: number, motivo: string) => void>()
  private ronda: ReturnType<typeof setInterval> | null = null
  private celularMudo: number
  private tableroMudo: number
  private lineaMudo: number
  private linea: Linea
  private enLinea = new Set<WebSocket>()

  constructor(estado: DurableObjectState, env: Entorno) {
    this.linea = new Linea({ deposito: depositoSql(estado) })
    this.lineaMudo = Number(env.MUDO_MS) || LINEA_MUDO
    this.celularMudo = Number(env.MUDO_MS) || CELULAR_MUDO
    this.tableroMudo = Number(env.MUDO_MS) * 2 || TABLERO_MUDO
  }

  /** Corre solo mientras hay alguien conectado, para que el servicio pueda apagarse (y no gaste) cuando nadie juega. */
  private vigilar(): void {
    if (this.porIp.size === 0) {
      if (this.ronda !== null) clearInterval(this.ronda)
      this.ronda = null
    } else this.ronda ??= setInterval(() => this.soltarMudos(), this.lineaMudo / 4)
  }
  private soltarMudos(): void {
    const ahora = Date.now()
    const callado = (ws: WebSocket, tope: number): boolean => ahora - (this.ultimoDe.get(ws) ?? ahora) > tope
    for (const c of [...this.enLinea]) if (callado(c, this.lineaMudo)) this.cortarA.get(c)?.(1001, 'Sin señal')
    for (const s of [...this.salas.values()]) {
      for (const c of [...s.celulares.values()]) if (callado(c, this.celularMudo)) this.cortarA.get(c)?.(1001, 'Sin señal')
      if (s.tablero && callado(s.tablero, this.tableroMudo)) this.cortarA.get(s.tablero)?.(1001, 'Sin señal')
    }
  }

  fetch(req: Request): Response {
    const ip = origenDe(req.headers.get('CF-Connecting-IP') ?? 'local')
    const abiertas = this.porIp.get(ip) ?? 0
    if (abiertas >= MAX_POR_IP) return new Response('Demasiadas conexiones', { status: 429 })
    this.porIp.set(ip, abiertas + 1)
    const [cliente, ws] = Object.values(new WebSocketPair()) as [WebSocket, WebSocket]
    ws.accept()
    this.atender(ws, ip, () => {
      const n = (this.porIp.get(ip) ?? 1) - 1
      if (n > 0) this.porIp.set(ip, n)
      else this.porIp.delete(ip)
      this.vigilar()
    })
    this.vigilar()
    return new Response(null, { status: 101, webSocket: cliente })
  }

  private frenado(ip: string): boolean {
    const ahora = Math.floor(Date.now() / 60_000)
    if (ahora !== this.minuto) { this.minuto = ahora; this.fallosPorIp.clear() }
    return (this.fallosPorIp.get(ip) ?? 0) >= MAX_FALLOS_POR_MINUTO
  }

  private anotarFallo(ip: string): void { this.fallosPorIp.set(ip, (this.fallosPorIp.get(ip) ?? 0) + 1) }

  private atender(ws: WebSocket, ip: string, liberar: () => void): void {
    let papel: Papel | null = null
    let enLinea: Conexion | null = null
    let ventana = 0, cuenta = 0, excesos = 0, fallos = 0, ido = false
    const cortar = (codigo: number, motivo: string): void => {
      try { ws.close(codigo, motivo) } catch { /* ya estaba cerrada */ }
      alIrse()
    }
    this.cortarA.set(ws, cortar)
    const presentarse = setTimeout(() => cortar(1008, 'Sin presentarse'), TOPE_PRESENTARSE)
    ws.addEventListener('message', ev => {
      if (ido) return
      this.ultimoDe.set(ws, Date.now())
      const ahora = Math.floor(Date.now() / 1000)
      if (ahora !== ventana) {
        excesos = cuenta > MAX_POR_SEGUNDO && ahora === ventana + 1 ? excesos + 1 : 0
        ventana = ahora
        cuenta = 0
      }
      if (++cuenta > MAX_POR_SEGUNDO && papel?.id !== null) return excesos >= MAX_EXCESOS ? cortar(1008, 'Demasiados mensajes') : undefined
      if (typeof ev.data !== 'string') return
      if (ev.data.length > (papel?.id === null ? MAX_LARGO : MAX_LARGO_CELULAR)) return cortar(1009, 'Mensaje demasiado grande')
      let m: unknown
      try { m = JSON.parse(ev.data) } catch { return }
      if (!objeto(m)) return
      if (m.t === 'pulso') return enviar(ws, { t: 'pulso' })
      if (enLinea) return enLinea.mensaje(m)
      if (papel === null) {
        if (m.t === 'crear') {
          if (this.frenado(ip)) return cortar(1008, 'Demasiados intentos')
          this.anotarFallo(ip)
          const sala = this.linea.crear(ip)
          return enviar(ws, sala ? { t: 'creada', sala } : { t: 'lleno' })
        }
        if (m.t !== 'abrir' && m.t !== 'entrar') return
        // El tablero no se frena: su clave no se adivina, y los fallos pueden ser de los celulares de su misma casa que lo esperan
        if (m.t === 'entrar' && this.frenado(ip)) return cortar(1008, 'Demasiados intentos')
        if (m.t === 'entrar' && typeof m.sala === 'string' && /^\d{6}$/.test(m.sala)) {
          const c = this.linea.entrar(m.sala, texto => enviarTexto(ws, texto))
          if (c === null || c === 'lleno') enviar(ws, { t: c ?? 'salaNoExiste' })
          else { enLinea = c; this.enLinea.add(ws) }
        } else papel = m.t === 'abrir' ? this.abrir(ws, m, ip) : this.entrar(ws, m)
        if (papel || enLinea) return clearTimeout(presentarse)
        this.anotarFallo(ip)
        // Frena a quien prueba códigos o claves a ciegas
        if (++fallos >= MAX_FALLOS) cortar(1008, 'Demasiados intentos')
      } else if (papel.id === null) {
        if (papel.sala.tablero !== ws) return
        if (m.a === '*') {
          const texto = JSON.stringify(m.m)
          for (const c of papel.sala.celulares.values()) enviarTexto(c, texto)
        } else if (typeof m.a === 'string') enviar(papel.sala.celulares.get(m.a), m.m)
      } else enviar(papel.sala.tablero, { de: papel.id, m })
    })
    const alIrse = (): void => {
      if (!ido) { ido = true; clearTimeout(presentarse); this.cortarA.delete(ws); liberar() }
      if (enLinea) { this.enLinea.delete(ws); enLinea.irse(); enLinea = null }
      if (!papel) return
      const { sala, id } = papel
      papel = null
      if (id !== null) {
        if (sala.celulares.get(id) === ws) sala.celulares.delete(id)
        enviar(sala.tablero, { seva: id })
      } else if (sala.tablero === ws) {
        sala.tablero = null
        sala.sinTableroDesde = Date.now()
        for (const c of sala.celulares.values()) enviar(c, { t: 'sinTablero' })
      }
    }
    ws.addEventListener('close', alIrse)
    ws.addEventListener('error', alIrse)
  }

  private abrir(ws: WebSocket, m: Record<string, unknown>, ip: string): Papel | null {
    for (const s of this.salas.values()) if (!s.tablero && s.celulares.size === 0 && Date.now() - s.sinTableroDesde > 30 * 60_000) this.salas.delete(s.codigo)
    const pide = typeof m.sala === 'string' && /^[A-Z0-9]{4}$/.test(m.sala) ? m.sala : null
    const trae = typeof m.clave === 'string' && m.clave.length >= 20 && m.clave.length <= 64 ? m.clave : null
    let sala = pide ? this.salas.get(pide) : undefined
    if (sala && !(trae && iguales(trae, sala.clave))) { enviar(ws, { t: 'claveIncorrecta' }); return null }
    if (!sala) {
      if ([...this.salas.values()].filter(s => s.tablero && s.ip === ip).length >= MAX_SALAS_POR_IP) { enviar(ws, { t: 'lleno' }); return null }
      if (this.salas.size >= MAX_SALAS) this.soltarSalaVacia()
      if (this.salas.size >= MAX_SALAS) { enviar(ws, { t: 'lleno' }); return null }
      let codigo = pide && trae ? pide : ''
      while (!codigo || this.salas.has(codigo)) codigo = Array.from({ length: 4 }, () => LETRAS[azar(LETRAS.length)]).join('')
      sala = { codigo, clave: trae && codigo === pide ? trae : nuevaClave(), ip, tablero: null, celulares: new Map(), sinTableroDesde: 0 }
      this.salas.set(codigo, sala)
    }
    const anterior = sala.tablero
    sala.tablero = ws
    if (anterior && anterior !== ws) { enviar(anterior, { t: 'reemplazado' }); try { anterior.close() } catch { /* ya estaba cerrada */ } }
    enviar(ws, { t: 'abierta', sala: sala.codigo, clave: sala.clave, ips: [] })
    for (const [id, c] of sala.celulares) { enviar(ws, { llega: id }); enviar(c, { t: 'conectado' }) }
    return { sala, id: null }
  }

  /** Con el cupo lleno, sale la sala sin nadie que lleve más tiempo sola: abrir y colgar no bloquea a los demás. */
  private soltarSalaVacia(): void {
    let vieja: Sala | undefined
    for (const s of this.salas.values())
      if (!s.tablero && s.celulares.size === 0 && (!vieja || s.sinTableroDesde < vieja.sinTableroDesde)) vieja = s
    if (vieja) this.salas.delete(vieja.codigo)
  }

  private entrar(ws: WebSocket, m: Record<string, unknown>): Papel | null {
    const sala = typeof m.sala === 'string' ? this.salas.get(m.sala.toUpperCase()) : undefined
    if (!sala) { enviar(ws, { t: 'salaNoExiste' }); return null }
    if (sala.celulares.size >= MAX_CELULARES) { enviar(ws, { t: 'lleno' }); return null }
    // Al azar y no en orden: tras un reinicio, un id repetido heredaría el asiento de otro en el tablero
    const id = `c${crypto.randomUUID()}`
    sala.celulares.set(id, ws)
    enviar(sala.tablero, { llega: id })
    enviar(ws, { t: sala.tablero ? 'conectado' : 'sinTablero' })
    return { sala, id }
  }
}
