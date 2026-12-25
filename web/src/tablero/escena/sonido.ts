import { iniciarSonido, sonar, volumenDeMesa, type SonidoMesa } from '../../comun/sonido.ts'

export type Efecto = SonidoMesa

export interface OpcionesSonido {
  volumen?: number
  silencio?: boolean
}

export interface Sonido {
  /** `fuerza` de 0 a 1: los golpes suaves suenan suaves y más opacos. `tono`: 1 es el original. */
  reproducir(efecto: Efecto, fuerza?: number, tono?: number): void
  ajustar(op: OpcionesSonido): void
  destruir(): void
}

/** La voz de la escena: usa el sonido común de la página, que vive más que ella. */
export function crearSonido(op: OpcionesSonido = {}): Sonido {
  let volumen = op.volumen ?? 0.7
  let silencio = op.silencio ?? false
  const aplicar = () => volumenDeMesa(silencio ? 0 : volumen)
  iniciarSonido('mesa')
  aplicar()
  return {
    reproducir(efecto, fuerza = 1, tono = 1) {
      sonar(efecto, { volumen: 0.15 + 0.85 * fuerza ** 1.3, tono: tono * (0.94 + 0.06 * fuerza) })
    },
    ajustar(cambios) {
      volumen = cambios.volumen ?? volumen
      silencio = cambios.silencio ?? silencio
      aplicar()
    },
    destruir() {},
  }
}
