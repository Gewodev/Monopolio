// Imprime el césped de un solar: 256 × 640 px, con su lindero y la huella de la casa.
import { imprimir } from './estilo.mjs'
let s = 7
const azar = () => (s = (s * 16807) % 2147483647) / 2147483647
const mata = Array.from({ length: 420 }, () => { const x = azar() * 256, y = azar() * 640, h = 7 + azar() * 12, t = azar(); return `<path d="M${x} ${y}q${(azar() - 0.5) * 8} ${-h * 0.6} ${(azar() - 0.5) * 10} ${-h}" stroke="${t < 0.45 ? '#b9d58c' : t < 0.8 ? '#dcecb9' : '#a5c574'}" stroke-width="${2 + azar() * 2}" stroke-linecap="round" fill="none" opacity=".8"/>` }).join('')
const mancha = Array.from({ length: 16 }, () => `<ellipse cx="${azar() * 256}" cy="${azar() * 640}" rx="${40 + azar() * 70}" ry="${30 + azar() * 60}" fill="${azar() < 0.5 ? '#d9eab4' : '#c3dc96'}" opacity=".5"/>`).join('')
imprimir('solar', `<svg width="256" height="640" style="display:block"><rect width="256" height="640" fill="#cfe3a6"/>${mancha}${mata}
  <rect x="15" y="15" width="226" height="610" rx="20" fill="none" stroke="#7d9c55" stroke-width="7" stroke-dasharray="30 17"/>
  <g transform="translate(128 320)" fill="none" stroke="#8aa963" stroke-width="9" stroke-linejoin="round" opacity=".92"><path d="M-58 8L0 -48L58 8M-42 -4V54H42V-4"/></g></svg>`, 256, 640)
