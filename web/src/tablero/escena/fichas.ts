import { Group, LatheGeometry, Mesh, MeshStandardMaterial, Vector2, Vector3 } from 'three'
import type { Acabado } from '../../comun/contrato.ts'
import { cargarModelo, liberarClonados, vestirFicha } from '../../comun/modelos.ts'
import { enCasilla, mira } from './mundo.ts'

/** Una sola ficha llena el ancho de la casilla (la base del modelo mide 0.8 de diámetro y el cuerpo, 1 de alto). */
const ESCALA_BASE = 1.02

/** Una ficha: `pivote` lleva posición y giro; `cuerpo` lleva el peso (aplastamiento al caer). */
export class Ficha {
  readonly pivote = new Group()
  readonly cuerpo = new Group()
  casilla = 0
  visible = true
  /** Clave de su aspecto; si cambia, la ficha se vuelve a construir. */
  clave = ''
  private carga = 0

  constructor() {
    this.pivote.add(this.cuerpo)
  }

  /** Solo la figura proyecta sombra: las piezas pequeñas (aros, base) no, para no duplicar dibujos. */
  ponerVisual(obj: Group): void {
    liberarClonados(this.cuerpo)
    this.cuerpo.clear()
    this.cuerpo.add(obj)
    obj.traverse(o => {
      if (o instanceof Mesh) o.castShadow = !Array.isArray(o.material) && o.material.name === 'Figura'
    })
  }

  /** Versión de la carga: una carga vieja que llega tarde no reemplaza a la nueva. */
  siguiente(): number {
    return ++this.carga
  }
  esActual(v: number): boolean {
    return v === this.carga
  }
}

/** Reemplazo mientras no llega el modelo: cuerpo de cerámica con aro del color del jugador. */
function reemplazo(): Group {
  const g = new Group()
  const perfil = [
    [0.4, 0], [0.4, 0.08], [0.3, 0.1], [0.22, 0.35], [0.16, 0.62], [0.2, 0.78], [0.12, 0.92], [0.001, 1],
  ].map(([x, y]) => new Vector2(x!, y!))
  const cuerpo = new Mesh(new LatheGeometry(perfil, 24), new MeshStandardMaterial({ name: 'Figura', color: '#e9edf4', roughness: 0.6 }))
  const aro = new Mesh(new LatheGeometry([new Vector2(0.4, 0), new Vector2(0.4, 0.05)], 24), new MeshStandardMaterial({ name: 'ColorJugador', color: '#ffffff', roughness: 0.4 }))
  g.add(cuerpo, aro)
  g.updateMatrixWorld(true)
  return g
}

export interface Puesto { p: Vector3; escala: number; giro: number }
/** Ubicación de la ficha `k` de `n` dentro de su casilla: en ronda y sin tocarse. Miran hacia donde se lee la casilla. */
export function puestoEnCasilla(casilla: number, k: number, n: number): Puesto {
  const giro = mira(casilla)
  if (n <= 1) return { p: enCasilla(casilla, 0.06, 0), escala: ESCALA_BASE, giro }
  const esquina = casilla % 9 === 0
  if (n === 2 && !esquina) return { p: enCasilla(casilla, k ? 0.36 : -0.26, k ? 0.12 : -0.12), escala: 0.76, giro }
  // En las casillas de lado hay más largo que ancho: la ronda se estira hacia el borde
  const largo = esquina ? 0.5 : 0.46, ancho = esquina ? 0.5 : 0.27
  const a = -Math.PI / 2 + (k * Math.PI * 2) / n
  const escala = Math.min(0.72, (esquina ? 1.05 : 0.86) * Math.sin(Math.PI / n))
  return { p: enCasilla(casilla, 0.05 + Math.sin(a) * largo, Math.cos(a) * ancho), escala, giro }
}

/** Dueña de las fichas: crea, reemplaza y coloca las del tablero. */
export class Fichas {
  readonly mapa = new Map<string, Ficha>()

  private padre: Group

  constructor(padre: Group) {
    this.padre = padre
  }

  /** Crea o actualiza la ficha del jugador `id`; el modelo llega en cuanto puede. */
  asegurar(id: string, ficha: string, colorHex: string, acabado: Acabado): Ficha {
    const clave = `${ficha}|${colorHex}|${acabado}`
    let f = this.mapa.get(id)
    if (f && f.clave === clave) return f
    if (!f) {
      f = new Ficha()
      this.mapa.set(id, f)
      this.padre.add(f.pivote)
    }
    f.clave = clave
    f.ponerVisual(vestirFicha(reemplazo(), colorHex, acabado) as Group)
    const version = f.siguiente()
    const destino = f
    cargarModelo(`/modelos/${ficha}-mesa.glb`)
      .then(g => {
        if (!destino.esActual(version) || destino.clave !== clave) return
        destino.ponerVisual(vestirFicha(g, colorHex, acabado) as Group)
      })
      .catch(() => undefined)
    return f
  }

  quitar(id: string): void {
    const f = this.mapa.get(id)
    if (!f) return
    liberarClonados(f.cuerpo)
    this.padre.remove(f.pivote)
    this.mapa.delete(id)
  }

  /** Reparte las fichas de una casilla (las que la ocupan, en orden) sin tocarse. */
  repartir(casilla: number, ids: string[]): Map<string, Puesto> {
    const out = new Map<string, Puesto>()
    ids.forEach((id, k) => out.set(id, puestoEnCasilla(casilla, k, ids.length)))
    return out
  }
}
