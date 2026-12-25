/** Segundos entre dos cuadros, siempre entre 0 y `tope`: un celular trabado no hace saltar ni retroceder lo que se mueve. */
export const lapso = (ahora: number, antes: number, tope = 0.034): number => Math.max(0, Math.min(tope, (ahora - antes) / 1000))
