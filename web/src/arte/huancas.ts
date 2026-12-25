/**
 * Los anfitriones de PERUPOLY: una pareja huanca del valle del Mantaro, vestida de huaylarsh. Dibujo en vectores, sin contorno.
 * Reciben, rematan, pagan y consuelan. Nunca son la ficha de un jugador ni un modelo 3D.
 * Cada pose mueve brazos, piernas, cabeza y gesto; las partes llevan clase para animarlas con CSS (`huancas.css`).
 * Lienzo de 600 × 760, con los pies en y = 735.
 */
export type Pose =
  | 'saluda' | 'baile' | 'remate' | 'pobre' | 'fortuna' | 'pututu' | 'piensa' | 'alto' | 'senala' | 'obra' | 'descansa' | 'preso' | 'viaja' | 'gana' | 'retrato'
export type Quien = 'ella' | 'el' | 'pareja'
type Persona = Exclude<Quien, 'pareja'>

type Punto = [number, number]
type Mano = 'abierta' | 'puno' | 'palma' | 'pulgar' | 'senala'
interface Brazo { codo: Punto; mano: Punto; tipo: Mano; giro: number; delante?: boolean; utileria?: string; espejo?: boolean }
interface Gesto {
  d: Brazo
  i: Brazo
  cabeza?: number
  cuerpo?: number
  ojos?: 'abiertos' | 'felices' | 'pena' | 'susto' | 'picaros' | 'cerrados'
  mira?: Punto
  boca?: 'sonrisa' | 'risa' | 'pena' | 'o' | 'duda' | 'sopla'
  ceja?: [number, number, number]
  piernas?: 'firme' | 'baila' | 'corre'
  detras?: string
  encima?: string
}

const INK = '#2a1420'
export const C = {
  piel: '#d08b5c', piel2: '#b06a41', piel3: '#e6a97c', rubor: '#e0603f', pelo: '#241722', pelo2: '#44303f',
  negro: '#2b2233', negro2: '#1d1624', brillo: '#4d4060', camisa: '#fffaf0', camisa2: '#e3d8c6', crema: '#f4e6c8', crema2: '#d9c49a',
  rojo: '#d42b2b', rojo2: '#9c1a20', sol: '#ffc92e', turquesa: '#17a99c', turquesa2: '#0e7a72', fucsia: '#e0246f', fucsia2: '#ab1250', verde: '#1fa055', azul: '#2f6be0',
  oro: '#ffc92e', oro2: '#e29a12', madera: '#b06a34', madera2: '#84491f',
}

// ───────────────────────── Utilería

export const moneda = (x: number, y: number, r: number, giro = 0): string => `
<g transform="translate(${x} ${y}) rotate(${giro})">
  <circle r="${r}" fill="${C.oro2}"/><circle cx="${-r * 0.06}" cy="${-r * 0.06}" r="${r * 0.78}" fill="${C.oro}"/>
  <path d="M${-r * 0.55} ${-r * 0.32}A${r * 0.64} ${r * 0.64} 0 0 1 ${r * 0.05} ${-r * 0.64}" fill="none" stroke="#fff2b8" stroke-width="${r * 0.13}" stroke-linecap="round"/>
  <g fill="none" stroke="${INK}" stroke-width="${r * 0.15}" stroke-linecap="round" stroke-linejoin="round">
    <path d="M${r * 0.05} ${-r * 0.26}C${-r * 0.1} ${-r * 0.42} ${-r * 0.42} ${-r * 0.32} ${-r * 0.36} ${-r * 0.1}C${-r * 0.3} ${r * 0.1} ${r * 0.04} ${0} ${r * 0.04} ${r * 0.2}C${r * 0.02} ${r * 0.4} ${-r * 0.3} ${r * 0.4} ${-r * 0.4} ${r * 0.22}"/>
    <path d="M${r * 0.42} ${-r * 0.36}L${r * 0.22} ${r * 0.38}"/>
  </g>
</g>`

const billete = (x: number, y: number, giro: number, tinta: string, claro: string, k = 1): string => `
<g transform="translate(${x} ${y}) rotate(${giro}) scale(${k})">
  <rect x="-66" y="-36" width="132" height="72" rx="8" fill="${claro}"/>
  <rect x="-52" y="-23" width="104" height="46" rx="4" fill="none" stroke="${tinta}" stroke-width="5"/>
  <circle r="17" fill="${tinta}"/><path d="M-41 0h9M32 0h9" stroke="${tinta}" stroke-width="7" stroke-linecap="round"/>
</g>`

export const casa = (x: number, y: number, k = 1, giro = 0): string => `
<g transform="translate(${x} ${y}) rotate(${giro}) scale(${k})">
  <path d="M-50 58V-8h100v66z" fill="${C.verde}"/><path d="M14 58V-8h36v66z" fill="#2c9142"/>
  <path d="M-68 -2L0 -62L68 -2z" fill="#2f9f48"/>
  <path d="M-15 58V22a15 15 0 0 1 30 0v36z" fill="#eafbe9"/><path d="M-44 -10L0 -48" stroke="#8ee39b" stroke-width="7" stroke-linecap="round" fill="none"/>
</g>`

const martillo = (k = 1): string => `
<g transform="scale(${k})">
  <path d="M0 26V-92" stroke="${C.madera2}" stroke-width="19" stroke-linecap="round"/><path d="M-4 26V-92" stroke="${C.madera}" stroke-width="9" stroke-linecap="round"/>
  <rect x="-66" y="-142" width="132" height="66" rx="15" fill="${C.madera}"/><path d="M-60 -98h120v7a14 14 0 0 1 -14 14h-92a14 14 0 0 1 -14 -14z" fill="${C.madera2}"/>
  <path d="M-36 -142v66M36 -142v66" stroke="${C.oro}" stroke-width="12"/><path d="M-50 -130H50" stroke="#d08d52" stroke-width="8" stroke-linecap="round"/>
</g>`

/** Pañuelo que gira en alto: el gesto del huaylarsh. */
const panuelo = `
<g><path class="h-panuelo" style="transform-origin:0px -30px" d="M-6 -34C-34 -62 -30 -104 -62 -118C-34 -140 -8 -118 12 -136C34 -150 58 -128 86 -134C70 -112 84 -92 62 -78C42 -66 24 -58 10 -32z" fill="${C.fucsia}"/>
  <path class="h-panuelo" style="transform-origin:0px -30px" d="M4 -38C2 -70 14 -96 40 -122M-4 -40C-18 -66 -20 -92 -40 -114" fill="none" stroke="${C.fucsia2}" stroke-width="7" stroke-linecap="round"/></g>`

const pututu = `
<g transform="translate(0 -6)">
  <path d="M-92 26C-94 14 -84 8 -72 10C-40 -10 -14 -40 14 -62C22 -78 40 -80 50 -70C62 -86 84 -82 90 -66C112 -66 122 -46 114 -28C132 0 128 44 92 66C50 86 -14 66 -70 36C-82 40 -90 36 -92 26z" fill="#ffe3bf"/>
  <path d="M62 -28C96 -34 124 -6 114 28C106 58 76 74 44 68C18 60 6 40 14 18C22 -6 38 -24 62 -28z" fill="#f58f7c"/><path d="M66 -10C88 -14 104 4 98 26C92 46 72 56 52 50C36 44 30 32 36 18C42 2 52 -8 66 -10z" fill="#b9473f"/>
  <path d="M14 -62C4 -42 -8 -20 -30 0M50 -70C36 -52 26 -40 6 -22M90 -66C76 -56 62 -50 46 -42" fill="none" stroke="#dd9f63" stroke-width="7" stroke-linecap="round"/></g>`

/** Chuspa tejida: la bolsita del dinero, vacía y boca abajo. */
const chuspaVacia = `
<g transform="translate(0 16)">
  <path d="M-36 -26H36L50 60H-50z" fill="${C.fucsia}"/>
  <path d="M-42 6H42M-46 34H46" stroke="${C.sol}" stroke-width="9"/><path d="M-41 20l14 -9 14 9 14 -9 14 9 14 -9 14 9" fill="none" stroke="#fff" stroke-width="6" stroke-linejoin="round"/>
  <ellipse cx="0" cy="60" rx="50" ry="13" fill="#5c1236"/>
</g>`

const taza = `
<g><path d="M44 -24c34 -6 34 44 -2 42" fill="none" stroke="${C.turquesa2}" stroke-width="13"/>
<path d="M-46 -40H46L38 36a14 14 0 0 1 -14 12H-24a14 14 0 0 1 -14 -12z" fill="${C.turquesa}"/><path d="M14 -40H46L38 36a14 14 0 0 1 -14 12H4z" fill="${C.turquesa2}" opacity=".45"/><path d="M-43 -14H43" stroke="${C.sol}" stroke-width="10"/>
<path class="h-humo" d="M-14 -62c-12 -16 12 -24 0 -42M16 -62c-12 -16 12 -24 0 -42" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round"/></g>`

const copa = `
<g transform="translate(0 -56)"><path d="M-42 -40h-26c-4 40 14 58 44 58M42 -40h26c4 40 -14 58 -44 58" fill="none" stroke="${C.oro2}" stroke-width="11" stroke-linecap="round"/>
<path d="M-46 -58H46C46 0 30 32 0 32S-46 0 -46 -58z" fill="${C.oro}"/><path d="M20 -54h22C42 -6 30 22 6 28C20 0 22 -28 20 -54z" fill="${C.oro2}"/>
<path d="M-10 32h20v20h-20z" fill="${C.oro2}"/><rect x="-32" y="50" width="64" height="20" rx="6" fill="${C.oro}"/><path d="M-26 -40c0 26 6 42 14 50" stroke="#fff2b8" stroke-width="9" fill="none" stroke-linecap="round"/></g>`

const chispas = (ps: [number, number, number][]): string => ps.map(([x, y, r]) =>
  `<path class="h-chispa" d="M${x} ${y - r}Q${x + r * 0.18} ${y - r * 0.18} ${x + r} ${y}Q${x + r * 0.18} ${y + r * 0.18} ${x} ${y + r}Q${x - r * 0.18} ${y + r * 0.18} ${x - r} ${y}Q${x - r * 0.18} ${y - r * 0.18} ${x} ${y - r}z" fill="${C.sol}"/>`).join('')

// ───────────────────────── Partes

/** Mano. El origen es la muñeca y los dedos miran hacia arriba (-y). */
function mano(tipo: Mano): string {
  const l = `fill="none" stroke="${C.piel2}" stroke-width="5" stroke-linecap="round"`
  const g = `fill="${C.piel}"`
  switch (tipo) {
    case 'abierta':
      return `<g ${g}><rect x="-39" y="-80" width="22" height="58" rx="11" transform="rotate(-20 -28 -36)"/><rect x="-16" y="-92" width="23" height="68" rx="11.5" transform="rotate(-4 -5 -36)"/><rect x="8" y="-87" width="22" height="64" rx="11" transform="rotate(14 20 -36)"/><rect x="28" y="-52" width="21" height="52" rx="10.5" transform="rotate(56 40 -24)"/>
      <path d="M-34 -32C-40 6 -18 16 2 16C28 16 38 -4 32 -36C14 -48 -18 -46 -34 -32z"/></g><path d="M-19 -9C-15 -22 7 -26 17 -15" ${l}/>`
    case 'puno':
      return `<path d="M-34 -32C-40 4 -21 17 2 17C28 17 40 0 36 -32C32 -55 -26 -57 -34 -32z" ${g}/><path d="M-15 -44v19M4 -47v21M22 -44v19" ${l}/><path d="M-30 -13C-17 -4 8 -4 21 -12" ${l}/>`
    case 'palma':
      return `<path d="M-60 -22C-62 -38 -44 -42 -32 -36L30 -34C48 -36 66 -44 70 -34C74 -22 50 -8 38 2C20 18 -24 18 -36 2C-44 -6 -58 -12 -60 -22z" ${g}/><path d="M-26 -18C-8 -12 14 -12 30 -18" ${l}/>`
    case 'pulgar':
      return `<rect x="-20" y="-90" width="26" height="62" rx="13" transform="rotate(-8 -6 -50)" ${g}/><path d="M-34 -32C-40 4 -21 17 2 17C28 17 42 2 38 -27C34 -48 -26 -53 -34 -32z" ${g}/><path d="M12 -34h20M12 -18h22M10 -2h18" ${l}/>`
    case 'senala':
      return `<rect x="-23" y="-104" width="25" height="80" rx="12.5" ${g}/><path d="M-34 -32C-40 4 -21 17 2 17C28 17 42 2 38 -27C34 -48 -26 -53 -34 -32z" ${g}/><path d="M10 -38v16M25 -34v16" ${l}/><path d="M-25 -13C-12 -4 8 -4 19 -10" ${l}/>`
  }
}

/** Brazo. Él lleva la camisa blanca remangada; ella, cotón negro y maquitos tejidos. Las franjas salen de la misma curva con guiones. */
function brazo(lado: 'd' | 'i', b: Brazo, q: Persona): string {
  const [hx, hy] = lado === 'd' ? [222, 490] : [378, 490]
  const via = `M${hx} ${hy}Q${b.codo[0]} ${b.codo[1]} ${b.mano[0]} ${b.mano[1]}`
  const franja = (de: number, a: number, color: string, ancho = 44) => `<path d="${via}" pathLength="100" fill="none" stroke="${color}" stroke-width="${ancho}" stroke-dasharray="0 ${de} ${a - de} 200"/>`
  const manga = q === 'el'
    ? `<path d="${via}" fill="none" stroke="${C.camisa}" stroke-width="46" stroke-linecap="round"/>${franja(82, 98, C.camisa2, 48)}`
    : `<path d="M${hx} ${hy}L${hx} ${hy + .1}" stroke="${C.negro}" stroke-width="44" stroke-linecap="round"/>${franja(0, 46, C.negro)}${franja(44, 98, C.fucsia, 46)}${franja(44, 48, C.sol, 48)}${franja(54, 58, C.sol, 46)}${franja(62, 72, C.turquesa, 46)}${franja(65, 69, C.camisa, 46)}${franja(76, 80, C.sol, 46)}${franja(92, 98, C.sol, 48)}`
  return `<g class="h-brazo h-brazo-${lado}" style="transform-origin:${hx}px ${hy}px">
    ${b.delante ? `<path d="${via}" fill="none" stroke="${INK}" stroke-opacity=".28" stroke-width="58" stroke-linecap="round" transform="translate(0 7)"/>` : ''}
    <g transform="translate(${b.mano[0]} ${b.mano[1]}) rotate(${b.giro}) ${b.espejo ? 'scale(-1 1)' : ''}">${b.utileria ?? ''}${mano(b.tipo)}</g>${manga}
  </g>`
}

/** Pierna con su zapato, de la cadera al suelo. Él: pantalón negro con abertura blanca abajo. Ella: media oscura. */
const pierna = (x: number, giro: number, q: Persona, s = 1, sube = 0): string => `
<g transform="translate(${x} ${612 - sube}) rotate(${giro}) scale(${s} 1)">
  ${q === 'el'
    ? `<path d="M-33 -30H33L38 98H-32z" fill="${C.negro}"/><path d="M8 -30H33L38 98H20z" fill="${C.negro2}"/><path d="M14 58L34 98H2z" fill="${C.camisa}"/><path d="M-32 92H38V100H-32z" fill="${C.fucsia}"/>`
    : `<path d="M-15 20H17V104H-15z" fill="${C.piel2}"/><path d="M-17 74H19V106H-17z" fill="${C.camisa}"/>`}
  <path d="M-26 98H26C34 100 60 104 60 123H-28z" fill="${C.negro2}"/><path d="M-28 117H60V124H-28z" fill="${C.madera2}"/>
</g>`
function piernas(tipo: Gesto['piernas'], q: Persona): string {
  const x = q === 'el' ? 38 : 30
  const izq = (g: number, sube = 0) => `<g class="h-pierna-d" style="transform-origin:262px 612px">${pierna(300 - x, g, q, -1, sube)}</g>`
  const der = (g: number, sube = 0) => `<g class="h-pierna-i" style="transform-origin:338px 612px">${pierna(300 + x, g, q, 1, sube)}</g>`
  if (tipo === 'baila') return izq(17, 10) + der(-2)
  if (tipo === 'corre') return izq(30, 14) + der(-17, 5)
  return izq(2) + der(-2)
}

const rombos = (x0: number, x1: number, y: number, r: number, tonos = [C.sol, C.camisa, C.turquesa]): string => {
  const n = Math.max(1, Math.round((x1 - x0) / (r * 2.4)))
  return Array.from({ length: n }, (_, k) => {
    const x = +(x0 + ((k + 0.5) * (x1 - x0)) / n).toFixed(1)
    return `<path d="M${x} ${y - r}L${x + r} ${y}L${x} ${y + r}L${x - r} ${y}z" fill="${tonos[k % tonos.length]}"/><path d="M${x} ${y - r * 0.42}L${x + r * 0.42} ${y}L${x} ${y + r * 0.42}L${x - r * 0.42} ${y}z" fill="${C.negro2}"/>`
  }).join('')
}

/** Torito bordado de los chalecos de Huancán. */
const torito = (x: number, y: number, s: number): string => `<g transform="translate(${x} ${y}) scale(${s} ${Math.abs(s)})"><path d="M-20 -6C-10 -12 6 -10 13 -12C15 -20 26 -20 28 -12C32 -10 32 -4 26 -2C22 0 19 2 17 6L18 18H11L9 8H-9L-10 18H-17L-19 6C-23 4 -24 -2 -20 -6z" fill="${C.sol}"/><path d="M14 -14C10 -20 12 -25 16 -26M27 -14C31 -20 30 -25 26 -27" stroke="${C.camisa}" stroke-width="3.6" fill="none" stroke-linecap="round"/><path d="M-20 -4C-28 -2 -28 6 -25 11" stroke="${C.sol}" stroke-width="3.4" fill="none" stroke-linecap="round"/><path d="M-10 -10L-2 9M0 -11L6 8" stroke="${C.fucsia}" stroke-width="4"/></g>`

const troncoEl = `
<path d="M224 462C196 480 196 560 206 602H394C404 560 404 480 376 462C340 448 260 448 224 462z" fill="${C.camisa}"/><path d="M300 470V600" stroke="${C.camisa2}" stroke-width="6"/>
<path d="M226 461C194 478 192 556 204 600H284C276 560 268 510 262 456C248 456 236 457 226 461z" fill="${C.negro}"/><path d="M374 461C406 478 408 556 396 600H316C324 560 332 510 338 456C352 456 364 457 374 461z" fill="${C.negro2}"/>
<path d="M262 456C268 510 276 560 284 600M338 456C332 510 324 560 316 600" fill="none" stroke="${C.sol}" stroke-width="7"/>
<path d="M252 458C257 512 264 562 271 600M348 458C343 512 336 562 329 600" fill="none" stroke="${C.fucsia}" stroke-width="5"/>
${torito(228, 526, 0.86)}${torito(372, 526, -0.86)}${rombos(207, 262, 562, 9)}${rombos(338, 393, 562, 9)}
<path d="M200 580C260 592 340 592 400 580L402 616C340 628 260 628 198 616z" fill="${C.rojo}"/><path d="M200 584C260 596 340 596 400 584M199 612C260 624 340 624 401 612" fill="none" stroke="${C.sol}" stroke-width="5"/>${rombos(208, 392, 603, 10, [C.sol, C.turquesa, C.camisa])}
<path d="M232 452C256 482 344 482 368 452L376 470C344 502 256 502 224 470z" fill="${C.turquesa}"/><path d="M300 486C284 508 268 526 252 532C254 512 264 496 282 482zM300 486C318 506 334 520 350 522C346 506 336 494 318 482z" fill="${C.turquesa2}"/><path d="M284 480h32v18a8 8 0 0 1 -8 8h-16a8 8 0 0 1 -8 -8z" fill="${C.sol}"/>`

const troncoElla = `
<path d="M214 586C190 632 168 664 158 694C230 712 370 712 442 694C432 664 410 632 386 586z" fill="${C.turquesa}"/><path d="M158 694C230 712 370 712 442 694L437 682C370 698 230 698 163 682z" fill="${C.camisa}"/>
<path d="M212 584C190 626 172 650 164 674C230 690 370 690 436 674C428 650 410 626 388 584z" fill="${C.negro}"/><path d="M330 586C350 620 360 650 364 684C392 682 418 678 436 674C428 650 410 626 388 584z" fill="${C.negro2}"/>
<path d="M176 646C240 661 360 661 424 646L431 662C360 678 240 678 169 662z" fill="${C.fucsia}"/>${rombos(180, 420, 661, 8, [C.sol, C.camisa])}
<path d="M224 462C198 480 200 560 208 600H392C400 560 402 480 376 462C340 448 260 448 224 462z" fill="${C.negro}"/>
<path d="M210 574C260 585 340 585 390 574L394 612C340 624 260 624 206 612z" fill="${C.rojo}"/><path d="M210 579C260 590 340 590 390 579M206 608C260 620 340 620 394 608" fill="none" stroke="${C.sol}" stroke-width="5"/>${rombos(214, 386, 599, 10, [C.sol, C.turquesa, C.camisa])}`
/** Manta de franjas sobre los hombros, prendida con un tupu de plata. */
const manta = `
<path d="M226 452C188 462 180 500 186 540C214 556 262 538 300 508C338 538 386 556 414 540C420 500 412 462 374 452C340 480 260 480 226 452z" fill="${C.fucsia}"/>
<path d="M190 496C222 512 262 496 290 480M410 496C378 512 338 496 310 480" fill="none" stroke="${C.sol}" stroke-width="7"/><path d="M186 512C220 530 266 512 296 490M414 512C380 530 334 512 304 490" fill="none" stroke="${C.turquesa}" stroke-width="8"/><path d="M186 529C222 546 268 526 298 503M414 529C378 546 332 526 302 503" fill="none" stroke="${C.camisa}" stroke-width="4"/>
<path d="M300 486V528" stroke="#aab4c8" stroke-width="6" stroke-linecap="round"/><circle cx="300" cy="490" r="14" fill="#d9e0ec"/><circle cx="300" cy="490" r="6" fill="${C.turquesa}"/>`
/** Quipi: el atado que ella lleva a la espalda. */
const quipi = `<path d="M214 470C160 470 132 520 142 574C156 610 206 612 230 598L236 470z" fill="${C.rojo}"/><path d="M146 520C170 534 206 534 232 526M142 560C166 576 206 576 232 566" fill="none" stroke="${C.sol}" stroke-width="10"/><path d="M143 540C168 556 206 556 232 546" fill="none" stroke="${C.turquesa}" stroke-width="9"/>`

function gesto(p: Gesto, q: Persona): string {
  const [mx, my] = p.mira ?? [0, 0]
  const ojos = p.ojos ?? 'abiertos'
  const [cg, ci, alza] = p.ceja ?? [0, 0, 0]
  const cy = alza + 6
  const pestana = (x: number, s: number) => (q === 'ella' ? `<path d="M${x + s * 17} 276l${s * 13} -9M${x + s * 21} 287l${s * 14} -3" stroke="${INK}" stroke-width="6" stroke-linecap="round"/>` : '')
  const uno = (x: number, s: number) => {
    if (ojos === 'felices') return `<path d="M${x - 24} 298Q${x} 264 ${x + 24} 298" fill="none" stroke="${INK}" stroke-width="11" stroke-linecap="round"/>${pestana(x, s)}`
    if (ojos === 'cerrados') return `<path d="M${x - 24} 286Q${x} 308 ${x + 24} 286" fill="none" stroke="${INK}" stroke-width="10" stroke-linecap="round"/>`
    const susto = ojos === 'susto'
    const [rx, ry] = susto ? [13, 15] : [19, 25]
    const parpado = ojos === 'picaros' ? `<path d="M${x - 30} 256H${x + 30}V280Q${x} 272 ${x - 30} 280z" fill="${C.piel}"/><path d="M${x - 24} 280Q${x} 272 ${x + 24} 280" fill="none" stroke="${INK}" stroke-width="7" stroke-linecap="round"/>`
      : ojos === 'pena' ? `<path d="M${x - 32} 252H${x + 32}V${s < 0 ? 270 : 284}L${x - 32} ${s < 0 ? 284 : 270}z" fill="${C.piel}"/>` : ''
    return `<g class="h-ojo" style="transform-origin:${x}px 290px">${susto ? `<ellipse cx="${x}" cy="288" rx="29" ry="33" fill="#fff"/>` : ''}<ellipse cx="${x + mx}" cy="${290 + my}" rx="${rx}" ry="${ry}" fill="${INK}"/>
      <circle cx="${x + mx + 7}" cy="${280 + my}" r="${susto ? 5 : 7.5}" fill="#fff"/><circle cx="${x + mx - 6}" cy="${301 + my}" r="3.6" fill="#fff" opacity=".8"/>${parpado}${ojos === 'abiertos' ? pestana(x, s) : ''}</g>`
  }
  const labio = q === 'ella' ? '#b32a3c' : '#93402f'
  const boca = {
    sonrisa: `<path d="M262 368Q300 402 338 368" fill="none" stroke="${labio}" stroke-width="10" stroke-linecap="round"/>`,
    risa: `<path d="M248 360Q300 374 352 360C352 408 330 426 300 426S248 408 248 360z" fill="#6b1424"/><path d="M254 363Q300 376 346 363C346 373 344 378 341 382Q300 392 259 382C256 378 254 373 254 363z" fill="#fff"/><path d="M272 412C284 398 316 398 328 412C320 422 312 426 300 426S280 422 272 412z" fill="#f0606c"/>`,
    pena: `<path d="M268 390Q300 362 332 390" fill="none" stroke="${labio}" stroke-width="10" stroke-linecap="round"/>`,
    o: `<ellipse cx="300" cy="384" rx="19" ry="25" fill="#6b1424"/><ellipse cx="300" cy="398" rx="11" ry="9" fill="#f0606c"/>`,
    duda: `<path d="M274 384Q298 372 330 378" fill="none" stroke="${labio}" stroke-width="10" stroke-linecap="round"/>`,
    sopla: `<circle cx="292" cy="382" r="13" fill="#6b1424"/>`,
  }[p.boca ?? 'sonrisa']
  const infla = p.boca === 'sopla' ? 9 : 0
  return `
  <circle cx="196" cy="346" r="${25 + infla}" fill="${C.rubor}" opacity=".5"/><circle cx="404" cy="346" r="${25 + infla}" fill="${C.rubor}" opacity=".5"/>
  ${uno(242, -1)}${uno(358, 1)}
  <g fill="none" stroke="${C.pelo}" stroke-width="${q === 'ella' ? 9 : 14}" stroke-linecap="round">
    <path class="h-ceja" d="M216 ${244 + cy}Q238 ${230 + cy} 264 ${241 + cy}" transform="rotate(${cg} 240 ${238 + cy})"/><path class="h-ceja" d="M336 ${241 + cy}Q362 ${230 + cy} 384 ${244 + cy}" transform="rotate(${ci} 360 ${238 + cy})"/>
  </g>
  <path d="M282 330C278 344 290 350 300 350S322 344 318 330C314 318 286 318 282 330z" fill="${C.piel2}"/><path d="M288 326C290 320 304 319 310 324" fill="none" stroke="${C.piel3}" stroke-width="6" stroke-linecap="round"/>
  ${boca}`
}

/** Sombrero de lana de ala corta: negro el de ella, vicuña el de él. */
function sombrero(q: Persona): string {
  const [c, c2, luz, cinta, cinta2] = q === 'ella' ? [C.negro, C.negro2, C.brillo, C.fucsia, C.sol] : [C.crema, C.crema2, '#fffaf0', C.turquesa, C.negro]
  const lazo = q === 'ella'
    ? `<g class="h-cintas" style="transform-origin:432px 168px"><path d="M430 168C452 148 478 150 484 164C486 180 462 188 432 174z" fill="${C.fucsia}"/><path d="M430 170C450 186 462 206 460 232L444 222L430 234C434 212 430 192 422 176z" fill="${C.fucsia2}"/><circle cx="430" cy="170" r="11" fill="${C.sol}"/></g>`
    : `<g class="h-cintas" style="transform-origin:424px 164px"><path d="M420 168C434 130 458 104 486 92C484 124 466 154 432 174z" fill="${C.sol}"/><path d="M424 168C440 142 456 122 478 102" stroke="${C.oro2}" stroke-width="4" fill="none"/></g>`
  return `<g class="h-sombrero" style="transform-origin:300px 200px">
  <path d="M178 186C166 104 204 48 262 46C282 46 288 56 300 56S318 46 338 46C396 48 434 104 422 186z" fill="${c}"/>
  <path d="M338 46C396 48 434 104 422 186H352C372 130 366 78 338 46z" fill="${c2}" opacity=".6"/><path d="M212 118C218 88 234 70 256 66" fill="none" stroke="${luz}" stroke-width="11" stroke-linecap="round"/>
  <path d="M175 150C250 174 350 174 425 150V190C350 210 250 210 176 190z" fill="${cinta}"/><path d="M176 180C250 202 350 202 424 180V190C350 210 250 210 176 190z" fill="${cinta2}"/>
  <path d="M76 204C80 174 130 172 176 182C250 200 350 200 424 182C470 172 520 174 524 204C526 236 420 248 300 248S74 236 76 204z" fill="${c}"/><path d="M78 212C90 234 190 238 300 238S510 234 522 212C520 238 418 248 300 248S80 238 78 212z" fill="${c2}"/>
  <path d="M104 196C130 184 160 192 196 200" fill="none" stroke="${luz}" stroke-width="9" stroke-linecap="round"/>${lazo}</g>`
}

function cabeza(p: Gesto, q: Persona): string {
  const trenza = (x: number, s: number) => `<g transform="translate(${x} 356) scale(${s} 1)"><path d="M-16 -56C-34 -20 -30 12 -12 26C-30 40 -28 66 -10 78C-26 92 -24 114 -6 126H12C28 112 26 92 14 80C32 66 32 42 16 28C34 10 34 -24 22 -56z" fill="${C.pelo}"/><path d="M-16 24C-2 20 8 10 14 -2M-14 76C0 72 10 62 16 50" stroke="${C.pelo2}" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M-12 118H16L22 152L3 142L-14 154z" fill="${C.sol}"/><path d="M-11 116H15V128H-11z" fill="${C.turquesa}"/></g>`
  return `<g transform="translate(300 465) rotate(${p.cabeza ?? 0}) scale(.87) translate(-300 -456)"><g class="h-cabeza" style="transform-origin:300px 440px">
    <path d="M262 400H338V486H262z" fill="${C.piel2}"/>
    ${q === 'ella' ? `<path d="M136 260C130 330 150 390 176 410H424C450 390 470 330 464 260z" fill="${C.pelo}"/>` : `<path d="M138 240C130 280 134 312 146 330H454C466 312 470 280 462 240z" fill="${C.pelo}"/>`}
    <g fill="${C.piel}"><ellipse cx="142" cy="312" rx="22" ry="29"/><ellipse cx="458" cy="312" rx="22" ry="29"/></g><g fill="${C.piel2}"><ellipse cx="143" cy="314" rx="10" ry="15"/><ellipse cx="457" cy="314" rx="10" ry="15"/></g>
    ${q === 'ella' ? `<circle cx="138" cy="350" r="10" fill="${C.oro}"/><circle cx="462" cy="350" r="10" fill="${C.oro}"/>` : ''}
    <path d="M148 290C148 200 214 180 300 180S452 200 452 290C452 384 392 440 300 440S148 384 148 290z" fill="${C.piel}"/><path d="M452 290C452 384 392 440 300 440C280 440 262 437 246 432C340 430 412 380 418 270C420 240 416 220 410 206C438 224 452 252 452 290z" fill="${C.piel2}" opacity=".42"/>
    ${q === 'ella' ? `<path d="M144 300C140 216 210 180 300 180S460 216 456 300C444 262 400 236 300 226C200 236 156 262 144 300z" fill="${C.pelo}"/>` : `<path d="M146 306C140 210 210 180 300 180S460 210 454 306L436 300C434 270 426 252 412 240C340 252 260 252 188 240C174 252 166 270 164 300z" fill="${C.pelo}"/>`}
    ${gesto(p, q)}${sombrero(q)}${q === 'ella' ? trenza(154, 1) + trenza(446, -1) : ''}
  </g></g>`
}

// ───────────────────────── Poses

const cadera = (lado: 'd' | 'i'): Brazo => lado === 'd'
  ? { codo: [110, 552], mano: [196, 566], tipo: 'puno', giro: 78 } : { codo: [490, 552], mano: [404, 566], tipo: 'puno', giro: -78, espejo: true }

export const POSES: Record<Pose, Gesto> = {
  saluda: { d: { codo: [70, 520], mano: [70, 400], tipo: 'abierta', giro: -14, espejo: true }, i: cadera('i'), boca: 'risa', cabeza: 4 },
  baile: {
    d: { codo: [92, 520], mano: [64, 396], tipo: 'puno', giro: -22, utileria: panuelo, espejo: true }, i: { codo: [470, 560], mano: [540, 470], tipo: 'abierta', giro: 42 },
    boca: 'risa', ojos: 'felices', cabeza: -6, cuerpo: 3, piernas: 'baila',
  },
  remate: {
    d: { codo: [84, 520], mano: [78, 386], tipo: 'puno', giro: -10, utileria: martillo(0.92) }, i: { codo: [484, 566], mano: [540, 478], tipo: 'senala', giro: 52 },
    boca: 'risa', ceja: [12, -12, -4], cabeza: 3,
  },
  pobre: {
    d: { codo: [110, 560], mano: [104, 470], tipo: 'puno', giro: 178, utileria: `<g transform="rotate(180) translate(0 20)">${chuspaVacia}</g>` }, i: { codo: [470, 592], mano: [528, 528], tipo: 'palma', giro: 8 },
    boca: 'pena', ojos: 'pena', ceja: [-20, 20, -6], cabeza: -5,
    encima: `<g class="h-gota"></g>${moneda(104, 640, 24, 12)}`,
  },
  fortuna: {
    d: { codo: [120, 590], mano: [222, 578], tipo: 'puno', giro: 74, delante: true }, i: { codo: [480, 590], mano: [378, 578], tipo: 'puno', giro: -74, delante: true, espejo: true },
    boca: 'risa', ojos: 'felices', cabeza: 3,
    encima: `${billete(222, 512, -28, '#1f8a52', '#c9f0cf', 1.05)}${billete(378, 512, 28, '#8a3fa8', '#ecd6f7', 1.05)}${billete(300, 498, 0, '#c9522a', '#ffe0c7', 1.05)}${moneda(250, 566, 36, -8)}${moneda(350, 566, 36, 10)}${moneda(300, 580, 40)}${chispas([[84, 400, 26], [524, 420, 32], [520, 340, 16]])}`,
  },
  pututu: {
    d: { codo: [116, 560], mano: [196, 482], tipo: 'puno', giro: 38, delante: true }, i: cadera('i'),
    boca: 'sopla', ojos: 'cerrados', ceja: [-6, 6, -10], cabeza: 5,
    encima: `<g transform="translate(192 410) rotate(8) scale(-.98 .98)">${pututu}</g><g class="h-ondas" fill="none" stroke="${C.sol}" stroke-width="10" stroke-linecap="round"><path d="M40 372Q12 410 34 452"/><path d="M8 350Q-34 410 -2 474"/></g>`,
  },
  piensa: {
    d: { codo: [116, 580], mano: [218, 492], tipo: 'senala', giro: 24, delante: true }, i: { codo: [470, 596], mano: [330, 566], tipo: 'puno', giro: -86, delante: true, espejo: true },
    boca: 'duda', ojos: 'picaros', mira: [7, -4], ceja: [0, -14, -8], cabeza: -5,
  },
  alto: {
    d: { codo: [62, 520], mano: [72, 392], tipo: 'abierta', giro: -10, espejo: true }, i: { codo: [538, 520], mano: [528, 392], tipo: 'abierta', giro: 10 },
    boca: 'o', ojos: 'susto', ceja: [-14, 14, -14], encima: `<path class="h-sudor" d="M520 262c-13 19 -19 27 -19 38a19 19 0 0 0 38 0c0 -11 -6 -19 -19 -38z" fill="#7fd0ff"/>`,
  },
  senala: {
    d: cadera('d'), i: { codo: [470, 530], mano: [536, 452], tipo: 'senala', giro: 58 }, boca: 'risa', ojos: 'abiertos', mira: [8, -2], ceja: [6, -6, -4], cabeza: 4,
  },
  obra: {
    d: { codo: [82, 530], mano: [84, 408], tipo: 'puno', giro: -8, utileria: martillo(0.72) }, i: { codo: [500, 560], mano: [512, 500], tipo: 'palma', giro: 0 },
    boca: 'sonrisa', cabeza: -3, ceja: [6, -6, -2], encima: casa(518, 400, 0.96, 4),
  },
  descansa: {
    d: { codo: [110, 580], mano: [150, 520], tipo: 'puno', giro: 24, utileria: `<g transform="rotate(-24) translate(-6 -52)">${taza}</g>` }, i: { codo: [486, 566], mano: [470, 596], tipo: 'puno', giro: -150, espejo: true },
    boca: 'sonrisa', ojos: 'cerrados', ceja: [-4, 4, -2], cabeza: 6,
  },
  preso: {
    d: { codo: [130, 580], mano: [158, 540], tipo: 'puno', giro: 6, delante: true }, i: { codo: [470, 580], mano: [442, 540], tipo: 'puno', giro: -6, delante: true, espejo: true },
    boca: 'pena', ojos: 'pena', ceja: [-18, 18, -4],
    encima: `<g>${[62, 168, 432, 538].map(x => `<path d="M${x} 232V748" stroke="#5c5670" stroke-width="24" stroke-linecap="round"/><path d="M${x} 236V744" stroke="#948da8" stroke-width="16" stroke-linecap="round"/><path d="M${x - 4} 246V736" stroke="#d3dae8" stroke-width="5" stroke-linecap="round"/>`).join('')}<rect x="30" y="216" width="540" height="34" rx="12" fill="#8d96ad"/><rect x="30" y="712" width="540" height="34" rx="12" fill="#8d96ad"/></g>`,
  },
  viaja: {
    d: { codo: [112, 540], mano: [150, 470], tipo: 'pulgar', giro: -18 }, i: { codo: [500, 520], mano: [540, 420], tipo: 'abierta', giro: 24 },
    boca: 'risa', cabeza: 4, piernas: 'corre',
    detras: quipi,
  },
  gana: {
    d: { codo: [70, 510], mano: [84, 384], tipo: 'puno', giro: -4, utileria: copa }, i: { codo: [530, 510], mano: [516, 384], tipo: 'puno', giro: 8, espejo: true },
    boca: 'risa', ojos: 'felices', cabeza: -4, piernas: 'baila', encima: chispas([[172, 300 - 250, 24], [470, 60, 30], [560, 270, 20], [36, 180, 18]]),
  },
  retrato: { d: cadera('d'), i: cadera('i'), boca: 'sonrisa' },
}

/** Quién sale mejor en cada pose cuando no se pide a nadie. */
const DE_POSE: Record<Pose, Quien> = {
  saluda: 'pareja', baile: 'pareja', gana: 'pareja', remate: 'ella', pobre: 'el', fortuna: 'ella', pututu: 'el', piensa: 'ella', alto: 'el', senala: 'ella', obra: 'ella', descansa: 'el', preso: 'el', viaja: 'ella', retrato: 'pareja',
}
/** Qué hace la otra persona cuando salen juntos. */
const PAR: Partial<Record<Pose, Pose>> = { gana: 'baile', remate: 'senala', pobre: 'piensa', pututu: 'saluda', viaja: 'viaja', obra: 'senala' }

function figura(pose: Pose, q: Persona): string {
  const p = POSES[pose]
  const adelante = p.d.delante || p.i.delante
  return `<g transform="rotate(${p.cuerpo ?? 0} 300 720)"><g class="h-todo" style="transform-origin:300px 735px">
    ${p.detras ?? ''}${piernas(p.piernas, q)}${q === 'el' ? troncoEl : troncoElla}
    ${p.d.delante ? '' : brazo('d', p.d, q)}${p.i.delante ? '' : brazo('i', p.i, q)}${q === 'ella' ? manta : ''}
    ${cabeza(p, q)}${adelante ? '' : (p.encima ?? '')}${adelante ? (p.encima ?? '') : ''}
    ${p.d.delante ? brazo('d', p.d, q) : ''}${p.i.delante ? brazo('i', p.i, q) : ''}</g></g>`
}

let cuenta = 0
/** Dibujo completo. `marco` agrega el filete claro de troquel; `vista` cambia el encuadre; `quien` elige a ella, a él o a los dos. */
export function huancaSvg(pose: Pose, op: { quien?: Quien; marco?: boolean; animado?: boolean; sombra?: boolean; vista?: string } = {}): string {
  const quien = op.quien ?? DE_POSE[pose]
  const dos = quien === 'pareja'
  const id = `h-troquel-${++cuenta}`
  const filtro = op.marco ? `<filter id="${id}" x="-10%" y="-10%" width="120%" height="120%"><feMorphology in="SourceAlpha" operator="dilate" radius="9" result="g"/><feGaussianBlur in="g" stdDeviation="1.6" result="s"/><feComponentTransfer in="s" result="n"><feFuncA type="linear" slope="6" intercept="-2.4"/></feComponentTransfer><feFlood flood-color="#fffbf0"/><feComposite in2="n" operator="in" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>` : ''
  const sombra = (x: number) => (op.sombra ? `<ellipse class="h-sombra" cx="${x}" cy="737" rx="150" ry="14" fill="#0b0714" opacity=".3"/>` : '')
  const cuerpo = dos
    ? `<g transform="translate(-10 0)" class="h-uno">${figura(pose, 'el')}</g><g transform="translate(1030 0) scale(-1 1)" class="h-otro">${figura(PAR[pose] ?? pose, 'ella')}</g>`
    : figura(pose, quien)
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${op.vista ?? (dos ? '-40 20 1100 735' : '-25 20 650 735')}" class="huanca ${dos ? 'h-pareja ' : ''}${op.animado ? `vivo h-${pose}` : ''}" aria-hidden="true">${filtro}
    ${dos ? sombra(290) + sombra(730) : sombra(300)}<g ${op.marco ? `filter="url(#${id})"` : ''}>${cuerpo}</g></svg>`
}
