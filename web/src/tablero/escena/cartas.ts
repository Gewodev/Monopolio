import type { NombreMazo } from '@soles/motor'
import { Group, Mesh, MeshStandardMaterial, Quaternion, Vector3, type Texture } from 'three'
import type { Mundo } from './mundo.ts'
import { ease } from './tiempo.ts'

/** Las cartas son cuerpos modelados en Blender (1.5 × 1, horizontales) con las láminas de `arte/impresion`. */
export const ANCHO = 1.5
export const ALTO = 1

export type Cara = `titulo-${number}` | `hipoteca-${number}` | `dorso-${NombreMazo | 'titulo'}` | (string & {})

export interface Carta { grupo: Group; soltar(): void }

/** Carta con su frente y su reverso; la cartulina brilla apenas para leerse igual desde cualquier ángulo. */
export async function crearCarta(m: Mundo, frente: Cara, dorso: Cara): Promise<Carta> {
  const [f, d] = await Promise.all([m.tex.impreso(frente), m.tex.impreso(dorso)])
  const grupo = new Group()
  const mats: MeshStandardMaterial[] = []
  const cara = (t: Texture) => {
    const x = new MeshStandardMaterial({ map: t, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.34, roughness: 0.42 })
    mats.push(x)
    return x
  }
  const matF = cara(f), matD = cara(d)
  m.cartaBase.traverse(o => {
    if (!(o instanceof Mesh)) return
    const nombre = Array.isArray(o.material) ? '' : o.material.name
    const malla = new Mesh(o.geometry, nombre === 'Cara' ? matF : nombre === 'Dorso' ? matD : o.material)
    malla.castShadow = nombre === 'Cara'
    // El modelo yace en el suelo; el grupo la mira de frente (cara hacia +z)
    malla.rotation.x = Math.PI / 2
    grupo.add(malla)
  })
  m.raiz.add(grupo)
  return {
    grupo,
    soltar() {
      m.raiz.remove(grupo)
      for (const x of mats) x.dispose()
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
export async function voltear(m: Mundo, g: Group, pose: () => Pose, ms: number): Promise<void> {
  await m.tiempo.anima(ms, k => {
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
