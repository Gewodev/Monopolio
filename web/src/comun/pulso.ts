/** Cada cuánto se mira si la conexión sigue viva. */
const LATIDO = 4_000
/** Hasta cuánto esperar a que el servidor conteste al abrir. */
const TOPE_APERTURA = 7_000

export interface Pulso {
  /** Se acaba de pedir la conexión. */
  abrir(): void
  /** Llegó un mensaje del servidor. `respuesta`: es la contestación a un pulso. */
  vivo(respuesta?: boolean): void
  /** Comprueba ya la conexión, sin esperar al siguiente latido. */
  preguntar(): void
  parar(): void
}

/**
 * Nota pronto una conexión que se perdió sin avisar: Wi-Fi que se corta, celular que cambia de red.
 * El navegador puede tardar más de un minuto en darse cuenta; esto, unos segundos.
 * Solo exige respuesta a un servidor que ya demostró que contesta los pulsos.
 */
export function crearPulso({ reloj, enviar, alMorir }: {
  reloj: { tras(ms: number, fn: () => void): () => void }
  enviar: () => void
  alMorir: () => void
}): Pulso {
  let cancelar: (() => void) | null = null
  let latiendo = false
  let contesta = false
  let preguntado = false
  let hubo = false

  function parar(): void {
    cancelar?.()
    cancelar = null
    latiendo = false
  }
  function latir(): void {
    cancelar = reloj.tras(LATIDO, () => {
      if (hubo) preguntado = false
      else if (preguntado && contesta) { parar(); alMorir(); return }
      else { preguntado = true; enviar() }
      hubo = false
      latir()
    })
  }
  return {
    abrir() {
      parar()
      preguntado = false
      hubo = false
      cancelar = reloj.tras(TOPE_APERTURA, () => { parar(); alMorir() })
    },
    vivo(respuesta = false) {
      hubo = true
      if (respuesta) contesta = true
      if (latiendo) return
      parar()
      latiendo = true
      latir()
    },
    preguntar() {
      if (!latiendo) return // recién se está abriendo: ya tiene su propio límite
      cancelar?.()
      preguntado = true
      hubo = false
      enviar()
      latir()
    },
    parar,
  }
}

/** Avisa cuando el aparato pasa de Wi-Fi a datos o al revés. Solo Android lo cuenta; en iPhone lo nota el pulso. */
export function alCambiarDeRed(fn: () => void): () => void {
  const red = typeof navigator === 'undefined' ? undefined : (navigator as Navigator & { connection?: EventTarget }).connection
  red?.addEventListener?.('change', fn)
  return () => red?.removeEventListener?.('change', fn)
}
