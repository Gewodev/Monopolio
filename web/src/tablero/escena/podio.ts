import type { FaseFin } from '@soles/motor'
import { Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, type Texture } from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { lienzo, rotulo, type Texturas } from './recursos.ts'

/** Oro, plata y bronce. */
const METAL = ['#ffc42e', '#dfe5ee', '#d08a4e']
/** Ancho y fondo de cada bloque, y cuánto sobresale del piso según el puesto. */
const LADO = [1.72, 1.46, 1.46], ALTO = [1.3, 0.86, 0.56]
const LARGO = 2.6

export interface Escalon {
  id: string
  /** 1, 2 o 3. En un empate, todos los que ganan llevan el 1. */
  puesto: number
  x: number
  z: number
  /** Altura de la tapa sobre el piso del podio. */
  alto: number
  /** Tamaño de la ficha. */
  escala: number
}

/** Quién va en cada escalón: gana quien está al centro y adelante; segundo a la izquierda y tercero a la derecha. */
export function escalones(f: Pick<FaseFin, 'ganadores' | 'clasificacion'>): Escalon[] {
  return f.clasificacion.slice(0, 3).map((id, n) => {
    const gana = f.ganadores.includes(id), puesto = gana ? 1 : n + 1
    return { id, puesto, x: [0, -1.64, 1.64][n]!, z: n === 0 ? 0.5 : gana ? 0.3 : 0, alto: ALTO[puesto - 1]!, escala: gana ? (n === 0 ? 2 : 1.7) : 1.65 }
  })
}

/** El podio: un piso oscuro del tamaño del mapa y tres bloques que suben desde abajo con la ficha encima. */
export class Podio {
  readonly grupo = new Group()
  private bloques: { grupo: Group; metal: MeshStandardMaterial; placa: MeshBasicMaterial }[] = []
  private piso = new Group()
  private rotulos: Texture[] = []
  private tex: Texturas
  private suelo: number

  /** `suelo` es la altura del mapa. */
  constructor(tex: Texturas, suelo: number) {
    this.tex = tex
    this.suelo = suelo
    const base = new Mesh(new RoundedBoxGeometry(7.96, 0.1, 7.96, 2, 0.04), new MeshStandardMaterial({ color: '#1b1628', roughness: 0.72 }))
    const filo = new Mesh(new RoundedBoxGeometry(8.06, 0.045, 8.06, 2, 0.02), new MeshStandardMaterial({ color: METAL[0]!, metalness: 0.8, roughness: 0.3 }))
    base.position.y = 0.05
    filo.position.y = 0.022
    base.receiveShadow = true
    this.piso.add(base, filo)
    this.piso.position.y = suelo
    this.grupo.add(this.piso)
    LADO.forEach((lado, n) => {
      const g = new Group()
      const bloque = new Mesh(new RoundedBoxGeometry(lado, LARGO, lado, 3, 0.05), new MeshStandardMaterial({ color: '#2b243d', roughness: 0.4, metalness: 0.1 }))
      bloque.position.y = -LARGO / 2 - 0.06
      const metal = new MeshStandardMaterial({ color: METAL[n]!, metalness: 0.82, roughness: 0.28 })
      const tapa = new Mesh(new RoundedBoxGeometry(lado + 0.05, 0.075, lado + 0.05, 3, 0.03), metal)
      tapa.position.y = -0.0375
      const placa = new MeshBasicMaterial({ transparent: true, toneMapped: false })
      const letrero = new Mesh(new PlaneGeometry(lado * 0.94, lado * 0.47), placa)
      letrero.position.set(0, -0.09 - lado * 0.235, lado / 2 + 0.004)
      bloque.castShadow = bloque.receiveShadow = tapa.receiveShadow = tapa.castShadow = true
      g.add(bloque, tapa, letrero)
      this.bloques.push({ grupo: g, metal, placa })
      this.grupo.add(g)
    })
    this.grupo.visible = false
  }

  /** Altura del piso donde nacen las fichas. */
  get piso0(): number { return this.suelo + 0.1 }

  /** Escribe puestos y nombres y deja los bloques a la vista o escondidos bajo el piso. */
  armar(lista: Escalon[], nombre: (id: string) => string, arriba: boolean): void {
    this.soltar()
    this.grupo.visible = true
    this.rotular(lista, arriba)
    this.bloques.forEach((b, n) => {
      const e = lista[n]
      b.grupo.visible = !!e
      if (!e) return
      const color = METAL[e.puesto - 1]!
      b.metal.color.set(color)
      const l = lienzo(512, 256)
      rotulo(l.g, String(e.puesto), 256, 92, 300, 168, color)
      rotulo(l.g, nombre(e.id), 256, 214, 480, 62, '#fffbf0', 800)
      const t = this.tex.de(l)
      this.rotulos.push(t)
      b.placa.map = t
      b.placa.needsUpdate = true
      this.subir(n, e, arriba ? 1 : 0)
    })
  }

  /** Los letreros de quienes ganan se callan mientras el título los dice en grande. */
  rotular(lista: Escalon[], ganan: boolean): void {
    this.bloques.forEach((b, n) => { b.placa.visible = ganan || lista[n]?.puesto !== 1 })
  }

  /** `k` va de 0 (la ficha entera bajo el piso) a 1. Devuelve la altura donde se para la ficha. */
  subir(n: number, e: Escalon, k: number): number {
    const fondo = -1.12 * e.escala
    const y = this.piso0 + fondo + (e.alto - fondo) * k
    this.bloques[n]!.grupo.position.set(e.x, y, e.z)
    return y
  }

  soltar(): void {
    this.grupo.visible = false
    for (const t of this.rotulos.splice(0)) this.tex.liberar(t)
  }
}
