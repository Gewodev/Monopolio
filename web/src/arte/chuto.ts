/**
 * El Chuto de TUNANTE, dibujado en vectores: anfitrión, banquero y rematador del juego.
 * Cada pose mueve brazos, piernas, cabeza y gesto; las partes llevan clase para animarlas con CSS (`chuto.css`).
 * Lienzo de 600 × 760, con los pies en y = 735.
 */
export type PoseChuto =
  | 'saluda' | 'baile' | 'remate' | 'pobre' | 'fortuna' | 'pututu' | 'piensa' | 'alto' | 'senala' | 'obra' | 'descansa' | 'preso' | 'viaja' | 'gana'

type Punto = [number, number]
type Mano = 'abierta' | 'puno' | 'palma' | 'pulgar' | 'senala'
interface Brazo { codo: Punto; mano: Punto; tipo: Mano; giro: number; delante?: boolean; utileria?: string; espejo?: boolean }
interface Pose {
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

const INK = '#1c1a2b'
const C = {
  mascara: '#fff3e3', mascara2: '#f6d9bd', rubor: '#ff6a5b', nariz: '#ff9b82', nariz2: '#f27a63',
  pelo: '#ffffff', pelo2: '#d5e2f1', pano: '#2a2940', pano2: '#1f1e31', brillo: '#5a5c80',
  camisa: '#ffffff', camisa2: '#dbe5f2', rojo: '#e5323f', sol: '#ffc42e', turquesa: '#18b5b0', fucsia: '#ee3a86', verde: '#3fb655', azul: '#2f6be0',
  bota: '#95532a', bota2: '#6f3917', oro: '#ffc42e', oro2: '#e79a12', madera: '#b06a34', madera2: '#8a4c20',
}
const trazo = `stroke="${INK}" stroke-width="9" stroke-linejoin="round" stroke-linecap="round"`
const fino = `stroke="${INK}" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"`

// ───────────────────────── Utilería

export const moneda = (x: number, y: number, r: number, giro = 0): string => `
<g transform="translate(${x} ${y}) rotate(${giro})">
  <circle r="${r}" fill="${C.oro2}" ${trazo}/><circle cx="${-r * 0.06}" cy="${-r * 0.06}" r="${r * 0.78}" fill="${C.oro}"/>
  <path d="M${-r * 0.55} ${-r * 0.32}A${r * 0.64} ${r * 0.64} 0 0 1 ${r * 0.05} ${-r * 0.64}" fill="none" stroke="#fff2b8" stroke-width="${r * 0.13}" stroke-linecap="round"/>
  <g fill="none" stroke="${INK}" stroke-width="${r * 0.15}" stroke-linecap="round" stroke-linejoin="round">
    <path d="M${r * 0.05} ${-r * 0.26}C${-r * 0.1} ${-r * 0.42} ${-r * 0.42} ${-r * 0.32} ${-r * 0.36} ${-r * 0.1}C${-r * 0.3} ${r * 0.1} ${r * 0.04} ${0} ${r * 0.04} ${r * 0.2}C${r * 0.02} ${r * 0.4} ${-r * 0.3} ${r * 0.4} ${-r * 0.4} ${r * 0.22}"/>
    <path d="M${r * 0.42} ${-r * 0.36}L${r * 0.22} ${r * 0.38}"/>
  </g>
</g>`

const billete = (x: number, y: number, giro: number, tinta: string, claro: string, k = 1): string => `
<g transform="translate(${x} ${y}) rotate(${giro}) scale(${k})">
  <rect x="-66" y="-36" width="132" height="72" rx="8" fill="${claro}" ${trazo}/>
  <rect x="-52" y="-23" width="104" height="46" rx="4" fill="none" stroke="${tinta}" stroke-width="5"/>
  <circle r="17" fill="${tinta}"/><path d="M-41 0h9M32 0h9" stroke="${tinta}" stroke-width="7" stroke-linecap="round"/>
</g>`

export const casa = (x: number, y: number, k = 1, giro = 0): string => `
<g transform="translate(${x} ${y}) rotate(${giro}) scale(${k})">
  <path d="M-50 58V-8h100v66z" fill="${C.verde}" ${trazo}/><path d="M14 58V-8h36v66z" fill="#2c9142"/>
  <path d="M-68 -2L0 -62L68 -2z" fill="#2f9f48" ${trazo}/><path d="M-50 58V-8h100v66z" fill="none" ${trazo}/>
  <path d="M-15 58V22a15 15 0 0 1 30 0v36z" fill="#eafbe9" ${fino}/><path d="M-44 -10L0 -48" stroke="#8ee39b" stroke-width="7" stroke-linecap="round" fill="none"/>
</g>`

const martillo = (k = 1): string => `
<g transform="scale(${k})">
  <path d="M0 26V-92" stroke="${INK}" stroke-width="28" stroke-linecap="round"/><path d="M0 26V-92" stroke="${C.madera}" stroke-width="13" stroke-linecap="round"/>
  <rect x="-66" y="-142" width="132" height="66" rx="15" fill="${C.madera}" ${trazo}/><path d="M-60 -98h120v7a14 14 0 0 1 -14 14h-92a14 14 0 0 1 -14 -14z" fill="${C.madera2}"/>
  <path d="M-36 -142v66M36 -142v66" stroke="${C.oro}" stroke-width="12"/><rect x="-66" y="-142" width="132" height="66" rx="15" fill="none" ${trazo}/>
</g>`

/** Chicote enrollado, el accesorio del baile. */
const chicote = `
<g fill="none"><path d="M-6 40L10 -52" stroke="${INK}" stroke-width="27" stroke-linecap="round"/><path d="M-6 40L10 -52" stroke="${C.madera}" stroke-width="12" stroke-linecap="round"/>
  <path d="M10 -58C40 -120 104 -96 90 -44C78 -2 18 -16 34 -66C46 -102 92 -84 84 -48" stroke="${INK}" stroke-width="18" stroke-linecap="round"/>
  <path d="M10 -58C40 -120 104 -96 90 -44C78 -2 18 -16 34 -66C46 -102 92 -84 84 -48" stroke="#d98a4a" stroke-width="7" stroke-linecap="round"/></g>`

const pututu = `
<g transform="translate(6 -10)">
  <path d="M-86 24C-96 6 -78 -4 -62 0C-20 -62 62 -78 104 -34C142 8 118 72 64 74C10 76 -22 50 -62 32C-70 40 -82 36 -86 24z" fill="#ffe2bd" ${trazo}/>
  <path d="M100 -30C132 6 112 62 66 66C40 40 46 -14 100 -30z" fill="#ff9d8c" ${fino}/>
  <path d="M-34 -8C-22 12 -20 26 -26 42M2 -34C20 -8 22 28 10 58" fill="none" stroke="#d99a5e" stroke-width="7" stroke-linecap="round"/>
</g>`

/** Chuspa tejida: la bolsita del dinero, vacía y boca abajo. */
const chuspaVacia = `
<g transform="translate(0 16)">
  <path d="M-36 -26H36L50 60H-50z" fill="${C.fucsia}" ${trazo}/>
  <path d="M-42 6H42M-46 34H46" stroke="${C.sol}" stroke-width="9"/><path d="M-41 20l14 -9 14 9 14 -9 14 9 14 -9 14 9" fill="none" stroke="#fff" stroke-width="6" stroke-linejoin="round"/>
  <path d="M-36 -26H36L50 60H-50z" fill="none" ${trazo}/><ellipse cx="0" cy="60" rx="50" ry="13" fill="#5c1236" ${trazo}/>
</g>`

const taza = `
<g><path d="M44 -24c34 -6 34 44 -2 42" fill="none" stroke="${INK}" stroke-width="22"/><path d="M44 -24c34 -6 34 44 -2 42" fill="none" stroke="${C.turquesa}" stroke-width="7"/>
<path d="M-46 -40H46L38 36a14 14 0 0 1 -14 12H-24a14 14 0 0 1 -14 -12z" fill="${C.turquesa}" ${trazo}/><path d="M-43 -14H43" stroke="${C.sol}" stroke-width="10"/><path d="M-46 -40H46L38 36a14 14 0 0 1 -14 12H-24a14 14 0 0 1 -14 -12z" fill="none" ${trazo}/>
<path class="ch-humo" d="M-14 -62c-12 -16 12 -24 0 -42M16 -62c-12 -16 12 -24 0 -42" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round"/></g>`

const copa = `
<g transform="translate(0 -56)"><path d="M-42 -40h-26c-4 40 14 58 44 58M42 -40h26c4 40 -14 58 -44 58" fill="none" ${trazo}/>
<path d="M-46 -58H46C46 0 30 32 0 32S-46 0 -46 -58z" fill="${C.oro}" ${trazo}/><path d="M20 -54h22C42 -6 30 22 6 28C20 0 22 -28 20 -54z" fill="${C.oro2}"/><path d="M-46 -58H46C46 0 30 32 0 32S-46 0 -46 -58z" fill="none" ${trazo}/>
<path d="M-10 32h20v20h-20z" fill="${C.oro2}" ${fino}/><rect x="-32" y="50" width="64" height="20" rx="6" fill="${C.oro}" ${trazo}/><path d="M-26 -40c0 26 6 42 14 50" stroke="#fff2b8" stroke-width="9" fill="none" stroke-linecap="round"/></g>`

const chispas = (ps: [number, number, number][]): string => ps.map(([x, y, r]) =>
  `<path class="ch-chispa" d="M${x} ${y - r}Q${x + r * 0.18} ${y - r * 0.18} ${x + r} ${y}Q${x + r * 0.18} ${y + r * 0.18} ${x} ${y + r}Q${x - r * 0.18} ${y + r * 0.18} ${x - r} ${y}Q${x - r * 0.18} ${y - r * 0.18} ${x} ${y - r}z" fill="${C.sol}" ${fino}/>`).join('')

// ───────────────────────── Partes

/** Guante negro. El origen es la muñeca y los dedos miran hacia arriba (-y). */
function mano(tipo: Mano): string {
  const l = `fill="none" stroke="${C.brillo}" stroke-width="6" stroke-linecap="round"`
  const g = `fill="${C.pano}" ${trazo}`
  switch (tipo) {
    case 'abierta':
      return `<g ${g}><rect x="-41" y="-86" width="25" height="60" rx="12.5" transform="rotate(-20 -28 -36)"/><rect x="-18" y="-98" width="26" height="70" rx="13" transform="rotate(-4 -5 -36)"/><rect x="7" y="-93" width="25" height="66" rx="12.5" transform="rotate(14 20 -36)"/><rect x="28" y="-54" width="24" height="54" rx="12" transform="rotate(56 40 -24)"/></g>
      <path d="M-34 -30C-40 6 -18 16 2 16C28 16 38 -4 32 -34C14 -52 -18 -50 -34 -30z" fill="${C.pano}"/><path d="M-35 -26C-38 6 -18 16 2 16C24 16 36 2 34 -16" fill="none" ${trazo}/><path d="M-20 -8C-16 -22 8 -26 18 -14" ${l}/>`
    case 'puno':
      return `<path d="M-36 -34C-42 4 -22 18 2 18C30 18 42 0 38 -34C34 -58 -28 -60 -36 -34z" ${g}/><path d="M-16 -46v22M4 -49v24M23 -46v22" ${l}/><path d="M-32 -14C-18 -4 8 -4 22 -12" ${l}/>`
    case 'palma':
      return `<path d="M-60 -22C-62 -38 -44 -42 -32 -36L30 -34C48 -36 66 -44 70 -34C74 -22 50 -8 38 2C20 18 -24 18 -36 2C-44 -6 -58 -12 -60 -22z" ${g}/><path d="M-26 -18C-8 -12 14 -12 30 -18" ${l}/>`
    case 'pulgar':
      return `<rect x="-20" y="-92" width="29" height="62" rx="14.5" transform="rotate(-8 -6 -50)" ${g}/><path d="M-36 -34C-42 4 -22 18 2 18C30 18 44 2 40 -28C36 -50 -28 -56 -36 -34z" ${g}/><path d="M12 -36h22M12 -19h24M10 -2h20" ${l}/>`
    case 'senala':
      return `<rect x="-24" y="-108" width="28" height="80" rx="14" ${g}/><path d="M-36 -34C-42 4 -22 18 2 18C30 18 44 2 40 -28C36 -50 -28 -56 -36 -34z" ${g}/><path d="M10 -40v18M26 -36v18" ${l}/><path d="M-26 -14C-12 -4 8 -4 20 -10" ${l}/>`
  }
}

/** Brazo con manga blanca y puño tejido. Las franjas salen de la misma curva con guiones. */
function brazo(lado: 'd' | 'i', b: Brazo): string {
  const [hx, hy] = lado === 'd' ? [214, 492] : [386, 492]
  const via = `M${hx} ${hy}Q${b.codo[0]} ${b.codo[1]} ${b.mano[0]} ${b.mano[1]}`
  const franja = (de: number, a: number, color: string) => `<path d="${via}" pathLength="100" fill="none" stroke="${color}" stroke-width="47" stroke-dasharray="0 ${de} ${a - de} 200"/>`
  return `<g class="ch-brazo ch-brazo-${lado}" style="transform-origin:${hx}px ${hy}px">
    <path d="${via}" fill="none" stroke="${INK}" stroke-width="65" stroke-linecap="round"/>
    <path d="${via}" fill="none" stroke="${C.camisa}" stroke-width="47" stroke-linecap="round"/>
    ${franja(48, 58, C.rojo)}${franja(58, 63, C.sol)}${franja(63, 82, C.fucsia)}${franja(70, 75, '#fff')}${franja(82, 87, C.sol)}${franja(87, 99, C.turquesa)}
    <g transform="translate(${b.mano[0]} ${b.mano[1]}) rotate(${b.giro}) ${b.espejo ? 'scale(-1 1)' : ''}">${b.utileria ?? ''}${mano(b.tipo)}</g>
  </g>`
}

const bota = (x: number, y: number, giro = 0, s = 1): string => `
<g transform="translate(${x} ${y}) rotate(${giro}) scale(${s} 1)">
  <path d="M-34 -84H32V-34C54 -32 70 -18 68 8H-36z" fill="${C.bota}" ${trazo}/><path d="M-36 -4H68V8H-36z" fill="${C.bota2}"/>
  <path d="M-34 -84H32V-34C54 -32 70 -18 68 8H-36z" fill="none" ${trazo}/>
  <path d="M-6 -66L24 -54M24 -66L-6 -54M-6 -46L24 -34M24 -46L-6 -34" stroke="#f3cf97" stroke-width="6" stroke-linecap="round"/>
</g>`

function piernas(tipo: Pose['piernas']): string {
  if (tipo === 'baila') return `<g class="ch-pierna-d" style="transform-origin:250px 610px">${bota(196, 700, 24, -1)}</g><g class="ch-pierna-i">${bota(352, 727)}</g>`
  if (tipo === 'corre') return `<g class="ch-pierna-d" style="transform-origin:250px 610px">${bota(206, 690, 46, -1)}</g><g class="ch-pierna-i" style="transform-origin:350px 610px">${bota(384, 716, -14)}</g>`
  return bota(246, 727, 0, -1) + bota(354, 727)
}

const rombos = (x0: number, x1: number, y: number, r: number): string => {
  const tonos = [C.fucsia, C.sol, C.turquesa, C.verde]
  const n = Math.round((x1 - x0) / (r * 2.3))
  return Array.from({ length: n }, (_, k) => {
    const x = x0 + ((k + 0.5) * (x1 - x0)) / n
    return `<path d="M${x} ${y - r}L${x + r} ${y}L${x} ${y + r}L${x - r} ${y}z" fill="${tonos[k % 4]}"/><path d="M${x} ${y - r * 0.4}L${x + r * 0.4} ${y}L${x} ${y + r * 0.4}L${x - r * 0.4} ${y}z" fill="#fff"/>`
  }).join('')
}

const tronco = `
<path d="M196 566C178 610 176 640 180 662C214 676 262 676 296 664H304C338 676 386 676 420 662C424 640 422 610 404 566z" fill="${C.pano}" ${trazo}/>
<path d="M179 640C214 656 262 656 296 646H304C338 656 386 656 421 640L420 662C386 676 338 676 304 664H296C262 676 214 676 180 662z" fill="${C.rojo}"/>
${rombos(194, 288, 616, 14)}${rombos(312, 406, 616, 14)}
<path d="M300 600V662" stroke="${C.brillo}" stroke-width="6" stroke-linecap="round"/>
<path d="M196 566C178 610 176 640 180 662C214 676 262 676 296 664H304C338 676 386 676 420 662C424 640 422 610 404 566z" fill="none" ${trazo}/>
<path d="M206 462C184 500 184 552 196 580H404C416 552 416 500 394 462z" fill="${C.camisa}" ${trazo}/>
<path d="M206 462C184 500 184 552 196 580H272C262 540 262 500 276 462z" fill="${C.pano}"/><path d="M394 462C416 500 416 552 404 580H328C338 540 338 500 324 462z" fill="${C.pano}"/>
<path d="M276 462C262 500 262 540 272 580M324 462C338 500 338 540 328 580" fill="none" stroke="${C.sol}" stroke-width="9"/>
<path d="M230 504l17 24l-17 24l-17 -24z" fill="${C.fucsia}"/><path d="M230 517l8 11l-8 11l-8 -11z" fill="${C.sol}"/><path d="M370 504l17 24l-17 24l-17 -24z" fill="${C.fucsia}"/><path d="M370 517l8 11l-8 11l-8 -11z" fill="${C.sol}"/>
<path d="M206 462C184 500 184 552 196 580H404C416 552 416 500 394 462z" fill="none" ${trazo}/>
<path d="M193 562H407L404 584H196z" fill="${C.turquesa}" ${trazo}/><path d="M214 573H386" stroke="${C.sol}" stroke-width="7" stroke-dasharray="14 12"/>
<circle cx="300" cy="534" r="6" fill="${INK}"/><circle cx="300" cy="554" r="6" fill="${INK}"/>`

function gesto(p: Pose): string {
  const [mx, my] = p.mira ?? [0, 0]
  const ojos = p.ojos ?? 'abiertos'
  const [cg, ci, alza] = p.ceja ?? [0, 0, 0]
  const cy = alza + 12
  const uno = (x: number, s: number) => {
    if (ojos === 'felices') return `<path d="M${x - 25} 296Q${x} 262 ${x + 25} 296" fill="none" stroke="${INK}" stroke-width="13" stroke-linecap="round"/>`
    if (ojos === 'cerrados') return `<path d="M${x - 25} 284Q${x} 308 ${x + 25} 284" fill="none" stroke="${INK}" stroke-width="13" stroke-linecap="round"/>`
    const r = ojos === 'susto' ? [21, 24] : [24, 30]
    const parpado = ojos === 'picaros' ? `<path d="M${x - 34} 250H${x + 34}V277Q${x} 268 ${x - 34} 277z" fill="${C.mascara}"/><path d="M${x - 27} 278Q${x} 268 ${x + 27} 278" fill="none" stroke="${INK}" stroke-width="9" stroke-linecap="round"/>`
      : ojos === 'pena' ? `<path d="M${x - 36} 246H${x + 36}V${s < 0 ? 268 : 284}L${x - 36} ${s < 0 ? 284 : 268}z" fill="${C.mascara}"/>` : ''
    const blanco = ojos === 'susto' ? `<ellipse cx="${x}" cy="286" rx="34" ry="38" fill="#fff" ${fino}/>` : ''
    return `<g class="ch-ojo" style="transform-origin:${x}px 288px">${blanco}<ellipse cx="${x + mx}" cy="${288 + my}" rx="${r[0]! * (blanco ? 0.7 : 1)}" ry="${r[1]! * (blanco ? 0.7 : 1)}" fill="${INK}"/>
      <circle cx="${x + mx + 8}" cy="${277 + my}" r="${blanco ? 6 : 9}" fill="#fff"/><circle cx="${x + mx - 8}" cy="${300 + my}" r="4.5" fill="#fff"/>${parpado}</g>`
  }
  const boca = {
    sonrisa: `<path d="M268 384Q300 414 332 384" fill="none" stroke="${INK}" stroke-width="10" stroke-linecap="round"/><path d="M276 391Q300 408 324 391Q300 424 276 391z" fill="${C.rojo}"/>`,
    risa: `<path d="M258 378Q300 392 342 378C342 424 322 442 300 442S258 424 258 378z" fill="#6d1024" ${trazo}/><path d="M276 420C286 408 314 408 324 420C318 434 310 438 300 438S282 434 276 420z" fill="#ff7b86"/><path d="M268 384Q300 395 332 384L330 394Q300 403 270 394z" fill="#fff"/>`,
    pena: `<path d="M272 408Q300 380 328 408" fill="none" stroke="${INK}" stroke-width="10" stroke-linecap="round"/>`,
    o: `<ellipse cx="300" cy="402" rx="20" ry="24" fill="#6d1024" ${trazo}/>`,
    duda: `<path d="M276 398Q296 386 326 392" fill="none" stroke="${INK}" stroke-width="10" stroke-linecap="round"/>`,
    sopla: `<circle cx="300" cy="398" r="13" fill="#6d1024" ${trazo}/>`,
  }[p.boca ?? 'sonrisa']
  const infla = p.boca === 'sopla' ? 8 : 0
  return `
  <circle cx="190" cy="336" r="${27 + infla}" fill="${C.rubor}"/><circle cx="410" cy="336" r="${27 + infla}" fill="${C.rubor}"/>
  <path d="M178 326q6 -8 14 -8M398 326q6 -8 14 -8" stroke="#ffc0b4" stroke-width="7" stroke-linecap="round" fill="none"/>
  ${uno(240, -1)}${uno(360, 1)}
  <g fill="none" stroke="${C.rojo}" stroke-width="15" stroke-linecap="round">
    <path class="ch-ceja" d="M212 ${240 + cy}Q236 ${226 + cy} 260 ${238 + cy}" transform="rotate(${cg} 236 ${234 + cy})"/><path class="ch-ceja" d="M340 ${238 + cy}Q364 ${226 + cy} 388 ${240 + cy}" transform="rotate(${ci} 364 ${234 + cy})"/>
  </g>
  <path d="M300 252V268" stroke="${C.rojo}" stroke-width="8" stroke-linecap="round" fill="none"/>
  <!-- barba en nube, bigote y boca -->
  <path d="M128 322C104 352 118 384 138 388C132 420 158 442 184 438C196 470 236 478 256 464C276 488 324 488 344 464C364 478 404 470 416 438C442 442 468 420 462 388C482 384 496 352 472 322C456 350 420 352 398 366H202C180 352 144 350 128 322z" fill="${C.pelo}" ${trazo}/>
  <path d="M150 392C160 420 188 424 198 414C206 448 240 456 262 442C282 464 318 464 338 442C360 456 394 448 402 414C412 424 440 420 450 392C452 420 434 432 412 430C404 462 366 470 344 454C324 478 276 478 256 454C234 470 196 462 188 430C166 432 148 420 150 392z" fill="${C.pelo2}"/>
  ${boca}
  <path d="M300 352C276 334 226 340 206 374C232 372 238 390 262 388C282 386 296 372 300 362C304 372 318 386 338 388C362 390 368 372 394 374C374 340 324 334 300 352z" fill="${C.pelo}" ${trazo}/>
  <path d="M226 368C240 372 248 380 262 378M374 368C360 372 352 380 338 378" fill="none" stroke="${C.pelo2}" stroke-width="8" stroke-linecap="round"/>
  <ellipse cx="300" cy="334" rx="30" ry="25" fill="${C.nariz}" ${trazo}/><path d="M280 344C290 358 312 358 324 342C318 352 288 354 280 344z" fill="${C.nariz2}"/><ellipse cx="290" cy="325" rx="9" ry="6" fill="#fff" opacity=".85"/>`
}

const sombrero = `
<g class="ch-sombrero" style="transform-origin:300px 200px">
  <g class="ch-cintas" style="transform-origin:462px 176px"><path d="M448 176C486 186 500 214 494 250L476 238L466 256C470 222 462 204 440 192z" fill="${C.turquesa}" ${fino}/><path d="M440 178C462 200 466 232 452 266L438 250L424 262C436 232 432 208 420 192z" fill="${C.fucsia}" ${fino}/></g>
  <path d="M172 184C158 96 206 34 300 34S442 96 428 184z" fill="${C.pano}" ${trazo}/>
  <path d="M206 116C214 76 246 56 282 52" fill="none" stroke="${C.brillo}" stroke-width="13" stroke-linecap="round"/>
  <path d="M170 172C250 196 350 196 430 172L429 150C350 174 250 174 171 150z" fill="${C.rojo}"/><path d="M171 152C250 176 350 176 429 152L428 134C350 158 250 158 172 134z" fill="${C.sol}"/><path d="M172 136C250 160 350 160 428 136L426 118C350 142 250 142 174 118z" fill="${C.turquesa}"/>
  <path d="M174 120C250 143 350 143 426 120L425 112C350 134 250 134 175 112z" fill="#fff"/>
  <path d="M172 184C158 96 206 34 300 34S442 96 428 184z" fill="none" ${trazo}/>
  <path d="M82 192C84 160 132 160 172 168C250 188 350 188 428 168C468 160 516 160 518 192C520 226 420 240 300 240S80 226 82 192z" fill="${C.pano}" ${trazo}/>
  <path d="M106 188C140 178 164 186 200 192C264 202 340 202 396 192" fill="none" stroke="${C.brillo}" stroke-width="11" stroke-linecap="round"/>
</g>`

function cabeza(p: Pose): string {
  return `<g transform="rotate(${p.cabeza ?? 0} 300 440)"><g class="ch-cabeza" style="transform-origin:300px 440px">
    <path d="M140 250C96 262 98 306 126 318C110 340 128 362 150 356V250zM460 250C504 262 502 306 474 318C490 340 472 362 450 356V250z" fill="${C.pelo}" ${trazo}/>
    <path d="M136 300C136 200 206 176 300 176S464 200 464 300C464 392 400 440 300 440S136 392 136 300z" fill="${C.mascara}" ${trazo}/>
    <path d="M146 262C160 214 220 236 300 236S440 214 454 262C440 214 380 200 300 200S160 214 146 262z" fill="${C.mascara2}"/>
    <path d="M150 232C166 262 196 246 206 262C222 240 250 262 262 246C276 262 292 250 300 262C308 250 324 262 338 246C350 262 378 240 394 262C404 246 434 262 450 232V200H150z" fill="${C.pelo}" ${fino}/>
    ${gesto(p)}<g transform="translate(0 -18)">${sombrero}</g>
  </g></g>`
}

const panuelo = `<path d="M222 456C250 492 350 492 378 456L388 480C352 512 248 512 212 480z" fill="${C.fucsia}" ${trazo}/><path d="M300 494C280 520 262 540 246 546C250 520 262 502 280 490zM300 494C320 520 338 540 354 546C350 520 338 502 320 490z" fill="${C.fucsia}" ${trazo}/><circle cx="300" cy="496" r="16" fill="${C.sol}" ${fino}/>`

// ───────────────────────── Poses

const cadera = (lado: 'd' | 'i'): Brazo => lado === 'd'
  ? { codo: [110, 552], mano: [196, 566], tipo: 'puno', giro: 78 } : { codo: [490, 552], mano: [404, 566], tipo: 'puno', giro: -78, espejo: true }

export const POSES: Record<PoseChuto, Pose> = {
  saluda: { d: { codo: [70, 520], mano: [70, 400], tipo: 'abierta', giro: -14, espejo: true }, i: cadera('i'), boca: 'risa', cabeza: 4 },
  baile: {
    d: { codo: [92, 520], mano: [64, 396], tipo: 'puno', giro: -22, utileria: chicote, espejo: true }, i: { codo: [470, 560], mano: [540, 470], tipo: 'abierta', giro: 42 },
    boca: 'risa', ojos: 'felices', cabeza: -6, cuerpo: 3, piernas: 'baila',
  },
  remate: {
    d: { codo: [84, 520], mano: [78, 386], tipo: 'puno', giro: -10, utileria: martillo(0.92) }, i: { codo: [484, 566], mano: [540, 478], tipo: 'senala', giro: 52 },
    boca: 'risa', ceja: [12, -12, -4], cabeza: 3,
  },
  pobre: {
    d: { codo: [110, 560], mano: [104, 470], tipo: 'puno', giro: 178, utileria: `<g transform="rotate(180) translate(0 20)">${chuspaVacia}</g>` }, i: { codo: [470, 592], mano: [528, 528], tipo: 'palma', giro: 8 },
    boca: 'pena', ojos: 'pena', ceja: [-20, 20, -6], cabeza: -5,
    encima: `<g class="ch-gota"><path d="M104 612c-14 20 -20 28 -20 40a20 20 0 0 0 40 0c0 -12 -6 -20 -20 -40z" fill="none"/></g>${moneda(104, 640, 24, 12)}`,
  },
  fortuna: {
    d: { codo: [120, 590], mano: [222, 578], tipo: 'puno', giro: 74, delante: true }, i: { codo: [480, 590], mano: [378, 578], tipo: 'puno', giro: -74, delante: true, espejo: true },
    boca: 'risa', ojos: 'felices', cabeza: 3,
    encima: `${billete(214, 520, -24, '#1f8a52', '#c9f0cf', 0.86)}${billete(386, 520, 22, '#8a3fa8', '#ecd6f7', 0.86)}${billete(300, 512, 0, '#c9522a', '#ffe0c7', 0.9)}${moneda(250, 566, 36, -8)}${moneda(350, 566, 36, 10)}${moneda(300, 580, 40)}${chispas([[84, 400, 26], [524, 420, 32], [520, 340, 16]])}`,
  },
  pututu: {
    d: { codo: [116, 560], mano: [196, 482], tipo: 'puno', giro: 38, delante: true }, i: cadera('i'),
    boca: 'sopla', ojos: 'cerrados', ceja: [-6, 6, -10], cabeza: 5,
    encima: `<g transform="translate(192 410) rotate(8) scale(-.98 .98)">${pututu}</g><g class="ch-ondas" fill="none" stroke="${INK}" stroke-width="10" stroke-linecap="round"><path d="M40 372Q12 410 34 452"/><path d="M8 350Q-34 410 -2 474"/></g>`,
  },
  piensa: {
    d: { codo: [116, 580], mano: [218, 492], tipo: 'senala', giro: 24, delante: true }, i: { codo: [470, 596], mano: [330, 566], tipo: 'puno', giro: -86, delante: true, espejo: true },
    boca: 'duda', ojos: 'picaros', mira: [7, -4], ceja: [0, -14, -8], cabeza: -5,
  },
  alto: {
    d: { codo: [62, 520], mano: [72, 392], tipo: 'abierta', giro: -10, espejo: true }, i: { codo: [538, 520], mano: [528, 392], tipo: 'abierta', giro: 10 },
    boca: 'o', ojos: 'susto', ceja: [-14, 14, -14], encima: `<path class="ch-sudor" d="M520 262c-13 19 -19 27 -19 38a19 19 0 0 0 38 0c0 -11 -6 -19 -19 -38z" fill="#7fd0ff" ${fino}/>`,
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
    encima: `<g>${[62, 168, 432, 538].map(x => `<path d="M${x} 232V748" stroke="${INK}" stroke-width="35" stroke-linecap="round"/><path d="M${x} 236V744" stroke="#8d96ad" stroke-width="18" stroke-linecap="round"/><path d="M${x - 4} 246V736" stroke="#d3dae8" stroke-width="5" stroke-linecap="round"/>`).join('')}<rect x="30" y="216" width="540" height="34" rx="12" fill="#8d96ad" ${trazo}/><rect x="30" y="712" width="540" height="34" rx="12" fill="#8d96ad" ${trazo}/></g>`,
  },
  viaja: {
    d: { codo: [112, 540], mano: [150, 470], tipo: 'pulgar', giro: -18 }, i: { codo: [500, 520], mano: [540, 420], tipo: 'abierta', giro: 24 },
    boca: 'risa', cabeza: 4, piernas: 'corre',
    detras: `<path d="M146 470C96 480 70 540 96 600C130 640 200 636 220 610V470z" fill="${C.fucsia}" ${trazo}/><path d="M86 540C120 556 170 556 220 546M96 584C130 598 180 598 220 588" fill="none" stroke="${C.sol}" stroke-width="12"/><path d="M88 562C122 578 172 578 220 568" fill="none" stroke="${C.turquesa}" stroke-width="10"/><path d="M146 470C96 480 70 540 96 600C130 640 200 636 220 610V470z" fill="none" ${trazo}/>`,
  },
  gana: {
    d: { codo: [70, 510], mano: [84, 384], tipo: 'puno', giro: -4, utileria: copa }, i: { codo: [530, 510], mano: [516, 384], tipo: 'puno', giro: 8, espejo: true },
    boca: 'risa', ojos: 'felices', cabeza: -4, piernas: 'baila', encima: chispas([[172, 300 - 250, 24], [470, 60, 30], [560, 270, 20], [36, 180, 18]]),
  },
}

/** Dibujo completo. `marco` agrega el filete blanco de troquel para separarlo del fondo. */
export function chutoSvg(pose: PoseChuto, op: { marco?: boolean; animado?: boolean; sombra?: boolean } = {}): string {
  const p = POSES[pose]
  const cuerpo = `${p.detras ?? ''}
    ${p.d.delante ? '' : brazo('d', p.d)}${p.i.delante ? '' : brazo('i', p.i)}
    ${piernas(p.piernas)}${tronco}${panuelo}${cabeza(p)}
    ${p.d.delante || p.i.delante ? '' : (p.encima ?? '')}
    ${p.d.delante || p.i.delante ? (p.encima ?? '') : ''}
    ${p.d.delante ? brazo('d', p.d) : ''}${p.i.delante ? brazo('i', p.i) : ''}`
  const filtro = op.marco ? `<filter id="tr-${pose}" x="-20%" y="-20%" width="140%" height="140%"><feMorphology in="SourceAlpha" operator="dilate" radius="11" result="g"/><feGaussianBlur in="g" stdDeviation="2.2" result="b"/><feComponentTransfer in="b" result="d"><feFuncA type="linear" slope="6" intercept="-2.2"/></feComponentTransfer><feFlood flood-color="#fff"/><feComposite in2="d" operator="in" result="w"/><feMerge><feMergeNode in="w"/><feMergeNode in="SourceGraphic"/></feMerge></filter>` : ''
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-40 -90 680 850" class="chuto ${op.animado ? `vivo ch-${pose}` : ''}" aria-hidden="true">${filtro}
    ${op.sombra ? '<ellipse class="ch-sombra" cx="300" cy="738" rx="170" ry="16" fill="#0b1524" opacity=".28"/>' : ''}
    <g ${op.marco ? `filter="url(#tr-${pose})"` : ''}><g transform="rotate(${p.cuerpo ?? 0} 300 720)"><g class="ch-todo" style="transform-origin:300px 735px">${cuerpo}</g></g></g></svg>`
}
