import { signal } from '@preact/signals'

/** Preferencias del celular. Se guardan aquí y no en el tablero. */
export interface Ajustes {
  sonido: boolean
  vibracion: boolean
  movimiento: boolean
  textoGrande: boolean
  /** Ver las frases de los demás en las salas en línea. */
  frases: boolean
}

const CLAVE = 'perupoly.ajustes'
const inicial: Ajustes = { sonido: true, vibracion: true, movimiento: false, textoGrande: false, frases: true }

function leer(): Ajustes {
  try {
    return { ...inicial, ...(JSON.parse(localStorage.getItem(CLAVE) ?? '{}') as Partial<Ajustes>) }
  } catch {
    return inicial
  }
}

export const ajustes = signal<Ajustes>(leer())

export function cambiarAjustes(cambios: Partial<Ajustes>): void {
  ajustes.value = { ...ajustes.value, ...cambios }
  try {
    localStorage.setItem(CLAVE, JSON.stringify(ajustes.value))
  } catch {
    // Sin almacenamiento (modo privado): los ajustes duran lo que la pestaña.
  }
}

/** Solo Android vibra; en iPhone el aviso es visual y sonoro. */
export const puedeVibrar = typeof navigator !== 'undefined' && 'vibrate' in navigator
