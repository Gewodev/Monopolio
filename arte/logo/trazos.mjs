// Letras y símbolo propios de PERUPOLY, dibujados con vértices [x, y, radio] sobre un alto de 100.
// Regla de la letra: el hueco de P y R es una casa y el pie de cada letra lleva una faja tejida de rombos.
export const COLOR = { noche: '#161320', papel: '#FFFBF0', sol: '#FFD21F', rosa: '#D81464', vino: '#8E0A40', verdeagua: '#14998D' }

const n = v => +v.toFixed(2)
/** Trazo SVG de un polígono con esquinas redondeadas, movido a (ox, oy) y escalado por e. */
export function trazo(puntos, { ox = 0, oy = 0, e = 1 } = {}) {
  const P = (x, y) => `${n(ox + x * e)} ${n(oy + y * e)}`
  return puntos.map(([x, y, r = 0], i) => {
    const L = i ? 'L' : 'M'
    if (!r) return L + P(x, y)
    const hacia = ([a, b, otro = 0]) => { const l = Math.hypot(a - x, b - y); return [(a - x) / l, (b - y) / l, otro ? l / 2 : l] }
    const u = hacia(puntos.at(i - 1)), v = hacia(puntos[(i + 1) % puntos.length])
    const tan = Math.tan(Math.acos(u[0] * v[0] + u[1] * v[1]) / 2)
    const t = Math.min(r / tan, u[2], v[2])
    return `${L}${P(x + u[0] * t, y + u[1] * t)}A${n(t * tan * e)} ${n(t * tan * e)} 0 0 ${u[0] * v[1] < u[1] * v[0] ? 1 : 0} ${P(x + v[0] * t, y + v[1] * t)}`
  }).join('') + 'z'
}

const casa = (x, y, w, h) => [[x + w / 2, y], [x + w, y + w * 0.46], [x + w, y + h], [x, y + h], [x, y + w * 0.46]]
/** Cada letra: ancho, contorno, centros de los rombos de su faja y hueco. */
const LETRAS = {
  P: [86, [[0, 0, 5], [86, 0, 32], [86, 71, 32], [33, 71], [33, 100, 5], [0, 100, 5]], [9, 24], casa(32, 18, 27, 32)],
  E: [67, [[0, 0, 5], [66, 0, 5], [66, 26, 5], [33, 26], [33, 38], [61, 38, 4], [61, 62, 4], [33, 62], [33, 74], [67, 74, 5], [67, 100, 5], [0, 100, 5]], [9, 25.3, 41.7, 58]],
  R: [91, [[0, 0, 5], [86, 0, 32], [86, 69, 22], [65, 69], [91, 100, 5], [56, 100, 5], [42, 71], [33, 71], [33, 100, 5], [0, 100, 5]], [9, 24, 57.5, 71], casa(32, 18, 27, 32)],
  U: [86, [[0, 0, 5], [33, 0, 5], [33, 72, 9], [53, 72, 9], [53, 0, 5], [86, 0, 5], [86, 100, 36], [0, 100, 36]], [20.5, 35.5, 50.5, 65.5]],
  O: [96, [[0, 0, 38], [96, 0, 38], [96, 100, 38], [0, 100, 38]], [25.5, 40.5, 55.5, 70.5], [[33, 24, 15], [63, 24, 15], [63, 74, 15], [33, 74, 15]]],
  L: [63, [[0, 0, 5], [33, 0, 5], [33, 74], [63, 74, 5], [63, 100, 5], [0, 100, 5]], [9, 24, 39, 54]],
  Y: [95, [[-1, 0, 5], [36, 0, 5], [47.5, 31], [59, 0, 5], [96, 0, 5], [64, 63], [64, 100, 5], [31, 100, 5], [31, 63]], [40, 55]],
}
const TILDE = [[31, -14, 3], [45, -38, 3], [79, -38, 3], [58, -14, 3]]
const AIRE = 9, JUNTA = { LY: -17 }

/** La palabra, por capas: letras, huecos, tilde, rombos de la faja y silueta para el canto. */
export function palabra({ x = 0, y = 0 } = {}) {
  const nombre = 'PERUPOLY', p = { letras: '', huecos: '', tilde: '', rombos: '', silueta: '', relleno: '' }
  let cx = 0
  ;[...nombre].forEach((c, i) => {
    const [ancho, forma, faja, hueco] = LETRAS[c], o = { ox: x + cx, oy: y }
    p.letras += trazo(forma, o)
    p.silueta += trazo(forma, o)
    if (hueco) { p.letras += trazo(hueco, o); p.huecos += trazo(hueco, o) }
    for (const r of faja) p.rombos += trazo([[r, 81.5], [r + 5, 88.5], [r, 95.5], [r - 5, 88.5]], o)
    if (c === 'U') {
      p.tilde = trazo(TILDE, o)
      p.silueta += p.tilde
      p.relleno = trazo([[20, 4], [66, 4], [66, 80], [20, 80]], o) // tapa la rendija que dejaría el borde dentro de la U
    }
    cx += ancho + AIRE + (JUNTA[c + nombre[i + 1]] ?? 0)
  })
  return { ...p, x, y, ancho: cx - AIRE }
}

const CUERPO = [[61, 24], [57, 3, 3.5], [62, 2, 2.5], [69, 13, 3], [73, 3, 2.5], [78, 4, 3.5], [78, 15, 3], [92, 20, 8], [93, 35, 7], [77, 36, 5], [77, 98, 3], [62, 98, 3], [62, 84, 6], [34, 84, 6], [34, 98, 3], [20, 98, 3], [20, 82], [13, 76, 8], [13, 62, 3], [3, 59, 5], [4, 46, 6], [16, 50, 3], [60, 50]]
const HOGAR = [[33.5, 8, 3], [57, 28, 2.5], [54, 32, 2], [51, 30], [51, 50], [16, 50], [16, 30], [13, 32, 2], [10, 28, 2.5]]
const PUERTA = [[28, 35, 1.5], [39, 35, 1.5], [39, 50], [28, 50]]
const MANTA = [[19, 50], [48, 50], [48, 61], [43, 61], [43, 67], [38, 67], [38, 73], [29, 73], [29, 67], [24, 67], [24, 61], [19, 61]]
const TEJIDO = [[33.5, 54], [38, 59.5], [33.5, 65], [29, 59.5]]
const pieza = (puntos, color, o) => `<path fill="${color}" d="${trazo(puntos, o)}"/>`

/** La llama que lleva una casa al lomo: el símbolo del juego. */
export function llama({ ox = 0, oy = 0, e = 1 } = {}) {
  const o = { ox, oy, e }
  return {
    silueta: trazo(CUERPO, o) + trazo(HOGAR, o),
    dibujo: pieza(CUERPO, COLOR.papel, o) + pieza(HOGAR, COLOR.sol, o) + pieza(PUERTA, COLOR.noche, o) + pieza(MANTA, COLOR.verdeagua, o) + pieza(TEJIDO, COLOR.sol, o)
      + `<circle cx="${n(ox + 80 * e)}" cy="${n(oy + 24 * e)}" r="${n(2.6 * e)}" fill="${COLOR.noche}"/>`,
  }
}
