import { Quaternion, Vector3 } from 'three'

/** En la mesa el dado se dibuja más grande que el modelo (`dado.glb` mide 0.44) para leerse a tres metros. */
export const ESCALA_DADO = 1.3
/** Medio lado del dado y radio de sus cantos. */
export const MEDIO_DADO = 0.22 * ESCALA_DADO
const H = MEDIO_DADO, R = 0.085 * ESCALA_DADO, N = H - R
/** Medio lado del mapa y del tablero entero, y altura de cada piso: mapa, casillas y la mesa de abajo. */
export const MEDIO_MAPA = 3.97
const BORDE = 6.45, PISO_MAPA = 0.17, PISO_CASILLAS = 0.125, PISO_MESA = -0.17
/** Más lejos que esto ya no se siguen: la tirada se repite. */
const LEJOS = 8.1
/** Un escalón más alto que esto no se sube: es el canto del tablero. */
const ESCALON = 0.14
const G = 16, PASO = 1 / 300, REBOTE = 0.38, ROCE = 0.34
/** Inercia de un cubo macizo de masa 1. */
const INERCIA = (2 / 3) * H * H
const UP = new Vector3(0, 1, 0)
const EJES = [new Vector3(1, 0, 0), new Vector3(-1, 0, 0), new Vector3(0, 1, 0), new Vector3(0, -1, 0), new Vector3(0, 0, 1), new Vector3(0, 0, -1)]
/** Valor de cada cara del modelo: +x 3, -x 4, +y 1, -y 6, +z 2, -z 5. Las opuestas suman 7. */
const VALOR = [3, 4, 1, 6, 2, 5]
const ESQUINAS = [-1, 1].flatMap(x => [-1, 1].flatMap(y => [-1, 1].map(z => new Vector3(x * N, y * N, z * N))))

/** Altura del suelo en un punto. El tablero termina en su canto; más allá está la mesa. */
export function pisoEn(x: number, z: number): number {
  const lejos = Math.max(Math.abs(x), Math.abs(z))
  return lejos < MEDIO_MAPA ? PISO_MAPA : lejos < BORDE ? PISO_CASILLAS : PISO_MESA
}

/** Algo parado en el tablero: una ficha (redonda, con `id`) o una caja (mazos, casas). */
export interface Estorbo { x: number; z: number; alto: number; radio?: number; ax?: number; az?: number; id?: string }
/** Un dado le dio a la ficha `id`: cuándo, qué tan fuerte (0 a 1) y hacia dónde la empuja. */
export interface Toque { t: number; id: string; fuerza: number; x: number; z: number }

interface Cuerpo { p: Vector3; v: Vector3; q: Quaternion; w: Vector3 }
export interface Cuadro { p: Vector3; q: Quaternion }
export interface Tirada {
  /** Recorrido de cada dado a 60 cuadros por segundo. */
  pistas: [Cuadro[], Cuadro[]]
  /** Golpes fuertes contra la mesa o entre dados: segundo e intensidad de 0 a 1. */
  golpes: { t: number; fuerza: number }[]
  toques: Toque[]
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
// La simulación da 300 pasos por segundo de tirada: se reutilizan siempre los mismos vectores para no trabar la mesa al lanzar.
const tmpA = new Vector3(), tmpB = new Vector3(), tmpC = new Vector3(), tmpD = new Vector3()
const vel = new Vector3(), empuje = new Vector3(), inv = new Quaternion()
const vr = new Vector3(), vl = new Vector3(), vd = new Vector3(), vra = new Vector3(), vrb = new Vector3(), normal = new Vector3()
const masa = (r: Vector3, d: Vector3): number => 1 + tmpB.crossVectors(r, d).lengthSq() / INERCIA
const acotar = (x: number): number => Math.max(-N, Math.min(N, x))

/** Impulso en el punto `r` (relativo al centro) contra algo fijo o contra otro dado. Devuelve la velocidad de choque. */
function chocar(a: Cuerpo, ra: Vector3, n: Vector3, b?: Cuerpo, rb?: Vector3): number {
  vel.crossVectors(a.w, ra).add(a.v)
  if (b && rb) vel.sub(tmpD.crossVectors(b.w, rb).add(b.v))
  const vn = vel.dot(n)
  if (vn >= 0) return 0
  const e = -vn < 0.55 ? 0 : REBOTE
  const j = (-(1 + e) * vn) / (masa(ra, n) + (b && rb ? masa(rb, n) : 0))
  const t = vel.addScaledVector(n, -vn)
  const vt = t.length()
  empuje.copy(n).multiplyScalar(j)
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
  if (a.p.distanceToSquared(b.p) > 0.62 * ESCALA_DADO ** 2) return 0
  let fuerte = 0
  inv.copy(b.q).invert()
  for (const e of ESQUINAS) {
    const r = vr.copy(e).applyQuaternion(a.q)
    const l = vl.copy(r).add(a.p).sub(b.p).applyQuaternion(inv)
    const d = vd.set(l.x - acotar(l.x), l.y - acotar(l.y), l.z - acotar(l.z))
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
    fuerte = Math.max(fuerte, chocar(a, ra, n, b, vrb.copy(ra).add(a.p).sub(b.p)))
  }
  return fuerte
}

/** Una esquina redonda del dado contra algo parado en el tablero. Devuelve la velocidad de choque; `normal` queda apuntando al dado. */
function contraEstorbo(c: Cuerpo, r: Vector3, o: Estorbo): number {
  const x = c.p.x + r.x - o.x, y = c.p.y + r.y, z = c.p.z + r.z - o.z
  if (y - R > o.alto) return 0
  let px: number, pz: number
  if (o.radio !== undefined) {
    const d = Math.hypot(x, z), k = d > o.radio ? o.radio / d : 1
    px = x * k; pz = z * k
  } else {
    px = Math.max(-o.ax!, Math.min(o.ax!, x)); pz = Math.max(-o.az!, Math.min(o.az!, z))
  }
  normal.set(x - px, Math.max(0, y - o.alto), z - pz)
  let mete = R - normal.length()
  if (mete <= 0) return 0
  if (normal.lengthSq() < 1e-8) {
    // La esquina entró entera: sale por donde esté más cerca, arriba o al costado
    const lado = o.radio !== undefined ? o.radio - Math.hypot(x, z) : Math.min(o.ax! - Math.abs(x), o.az! - Math.abs(z))
    if (o.alto - y < lado) { normal.copy(UP); mete = o.alto - y + R }
    else {
      if (o.radio !== undefined) normal.set(x || 1e-3, 0, z)
      else if (o.ax! - Math.abs(x) < o.az! - Math.abs(z)) normal.set(Math.sign(x) || 1, 0, 0)
      else normal.set(0, 0, Math.sign(z) || 1)
      mete = lado + R
    }
  }
  normal.normalize()
  c.p.addScaledVector(normal, mete * 0.6)
  return chocar(c, vra.copy(r).addScaledVector(normal, -R), normal)
}

/** De qué lado de la mesa salen los dados y cómo: fuerza de 0 a 1; ángulo en grados, positivo a la derecha. */
export interface Lanzamiento { lado: -1 | 0 | 1; fuerza: number; angulo: number }

function simular(l: Lanzamiento, estorbos: Estorbo[]): Tirada | null {
  const al = (a: number, b: number) => a + Math.random() * (b - a)
  // Salen de la esquina de quien lanza hacia el centro del mapa, desviados según cómo soltó
  const x0 = l.lado * 3.4, z0 = 5.1
  const rumbo = Math.atan2(-x0, z0 + 0.4) + (l.angulo * Math.PI) / 180 * 0.7
  // Lo normal se queda en el mapa; con mucha fuerza llegan a las casillas y alguno se cae del tablero
  const rapidez = 4.0 + 1.6 * l.fuerza + 5 * Math.max(0, l.fuerza - 0.6)
  const ax = Math.cos(rumbo), az = Math.sin(rumbo)
  const cuerpos = [0, 1].map((k): Cuerpo => ({
    p: new Vector3(x0 + ax * (k - 0.5) * 1.1 + al(-0.1, 0.1), PISO_MAPA + al(1.7, 2.2), z0 + az * (k - 0.5) * 1.1 + k * 0.3),
    v: new Vector3(Math.sin(rumbo) * rapidez + al(-0.5, 0.5), al(0.5, 1.5) + l.fuerza * 0.6, -Math.cos(rumbo) * rapidez * al(0.94, 1.06)),
    q: new Quaternion(al(-1, 1), al(-1, 1), al(-1, 1), al(-1, 1)).normalize(),
    w: new Vector3(al(-24, -12), al(-9, 9), al(-12, 12)),
  })) as [Cuerpo, Cuerpo]
  const pistas: [Cuadro[], Cuadro[]] = [[], []]
  const golpes: Tirada['golpes'] = [], toques: Toque[] = []
  let quieto = 0
  for (let i = 0; i < 300 * 4; i++) {
    const t = i * PASO
    for (const c of cuerpos) {
      integrar(c)
      let choque = 0
      for (const e of ESQUINAS) {
        const r = vr.copy(e).applyQuaternion(c.q)
        const x = c.p.x + r.x, z = c.p.z + r.z, hondo = pisoEn(x, z) + R - (c.p.y + r.y)
        if (hondo > R + ESCALON) {
          // Cayó del tablero y vuelve contra su canto
          const deX = Math.abs(x) > Math.abs(z)
          normal.set(deX ? Math.sign(x) : 0, 0, deX ? 0 : Math.sign(z))
          c.p.addScaledVector(normal, BORDE - Math.max(Math.abs(x), Math.abs(z)))
          chocar(c, r, normal)
        } else if (hondo > 0) {
          c.p.y += hondo * 0.6
          choque = Math.max(choque, chocar(c, vra.copy(r).addScaledVector(UP, -R), UP))
        }
        for (const o of estorbos) {
          if (Math.abs(c.p.x - o.x) > 1.3 || Math.abs(c.p.z - o.z) > 1.3) continue
          const f = contraEstorbo(c, r, o)
          if (!o.id) choque = Math.max(choque, f)
          else if (f > 0.3 && !toques.some(q => q.id === o.id && t - q.t < 0.35)) toques.push({ t, id: o.id, fuerza: Math.min(1, f / 5), x: -normal.x, z: -normal.z })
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
  // Vale si los dos quedaron planos, a la vista y separados: uno recostado en una ficha o en el canto no se lee
  const planos = cuerpos.every(c => EJES.some(e => e.clone().applyQuaternion(c.q).y > 0.9985) && Math.abs(c.p.y - pisoEn(c.p.x, c.p.z) - H) < 0.03)
  const cerca = cuerpos.every(c => Math.max(Math.abs(c.p.x), Math.abs(c.p.z)) < LEJOS)
  if (!planos || !cerca || cuerpos[0].p.distanceTo(cuerpos[1].p) < 0.8) return null
  return { pistas, golpes, toques, segundos: pistas[0].length / 60 }
}

/**
 * Tirada con física real que termina en los valores pedidos: primero se simula y luego se elige
 * qué cara lleva cada lado del dado, así el recorrido no se fuerza ni se corrige al final.
 */
export function tirarDados(valores: [number, number], l: Lanzamiento = { lado: 0, fuerza: 0.5, angulo: 0 }, estorbos: Estorbo[] = []): Tirada {
  let tirada: Tirada | null = null
  // Si una fuerza no da una tirada legible, las siguientes van aflojando
  for (let i = 0; i < 24 && !tirada; i++) tirada = simular({ ...l, fuerza: l.fuerza * (1 - i / 32) }, estorbos)
  if (!tirada) {
    // Reserva que casi nunca se usa: caen rectos
    const recto = (v: number, x: number): Cuadro[] => Array.from({ length: 40 }, (_, k) => ({ p: new Vector3(x, PISO_MAPA + H + 2.4 * (1 - k / 39) ** 2, 0), q: orientacionDado(v, (1 - k / 39) * 5) }))
    return { pistas: [recto(valores[0], -0.5), recto(valores[1], 0.5)], golpes: [{ t: 0.6, fuerza: 1 }], toques: [], segundos: 40 / 60 }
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
