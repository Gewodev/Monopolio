/** Reloj propio de las animaciones: cada tarea avanza con la velocidad elegida y resuelve al terminar. */
interface Tarea {
  t: number
  dur: number
  paso: (k: number) => void
  res: () => void
}

export class Tiempo {
  velocidad = 1
  /** Apuro pasajero: alguien tocó la pantalla para no esperar la escena. */
  apuro = 1
  private tareas = new Set<Tarea>()
  /** Lo que le sobró al cuadro cuando terminó una tarea: la que sigue arranca desde ahí y la fila no se atrasa. */
  private sobra = 0

  get activas(): boolean {
    return this.tareas.size > 0
  }

  /** Llama `paso` con un valor de 0 a 1 durante `ms` (medidos a velocidad 1) y resuelve al final. */
  anima(ms: number, paso: (k: number) => void): Promise<void> {
    if (ms <= 0) {
      paso(1)
      return Promise.resolve()
    }
    return new Promise(res => this.tareas.add({ t: this.sobra, dur: ms, paso, res }))
  }

  espera(ms: number): Promise<void> {
    return this.anima(ms, () => undefined)
  }

  avanzar(dtMs: number): void {
    this.sobra = 0
    if (this.tareas.size === 0) return
    // En un aparato lento se saltan cuadros, pero la escena dura lo mismo
    const d = Math.min(dtMs, 500) * this.velocidad * this.apuro
    for (const tarea of [...this.tareas]) {
      tarea.t += d
      const k = Math.min(1, tarea.t / tarea.dur)
      tarea.paso(k)
      if (k >= 1) {
        this.tareas.delete(tarea)
        this.sobra = Math.max(0, tarea.t - tarea.dur)
        tarea.res()
      }
    }
  }

  /** Termina todo de golpe (al destruir o al poner un estado exacto). */
  vaciar(): void {
    for (const tarea of this.tareas) {
      tarea.paso(1)
      tarea.res()
    }
    this.tareas.clear()
  }
}

export const ease = {
  lineal: (k: number) => k,
  entrada: (k: number) => 1 - (1 - k) ** 3,
  salida: (k: number) => k ** 3,
  suave: (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2),
  rebote: (k: number) => {
    const n1 = 7.5625
    const d1 = 2.75
    if (k < 1 / d1) return n1 * k * k
    if (k < 2 / d1) return n1 * (k -= 1.5 / d1) * k + 0.75
    if (k < 2.5 / d1) return n1 * (k -= 2.25 / d1) * k + 0.9375
    return n1 * (k -= 2.625 / d1) * k + 0.984375
  },
  arco: (k: number) => 4 * k * (1 - k),
}

/** Quien pidió menos movimiento no ve sacudidas ni giros. */
export const enCalma = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches

export const lerp = (a: number, b: number, k: number): number => a + (b - a) * k
