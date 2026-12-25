import { CAJA, LETRAS, ROMBOS, TILDE } from './logo-trazo.ts'

/** Rombo de las fajas tejidas del centro del país: la faja del logo y el único adorno del juego. */
export const rombo = (fuera = '#ffd21f', medio = '#161320', centro = '#d81464'): string =>
  `<svg class="logo-rombo" viewBox="0 0 100 100" aria-hidden="true"><path d="M50 0L100 50 50 100 0 50z" fill="${fuera}"/><path d="M50 24L76 50 50 76 24 50z" fill="${medio}"/><path d="M50 38L62 50 50 62 38 50z" fill="${centro}"/></svg>`

/** La palabra sola, en plano, para el dorso de las cartas. `--logo` es el tamaño y las letras toman el `color`. El isologo completo está en `logo-portada.svg` y `logo-lado.svg`. */
export const logoHtml = (): string => `<svg class="logo-palabra" viewBox="${CAJA}" role="img" aria-label="PERUPOLY"><path fill="currentColor" fill-rule="evenodd" d="${LETRAS}"/><path fill="#ffd21f" d="${TILDE}"/><path fill="#d81464" d="${ROMBOS}"/></svg>`
