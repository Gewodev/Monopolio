import { BufferGeometry, Color, DynamicDrawUsage, Float32BufferAttribute, Mesh, MeshStandardMaterial, Vector3, type Texture } from 'three'
import type { Asiento } from '../../comun/contrato.ts'
import { retrato } from '../../comun/catalogo.ts'
import { enCasilla, mira, Y_SUPERFICIE } from './mundo.ts'
import { lienzo, type Texturas } from './recursos.ts'

export interface Marca {
  id: string
  color: Color
  /** Tamaño, de 0 a 1; pasa de 1 cuando late. */
  esc: number
  hipotecada?: boolean
}

/** Celdas del atlas: 0 y 1 son la placa y el marco; desde la 2, el retrato de cada asiento. */
const LADO = 4, CELDA = 256, MAXIMO = 72
/** Centro, largo y ancho de la banda de solares, desde el centro de la casilla. */
const CENTRO = 1.155, LARGO = 0.95, ANCHO = 0.58
const SOLIDA = 0, MARCO = 1

/**
 * De quién es cada propiedad: su banda de solares se pinta del color del dueño y lleva su ficha.
 * Con casas queda como marco, para que se vean sobre el pasto. Todo va en una sola malla.
 */
export class Duenos {
  readonly malla: Mesh<BufferGeometry, MeshStandardMaterial>
  private g: CanvasRenderingContext2D
  private textura: Texture
  private celda = new Map<string, number>()
  private clave = ''
  private alCambiar: () => void

  constructor(tex: Texturas, alCambiar: () => void) {
    this.alCambiar = alCambiar
    const l = lienzo(LADO * CELDA, LADO * CELDA)
    this.g = l.g
    this.g.fillStyle = '#ffffff'
    this.g.beginPath(); this.g.roundRect(4, 4, CELDA - 8, CELDA - 8, [26, 26, 26, 26]); this.g.fill()
    this.g.beginPath(); this.g.roundRect(CELDA + 4, 4, CELDA - 8, CELDA - 8, 26); this.g.roundRect(CELDA + 22, 38, CELDA - 44, CELDA - 76, 12); this.g.fill('evenodd')
    this.textura = tex.de(l)
    const geo = new BufferGeometry()
    for (const [n, k] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3]] as const) geo.setAttribute(n, new Float32BufferAttribute(new Float32Array(MAXIMO * 4 * k), k).setUsage(DynamicDrawUsage))
    const nor = geo.attributes.normal!
    for (let i = 0; i < nor.count; i++) nor.setXYZ(i, 0, 1, 0)
    geo.setIndex(Array.from({ length: MAXIMO }, (_, i) => [0, 1, 2, 0, 2, 3].map(k => i * 4 + k)).flat())
    this.malla = new Mesh(geo, new MeshStandardMaterial({ map: this.textura, vertexColors: true, transparent: true, depthWrite: false, roughness: 0.55 }))
    this.malla.receiveShadow = true
    this.malla.frustumCulled = false
    this.malla.name = 'duenos'
  }

  /** Dibuja el retrato de cada asiento; solo rehace el atlas si alguien cambió. */
  vestir(asientos: Asiento[]): void {
    const clave = asientos.map(a => `${a.id}|${a.ficha}|${a.acabado}`).join()
    if (clave === this.clave) return
    this.clave = clave
    this.celda.clear()
    asientos.forEach((a, i) => {
      const n = i + 2, x = (n % LADO) * CELDA, y = Math.floor(n / LADO) * CELDA, c = CELDA / 2
      this.celda.set(a.id, n)
      this.g.clearRect(x, y, CELDA, CELDA)
      this.g.fillStyle = '#16131f'
      this.g.beginPath(); this.g.arc(x + c, y + c, c - 3, 0, Math.PI * 2); this.g.fill()
      this.g.fillStyle = '#fffbf0'
      this.g.beginPath(); this.g.arc(x + c, y + c, c - 14, 0, Math.PI * 2); this.g.fill()
      const foto = new Image()
      foto.onload = () => {
        if (this.clave !== clave) return
        this.g.save()
        this.g.beginPath(); this.g.arc(x + c, y + c, c - 14, 0, Math.PI * 2); this.g.clip()
        this.g.drawImage(foto, x + 2, y - 2, CELDA - 4, CELDA - 4)
        this.g.restore()
        this.textura.needsUpdate = true
        this.alCambiar()
      }
      foto.src = retrato(a.ficha, a.acabado)
    })
    this.textura.needsUpdate = true
  }

  escribir(marcas: Map<number, Marca>, conObra: Set<number>): void {
    const { position: pos, uv, color } = this.malla.geometry.attributes as Record<string, Float32BufferAttribute>
    let n = 0
    const centro = new Vector3(), tinta = new Color()
    const cuadro = (celda: number, giro: number, largo: number, ancho: number, y: number) => {
      if (n >= MAXIMO) return
      const c = Math.cos(giro), s = Math.sin(giro), u = (celda % LADO) / LADO, v = 1 - Math.floor(celda / LADO) / LADO, d = 1 / LADO
      ;([[-1, -1], [-1, 1], [1, 1], [1, -1]] as const).forEach(([a, b], k) => {
        const x = (a * largo) / 2, z = (b * ancho) / 2, i = n * 4 + k
        pos!.setXYZ(i, centro.x + x * c + z * s, y, centro.z - x * s + z * c)
        uv!.setXY(i, u + ((a + 1) / 2) * d, v - ((b + 1) / 2) * d)
        color!.setXYZ(i, tinta.r, tinta.g, tinta.b)
      })
      n++
    }
    for (const [casilla, m] of marcas) {
      const e = Math.max(0.001, m.esc), obra = conObra.has(casilla)
      centro.copy(enCasilla(casilla, CENTRO, 0))
      tinta.copy(m.color).multiplyScalar(m.hipotecada ? 0.4 : 1)
      cuadro(obra ? MARCO : SOLIDA, mira(casilla), LARGO * e, ANCHO * e, Y_SUPERFICIE + 0.012)
      const celda = this.celda.get(m.id)
      if (celda === undefined || obra) continue
      // El retrato queda siempre derecho para quien mira la mesa de frente
      tinta.setScalar(m.hipotecada ? 0.5 : 1)
      cuadro(celda, 0, 0.52 * e, 0.52 * e, Y_SUPERFICIE + 0.016)
    }
    this.malla.geometry.setDrawRange(0, n * 6)
    for (const a of [pos, uv, color]) a!.needsUpdate = true
  }
}
