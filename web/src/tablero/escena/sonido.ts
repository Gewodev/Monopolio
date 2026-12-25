/** Sonidos sintetizados con WebAudio: no se descarga nada. Se crea el contexto con el primer toque. */
export type Efecto = 'dados' | 'paso' | 'moneda' | 'tarjeta' | 'sello' | 'martillo' | 'construccion' | 'reja' | 'victoria' | 'golpe' | 'zumbido' | 'tension'

export interface OpcionesSonido {
  volumen?: number
  silencio?: boolean
}

export interface Sonido {
  /** `fuerza` de 0 a 1 cambia volumen y tono: los golpes suaves suenan suaves. */
  reproducir(efecto: Efecto, fuerza?: number): void
  ajustar(op: OpcionesSonido): void
  destruir(): void
}

export function crearSonido(op: OpcionesSonido = {}): Sonido {
  let ctx: AudioContext | null = null
  let salida: GainNode | null = null
  let ruido: AudioBuffer | null = null
  let volumen = op.volumen ?? 0.6
  let silencio = op.silencio ?? false

  function contexto(): { c: AudioContext; out: GainNode; ruido: AudioBuffer } | null {
    if (!ctx) {
      if (typeof AudioContext === 'undefined') return null
      ctx = new AudioContext()
      salida = ctx.createGain()
      salida.gain.value = silencio ? 0 : volumen
      salida.connect(ctx.destination)
      ruido = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate)
      const datos = ruido.getChannelData(0)
      for (let i = 0; i < datos.length; i++) datos[i] = Math.random() * 2 - 1
    }
    if (ctx.state === 'suspended') void ctx.resume()
    return salida && ruido ? { c: ctx, out: salida, ruido } : null
  }

  function tono(c: AudioContext, out: GainNode, t: number, freq: number, dur: number, tipo: OscillatorType, vol: number, hasta?: number) {
    const o = c.createOscillator()
    const g = c.createGain()
    o.type = tipo
    o.frequency.setValueAtTime(freq, t)
    if (hasta) o.frequency.exponentialRampToValueAtTime(hasta, t + dur)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(vol, t + 0.006)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    o.connect(g).connect(out)
    o.start(t)
    o.stop(t + dur + 0.03)
  }

  function rafaga(c: AudioContext, out: GainNode, buf: AudioBuffer, t: number, dur: number, vol: number, tipo: BiquadFilterType, frec: number, q = 1) {
    const s = c.createBufferSource()
    s.buffer = buf
    const f = c.createBiquadFilter()
    f.type = tipo
    f.frequency.value = frec
    f.Q.value = q
    const g = c.createGain()
    g.gain.setValueAtTime(vol, t)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    s.connect(f).connect(g).connect(out)
    s.start(t, Math.random() * 0.3)
    s.stop(t + dur + 0.03)
  }

  const efectos: Record<Efecto, (c: AudioContext, out: GainNode, buf: AudioBuffer, t: number, fuerza: number) => void> = {
    // Resina contra madera: un clic seco y un cuerpo grave corto
    golpe: (c, out, b, t, f) => {
      rafaga(c, out, b, t, 0.035, 0.15 + 0.6 * f, 'bandpass', 1900 + Math.random() * 1700, 2.4)
      tono(c, out, t, 230 + Math.random() * 90, 0.07, 'triangle', 0.08 + 0.3 * f, 110)
    },
    zumbido: (c, out, b, t) => rafaga(c, out, b, t, 0.42, 0.28, 'bandpass', 760, 0.8),
    tension: (c, out, _b, t) => {
      ;[0, 0.32].forEach((d, i) => tono(c, out, t + d, i ? 98 : 110, 0.26, 'triangle', 0.3))
    },
    dados: (c, out, b, t) => {
      for (let i = 0; i < 7; i++) rafaga(c, out, b, t + i * 0.045 + Math.random() * 0.018, 0.03, 0.45, 'bandpass', 2400 + Math.random() * 2200, 3)
      tono(c, out, t, 180, 0.12, 'sine', 0.2, 90)
    },
    paso: (c, out, b, t) => {
      tono(c, out, t, 140, 0.12, 'sine', 0.35, 60)
      rafaga(c, out, b, t, 0.05, 0.12, 'lowpass', 600)
    },
    moneda: (c, out, _b, t) => {
      tono(c, out, t, 1760, 0.14, 'sine', 0.22)
      tono(c, out, t + 0.05, 2637, 0.22, 'sine', 0.16)
    },
    tarjeta: (c, out, b, t) => rafaga(c, out, b, t, 0.3, 0.3, 'bandpass', 1100, 0.9),
    sello: (c, out, b, t) => {
      tono(c, out, t, 320, 0.09, 'square', 0.1, 160)
      rafaga(c, out, b, t, 0.08, 0.35, 'lowpass', 900)
    },
    martillo: (c, out, b, t) => {
      tono(c, out, t, 95, 0.26, 'sine', 0.7, 45)
      rafaga(c, out, b, t, 0.06, 0.5, 'highpass', 1800)
    },
    construccion: (c, out, _b, t) => {
      ;[620, 780, 520].forEach((f, i) => tono(c, out, t + i * 0.09, f, 0.07, 'triangle', 0.28))
    },
    reja: (c, out, b, t) => {
      tono(c, out, t, 190, 0.4, 'sawtooth', 0.1, 110)
      rafaga(c, out, b, t, 0.4, 0.18, 'bandpass', 3200, 8)
    },
    victoria: (c, out, b, t) => {
      tono(c, out, t, 70, 0.25, 'sine', 0.8, 40)
      rafaga(c, out, b, t, 0.12, 0.5, 'lowpass', 500)
      ;[523, 659, 784, 1046].forEach((f, i) => tono(c, out, t + 0.25 + i * 0.1, f, 0.25, 'triangle', 0.2))
    },
  }

  return {
    reproducir(efecto, fuerza = 1) {
      const a = contexto()
      if (!a || silencio) return
      efectos[efecto](a.c, a.out, a.ruido, a.c.currentTime + 0.005, fuerza)
    },
    ajustar(cambios) {
      if (cambios.volumen !== undefined) volumen = Math.min(1, Math.max(0, cambios.volumen))
      if (cambios.silencio !== undefined) silencio = cambios.silencio
      if (salida) salida.gain.value = silencio ? 0 : volumen
    },
    destruir() {
      void ctx?.close()
      ctx = null
      salida = null
    },
  }
}
