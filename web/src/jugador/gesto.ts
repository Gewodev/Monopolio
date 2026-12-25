import type { Gesto } from '../comun/contrato.ts'

/** Lo que cuenta del dedo son sus últimos 80 ms. Por debajo de 0.35 px/ms los dados vuelven a la mano. */
export const VENTANA = 80
const MINIMA = 0.35
const MAXIMA = 2.6

/** Fuerza 0–1 y ángulo −40..40 (positivo hacia la derecha) de un lanzamiento hacia arriba, o `null` si no llegó a serlo. */
export function gestoDe(rastro: readonly [number, number, number][], ahora: number): Gesto | null {
  const fin = rastro.at(-1), ini = rastro.find(r => ahora - r[0] <= VENTANA + 20)
  if (!fin || !ini || ini === fin) return null
  const dt = Math.max(8, fin[0] - ini[0]), vx = (fin[1] - ini[1]) / dt, vy = (ini[2] - fin[2]) / dt
  if (vy < MINIMA) return null
  const recorta = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n))
  return { fuerza: recorta((Math.hypot(vx, vy) - MINIMA) / (MAXIMA - MINIMA), 0, 1), angulo: recorta((Math.atan2(vx, vy) * 180) / Math.PI, -40, 40) }
}
