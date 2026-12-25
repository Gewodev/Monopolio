import { Duenos, type Marca } from './duenos.ts'
import {
  BoxGeometry, BufferGeometry, Color, CylinderGeometry, DoubleSide, Euler, Float32BufferAttribute, Group, InstancedMesh,
  Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, MirroredRepeatWrapping, Object3D, PlaneGeometry, Quaternion, RingGeometry,
  SphereGeometry, Sprite, SpriteMaterial, Vector3, type Material, type Texture, type WebGLRenderer,
} from 'three'
import { casillas, type NombreMazo } from '@soles/motor'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { cargarModelo } from '../../comun/modelos.ts'
import { hoja, MAZO, type Diptico, type Pose } from './cartas.ts'
import type { Anuncio, Trozo } from './anuncios.ts'
import { ESCALA_DADO, type Lanzamiento } from './dados.ts'
import { Fichas } from './fichas.ts'
import type { Sonido } from './sonido.ts'
import type { Tiempo } from './tiempo.ts'
import { Faro } from './faro.ts'
import { cargarFuentes, Texturas, texturaNumero } from './recursos.ts'

/** Radio del anillo de casillas (centro de las de lado y de las esquinas). */
const R = 4.8
/** Superficie del tablero: las casillas, fichas y casas se apoyan aquí. */
export const Y_SUPERFICIE = 0.125
/** El mapa queda apenas más bajo que las casillas; los dados y las cartas caen sobre él. */
export const Y_MAPA = 0.15
/** Distancia del centro de la casilla al centro de sus solares, por el borde de afuera. */
const SOLAR = 5.955 - R

export interface Ubic {
  x: number
  z: number
  /** Giro en Y para que el texto de la casilla quede derecho para quien está en ese lado. */
  theta: number
  /** Normal hacia afuera del tablero (hacia el borde). */
  nx: number
  nz: number
  /** Eje a lo largo del lado. */
  lx: number
  lz: number
  esquina: boolean
}

const LADOS = [
  { nx: 0, nz: 1, th: 0, p: (j: number): [number, number] => [4.5 - j, R] },
  { nx: -1, nz: 0, th: -Math.PI / 2, p: (j: number): [number, number] => [-R, 4.5 - j] },
  { nx: 0, nz: -1, th: Math.PI, p: (j: number): [number, number] => [-4.5 + j, -R] },
  { nx: 1, nz: 0, th: Math.PI / 2, p: (j: number): [number, number] => [R, -4.5 + j] },
]
const ESQUINAS: [number, number][] = [[R, R], [-R, R], [-R, -R], [R, -R]]

/** Posición de cada casilla (0 a 35) en el anillo. Las esquinas son 0, 9, 18 y 27. */
export function ubicar(i: number): Ubic {
  const s = Math.floor(i / 9)
  const j = i % 9
  const lado = LADOS[s]!
  const [x, z] = j === 0 ? ESQUINAS[s]! : lado.p(j)
  return { x, z, theta: lado.th, nx: lado.nx, nz: lado.nz, lx: lado.nz, lz: -lado.nx, esquina: j === 0 }
}

/**
 * Desde dónde se lee la casilla. La fila del fondo va derecha para quien está al frente, así la cámara nunca da la vuelta entera
 * y en la vista general solo quedan de costado las dos columnas.
 */
export const mira = (i: number): number => (Math.floor(i / 9) === 2 ? 0 : ubicar(i).theta)

/** Punto sobre la casilla, con desplazamientos en su sistema (hacia afuera y a lo largo). */
export function enCasilla(i: number, afuera: number, a: number, y = Y_SUPERFICIE): Vector3 {
  const u = ubicar(i)
  return new Vector3(u.x + u.nx * afuera + u.lx * a, y, u.z + u.nz * afuera + u.lz * a)
}

/** Conjunto de piezas iguales (casas, hoteles) con una malla instanciada por parte del modelo. */
export interface Item {
  m: Matrix4
  color: Color
}
export class Coleccion {
  readonly raiz = new Group()
  private partes: { malla: InstancedMesh; local: Matrix4; tinta: boolean }[] = []
  private tmp = new Matrix4()

  constructor(modelo: Object3D, capacidad: number) {
    modelo.updateMatrixWorld(true)
    modelo.traverse(o => {
      if (!(o instanceof Mesh)) return
      const origen = Array.isArray(o.material) ? o.material[0] : o.material
      if (!(origen instanceof MeshStandardMaterial)) return
      const tinta = origen.name === 'Grupo'
      const mat = tinta ? origen.clone() : origen
      if (tinta) mat.color.set('#ffffff')
      const malla = new InstancedMesh(o.geometry, mat, capacidad)
      malla.count = 0
      malla.castShadow = true
      malla.receiveShadow = true
      malla.frustumCulled = false
      this.raiz.add(malla)
      this.partes.push({ malla, local: o.matrixWorld.clone(), tinta })
    })
  }

  set(items: Item[]): void {
    for (const p of this.partes) {
      const n = Math.min(items.length, p.malla.instanceMatrix.count)
      for (let i = 0; i < n; i++) {
        const it = items[i]!
        this.tmp.multiplyMatrices(it.m, p.local)
        p.malla.setMatrixAt(i, this.tmp)
        if (p.tinta) p.malla.setColorAt(i, it.color)
      }
      p.malla.count = n
      p.malla.instanceMatrix.needsUpdate = true
      if (p.malla.instanceColor) p.malla.instanceColor.needsUpdate = true
    }
  }

  liberar(): void {
    for (const p of this.partes) p.malla.dispose()
  }
}

/** Partículas instanciadas con gravedad y vida corta: polvo, confeti. */
interface Particula {
  p: Vector3
  v: Vector3
  vida: number
  vidaMax: number
  escala: number
  giro: number
  viva: boolean
}
export class Particulas {
  readonly malla: InstancedMesh
  private lista: Particula[]
  private activas = 0
  private m = new Matrix4()
  private q = new Quaternion()
  private e = new Euler()
  private s = new Vector3()
  private color = new Color()

  private gravedad: number
  private roce: number

  constructor(geom: BufferGeometry, mat: Material, capacidad: number, gravedad: number, roce: number) {
    this.gravedad = gravedad
    this.roce = roce
    this.malla = new InstancedMesh(geom, mat, capacidad)
    this.malla.frustumCulled = false
    this.malla.instanceMatrix.setUsage(35048)
    this.lista = Array.from({ length: capacidad }, () => ({ p: new Vector3(), v: new Vector3(), vida: 0, vidaMax: 1, escala: 0, giro: 0, viva: false }))
    for (let i = 0; i < capacidad; i++) this.malla.setMatrixAt(i, this.m.makeScale(0, 0, 0))
    this.malla.instanceMatrix.needsUpdate = true
  }

  emitir(p: Vector3, v: Vector3, vida: number, escala: number, color?: Color): void {
    const libre = this.lista.find(x => !x.viva)
    if (!libre) return
    libre.p.copy(p)
    libre.v.copy(v)
    libre.vida = libre.vidaMax = vida
    libre.escala = escala
    libre.giro = Math.random() * 6
    libre.viva = true
    this.activas++
    if (color) this.malla.setColorAt(this.lista.indexOf(libre), color)
  }

  get viva(): boolean {
    return this.activas > 0
  }

  actualizar(dtS: number): void {
    if (this.activas === 0) return
    for (let i = 0; i < this.lista.length; i++) {
      const x = this.lista[i]!
      if (x.viva) {
        x.vida -= dtS
        if (x.vida <= 0) {
          x.viva = false
          this.activas--
        } else {
          x.v.y -= this.gravedad * dtS
          x.v.multiplyScalar(1 - this.roce * dtS)
          x.p.addScaledVector(x.v, dtS)
          if (x.p.y < 0.13) {
            x.p.y = 0.13
            x.v.y *= -0.3
          }
        }
      }
      const k = x.viva ? Math.min(1, x.vida / x.vidaMax) : 0
      this.e.set(x.giro + x.vida * 3, x.giro * 0.5 + x.vida * 2, 0)
      this.q.setFromEuler(this.e)
      this.s.setScalar(x.escala * (x.viva ? Math.max(0.2, k) : 0))
      this.m.compose(x.p, this.q, this.s)
      this.malla.setMatrixAt(i, this.m)
    }
    this.malla.instanceMatrix.needsUpdate = true
    if (this.malla.instanceColor) this.malla.instanceColor.needsUpdate = true
  }

  /** Oculta todo y vacía las partículas. */
  limpiar(): void {
    for (const x of this.lista) x.viva = false
    this.activas = 0
    for (let i = 0; i < this.lista.length; i++) this.malla.setMatrixAt(i, this.m.makeScale(0, 0, 0))
    this.malla.instanceMatrix.needsUpdate = true
  }

  colorear(i: number, c: Color): void {
    this.color.copy(c)
    this.malla.setColorAt(i, this.color)
  }
}
/** Una toma de cámara. Todo se alcanza con suavidad; `rapidez` es el tiempo de respuesta en ms. */
export interface Toma {
  punto: Vector3
  /** 1 muestra el tablero entero; 0.3 es un primer plano. */
  zoom: number
  /** Inclinación desde la vertical; `null` usa la de la vista elegida. */
  theta: number | null
  /** Giro alrededor de la mesa, sin envolver: la cámara sigue la vuelta completa del tablero. */
  phi: number
  /** Corrimiento del encuadre en pantallas: el punto se ve más a la derecha o más abajo. */
  dx: number
  dy: number
  rapidez: number
  /** Luz de la mesa: 1 normal; menos cuando importa lo que está al frente. */
  luz: number
  /** Radianes por segundo que la cámara gira sola alrededor de la mesa. */
  orbita: number
  /** Si está, la cámara persigue este punto en cada cuadro. */
  sigue: (() => Vector3) | null
}

export interface Placa {
  geo: BufferGeometry
  matriz: Matrix4
}

/** Todo lo que la escena necesita para animar; los estados los escribe `estado.ts`. */
export interface Mundo {
  raiz: Group
  tiempo: Tiempo
  sonido: Sonido
  tex: Texturas
  /** Tinte por casilla (1 normal, menos si está hipotecada) y resaltado (0 a 1). */
  tinte(casilla: number, base: number): void
  resaltarCasillas(lista: number[], amplitud: number): void
  /** Resalte propio por casilla: la estela que deja una ficha al avanzar. */
  estela(marcas: Map<number, number>, tono?: Color): void
  /** Luz sobre la casilla donde va a caer la ficha. */
  faro: Faro
  /** Levanta y gira una casilla sobre sí misma; la original queda oculta durante el giro. */
  volteo(casilla: number, dur: number, paso: (k: number, casilla: Mesh<BufferGeometry, MeshStandardMaterial>) => void): Promise<void>
  mazos: Record<NombreMazo, Group>
  marcas: InstancedMesh
  marcasEstado: Map<number, Marca>
  duenos: Duenos
  dados: [Object3D, Object3D]
  monedas: InstancedMesh
  billetes: Map<number, InstancedMesh>
  confeti: Particulas
  polvo: Particulas
  casas: Coleccion
  hoteles: Coleccion
  construcciones: { casilla: number; kind: 'casa' | 'hotel'; idx: number; esc: number; dy: number }[]
  rejas: Mesh
  anillo: Mesh
  martillo: Group
  sobre: Mesh
  podio: Group
  /** Tarima del remate: ahí se para quien va ganando. */
  tarima: Group
  fichas: Fichas
  toma: Toma
  /** Carta que se queda a la vista mientras alguien decide (compra o remate). */
  expuesta: { carta: Diptico; casilla: number; pose: () => Pose } | null
  /**
   * Pose frente a la cámara: `alto` es la parte de la pantalla que ocupa; `x`, `y` van de -1 a 1 y `razon` es ancho/alto.
   * Nunca se sale de la pantalla, salvo con `libre`. La define la escena.
   */
  presentar: (alto: number, x?: number, y?: number, razon?: number, libre?: boolean) => Pose
  /** Luces de la Comisaría, de 0 a 1. */
  sirena: number
  /** Filete del borde de la mesa: toma el color de quien juega. */
  filete: MeshStandardMaterial
  /** Algo llegó tarde (una imagen) y hay que volver a dibujar. */
  alRepintar: () => void
  /** Avisa si hay una carta al frente, para que la interfaz despeje la pantalla. */
  alFrente: (si: boolean) => void
  /** Lo que la interfaz debe decir en grande; `null` lo retira. */
  anunciar: (a: Anuncio | null) => void
  /** La cámara va de cerca (o deja de ir). */
  acercar: (si: boolean) => void
  /** Un pago salió de una cuenta (negativo) o llegó (positivo). */
  pagado: (id: string, cambio: number) => void
  /** La línea de relato, al pie. */
  relatar: (t: Trozo[]) => void
  /** De qué lado y con qué fuerza lanza ese jugador; el gesto de su celular se usa una sola vez. */
  lanzamiento: (jugador: string) => Lanzamiento
  /** Lado de la pantalla donde está la placa del jugador: -1 izquierda, 1 derecha. */
  lado: (jugador: string) => -1 | 0 | 1
  /** Si la pantalla es más alta que ancha. */
  parada: () => boolean
  /** Pantalla de tablet 4:3 acostada: la carta va arriba y la casilla abajo. */
  cuadrada: () => boolean
  banco: Vector3
  pozo: Vector3
  escribirMarcas(): void
  escribirConstrucciones(): void
  destruir(): void
}

export const COLOR_ORO = new Color('#ffc42e')
export const COLOR_PLATA = new Color('#dfe5ee')

/** Sitio de cada casilla en la lámina `casillas.webp` (4096 px); igual que `sitio()` en `arte/impresion/tablero.mjs`. */
export function rectangulo(id: number): { u0: number; v0: number; u1: number; v1: number } {
  const W = 480, H = 772, S = 4096
  const esq = id % 9 === 0
  const k = id - 1 - Math.floor(id / 9)
  const x = esq ? (id / 9) * (H + 24) + 12 : (k % 8) * (W + 24) + 12
  const y = esq ? 4 * (H + 24) + 12 : Math.floor(k / 8) * (H + 24) + 12
  return { u0: x / S, u1: (x + (esq ? H : W)) / S, v1: 1 - y / S, v0: 1 - (y + H) / S }
}

function primeraMalla(o: Object3D | undefined): Mesh<BufferGeometry, MeshStandardMaterial> {
  let hallada: Mesh<BufferGeometry, MeshStandardMaterial> | null = null
  o?.traverse(x => { if (!hallada && x instanceof Mesh) hallada = x as Mesh<BufferGeometry, MeshStandardMaterial> })
  if (!hallada) throw new Error('Falta una pieza del tablero')
  return hallada
}

/** Una pieza suelta; si su modelo no llega, un bloque del mismo tamaño para no detener la partida. */
function pieza(nombre: string, color: string, [x, y, z]: [number, number, number], material = ''): Promise<Group> {
  return cargarModelo(`/piezas/${nombre}.glb`).catch(() => {
    console.warn('[escena] falta', nombre)
    const g = new Group()
    g.add(new Mesh(new BoxGeometry(x, y, z).translate(0, nombre === 'dado' ? 0 : y / 2, 0), new MeshStandardMaterial({ name: material, color, roughness: 0.6 })))
    return g
  })
}

/** Construye el tablero completo y espera a que las láminas y los modelos estén listos. */
export async function construirMundo(renderer: WebGLRenderer, tiempo: Tiempo, sonido: Sonido, ligera: boolean): Promise<Mundo> {
  const tex = new Texturas(renderer.capabilities.getMaxAnisotropy())
  const chica = ligera || renderer.capabilities.maxTextureSize < 4096
  const [, tablero, casa, hotel, dado, martilloM, monedaM, lamina, mapa, madera, dorsoCh, dorsoFe, cesped] = await Promise.all([
    cargarFuentes(),
    cargarModelo('/piezas/tablero.glb'),
    pieza('casa', '#1a8046', [0.2, 0.18, 0.2]), pieza('hotel', '#d42b2b', [0.46, 0.4, 0.34]), pieza('dado', '#fbf6e9', [0.44, 0.44, 0.44], 'Hueso'),
    pieza('martillo', '#6b3b0c', [0.6, 0.34, 0.34]), pieza('moneda', '#ffc42e', [0.17, 0.02, 0.17]),
    tex.impreso(chica ? 'casillas-ligera' : 'casillas'), tex.impreso(chica ? 'centro-ligera' : 'centro'), tex.impreso('mesa'),
    tex.carta('dorso-chasqui'), tex.carta('dorso-feria'), tex.impreso('solar'),
  ])

  // En glTF la V crece hacia abajo; las láminas se cargan con la V hacia arriba
  const enderezar = (g: BufferGeometry): BufferGeometry => {
    const uv = g.attributes.uv!
    return g.clone().setAttribute('uv', new Float32BufferAttribute(Array.from({ length: uv.count }, (_, i) => [uv.getX(i), 1 - uv.getY(i)]).flat(), 2))
  }

  const raiz = new Group()
  raiz.name = 'mesa'

  // Mesa de madera: la foto se repite en espejo y se oscurece hacia los bordes
  madera.wrapS = madera.wrapT = MirroredRepeatWrapping
  madera.repeat.set(2.6, 2.6)
  madera.offset.set(-0.8, -0.8)
  const sueloGeo = new PlaneGeometry(67.6, 67.6, 34, 34)
  const pos = sueloGeo.attributes.position!
  const luzSuelo = new Float32Array(pos.count * 3)
  for (let i = 0; i < pos.count; i++) {
    const r = Math.hypot(pos.getX(i), pos.getY(i))
    luzSuelo.fill(Math.max(0.02, (1 - Math.max(0, r - 6.5) / 13) * 0.8), i * 3, i * 3 + 3)
  }
  sueloGeo.setAttribute('color', new Float32BufferAttribute(luzSuelo, 3))
  const suelo = new Mesh(sueloGeo, new MeshStandardMaterial({ map: madera, roughness: 0.62, vertexColors: true }))
  suelo.rotation.x = -Math.PI / 2
  suelo.position.y = -0.17
  suelo.receiveShadow = true
  raiz.add(suelo)

  let filete = new MeshStandardMaterial()
  // Cuerpo del tablero, filete, marco, solares y mapa en relieve
  tablero.updateMatrixWorld(true)
  for (const nombre of ['Base', 'Filete', 'Marco', 'Rombos', 'Solares', 'Lotes', 'Mapa']) {
    const origen = primeraMalla(tablero.getObjectByName(nombre))
    const malla = new Mesh(origen.geometry, origen.material.clone())
    if (nombre === 'Mapa') {
      malla.geometry = enderezar(origen.geometry)
      malla.material = new MeshStandardMaterial({ map: mapa, roughness: 0.6 })
    }
    if (nombre === 'Lotes') {
      malla.geometry = enderezar(origen.geometry)
      malla.material = new MeshStandardMaterial({ map: cesped, roughness: 0.85 })
    }
    if ((nombre === 'Base' || nombre === 'Marco') && malla.material instanceof MeshStandardMaterial) Object.assign(malla.material, { roughness: 0.78, clearcoat: 0 })
    malla.receiveShadow = true
    malla.castShadow = nombre === 'Base'
    if (nombre === 'Filete' && malla.material instanceof MeshStandardMaterial) filete = malla.material
    raiz.add(malla)
  }

  // Casillas: placas de canto redondeado fundidas en una sola malla, cada una con su impresión y su propio tinte
  const placaLado = primeraMalla(tablero.getObjectByName('Placa')).geometry
  const placaEsquina = primeraMalla(tablero.getObjectByName('PlacaEsquina')).geometry
  const piezas: BufferGeometry[] = []
  const tramo = new Map<number, { ini: number; n: number }>()
  let cuenta = 0
  const placaDe = (id: number): BufferGeometry => {
    const g = (id % 9 === 0 ? placaEsquina : placaLado).clone()
    const r = rectangulo(id), alReves = mira(id) !== ubicar(id).theta
    const uv = g.attributes.uv!
    const nuevo = new Float32Array(uv.count * 2)
    for (let k = 0; k < uv.count; k++) {
      const x = alReves ? 1 - uv.getX(k) : uv.getX(k), y = alReves ? 1 - uv.getY(k) : uv.getY(k)
      nuevo[k * 2] = r.u0 + x * (r.u1 - r.u0)
      nuevo[k * 2 + 1] = r.v0 + (1 - y) * (r.v1 - r.v0)
    }
    g.setAttribute('uv', new Float32BufferAttribute(nuevo, 2))
    for (const a of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(a)) g.deleteAttribute(a)
    return g
  }
  for (const c of casillas) {
    const g = placaDe(c.id)
    const u = ubicar(c.id)
    g.applyMatrix4(new Matrix4().makeRotationY(u.theta).setPosition(u.x, 0, u.z))
    const n = g.attributes.position!.count
    g.setAttribute('color', new Float32BufferAttribute(new Float32Array(n * 3).fill(1), 3))
    tramo.set(c.id, { ini: cuenta, n })
    cuenta += n
    piezas.push(g)
  }
  const matPlacas = new MeshStandardMaterial({ map: lamina, roughness: 0.5, vertexColors: true })
  const placas = new Mesh(mergeGeometries(piezas), matPlacas)
  placas.receiveShadow = true
  placas.name = 'casillas'
  raiz.add(placas)
  const posicion = placas.geometry.attributes.position!
  const original = new Float32Array(posicion.array)
  const tintes: number[] = casillas.map(() => 1)
  const resalte = new Map<number, number>()
  const CALIDO = new Color(1.1, 0.95, 0.45), brillo = CALIDO.clone()
  function escribirColores(): void {
    const col = placas.geometry.attributes.color!
    for (const [id, t] of tramo) {
      const b = tintes[id] ?? 1
      const r = resalte.get(id) ?? 0
      for (let v = t.ini; v < t.ini + t.n; v++) col.setXYZ(v, b * (1 + r * brillo.r), b * (1 + r * brillo.g), b * (1 + r * brillo.b))
    }
    col.needsUpdate = true
  }
  function ocultarCasilla(id: number, oculta: boolean): void {
    const t = tramo.get(id)!
    for (let v = t.ini; v < t.ini + t.n; v++) posicion.setXYZ(v, original[v * 3]!, oculta ? -60 : original[v * 3 + 1]!, original[v * 3 + 2]!)
    posicion.needsUpdate = true
  }

  const faro = new Faro([placaLado, placaEsquina].map(g => { g.computeBoundingBox(); const c = g.boundingBox!; return [c.max.x - c.min.x, c.max.z - c.min.z] }))
  raiz.add(faro.raiz)

  // Mazos: pilas de cartas horizontales, algo desordenadas, en sus recuadros del mapa
  const mazos = {} as Record<NombreMazo, Group>
  const cantoMazo = new MeshStandardMaterial({ color: '#f1ecdf', roughness: 0.8 })
  const reves = hoja(MAZO, 1)
  for (const [nombre, x, dorso] of [['chasqui', -2.91, dorsoCh], ['feria', 2.91, dorsoFe]] as const) {
    const g = new Group()
    const alto = 0.13
    const taco = new Mesh(new BoxGeometry(ANCHO_MAZO - 0.02, alto, ANCHO_MAZO / MAZO - 0.02), cantoMazo)
    taco.position.y = alto / 2
    taco.castShadow = true
    g.add(taco)
    const cara = new MeshStandardMaterial({ map: dorso, roughness: 0.45 })
    for (let k = 0; k < 3; k++) {
      const c = new Mesh(reves, cara)
      c.rotation.set(-Math.PI / 2, 0, (k - 1) * 0.035)
      c.scale.setScalar(ANCHO_MAZO / MAZO)
      c.position.y = alto + 0.004 + k * 0.006
      g.add(c)
    }
    g.position.set(x, Y_MAPA - 0.02, -3.13)
    g.name = `mazo-${nombre}`
    raiz.add(g)
    mazos[nombre] = g
  }

  // Dueño de cada propiedad: una regleta de su color en la ranura entre la casilla y sus solares
  const marcas = new InstancedMesh(new BoxGeometry(0.955, 0.05, 0.068), new MeshStandardMaterial({ roughness: 0.3 }), 36)
  marcas.count = 0
  marcas.castShadow = true
  marcas.frustumCulled = false
  raiz.add(marcas)

  const duenos = new Duenos(tex, () => mundo.alRepintar())
  raiz.add(duenos.malla)

  const unDado = (): Object3D => {
    const d = dado.clone(true)
    d.scale.setScalar(ESCALA_DADO)
    d.traverse(o => { if (o instanceof Mesh) { o.castShadow = !Array.isArray(o.material) && o.material.name === 'Hueso'; o.receiveShadow = true } })
    raiz.add(d)
    return d
  }
  const dados: [Object3D, Object3D] = [unDado(), unDado()]

  const monedas = new InstancedMesh(primeraMalla(monedaM).geometry, new MeshStandardMaterial({ metalness: 1, roughness: 0.26 }), 60)
  monedas.count = 0
  monedas.castShadow = true
  monedas.frustumCulled = false
  raiz.add(monedas)
  // Billetes impresos: una malla por valor
  const billetes = new Map<number, InstancedMesh>()
  await Promise.all([10, 20, 50, 100, 200].map(async v => {
    const geo = new BoxGeometry(0.68, 0.008, 0.34)
    const malla = new InstancedMesh(geo, new MeshStandardMaterial({ map: await tex.carta(`billete-${v}-mini`), roughness: 0.65 }), 10)
    malla.count = 0
    malla.castShadow = true
    malla.frustumCulled = false
    billetes.set(v, malla)
    raiz.add(malla)
  }))

  const confeti = new Particulas(new PlaneGeometry(0.08, 0.13), new MeshStandardMaterial({ side: DoubleSide, roughness: 0.6 }), 220, 3.2, 0.6)
  raiz.add(confeti.malla)
  const polvo = new Particulas(new SphereGeometry(0.05, 6, 4), new MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.8 }), 120, 2.2, 1.4)
  raiz.add(polvo.malla)

  const casas = new Coleccion(casa, 40)
  const hoteles = new Coleccion(hotel, 12)
  raiz.add(casas.raiz, hoteles.raiz)

  // Comisaría: reja que baja sobre la ficha, en una sola malla
  const piezasReja: BufferGeometry[] = []
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2
    const barra = new CylinderGeometry(0.022, 0.022, 1.15, 8)
    barra.translate(Math.cos(a) * 0.5, 0.575, Math.sin(a) * 0.5)
    piezasReja.push(barra)
  }
  for (const y of [0.04, 0.6, 1.15]) {
    const aro = new CylinderGeometry(0.53, 0.53, 0.05, 32, 1, true)
    aro.translate(0, y, 0)
    piezasReja.push(aro)
  }
  const rejas = new Mesh(mergeGeometries(piezasReja), new MeshStandardMaterial({ color: '#7f8aa3', metalness: 0.9, roughness: 0.32, side: DoubleSide }))
  rejas.castShadow = true
  rejas.position.copy(enCasilla(9, 0, 0))
  rejas.visible = false
  raiz.add(rejas)

  const anillo = new Mesh(new RingGeometry(0.44, 0.54, 56), new MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.9, depthWrite: false }))
  anillo.rotation.x = -Math.PI / 2
  anillo.position.y = Y_SUPERFICIE + 0.012
  anillo.visible = false
  raiz.add(anillo)

  const martillo = martilloM.clone(true)
  martillo.traverse(o => { if (o instanceof Mesh) o.castShadow = true })
  martillo.visible = false
  raiz.add(martillo)

  const sobre = new Mesh(new BoxGeometry(0.5, 0.03, 0.34), new MeshStandardMaterial({ color: '#fdfcf8', roughness: 0.7 }))
  sobre.castShadow = true
  sobre.visible = false
  raiz.add(sobre)

  // Podio: tres bloques de canto redondeado con su puesto al frente y una tapa clara
  const podio = new Group()
  const ALTO_PODIO = [0.7, 1.0, 0.45]
  ALTO_PODIO.forEach((h, k) => {
    const x = [-1.3, 0, 1.3][k]!
    const bloque = new Mesh(new RoundedBoxGeometry(1.27, h, 1.3, 4, 0.07), new MeshStandardMaterial({ color: ['#2f6be0', '#e23640', '#0e9290'][k]!, roughness: 0.42 }))
    bloque.position.set(x, h / 2 + Y_MAPA - 0.02, 0)
    const tapa = new Mesh(new CylinderGeometry(0.52, 0.52, 0.03, 56), new MeshStandardMaterial({ color: '#fffaf0', roughness: 0.6 }))
    tapa.position.set(x, h + Y_MAPA - 0.015, 0)
    const alto = Math.min(0.62, h * 0.86)
    const puesto = new Mesh(new PlaneGeometry(alto * 1.25, alto), new MeshBasicMaterial({ map: texturaNumero(['2', '1', '3'][k]!, '#ffffff', tex), transparent: true, toneMapped: false }))
    puesto.position.set(x, h / 2 + Y_MAPA - 0.02, 0.656)
    bloque.castShadow = bloque.receiveShadow = tapa.receiveShadow = true
    podio.add(bloque, tapa, puesto)
  })
  podio.visible = false
  raiz.add(podio)

  const tarima = new Group()
  for (const [r, h, y, c] of [[0.66, 0.1, 0.05, '#e5323f'], [0.54, 0.08, 0.13, '#ffc42e']] as const) {
    const b = new Mesh(new CylinderGeometry(r, r + 0.03, h, 56), new MeshStandardMaterial({ color: c, roughness: 0.35 }))
    b.position.y = y
    b.castShadow = b.receiveShadow = true
    tarima.add(b)
  }
  tarima.position.set(0, Y_MAPA, 0.55)
  tarima.visible = false
  raiz.add(tarima)

  const mtx = new Matrix4()
  const q = new Quaternion()
  const mundo: Mundo = {
    raiz,
    tiempo,
    sonido,
    tex,
    tinte(casilla, b) {
      tintes[casilla] = b
      escribirColores()
    },
    resaltarCasillas(lista, amplitud) {
      resalte.clear()
      brillo.copy(CALIDO)
      for (const c of lista) resalte.set(c, amplitud)
      escribirColores()
    },
    estela(marcas, tono) {
      resalte.clear()
      if (tono) brillo.setRGB(tono.r * 2.1 - 0.7, tono.g * 2.1 - 0.7, tono.b * 2.1 - 0.7)
      else brillo.copy(CALIDO)
      for (const [c, v] of marcas) resalte.set(c, v)
      escribirColores()
    },
    async volteo(casilla, dur, paso) {
      const u = ubicar(casilla)
      const geo = placaDe(casilla)
      const mat = new MeshStandardMaterial({ map: lamina, roughness: 0.5, side: DoubleSide })
      const placa = new Mesh(geo, mat)
      placa.castShadow = true
      placa.rotation.order = 'YXZ'
      placa.rotation.y = u.theta
      placa.position.set(u.x, 0, u.z)
      raiz.add(placa)
      ocultarCasilla(casilla, true)
      await tiempo.anima(dur, k => paso(k, placa))
      raiz.remove(placa)
      geo.dispose()
      mat.dispose()
      ocultarCasilla(casilla, false)
    },
    faro,
    mazos,
    marcas,
    marcasEstado: new Map(),
    duenos,
    dados,
    monedas,
    billetes,
    confeti,
    polvo,
    casas,
    hoteles,
    construcciones: [],
    rejas,
    anillo,
    martillo,
    sobre,
    podio,
    tarima,
    fichas: new Fichas(raiz),
    toma: { punto: new Vector3(), zoom: 1, theta: null, phi: 0, dx: 0, dy: 0, rapidez: 260, luz: 1, orbita: 0, sigue: null },
    sirena: 0,
    filete,
    expuesta: null,
    alFrente: () => undefined,
    alRepintar: () => undefined,
    anunciar: () => undefined,
    acercar: () => undefined,
    pagado: () => undefined,
    relatar: () => undefined,
    lado: () => 0,
    lanzamiento: () => ({ lado: 0, fuerza: 0.5, angulo: 0 }),
    presentar: () => ({ p: new Vector3(0, 3, 0), q: new Quaternion(), s: 3 }),
    parada: () => false,
    cuadrada: () => false,
    // La pareja huanca impresa junto al logotipo hace de banco: de él sale y a él vuelve el dinero
    banco: new Vector3(-2.4, 0.35, 1.8),
    pozo: enCasilla(18, 0, 0, 0.35),
    escribirMarcas() {
      let i = 0
      for (const [casilla, m] of mundo.marcasEstado) {
        const k = Math.max(0.001, m.esc)
        q.setFromEuler(new Euler(0, ubicar(casilla).theta, 0))
        mtx.compose(enCasilla(casilla, 0.818, 0, Y_SUPERFICIE + 0.012), q, new Vector3(k, k, k))
        marcas.setMatrixAt(i, mtx)
        marcas.setColorAt(i, m.color)
        i++
      }
      marcas.count = i
      marcas.instanceMatrix.needsUpdate = true
      if (marcas.instanceColor) marcas.instanceColor.needsUpdate = true
      duenos.escribir(mundo.marcasEstado, new Set(mundo.construcciones.map(c => c.casilla)))
    },
    escribirConstrucciones() {
      const items: Item[] = []
      const hot: Item[] = []
      for (const c of mundo.construcciones) {
        const base = enCasilla(c.casilla, SOLAR, c.kind === 'casa' ? (c.idx - 1.5) * 0.228 : 0, Y_SUPERFICIE + 0.004 + c.dy)
        const e = c.esc * (c.kind === 'casa' ? 1.06 : 1.28)
        const m = new Matrix4().compose(base, new Quaternion().setFromEuler(new Euler(0, mira(c.casilla), 0)), new Vector3(e, e, e))
        ;(c.kind === 'casa' ? items : hot).push({ m, color: BLANCO })
      }
      casas.set(items)
      hoteles.set(hot)
    },
    destruir() {
      raiz.traverse(o => {
        if (o instanceof Mesh) {
          for (const mt of Array.isArray(o.material) ? o.material : [o.material]) (mt as Material).dispose()
        }
        if (o instanceof Sprite) o.material.dispose()
      })
      casas.liberar()
      hoteles.liberar()
      placas.geometry.dispose()
      tex.destruir()
    },
  }
  return mundo
}
const ANCHO_MAZO = 1.34
const BLANCO = new Color('#ffffff')

/** Sprite para etiquetas flotantes (montos, avisos): siempre por delante de lo demás. */
export function etiquetaSprite(textura: Texture, ancho = 1.3, alto = 0.45): Sprite {
  const s = new Sprite(new SpriteMaterial({ map: textura, transparent: true, depthWrite: false, depthTest: false }))
  s.scale.set(ancho, alto, 1)
  s.renderOrder = 20
  return s
}
