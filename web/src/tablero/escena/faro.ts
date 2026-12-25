import { AdditiveBlending, BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, Path, Shape, ShapeGeometry } from 'three'
import type { Signo } from './anuncios.ts'
import { mira, ubicar, Y_SUPERFICIE } from './mundo.ts'

/** Los colores de la interfaz (`--bien`, `--dinero`, `--mal`, `--info`), más cargados: la luz se suma a la foto y los aclara. */
export const LUZ_SIGNO: Record<Signo, Color> = { bien: new Color('#1fb34a'), libre: new Color('#ffae00'), mal: new Color('#ff4a3d'), nada: new Color('#19c2b4') }

/** Marco de luz y resplandor que se levantan sobre la casilla donde va a caer la ficha. */
export class Faro {
  readonly raiz = new Group()
  private marco = new MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false })
  private haz = new MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, vertexColors: true, side: DoubleSide, blending: AdditiveBlending })
  private piezas: { marco: Mesh; haz: Mesh }[]

  /** `medidas`: largo y fondo de una casilla de lado y de una esquina. */
  constructor(medidas: [number, number][]) {
    this.piezas = medidas.map(([w, d]) => {
      const marco = new Mesh(borde(w, d, 0.1), this.marco), haz = new Mesh(cortina(w, d), this.haz)
      marco.rotation.x = -Math.PI / 2
      marco.position.y = 0.018
      marco.renderOrder = 2
      haz.renderOrder = 3
      this.raiz.add(marco, haz)
      return { marco, haz }
    })
    this.raiz.visible = false
    this.raiz.name = 'faro'
  }

  encender(casilla: number, color: Color): void {
    const u = ubicar(casilla)
    this.raiz.position.set(u.x, Y_SUPERFICIE, u.z)
    this.raiz.rotation.y = mira(casilla)
    this.piezas.forEach((p, i) => { p.marco.visible = p.haz.visible = (i === 1) === u.esquina })
    this.marco.color.copy(color)
    // Un color claro alumbra más que uno oscuro: se empareja para no quemar la casilla
    this.haz.color.copy(color).multiplyScalar(0.3 / Math.max(0.3, 0.3 * color.r + 0.6 * color.g + 0.1 * color.b))
    this.poner(0, 0)
    this.raiz.visible = true
  }

  /** `marco` y `haz` van de 0 a 1; `abre` agranda el marco, como una onda. */
  poner(marco: number, haz: number, abre = 0): void {
    this.marco.opacity = marco
    this.haz.opacity = haz
    for (const p of this.piezas) { p.haz.scale.y = Math.max(0.01, haz) * 1.25; p.marco.scale.setScalar(1 + abre) }
  }

  apagar(): void { this.raiz.visible = false }
}

function borde(w: number, d: number, g: number): ShapeGeometry {
  const caja = <T extends Path>(p: T, x: number, y: number, r: number): T => {
    p.moveTo(-x + r, -y); p.lineTo(x - r, -y); p.quadraticCurveTo(x, -y, x, -y + r); p.lineTo(x, y - r); p.quadraticCurveTo(x, y, x - r, y)
    p.lineTo(-x + r, y); p.quadraticCurveTo(-x, y, -x, y - r); p.lineTo(-x, -y + r); p.quadraticCurveTo(-x, -y, -x + r, -y)
    return p
  }
  const s = caja(new Shape(), w / 2, d / 2, 0.09)
  s.holes.push(caja(new Path(), w / 2 - g, d / 2 - g, 0.05))
  return new ShapeGeometry(s, 5)
}

/** Cuatro paredes sin tapa que se desvanecen hacia arriba. */
function cortina(w: number, d: number): BufferGeometry {
  const esq = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => [(x! * w) / 2, (z! * d) / 2] as const)
  const pos: number[] = [], col: number[] = [], idx: number[] = []
  esq.forEach((a, i) => {
    const b = esq[(i + 1) % 4]!, n = i * 4
    pos.push(a[0], 0, a[1], b[0], 0, b[1], b[0], 1, b[1], a[0], 1, a[1])
    col.push(1, 1, 1, 0.9, 1, 1, 1, 0.9, 1, 1, 1, 0, 1, 1, 1, 0)
    idx.push(n, n + 1, n + 2, n, n + 2, n + 3)
  })
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(pos, 3))
  g.setAttribute('color', new Float32BufferAttribute(col, 4))
  g.setIndex(idx)
  return g
}
