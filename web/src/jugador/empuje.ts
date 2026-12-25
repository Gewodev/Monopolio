import { signal } from '@preact/signals'

/** El botón «Lanzar» también hace volar los dados: cada aumento es un empujón. */
export const empuje = signal(0)
