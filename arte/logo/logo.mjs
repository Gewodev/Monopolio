// Isologo de PERUPOLY: escribe todas sus versiones a partir de `trazos.mjs`.
//   node arte/logo/logo.mjs   →  web/src/arte/logo-*.svg, logo-trazo.ts y los iconos de web/public
// Tras cambiarlo hay que reimprimir el centro del tablero y el dorso del título (arte/impresion).
import { execFileSync } from 'node:child_process'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { navegador, RAIZ, url } from '../impresion/estilo.mjs'
import { COLOR, llama, palabra } from './trazos.mjs'

const M = 12, CANTO = 16 // aire para el borde y lo que baja el canto
/** Une palabra y llama. Colores planos: borde oscuro, canto rosa y vino, letra clara con su faja. */
function isologo(p, l, [x, y, w, h]) {
  const capa = (color, grosor, bajadas) => `<g fill="${color}" stroke="${color}" stroke-width="${grosor}" stroke-linejoin="round">${bajadas.map(k => `<use href="#s" y="${k}"/>`).join('')}</g>`
  const largo = Math.ceil(p.ancho) + 4
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${y} ${w} ${h}"><defs><path id="s" d="${p.silueta}${l.silueta}"/><path id="h" d="${p.huecos}"/><clipPath id="l"><path clip-rule="evenodd" d="${p.letras}"/></clipPath><clipPath id="c"><use href="#h"/></clipPath></defs>`
    + `<path fill="${COLOR.noche}" d="${p.relleno}"/>${capa(COLOR.noche, 21, [16, 14, 12, 10, 8, 6, 4, 2, 0])}${capa(COLOR.vino, 5, [12, 10.5, 9, 7.5])}${capa(COLOR.rosa, 5, [6, 4.5, 3, 1.5, 0])}`
    + `<path fill="${COLOR.papel}" fill-rule="evenodd" d="${p.letras}"/><g clip-path="url(#l)"><path fill="${COLOR.sol}" d="M${p.x - 2} ${p.y + 77}h${largo}v24h-${largo}z"/><path fill="${COLOR.rosa}" d="${p.rombos}"/></g>`
    // Dentro de los huecos asoma el grosor de la letra.
    + `<use href="#h" fill="${COLOR.rosa}"/><g clip-path="url(#c)"><use href="#h" y="7" fill="${COLOR.noche}"/></g>`
    + `<path fill="${COLOR.sol}" d="${p.tilde}"/>${l.dibujo}</svg>\n`
}
const suelta = palabra(), ancho = Math.ceil(suelta.ancho)
// Portada: la llama camina sobre las letras.
const e = 1.4, piso = -9
writeFileSync(join(RAIZ, 'web/src/arte/logo-portada.svg'), isologo(suelta, llama({ ox: 378, oy: piso - 98 * e, e }), [-M, Math.floor(piso - 96 * e - M), ancho + 2 * M, Math.ceil(100 - piso + 96 * e + 2 * M + CANTO)]))
// Lado: en una línea, para cabeceras y el tablero impreso.
const lado = palabra({ x: 162 })
writeFileSync(join(RAIZ, 'web/src/arte/logo-lado.svg'), isologo(lado, llama({ ox: -4, oy: -45, e: 1.48 }), [-M, -43 - M, 162 + ancho + 2 * M, 143 + 2 * M + CANTO]))
// Palabra sola y plana, para dibujarla dentro de las cartas.
writeFileSync(join(RAIZ, 'web/src/arte/logo-trazo.ts'), `// Lo escribe arte/logo/logo.mjs: no editar a mano.\nexport const CAJA = '-1 -38 ${ancho + 2} 138'\nexport const LETRAS = '${suelta.letras}'\nexport const TILDE = '${suelta.tilde}'\nexport const ROMBOS = '${suelta.rombos}'\n`)

// Icono: la llama sola. Queda dentro del círculo que respetan los recortes de Android.
const svg = join(RAIZ, 'web/public/icono.svg')
writeFileSync(svg, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M0 0h100v100H0z" fill="${COLOR.rosa}"/>${llama({ ox: 15.4, oy: 14, e: 0.72 }).dibujo}</svg>\n`)
// Chrome no abre ventanas tan chicas: se dibuja a 512 y se cambia la escala.
const tmp = mkdtempSync(join(tmpdir(), 'perupoly-icono-'))
for (const px of [256, 512]) {
  const pagina = join(tmp, `${px}.html`)
  writeFileSync(pagina, `<!doctype html><style>body{margin:0;overflow:hidden}img{display:block}</style><img src="${url(svg)}" width="512" height="512">`)
  execFileSync(navegador(), [...(process.getuid?.() === 0 ? ['--no-sandbox'] : []), '--headless=new', '--disable-gpu', '--hide-scrollbars', '--allow-file-access-from-files', `--user-data-dir=${join(tmp, 'nav')}`, '--window-size=512,512', `--force-device-scale-factor=${px / 512}`, `--screenshot=${join(RAIZ, `web/public/icono-${px}.png`)}`, url(pagina)], { stdio: 'ignore', timeout: 60000 })
}
console.log('[logo] portada, lado, palabra e iconos')
