import { ajustes, puedeVibrar } from './ajustes.ts'

export type Sonido = 'moneda' | 'billete' | 'dados' | 'alerta' | 'exito' | 'toque'

/** Tonos sintetizados: [frecuencia Hz, inicio s, duración s]. */
const TONOS: Record<Sonido, [number, number, number][]> = {
  moneda: [[1568, 0, 0.08], [2093, 0.06, 0.12]],
  billete: [[392, 0, 0.12], [523, 0.08, 0.14]],
  dados: [[220, 0, 0.05], [260, 0.06, 0.05], [300, 0.12, 0.05], [240, 0.18, 0.06]],
  alerta: [[330, 0, 0.18], [247, 0.2, 0.3]],
  exito: [[523, 0, 0.1], [659, 0.1, 0.1], [784, 0.2, 0.22]],
  toque: [[880, 0, 0.03]],
}

let contexto: AudioContext | null = null

export function sonar(tipo: Sonido): void {
  if (!ajustes.value.sonido) return
  try {
    contexto ??= new AudioContext()
    if (contexto.state === 'suspended') void contexto.resume()
    const t0 = contexto.currentTime
    for (const [f, inicio, dur] of TONOS[tipo]) {
      const osc = contexto.createOscillator()
      const gan = contexto.createGain()
      osc.type = 'triangle'
      osc.frequency.value = f
      gan.gain.setValueAtTime(0.0001, t0 + inicio)
      gan.gain.exponentialRampToValueAtTime(0.16, t0 + inicio + 0.01)
      gan.gain.exponentialRampToValueAtTime(0.0001, t0 + inicio + dur)
      osc.connect(gan).connect(contexto.destination)
      osc.start(t0 + inicio)
      osc.stop(t0 + inicio + dur + 0.02)
    }
  } catch {
    // Sin audio disponible: el aviso visual basta.
  }
}

export function vibrar(ms: number): void {
  if (puedeVibrar && ajustes.value.vibracion) navigator.vibrate(ms)
}
