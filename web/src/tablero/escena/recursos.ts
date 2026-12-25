import { CanvasTexture, SRGBColorSpace, TextureLoader, type Texture } from 'three'
import { primeraQueCargue } from '../../comun/intentos.ts'

/** Tintas de PERUPOLY, las mismas de `arte/impresion/estilo.mjs`. */
export const TINTA = '#161320'
export const PAPEL = '#fdfcf8'
export const SOL = '#ffd21f'
export const ROJO = '#d42b2b'
export const VERDE = '#1a8046'
export const NOCHE = '#14213a'

const fuente = (px: number, peso = 900): string => `${peso} ${px}px "Archivo Variable", Archivo, sans-serif`

export async function cargarFuentes(): Promise<void> {
  try {
    await Promise.all([900, 700].map(p => document.fonts.load(`${p} 40px "Archivo Variable"`)))
  } catch {
    /* se dibuja con la letra de respaldo */
  }
}

export interface Lienzo { canvas: HTMLCanvasElement; g: CanvasRenderingContext2D }
export function lienzo(w: number, h: number): Lienzo {
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(w)
  canvas.height = Math.round(h)
  const g = canvas.getContext('2d')
  if (!g) throw new Error('Sin canvas 2D disponible')
  return { canvas, g }
}

/** Texturas de la escena: las impresas se piden una vez y todas se liberan al cerrar. */
export class Texturas {
  private lista = new Set<Texture>()
  private impresas = new Map<string, Promise<Texture>>()
  private cargador = new TextureLoader()
  readonly aniso: number

  constructor(aniso: number) {
    this.aniso = aniso
  }
  de(l: Lienzo): CanvasTexture {
    const t = new CanvasTexture(l.canvas)
    t.colorSpace = SRGBColorSpace
    t.anisotropy = this.aniso
    this.lista.add(t)
    return t
  }
  /** Carta de `/cartas/<nombre>.webp`. No hay que liberarla: se reutiliza toda la partida. */
  carta(nombre: string): Promise<Texture> {
    return this.pedir([`/cartas/${nombre}.webp`])
  }
  /** Lámina de `/impreso/<nombre>.webp`. No hay que liberarla: se reutiliza toda la partida. */
  impreso(nombre: string): Promise<Texture> {
    const otra = nombre.endsWith('-ligera') ? nombre.slice(0, -7) : `${nombre}-ligera`
    return this.pedir([nombre, ...(nombre.startsWith('casillas') || nombre.startsWith('centro') ? [otra] : [])].map(n => `/impreso/${n}.webp`))
  }
  /** Nunca falla: si la imagen no llega, sale en papel liso y se vuelve a pedir la próxima vez. */
  private pedir(rutas: string[]): Promise<Texture> {
    const ruta = rutas[0]!
    let p = this.impresas.get(ruta)
    if (!p) {
      p = primeraQueCargue(rutas, r => this.cargador.loadAsync(r)).then(t => {
        if (!t) {
          console.warn('[escena] falta', ruta)
          this.impresas.delete(ruta)
          return this.lisa(ruta)
        }
        t.colorSpace = SRGBColorSpace
        t.anisotropy = this.aniso
        this.lista.add(t)
        return t
      })
      this.impresas.set(ruta, p)
    }
    return p
  }
  /** Reemplazo de una lámina: papel, o madera para la mesa, con la proporción de la pieza real. */
  private lisa(ruta: string): CanvasTexture {
    const [w, h] = /\/(titulo-|dorso-titulo)/.test(ruta) ? [250, 400] : ruta.includes('/postal-') ? [500, 400] : ruta.includes('/billete-') ? [400, 200] : ruta.startsWith('/cartas/') ? [400, 250] : [256, 256]
    const l = lienzo(w!, h!)
    l.g.fillStyle = ruta.includes('/mesa') ? '#4a2f1d' : ruta.includes('/solar') ? '#b9d98a' : '#fbf6e9'
    l.g.fillRect(0, 0, w!, h!)
    if (ruta.startsWith('/cartas/')) rotulo(l.g, 'PERUPOLY', w! / 2, h! / 2, w! * 0.8, 60, TINTA)
    return this.de(l)
  }
  liberar(t: Texture): void {
    t.dispose()
    this.lista.delete(t)
  }
  destruir(): void {
    for (const t of this.lista) t.dispose()
    this.lista.clear()
    this.impresas.clear()
  }
}

/** Escribe un texto centrado, achicándolo hasta que quepa en `maxW`. */
export function rotulo(g: CanvasRenderingContext2D, s: string, x: number, y: number, maxW: number, px: number, color: string, peso = 900): void {
  let p = px
  g.font = fuente(p, peso)
  while (g.measureText(s).width > maxW && p > 8) g.font = fuente(--p, peso)
  g.fillStyle = color
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillText(s, x, y)
}

/** Etiqueta flotante con un monto o un aviso corto. */
export function texturaEtiqueta(texto: string, fondo: string, letra: string, tex: Texturas): CanvasTexture {
  const l = lienzo(512, 176)
  const g = l.g
  g.font = fuente(96)
  const w = Math.min(496, g.measureText(texto).width + 90)
  const x = (512 - w) / 2
  g.fillStyle = 'rgba(13,10,18,.4)'
  g.beginPath(); g.roundRect(x, 24, w, 136, 34); g.fill()
  g.fillStyle = fondo
  g.beginPath(); g.roundRect(x, 14, w, 136, 34); g.fill()
  rotulo(g, texto, 256, 86, w - 50, 92, letra)
  return tex.de(l)
}

/** Número grande con contorno: los pasos que faltan y la suma de los dados. */
export function texturaNumero(texto: string, color: string, tex: Texturas): CanvasTexture {
  const l = lienzo(320, 256)
  const g = l.g
  g.font = fuente(210)
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.lineJoin = 'round'
  g.strokeStyle = TINTA
  g.lineWidth = 44
  g.strokeText(texto, 160, 140)
  g.fillStyle = color
  g.fillText(texto, 160, 140)
  return tex.de(l)
}
