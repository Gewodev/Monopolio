import type { NombreMazo } from '@soles/motor'
import { BufferGeometry, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, MultiplyBlending, Quaternion, Vector3, type Texture } from 'three'
import type { Mundo } from './mundo.ts'
import { ease } from './tiempo.ts'

/** Proporción ancho/alto de cada cosa que se muestra. Toda carta mide 1 de alto en la escena. */
export const DIPTICO = 150 / 80, MAZO = 80 / 50
/** Grosor de la cartulina y radio de sus esquinas, en partes del alto de un título de 80 mm. */
const GROSOR = 0.4 / 80, RADIO = 2.5 / 80

export type Cara = `titulo-${number}` | `titulo-${number}-reves` | `postal-${number}` | `dorso-${NombreMazo | 'titulo'}` | (string & {})

export interface Carta {
  grupo: Group
  /** Curva la cartulina a lo ancho: 0 es plana. */
  doblar(k: number): void
  soltar(): void
}

/** Media silueta de la carta: alto en cada columna, más tupida en las esquinas para que el canto salga redondo. */
function columnas(w: number): { x: number; h: number }[] {
  const xs: { x: number; h: number }[] = []
  for (let i = 0; i <= 6; i++) { const a = (i / 6) * (Math.PI / 2); xs.push({ x: -w / 2 + RADIO * (1 - Math.cos(a)), h: 0.5 - RADIO * (1 - Math.sin(a)) }) }
  for (let i = 1; i < 12; i++) xs.push({ x: -w / 2 + RADIO + ((w - 2 * RADIO) * i) / 12, h: 0.5 })
  return [...xs, ...xs.slice(0, 7).reverse().map(c => ({ x: -c.x, h: c.h }))]
}

/** Una cara de la carta (`lado` 1 frente, -1 dorso) o su canto, listas para curvarse. */
export function hoja(w: number, lado: 1 | -1 | 0): BufferGeometry {
  const cs = columnas(w), pos: number[] = [], uv: number[] = [], idx: number[] = [], z = GROSOR / 2
  if (lado) {
    for (const c of cs) for (const s of [1, -1]) { pos.push(c.x, s * c.h, lado * z); uv.push(lado > 0 ? c.x / w + 0.5 : 0.5 - c.x / w, 0.5 + s * c.h) }
    for (let i = 0; i < cs.length - 1; i++) { const a = i * 2; idx.push(...(lado > 0 ? [a, a + 1, a + 3, a, a + 3, a + 2] : [a, a + 3, a + 1, a, a + 2, a + 3])) }
  } else {
    const borde = [...cs.map(c => [c.x, c.h]), ...cs.slice().reverse().map(c => [c.x, -c.h])]
    for (const [x, y] of borde) { pos.push(x!, y!, z, x!, y!, -z); uv.push(0, 0, 0, 0) }
    for (let i = 0; i < borde.length; i++) { const a = i * 2, b = ((i + 1) % borde.length) * 2; idx.push(a, b, a + 1, b, b + 1, a + 1) }
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

const razon = (t: Texture): number => { const i = t.image as { width: number; height: number }; return i.width / i.height }

/** Una cartulina con su frente y su reverso, con la proporción de su imagen; brilla apenas para leerse igual desde cualquier ángulo. */
async function cartulina(m: Mundo, frente: Cara, dorso: Cara): Promise<Carta & { ancho: number }> {
  const [f, d] = await Promise.all([m.tex.carta(frente), m.tex.carta(dorso)])
  const ancho = razon(f), grupo = new Group()
  const cara = (t: Texture) => new MeshStandardMaterial({ map: t, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.4, roughness: 0.62 })
  const mallas = [
    new Mesh(hoja(ancho, 1), cara(f)), new Mesh(hoja(ancho, -1), cara(d)),
    new Mesh(hoja(ancho, 0), new MeshStandardMaterial({ color: '#d8ccb2', roughness: 0.8 })),
  ]
  mallas[0]!.castShadow = true
  grupo.add(...mallas)
  m.raiz.add(grupo)
  const planas = mallas.map(x => Float32Array.from(x.geometry.attributes.position!.array))
  let curva = 0
  return {
    grupo,
    ancho,
    doblar(k) {
      if (k === curva) return
      curva = k
      mallas.forEach((x, n) => {
        const p = x.geometry.attributes.position!, base = planas[n]!
        for (let i = 0; i < p.count; i++) p.setZ(i, base[i * 3 + 2]! + k * (base[i * 3]! ** 2 - (ancho / 2) ** 2))
        p.needsUpdate = true
      })
    },
    soltar() {
      m.raiz.remove(grupo)
      for (const x of mallas) { x.geometry.dispose(); x.material.dispose() }
    },
  }
}

export const crearCarta = (m: Mundo, frente: Cara, dorso: Cara): Promise<Carta> => cartulina(m, frente, dorso)

/** Rectángulo de cada fila del título, en partes de la carta y desde arriba a la izquierda. */
type Filas = Record<string, [number, number, number, number][]>
let filas: Promise<Filas> | null = null
const pedirFilas = (): Promise<Filas> => (filas ??= fetch('/cartas/filas.json').then(r => r.json() as Promise<Filas>).catch(() => ({})))

export interface Diptico extends Carta {
  /** 0 cerrado como un libro, 1 abierto: la postal a la izquierda y el título a la derecha. */
  abrir(k: number): void
  /** Marca la fila del título que se cobra. */
  marcar(fila: number): Promise<void>
}

/** Postal del lugar unida a su título: juntas forman un cuadro horizontal de 150 × 80. */
export async function crearDiptico(m: Mundo, casilla: number): Promise<Diptico> {
  const [postal, titulo] = await Promise.all([cartulina(m, `postal-${casilla}`, 'dorso-titulo'), cartulina(m, `titulo-${casilla}`, `titulo-${casilla}-reves`)])
  const grupo = new Group(), bisagra = new Group()
  m.raiz.remove(postal.grupo, titulo.grupo)
  const total = postal.ancho + titulo.ancho
  postal.grupo.position.x = -total / 2 + postal.ancho / 2
  bisagra.position.x = -total / 2 + postal.ancho
  titulo.grupo.position.x = titulo.ancho / 2
  bisagra.add(titulo.grupo)
  grupo.add(postal.grupo, bisagra)
  m.raiz.add(grupo)
  let marca: Mesh<BufferGeometry, MeshBasicMaterial> | null = null
  return {
    grupo,
    doblar: () => undefined,
    abrir(k) {
      bisagra.rotation.y = -Math.PI * 0.96 * (1 - k)
    },
    async marcar(fila) {
      const r = (await pedirFilas())[casilla]?.[fila]
      if (!r || marca) return
      const [x, y, w, h] = r, a = titulo.ancho, mx = 0.014, z = GROSOR
      const x0 = (x - 0.5) * a - mx, x1 = (x + w - 0.5) * a + mx, y0 = 0.5 - y + 0.004, y1 = 0.5 - y - h - 0.004
      const g = new BufferGeometry()
      g.setAttribute('position', new Float32BufferAttribute([x0, y0, z, x0, y1, z, x1, y1, z, x1, y0, z], 3))
      g.setIndex([0, 1, 2, 0, 2, 3])
      g.computeVertexNormals()
      marca = new Mesh(g, new MeshBasicMaterial({ color: '#ffffff', blending: MultiplyBlending, premultipliedAlpha: true, transparent: true, depthWrite: false, toneMapped: false }))
      titulo.grupo.add(marca)
      await m.tiempo.anima(320, k => { marca!.material.color.setRGB(1, 1 - 0.16 * k, 1 - 0.9 * k) })
    },
    soltar() {
      m.raiz.remove(grupo)
      marca?.geometry.dispose()
      marca?.material.dispose()
      postal.soltar()
      titulo.soltar()
    },
  }
}

const X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0)
/** Tendida sobre el tablero, boca arriba o boca abajo, girada `yaw`. */
export const tendida = (arriba: boolean, yaw = 0): Quaternion =>
  new Quaternion().setFromAxisAngle(Y, yaw).multiply(new Quaternion().setFromAxisAngle(X, arriba ? -Math.PI / 2 : Math.PI / 2))
/** La misma pose, pero mostrando el reverso. */
export const volteada = (q: Quaternion): Quaternion => q.clone().multiply(new Quaternion().setFromAxisAngle(Y, Math.PI))

export interface Pose { p: Vector3; q: Quaternion; s: number }
const p1 = new Vector3(), q1 = new Quaternion(), giro = new Quaternion()

/** Lleva la carta de una pose a otra. Los extremos se piden en cada cuadro porque la cámara puede moverse. */
export async function mover(m: Mundo, g: Group, de: () => Pose, a: () => Pose, ms: number, arco = 0, vueltas = 0): Promise<void> {
  await m.tiempo.anima(ms, k => {
    const e = ease.suave(k)
    const x = de(), y = a()
    g.position.copy(p1.lerpVectors(x.p, y.p, e))
    g.position.y += arco * ease.arco(k)
    g.quaternion.copy(q1.slerpQuaternions(x.q, y.q, e))
    if (vueltas) g.quaternion.multiply(giro.setFromAxisAngle(Y, vueltas * Math.PI * 2 * (1 - ease.entrada(k))))
    g.scale.setScalar(x.s + (y.s - x.s) * e)
  })
}

/** Gira la carta sobre su eje vertical, del reverso al frente, con un pequeño salto hacia quien mira. */
export async function voltear(m: Mundo, carta: Carta, pose: () => Pose, ms: number): Promise<void> {
  const g = carta.grupo
  await m.tiempo.anima(ms, k => {
    carta.doblar(k < 1 ? 0.22 * Math.sin(k * Math.PI * 2) : 0)
    const e = ease.suave(k)
    const { p, q, s } = pose()
    g.position.copy(p)
    g.quaternion.copy(q).multiply(giro.setFromAxisAngle(Y, Math.PI * (1 - e)))
    g.scale.setScalar(s * (1 + 0.09 * ease.arco(k)))
  })
}

/** Sostiene la carta frente a la cámara, con un vaivén apenas visible, el tiempo que haga falta para leerla. */
export async function sostener(m: Mundo, g: Group, pose: () => Pose, ms: number): Promise<void> {
  await m.tiempo.anima(ms, k => {
    const { p, q, s } = pose()
    const t = (k * ms) / 1000
    g.position.copy(p)
    g.quaternion.copy(q).multiply(giro.setFromAxisAngle(Y, Math.sin(t * 1.5) * 0.05)).multiply(q1.setFromAxisAngle(X, Math.sin(t * 1.1) * 0.03))
    g.scale.setScalar(s)
  })
}
/** Tiempo de lectura según el largo del texto. */
export const lectura = (texto: string): number => Math.min(4600, 1700 + texto.length * 26)
