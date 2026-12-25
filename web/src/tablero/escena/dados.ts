import { Quaternion, Vector3 } from 'three'

/** Medio lado del dado y radio de sus cantos (como `dado.glb`). */
const H = 0.22, R = 0.085, N = H - R
const G = 15, PASO = 1 / 300, REBOTE = 0.38, ROCE = 0.34
/** Inercia de un cubo macizo de masa 1. */
const INERCIA = (2 / 3) * H * H
const UP = new Vector3(0, 1, 0)
const EJES = [new Vector3(1, 0, 0), new Vector3(-1, 0, 0), new Vector3(0, 1, 0), new Vector3(0, -1, 0), new Vector3(0, 0, 1), new Vector3(0, 0, -1)]
/** Valor de cada cara del modelo: +x 3, -x 4, +y 1, -y 6, +z 2, -z 5. Las opuestas suman 7. */
const VALOR = [3, 4, 1, 6, 2, 5]
const ESQUINAS = [-1, 1].flatMap(x => [-1, 1].flatMap(y => [-1, 1].map(z => new Vector3(x * N, y * N, z * N))))

interface Cuerpo { p: Vector3; v: Vector3; q: Quaternion; w: Vector3 }
export interface Cuadro { p: Vector3; q: Quaternion }
export interface Tirada {
  /** Recorrido de cada dado a 60 cuadros por segundo. */
  pistas: [Cuadro[], Cuadro[]]
  /** Golpes fuertes contra la mesa o entre dados: segundo e intensidad de 0 a 1. */
  golpes: { t: number; fuerza: number }[]
  segundos: number
}

/** Orientación con la cara `v` hacia arriba, girada `yaw` alrededor de la vertical. */
export function orientacionDado(v: number, yaw: number): Quaternion {
  const base = new Quaternion().setFromUnitVectors(EJES[VALOR.indexOf(v)] ?? UP, UP)
  return new Quaternion().setFromAxisAngle(UP, yaw).multiply(base)
}

const giro = new Quaternion()
function integrar(c: Cuerpo): void {
  c.v.y -= G * PASO
  c.p.addScaledVector(c.v, PASO)
  const a = c.w.length()
  if (a > 1e-5) c.q.premultiply(giro.setFromAxisAngle(tmpA.copy(c.w).divideScalar(a), a * PASO)).normalize()
  c.w.multiplyScalar(0.9992)
}
const tmpA = new Vector3(), tmpB = new Vector3(), tmpC = new Vector3()

/** Impulso en el punto `r` (relativo al centro) contra algo fijo o contra otro dado. Devuelve la velocidad de choque. */
function chocar(a: Cuerpo, ra: Vector3, n: Vector3, b?: Cuerpo, rb?: Vector3): number {
  const vel = new Vector3().crossVectors(a.w, ra).add(a.v)
  if (b && rb) vel.sub(new Vector3().crossVectors(b.w, rb).add(b.v))
  const vn = vel.dot(n)
  if (vn >= 0) return 0
  const masa = (r: Vector3, d: Vector3) => 1 + tmpB.crossVectors(r, d).lengthSq() / INERCIA
  const e = -vn < 0.55 ? 0 : REBOTE
  const j = (-(1 + e) * vn) / (masa(ra, n) + (b && rb ? masa(rb, n) : 0))
  const t = vel.addScaledVector(n, -vn)
  const vt = t.length()
  const empuje = n.clone().multiplyScalar(j)
  if (vt > 1e-4) {
    t.divideScalar(vt)
    empuje.addScaledVector(t, -Math.min(ROCE * j, vt / (masa(ra, t) + (b && rb ? masa(rb, t) : 0))))
  }
  a.v.add(empuje)
  a.w.addScaledVector(tmpC.crossVectors(ra, empuje), 1 / INERCIA)
  if (b && rb) {
    b.v.sub(empuje)
    b.w.addScaledVector(tmpC.crossVectors(rb, empuje), -1 / INERCIA)
  }
  return -vn
}

/** Esquinas redondas de `a` contra la caja redondeada de `b`. */
function entreDados(a: Cuerpo, b: Cuerpo): number {
  if (a.p.distanceToSquared(b.p) > 0.62) return 0
  let fuerte = 0
  const inv = b.q.clone().invert()
  for (const e of ESQUINAS) {
    const r = e.clone().applyQuaternion(a.q)
    const l = r.clone().add(a.p).sub(b.p).applyQuaternion(inv)
    const cerca = new Vector3(Math.max(-N, Math.min(N, l.x)), Math.max(-N, Math.min(N, l.y)), Math.max(-N, Math.min(N, l.z)))
    const d = l.clone().sub(cerca)
    let dist = d.length()
    if (dist > 2 * R) continue
    if (dist < 1e-5) {
      const m = [Math.abs(l.x), Math.abs(l.y), Math.abs(l.z)]
      const k = m.indexOf(Math.max(...m))
      d.set(0, 0, 0).setComponent(k, Math.sign(l.getComponent(k)) || 1)
      dist = 1
    }
    const n = d.divideScalar(dist).applyQuaternion(b.q)
    const mete = 2 * R - (dist === 1 ? 0 : dist)
    a.p.addScaledVector(n, mete * 0.5)
    b.p.addScaledVector(n, -mete * 0.5)
    const ra = r.addScaledVector(n, -R)
    fuerte = Math.max(fuerte, chocar(a, ra, n, b, ra.clone().add(a.p).sub(b.p)))
  }
  return fuerte
}

function simular(suelo: number, limite: number): Tirada | null {
  const al = (a: number, b: number) => a + Math.random() * (b - a)
  const lado = Math.random() < 0.5 ? -1 : 1
  const cuerpos = [0, 1].map((k): Cuerpo => ({
    p: new Vector3((k - 0.5) * 0.9 + al(-0.15, 0.15) + lado * 0.6, suelo + al(1.5, 2.1), 4.6 + k * 0.35),
    v: new Vector3(al(-0.6, 0.6) - lado * 0.5 - (k - 0.5) * 1.5, al(0.4, 1.6), al(-8.2, -6.6)),
    q: new Quaternion(al(-1, 1), al(-1, 1), al(-1, 1), al(-1, 1)).normalize(),
    w: new Vector3(al(-24, -12), al(-9, 9), al(-12, 12)),
  })) as [Cuerpo, Cuerpo]
  const pistas: [Cuadro[], Cuadro[]] = [[], []]
  const golpes: Tirada['golpes'] = []
  let quieto = 0
  for (let i = 0; i < 300 * 4; i++) {
    const t = i * PASO
    for (const c of cuerpos) {
      integrar(c)
      let choque = 0
      for (const e of ESQUINAS) {
        const r = e.clone().applyQuaternion(c.q)
        const hondo = suelo + R - (c.p.y + r.y)
        if (hondo > 0) {
          c.p.y += hondo * 0.6
          choque = Math.max(choque, chocar(c, r.clone().addScaledVector(UP, -R), UP))
        }
        // Topes invisibles: los dados no salen del mapa
        for (const [eje, s] of [['x', 1], ['x', -1], ['z', -1], ['z', 1]] as const) {
          if (s === 1 && eje === 'z' && c.v.z < 0) continue
          const fuera = s * (c.p[eje] + r[eje]) + R - limite
          if (fuera > 0) {
            c.p[eje] -= s * fuera
            chocar(c, r.clone(), new Vector3().setComponent(eje === 'x' ? 0 : 2, -s))
          }
        }
      }
      if (choque > 1.1) golpes.push({ t, fuerza: Math.min(1, choque / 6) })
    }
    const f = Math.max(entreDados(cuerpos[0], cuerpos[1]), entreDados(cuerpos[1], cuerpos[0]))
    if (f > 0.35) golpes.push({ t, fuerza: Math.min(1, 0.35 + f / 4) })
    if (i % 5 === 0) cuerpos.forEach((c, k) => pistas[k]!.push({ p: c.p.clone(), q: c.q.clone() }))
    quieto = cuerpos.every(c => c.v.lengthSq() < 0.012 && c.w.lengthSq() < 0.12) ? quieto + 1 : 0
    if (quieto > 40) break
  }
  // Vale si los dos quedaron planos, dentro y separados
  const planos = cuerpos.every(c => EJES.some(e => e.clone().applyQuaternion(c.q).y > 0.9985) && Math.abs(c.p.y - suelo - H) < 0.02)
  if (!planos || cuerpos[0].p.distanceTo(cuerpos[1].p) < 0.62) return null
  return { pistas, golpes, segundos: pistas[0].length / 60 }
}

/**
 * Tirada con física real que termina en los valores pedidos: primero se simula y luego se elige
 * qué cara lleva cada lado del dado, así el recorrido no se fuerza ni se corrige al final.
 */
export function tirarDados(valores: [number, number], suelo: number, limite = 3.1): Tirada {
  let tirada: Tirada | null = null
  for (let i = 0; i < 40 && !tirada; i++) tirada = simular(suelo, limite)
  if (!tirada) {
    // Reserva que casi nunca se usa: caen rectos
    const recto = (v: number, x: number): Cuadro[] => Array.from({ length: 40 }, (_, k) => ({ p: new Vector3(x, suelo + H + 2.4 * (1 - k / 39) ** 2, 0), q: orientacionDado(v, (1 - k / 39) * 5) }))
    return { pistas: [recto(valores[0], -0.5), recto(valores[1], 0.5)], golpes: [{ t: 0.6, fuerza: 1 }], segundos: 40 / 60 }
  }
  tirada.pistas.forEach((pista, k) => {
    const fin = pista[pista.length - 1]!.q
    let arriba = EJES[0]!, mejor = -2
    for (const e of EJES) {
      const y = e.clone().applyQuaternion(fin).y
      if (y > mejor) { mejor = y; arriba = e }
    }
    const caraPedida = EJES[VALOR.indexOf(valores[k]!)]!
    const cambio = new Quaternion().setFromUnitVectors(caraPedida, arriba)
    if (caraPedida.dot(arriba) < -0.9) cambio.setFromAxisAngle(Math.abs(arriba.y) > 0.5 ? EJES[0]! : EJES[2]!, Math.PI)
    for (const c of pista) c.q.multiply(cambio)
  })
  return tirada
}

/** Cara que quedó hacia arriba; sirve para comprobar la tirada. */
export function valorArriba(q: Quaternion): number {
  let v = 0, mejor = -2
  EJES.forEach((e, i) => {
    const y = e.clone().applyQuaternion(q).y
    if (y > mejor) { mejor = y; v = VALOR[i]! }
  })
  return v
}
