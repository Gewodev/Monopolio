// Los otros símbolos que se compararon con la llama, por si se prefiere alguno. Cajas de 100 × 100.
//   node arte/logo/propuestas.mjs   →  arte/logo/propuestas/*.svg
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { COLOR as C, trazo } from './trazos.mjs'

const p = (puntos, color) => `<path fill="${color}" d="${trazo(puntos)}"/>`
const caja = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]]
const SIMBOLOS = {
  'p-casa': p([[11, 4, 5], [90, 4, 30], [90, 70, 30], [46, 70], [46, 96, 5], [11, 96, 5]], C.papel) + p([[52, 16], [68, 30.7], [68, 56], [36, 56], [36, 30.7]], C.sol) + p(caja(47, 40, 10, 16), C.papel),
  'cruz-andina': p([[34, 2], [66, 2], [66, 18], [82, 18], [82, 34], [98, 34], [98, 66], [82, 66], [82, 82], [66, 82], [66, 98], [34, 98], [34, 82], [18, 82], [18, 66], [2, 66], [2, 34], [18, 34], [18, 18], [34, 18]], C.sol) + p([[50, 24], [74, 45], [74, 74], [26, 74], [26, 45]], C.rosa) + p(caja(43, 54, 14, 20), C.sol),
  dado: p([[50, 2, 4], [93, 26], [50, 50], [7, 26]], C.papel) + p([[7, 26], [50, 50], [50, 98, 4], [7, 74, 4]], C.verdeagua) + p([[50, 50], [93, 26], [93, 74, 4], [50, 98, 4]], C.sol) + p([[50, 13], [73, 26], [50, 39], [27, 26]], C.noche) + p([[20, 58], [28.5, 52], [37, 68], [37, 81], [20, 71.5]], C.papel) + p([[63, 82], [63, 69], [71.5, 64.2], [71.5, 51.5], [80, 46.7], [80, 72.5]], C.noche),
}
const salida = join(dirname(fileURLToPath(import.meta.url)), 'propuestas')
mkdirSync(salida, { recursive: true })
for (const [nombre, dibujo] of Object.entries(SIMBOLOS)) writeFileSync(join(salida, `${nombre}.svg`), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${dibujo}</svg>\n`)
