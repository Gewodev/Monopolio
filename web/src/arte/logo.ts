/** Rombo de las fajas tejidas del centro del país: la O del logo y el único adorno del juego. */
export const rombo = (fuera = '#ffd21f', medio = '#161320', centro = '#d81464'): string =>
  `<svg class="logo-rombo" viewBox="0 0 100 100" aria-hidden="true"><path d="M50 0L100 50 50 100 0 50z" fill="${fuera}"/><path d="M50 24L76 50 50 76 24 50z" fill="${medio}"/><path d="M50 38L62 50 50 62 38 50z" fill="${centro}"/></svg>`

/** Logotipo como HTML; lo usan la interfaz y la imprenta. El tamaño sale de `--logo` y el color, de `color`. */
export const logoHtml = (hueco?: string): string => `PERUP${rombo('#ffd21f', hueco)}LY`
