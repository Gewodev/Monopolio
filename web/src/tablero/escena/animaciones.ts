import { cima, economia, faltanPorJugar, faseDelTurno, propiedad, propiedadesDe, tarjetas, tieneGrupo, titulo, tratoDeOtros, type Estado, type Evento, type NombreMazo, type Trato } from '@soles/motor'
import { Color, Euler, Matrix4, Quaternion, Vector3, type Group, type InstancedMesh, type MeshBasicMaterial, type SpriteMaterial } from 'three'
import { colorDe, soles } from '../../comun/catalogo.ts'
import type { AlSacar, Asiento } from '../../comun/contrato.ts'
import {
  cercano, escalaRemate, exponer, poseCompra, poseRemate, postores, puestoRemate, TARIMA, tomaCasilla, tomaCompra, tomaGeneral, tomar, tomaRemate,
} from './camara.ts'
import { crearCarta, crearDiptico, DIPTICO, lectura, MAZO, type Diptico, mover, sostener, tendida, voltear, volteada, type Pose } from './cartas.ts'
import { destinoDe, detalleAlquiler, type Destino, relatar, relatarLlegada, ultimaLlegada } from './anuncios.ts'
import { LUZ_SIGNO } from './faro.ts'
import { ESCALA_DADO, MEDIO_DADO, MEDIO_MAPA, orientacionDado, pisoEn, tirarDados, type Estorbo } from './dados.ts'
import { APAGADA, ponerEstado } from './estado.ts'
import { avisarUltimaJugada, avisarUltimaRonda, escenaFinal } from './final.ts'
import type { Ficha } from './fichas.ts'
import { COLOR_ORO, COLOR_PLATA, enCasilla, etiquetaSprite, mira, ubicar, Y_MAPA, Y_SUPERFICIE, type Mundo } from './mundo.ts'
import { pagosJuntos, type Pago } from './pagos.ts'
import { ROJO, SOL, texturaEtiqueta, TINTA, VERDE } from './recursos.ts'
import { ease, enCalma, lerp } from './tiempo.ts'

/** Hasta este monto el alquiler se cobra sin mostrar la carta. */
const ALQUILER_CORTO = 50
const clamp01 = (k: number) => Math.min(1, Math.max(0, k))
const colorDeJugador = (asientos: Asiento[], id: string): Color => new Color(colorDe(asientos.find(a => a.id === id)?.color ?? 'carmin').hex)
const ficha = (m: Mundo, id: string): Ficha | undefined => m.fichas.mapa.get(id)

function puntoCuenta(m: Mundo, cuenta: string): Vector3 {
  if (cuenta === 'banco') return m.banco.clone()
  if (cuenta === 'pozo') return m.pozo.clone()
  const f = ficha(m, cuenta)
  return f ? f.pivote.position.clone().add(new Vector3(0, 0.75, 0)) : m.banco.clone()
}

/** Etiqueta que aparece de golpe, sube y se va. */
function flotar(m: Mundo, texto: string, p: Vector3, fondo: string, letra: string, ms = 1400, tamano = 1): Promise<void> {
  const tx = texturaEtiqueta(texto, fondo, letra, m.tex)
  const s = etiquetaSprite(tx, 1.75 * tamano, 0.6 * tamano)
  s.position.copy(p)
  m.raiz.add(s)
  const w = s.scale.x, h = s.scale.y
  return m.tiempo.anima(ms, k => {
    const e = 1 + 2.2 * (clamp01(k / 0.16) - 1) ** 3 + 1.2 * (clamp01(k / 0.16) - 1) ** 2
    s.scale.set(w * Math.max(0.01, e), h * Math.max(0.01, e), 1)
    s.position.y = p.y + 0.55 * ease.entrada(k)
    ;(s.material as SpriteMaterial).opacity = 1 - clamp01((k - 0.78) / 0.22)
  }).then(() => {
    m.raiz.remove(s)
    s.material.dispose()
    m.tex.liberar(tx)
  })
}

/** Polvo al aterrizar. */
function polvo(m: Mundo, p: Vector3, n: number, color?: Color, fuerza = 1): void {
  for (let i = 0; i < n; i++) {
    const v = new Vector3((Math.random() - 0.5) * 1.6 * fuerza, (0.4 + Math.random() * 0.8) * fuerza, (Math.random() - 0.5) * 1.6 * fuerza)
    m.polvo.emitir(p.clone(), v, 0.5 + Math.random() * 0.3, 0.7 + 0.5 * fuerza, color)
  }
}

/** Sacudida corta del encuadre: golpes de martillo y choques de fichas. */
async function sacudir(m: Mundo, fuerza: number, ms = 260): Promise<void> {
  if (enCalma()) return
  const { dx, dy } = m.toma
  await m.tiempo.anima(ms, k => {
    m.toma.dx = dx + Math.sin(k * 40) * 0.012 * fuerza * (1 - k)
    m.toma.dy = dy + Math.cos(k * 34) * 0.014 * fuerza * (1 - k)
  })
}

// ───────────── Dados

/** Lo que un dado encuentra parado en el tablero: fichas, mazos y construcciones. */
function estorbos(m: Mundo): Estorbo[] {
  const e: Estorbo[] = Object.values(m.mazos).map(g => ({ x: g.position.x, z: g.position.z, ax: 0.67, az: 0.42, alto: 0.29 }))
  for (const [id, f] of m.fichas.mapa) if (f.pivote.visible) {
    const s = f.cuerpo.scale.y, p = f.pivote.position
    e.push({ id, x: p.x, z: p.z, radio: 0.36 * s, alto: p.y + s })
  }
  for (const c of m.construcciones) {
    const hotel = c.kind === 'hotel', p = enCasilla(c.casilla, 1.155, hotel ? 0 : (c.idx - 1.5) * 0.228)
    const [a, b] = hotel ? [0.29, 0.22] : [0.11, 0.11], deLado = Math.floor(c.casilla / 9) % 2 === 1
    e.push({ x: p.x, z: p.z, ax: deLado ? b : a, az: deLado ? a : b, alto: p.y + (hotel ? 0.52 : 0.21) })
  }
  return e
}

/** Un dado le dio a la ficha: se ladea hacia donde la empujó, se tambalea y vuelve a su sitio. */
async function tambalear(m: Mundo, f: Ficha, fuerza: number, x: number, z: number): Promise<void> {
  const g = f.pivote.rotation.y, c = Math.cos(g), s = Math.sin(g)
  const lx = x * c - z * s, lz = x * s + z * c, tope = 0.16 + 0.42 * fuerza
  m.sonido.reproducir('choque', 0.35 + 0.65 * fuerza)
  polvo(m, f.pivote.position, 3 + Math.round(fuerza * 6))
  await m.tiempo.anima(620 + 260 * fuerza, k => {
    const a = k < 1 ? tope * Math.exp(-4.2 * k) * Math.sin(k * Math.PI * 5) * 1.35 : 0
    f.cuerpo.rotation.set(lz * a, 0, -lx * a)
    f.cuerpo.position.set(lx * 0.1 * fuerza * ease.arco(k), 0.22 * fuerza * ease.arco(clamp01(k * 2.4)), lz * 0.1 * fuerza * ease.arco(k))
  })
}

/** Los dados que quedaron fuera del mapa vuelven a él de un salto, para no estorbar a quien avanza. */
function recogerDados(m: Mundo): void {
  m.dados.forEach((d, i) => {
    if (!d.visible || Math.max(Math.abs(d.position.x), Math.abs(d.position.z)) < MEDIO_MAPA - MEDIO_DADO) return
    const p = d.position.clone(), otro = m.dados[1 - i]!.position
    const hasta = new Vector3(Math.max(-2.6, Math.min(2.6, p.x * 0.5)), pisoEn(0, 0) + MEDIO_DADO, Math.max(-1.6, Math.min(2.6, p.z * 0.5)))
    if (hasta.distanceTo(otro) < 0.95) hasta.x += hasta.x > 0 ? -0.95 : 0.95
    void m.tiempo.anima(460, k => { d.position.lerpVectors(p, hasta, ease.suave(k)); d.position.y += 0.9 * ease.arco(k) }).then(() => m.sonido.reproducir('dado', 0.3))
  })
}

/** Lanza los dos dados desde el borde de la mesa con física real; `prisa` acorta la espera. */
async function lanzar(m: Mundo, dados: [number, number], quien: string, prisa = 1, sigue?: (a: Vector3, b: Vector3, k: number) => void): Promise<Vector3> {
  const t = tirarDados(dados, m.lanzamiento(quien), estorbos(m))
  m.dados.forEach(d => (d.visible = true))
  let golpe = 0, toque = 0
  m.sonido.reproducir('aire')
  const n = t.pistas[0].length
  await m.tiempo.anima((t.segundos * 1000) / prisa, k => {
    const x = k * (n - 1), i = Math.floor(x), r = x - i
    m.dados.forEach((d, j) => {
      const a = t.pistas[j]![i]!, b = t.pistas[j]![Math.min(n - 1, i + 1)]!
      d.position.lerpVectors(a.p, b.p, r)
      d.quaternion.slerpQuaternions(a.q, b.q, r)
    })
    sigue?.(m.dados[0].position, m.dados[1].position, k)
    const s = k * t.segundos
    let fuerza = 0
    while (golpe < t.golpes.length && t.golpes[golpe]!.t <= s) fuerza = Math.max(fuerza, t.golpes[golpe++]!.fuerza)
    if (fuerza > 0.12) m.sonido.reproducir('dado', fuerza)
    while (toque < t.toques.length && t.toques[toque]!.t <= s) {
      const q = t.toques[toque++]!, f = ficha(m, q.id)
      if (f) void tambalear(m, f, q.fuerza, q.x, q.z)
    }
  })
  // Quedan perfectamente asentados
  m.dados.forEach((d, j) => {
    const e = new Euler().setFromQuaternion(d.quaternion.clone().multiply(orientacionDado(dados[j]!, 0).invert()), 'YXZ')
    d.quaternion.copy(orientacionDado(dados[j]!, e.y))
    d.position.y = pisoEn(d.position.x, d.position.z) + MEDIO_DADO
  })
  return m.dados[0].position.clone().add(m.dados[1].position).multiplyScalar(0.5)
}

// ───────────── Fichas

const angulo = (desde: number, hasta: number): number => Math.atan2(Math.sin(hasta - desde), Math.cos(hasta - desde))

/** Lleva una ficha a un punto cualquiera con salto, estirón en el aire y aplastamiento al caer. */
async function brincar(m: Mundo, f: Ficha, hasta: Vector3, giro: number, escala: number, dur: number, altura: number, vueltas = 0): Promise<void> {
  const ini = f.pivote.position.clone()
  const g0 = f.pivote.rotation.y
  const dg = angulo(g0, giro) + vueltas * Math.PI * 2
  const e0 = f.cuerpo.scale.x
  await m.tiempo.anima(dur, k => {
    const e = ease.suave(k)
    f.pivote.position.lerpVectors(ini, hasta, e)
    f.pivote.position.y += altura * ease.arco(k)
    f.pivote.rotation.y = g0 + dg * ease.entrada(k)
    const s = lerp(e0, escala, e)
    const cae = k > 0.82 ? Math.sin(((k - 0.82) / 0.18) * Math.PI) : 0
    const sube = k < 0.5 ? Math.sin(k * 2 * Math.PI) * 0.08 : 0
    const alto = 1 + sube - 0.2 * cae
    f.cuerpo.scale.set(s / Math.sqrt(alto), s * alto, s / Math.sqrt(alto))
  })
  f.pivote.rotation.y = giro
  f.cuerpo.scale.setScalar(escala)
}

/** Ficha que salta a otra casilla; las que ya estaban se corren para hacerle sitio. */
async function saltarA(m: Mundo, id: string, destino: number, dur: number, altura = 0.5, vueltas = 0): Promise<void> {
  const f = ficha(m, id)
  if (!f) return
  const origen = f.casilla
  f.casilla = destino
  const ocupan = [...m.fichas.mapa].filter(([k, v]) => k !== id && v.visible && v.casilla === destino).map(([k]) => k)
  const obj = m.fichas.repartir(destino, [...ocupan, id]).get(id)!
  await Promise.all([brincar(m, f, obj.p, obj.giro, obj.escala, dur, altura, vueltas), reacomodar(m, origen, id), reacomodar(m, destino, id, [...ocupan, id])])
  m.sonido.reproducir('paso')
  polvo(m, obj.p, 5)
}

/** Reacomoda las fichas de una casilla hacia sus puestos, con transición suave. */
function reacomodar(m: Mundo, casilla: number, excepto: string, orden?: string[]): Promise<void> {
  const ids = orden ?? [...m.fichas.mapa].filter(([, v]) => v.visible && v.casilla === casilla).map(([k]) => k)
  const rep = m.fichas.repartir(casilla, ids)
  return Promise.all(ids.filter(id => id !== excepto).map(id => {
    const f = ficha(m, id), obj = rep.get(id)
    if (!f || !obj || f.pivote.position.distanceToSquared(obj.p) < 1e-5) return undefined
    const ini = f.pivote.position.clone(), e0 = f.cuerpo.scale.x
    return m.tiempo.anima(260, k => {
      const e = ease.suave(k)
      f.pivote.position.lerpVectors(ini, obj.p, e)
      f.cuerpo.scale.setScalar(lerp(e0, obj.escala, e))
    })
  })).then(() => undefined)
}

/**
 * La cámara va detrás de la ficha, a tres cuartos, y mira hacia donde avanza. La ruta se enciende hasta el destino y se apaga a su paso;
 * el color dice si esa casilla le favorece.
 * `alPasarSalida` se llama en pleno viaje: el pago vuela sin detener la ficha.
 */
async function recorrer(m: Mundo, id: string, desde: number, hasta: number, pasos: number, destino: Destino, alPasarSalida?: () => Promise<void>): Promise<void> {
  const f = ficha(m, id)
  if (!f) return
  const n = Math.abs(pasos), sentido = pasos >= 0 ? 1 : -1
  m.anillo.visible = false
  let actual = desde
  // En la fila del fondo, vista de frente, se avanza hacia el otro lado
  const detras = (c: number, k: number) => cercano(mira(c) + 0.62 * sentido * k * (Math.floor(c / 9) === 2 ? -1 : 1), m.toma.phi)
  const punto = new Vector3()
  const adelante = (): Vector3 => {
    const u = ubicar(actual)
    return punto.copy(f.pivote.position).setY(0.4).add(new Vector3(-u.lx, 0, -u.lz).multiplyScalar(0.55 * sentido))
  }
  tomaCasilla(m, desde, { zoom: 0.36, theta: 1.04, phi: detras(desde, 1), rapidez: 250, sigue: adelante })
  const luz = LUZ_SIGNO[destino.signo], calma = enCalma()
  const ruta = Array.from({ length: n }, (_, k) => (desde + sentido * (k + 1) + 36) % 36)
  const huella = new Map<number, number>()
  m.faro.encender(hasta, luz)
  // La luz corre casilla por casilla hasta el destino
  await m.tiempo.anima(300, k => {
    ruta.forEach((c, i) => huella.set(c, 0.42 * clamp01(k * (n + 3) - i)))
    m.estela(huella, luz)
    const e = clamp01((k - 0.6) / 0.4)
    m.faro.poner(e, e * 0.7)
  })
  let viaja = true
  void (async () => { while (viaja) await m.tiempo.anima(560, k => { if (viaja) m.faro.poner(1, calma ? 0.7 : 0.7 + 0.2 * Math.sin(k * Math.PI * 2)) }) })()
  let pago: Promise<void> | undefined
  for (let k = 0; k < n; k++) {
    const sig = (actual + sentido + 36) % 36
    // Los viajes largos se apuran; los últimos tres pasos se saborean y la cámara se acerca
    const quedan = n - k
    const dur = quedan <= 3 ? 300 + (3 - quedan) * 35 : n > 12 ? 140 : n > 7 ? 175 : 235
    m.toma.phi = detras(sig, quedan <= 2 ? 0.35 : 1)
    if (quedan <= 3) { m.toma.zoom = 0.31; m.toma.theta = 0.98 }
    await saltarA(m, id, sig, dur, quedan <= 3 ? 0.5 : 0.38)
    // La pisada brilla un instante y la ruta se apaga detrás
    for (const [c, v] of huella) if (!ruta.includes(c, k + 1)) v < 0.03 ? huella.delete(c) : huella.set(c, v * 0.5)
    huella.set(sig, 0.75)
    m.estela(huella, luz)
    if (sig === 0 && sentido > 0) {
      m.sonido.reproducir('salida')
      polvo(m, enCasilla(0, 0, 0, Y_SUPERFICIE + 0.2), 18, COLOR_ORO, 1.7)
      pago = alPasarSalida?.()
    }
    actual = sig
  }
  if (f.casilla !== hasta) await saltarA(m, id, hasta, 700, 1.6, 1)
  // Llegada: la cámara se pone de frente, la casilla se hunde con el peso y vuelve
  tomaCasilla(m, hasta, { zoom: 0.3, theta: 0.9, rapidez: 230 })
  polvo(m, f.pivote.position, 14, luz, 1.3)
  viaja = false
  const y0 = f.pivote.position.y
  huella.clear()
  await m.volteo(hasta, 340, (k, placa) => {
    const y = -0.045 * Math.sin(Math.min(1, k * 2.2) * Math.PI) + 0.05 * Math.sin(clamp01((k - 0.4) / 0.6) * Math.PI)
    placa.position.y = y
    f.pivote.position.y = y0 + Math.max(y, -0.045)
    placa.material.color.setScalar(1).lerp(luz, 0.5 * (1 - k)).multiplyScalar(1 + 0.6 * (1 - k))
    m.faro.poner(1 - k, 0.9 * (1 - ease.suave(k)), calma ? 0 : 0.3 * ease.entrada(k))
  })
  m.faro.apagar()
  f.pivote.position.y = y0
  m.estela(huella)
  await pago
  m.toma.sigue = null
}

// ───────────── Dinero

const usados = new WeakMap<InstancedMesh, Set<number>>()
const mtx = new Matrix4(), qv = new Quaternion(), TENDIDO = new Quaternion(), DE_FRENTE = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), Math.PI / 2)

/** Reserva un billete o una moneda de su malla; `null` si ya están todos en uso. */
function tomarPieza(malla: InstancedMesh, color: Color | null): { poner: (p: Vector3, q: Quaternion, s: number) => void; soltar: () => void } | null {
  let set = usados.get(malla)
  if (!set) usados.set(malla, (set = new Set()))
  const cupo = malla.instanceMatrix.count
  if (malla.count !== cupo) {
    mtx.makeScale(0, 0, 0)
    for (let k = 0; k < cupo; k++) malla.setMatrixAt(k, mtx)
    malla.count = cupo
  }
  let i = 0
  while (i < cupo && set.has(i)) i++
  if (i >= cupo) return null
  set.add(i)
  if (color) {
    malla.setColorAt(i, color)
    if (malla.instanceColor) malla.instanceColor.needsUpdate = true
  }
  const escala = new Vector3()
  return {
    poner(p, q, s) {
      malla.setMatrixAt(i, mtx.compose(p, q, escala.setScalar(s)))
      malla.instanceMatrix.needsUpdate = true
    },
    soltar() {
      malla.setMatrixAt(i, mtx.makeScale(0, 0, 0))
      malla.instanceMatrix.needsUpdate = true
      set.delete(i)
      if (set.size === 0) malla.count = 0
    },
  }
}

/** Billetes y monedas que suman (o resumen) un monto. */
function desglose(monto: number, tope = 9): { billetes: number[]; monedas: number } {
  const billetes: number[] = []
  let resto = monto
  for (const v of [200, 100, 50, 20, 10]) while (resto >= v && billetes.length < tope) { billetes.push(v); resto -= v }
  return { billetes, monedas: resto > 0 ? Math.min(4, Math.max(1, Math.ceil(resto / 2))) : 0 }
}

/** Tamaño de los billetes y monedas puestos sobre la mesa: se leen desde lejos. */
const GRANDE = 3.8
/** Lo que se queda quieto a la vista, en milisegundos. */
const SE_VE = 340
const LARGO_BILLETE = 0.68, ALTO_BILLETE = 0.34

/**
 * El dinero se pone sobre la mesa: cae abierto en fila al centro del mapa, se deja ver y sale hacia quien cobra.
 * Los dados se apartan mientras tanto.
 */
async function ponerEnLaMesa(m: Mundo, pagos: Pick<Pago, 'de' | 'a' | 'monto'>[]): Promise<void> {
  const tope = Math.max(1, Math.floor(9 / pagos.length))
  const piezas = pagos.flatMap(p => {
    const d = desglose(p.monto, tope)
    const monedas = pagos.length > 1 && d.billetes.length ? 0 : d.monedas
    return [...d.billetes.map(v => ({ p, v })), ...Array.from({ length: monedas }, () => ({ p, v: 0 }))]
  })
  const billetes = piezas.filter(x => x.v > 0).length, monedas = piezas.length - billetes
  const ancho = m.parada() ? 5.2 : 6.4, largo = LARGO_BILLETE * GRANDE
  // Con más de tres van en dos filas, para que se lea el número de cada uno
  const porFila = billetes > 3 ? Math.ceil(billetes / 2) : billetes
  const paso = porFila > 1 ? Math.min(largo + 0.12, (ancho - largo - (monedas ? 1.1 : 0)) / (porFila - 1)) : 0
  const fila = billetes ? largo + paso * (porFila - 1) : 0
  const inicio = -(fila + (monedas ? 1.1 : 0)) / 2
  let nb = 0, nm = 0
  const sitios = piezas.map(({ v }) => {
    if (v > 0) { const i = nb++; const f = Math.floor(i / porFila); return new Vector3(inicio + largo / 2 + paso * (i % porFila) + f * 0.12, Y_MAPA + 0.07 + i * 0.03, 0.5 + (i % 2 ? 0.07 : -0.07) + (billetes > porFila ? f * 1.2 - 0.6 : 0)) }
    const i = nm++
    return new Vector3(inicio + fila + 0.5 + (i % 2) * 0.5 - (monedas > 1 ? 0.1 : 0), Y_MAPA + 0.09, 0.15 + Math.floor(i / 2) * 0.68)
  })
  const cae = Math.min(45, 200 / piezas.length), sale = Math.min(35, 150 / piezas.length)
  const listos = cae * (piezas.length - 1) + 380
  const dados = m.dados.filter(d => d.visible)
  const apartar = (k: number): void => dados.forEach(d => d.scale.setScalar(Math.max(0.001, ESCALA_DADO * k)))
  if (dados.length) void m.tiempo.anima(160, k => apartar(1 - k))
  m.sonido.reproducir(billetes ? 'billetes' : 'moneda')
  await Promise.all(piezas.map(async ({ p, v }, i) => {
    const t = tomarPieza(v > 0 ? m.billetes.get(v)! : m.monedas, v > 0 ? null : i % 2 ? COLOR_PLATA : COLOR_ORO)
    if (!t) return
    const desde = puntoCuenta(m, p.de), sitio = sitios[i]!, pos = new Vector3()
    const llega = new Quaternion().setFromEuler(new Euler(0.9, (Math.random() - 0.5) * 2, 0.7))
    const quieto = new Quaternion().setFromEuler(new Euler(0, (i % 2 ? -1 : 1) * 0.045, 0))
    await m.tiempo.espera(i * cae)
    await m.tiempo.anima(380, k => {
      const e = ease.suave(k)
      pos.lerpVectors(desde, sitio, e).y += 1.1 * ease.arco(k)
      t.poner(pos, qv.slerpQuaternions(llega, quieto, clamp01(k * 1.25)), lerp(0.8, GRANDE, e))
    })
    // Todos esperan a que caiga el último, y se dejan ver juntos
    await m.tiempo.espera(listos - i * cae - 380 + SE_VE + i * sale)
    await m.tiempo.anima(400, k => {
      const e = ease.suave(k)
      pos.lerpVectors(sitio, puntoCuenta(m, p.a), e).y += 0.7 * ease.arco(k)
      t.poner(pos, qv.setFromEuler(new Euler(0.35 * ease.arco(k), 0.3 * e, 0)), lerp(GRANDE, 0.7, e) * (k > 0.9 ? (1 - k) / 0.1 : 1))
    })
    t.soltar()
  }))
  if (dados.length) await m.tiempo.anima(140, apartar)
}

/** Cuánto tarda el dinero en salir de la mesa hacia quien cobra. */
const EN_MESA = 380 + SE_VE

/** Toma del dinero: de frente y algo desde arriba, con casi todo el tablero a la vista. */
function tomaDinero(m: Mundo): void {
  tomar(m, { punto: new Vector3(0, 0, 0.5), zoom: 0.92, theta: 0.6, phi: cercano(0, m.toma.phi), rapidez: 230 })
}

async function pagar(m: Mundo, de: string, a: string, monto: number, conCamara = true): Promise<void> {
  const fd = ficha(m, de), fa = ficha(m, a)
  if (!conCamara) {
    // La ficha sigue de viaje: los billetes la persiguen
    m.pagado(de, -monto)
    void m.tiempo.espera(620).then(() => m.pagado(a, monto))
    const desde = puntoCuenta(m, de)
    const vuelos = desglose(monto, 5).billetes.map(async (v, i) => {
      await m.tiempo.espera(i * 60)
      const t = tomarPieza(m.billetes.get(v)!, null)
      if (!t) return
      const p = new Vector3(), giro = (i % 2 ? -1 : 1) * 0.3
      await m.tiempo.anima(720, k => {
        p.lerpVectors(desde, puntoCuenta(m, a), ease.suave(k)).y += 1.1 * ease.arco(k)
        // Con la cara hacia quien mira, no de canto
        t.poner(p, qv.setFromEuler(new Euler(0.6, m.toma.phi + giro, giro * Math.sin(k * 6), 'YXZ')), 1.9 * Math.min(1, k * 6) * (k > 0.88 ? (1 - k) / 0.12 : 1))
      })
      t.soltar()
    })
    await Promise.all([...vuelos, ...(fa ? [flotar(m, `+ ${soles(monto)}`, puntoCuenta(m, a).setY(1.7), VERDE, '#ffffff', 1100)] : [])])
    return
  }
  tomaDinero(m)
  await m.tiempo.espera(120)
  m.pagado(de, -monto)
  if (fd) void flotar(m, `− ${soles(monto)}`, puntoCuenta(m, de).setY(1.45), ROJO, '#ffffff', 900, 1.3)
  await Promise.all([ponerEnLaMesa(m, [{ de, a, monto }]), m.tiempo.espera(EN_MESA + 340).then(async () => {
    m.pagado(a, monto)
    if (!fa) return
    m.sonido.reproducir('cobrar', monto >= 100 ? 1 : 0.6)
    void brincar(m, fa, fa.pivote.position.clone(), fa.pivote.rotation.y, fa.cuerpo.scale.x, 360, 0.3)
    await flotar(m, `+ ${soles(monto)}`, puntoCuenta(m, a).setY(1.45), VERDE, '#ffffff', 800, 1.3)
  })])
}

/** Varios pagos seguidos con una misma punta (el banco reparte, o todos le pagan a uno): se ponen en la mesa a la vez. */
async function repartir(m: Mundo, pagos: Pago[]): Promise<void> {
  const recibeUno = pagos.every(p => p.a === pagos[0]!.a)
  tomaDinero(m)
  await m.tiempo.espera(120)
  if (recibeUno) for (const p of pagos) if (ficha(m, p.de)) void flotar(m, `− ${soles(p.monto)}`, puntoCuenta(m, p.de).setY(1.45), ROJO, '#ffffff', 900)
  for (const p of pagos) m.pagado(p.de, -p.monto)
  await Promise.all([ponerEnLaMesa(m, pagos), m.tiempo.espera(EN_MESA + 340).then(async () => {
    m.sonido.reproducir('cobrar')
    for (const p of pagos) m.pagado(p.a, p.monto)
    if (recibeUno) return flotar(m, `+ ${soles(pagos.reduce((n, p) => n + p.monto, 0))}`, puntoCuenta(m, pagos[0]!.a).setY(1.6), VERDE, '#ffffff', 1000, 1.5)
    if (new Set(pagos.map(p => ficha(m, p.a)?.casilla)).size === 1) return flotar(m, `${soles(pagos[0]!.monto)} a cada uno`, puntoCuenta(m, pagos[0]!.a).add(new Vector3(-1.1, 0.7, 0)), VERDE, '#ffffff', 1100, 2)
    for (const p of pagos) { const f = ficha(m, p.a); if (f) void brincar(m, f, f.pivote.position.clone(), f.pivote.rotation.y, f.cuerpo.scale.x, 360, 0.3) }
    await Promise.all(pagos.map(p => flotar(m, `+ ${soles(p.monto)}`, puntoCuenta(m, p.a).setY(1.45), VERDE, '#ffffff', 1000, 1.2)))
  })])
}

/** Al comprar, los billetes se abren delante del título, del lado de quien paga, y caen hacia el banco. */
async function pagarCompra(m: Mundo, de: string, a: string, monto: number): Promise<void> {
  m.pagado(de, -monto)
  const { billetes } = desglose(monto, 7), n = billetes.length, lado = m.lado(de) || -1
  // Cada billete deja ver su número, y la fila va por encima de la línea de relato
  const alto = m.parada() ? 0.085 : 0.14, y = m.parada() ? -0.62 : -0.56
  const largo = (alto * 2 * LARGO_BILLETE) / ALTO_BILLETE / (m.parada() ? 0.75 : m.cuadrada() ? 1.33 : 1.78) / 2
  const paso = Math.min(largo * 1.25, (1.5 - largo * 2) / Math.max(1, n - 1))
  const frente = (x: number, y: number, i: number): Pose => {
    const p = m.presentar(alto, x, y, LARGO_BILLETE / ALTO_BILLETE, true)
    p.p.add(new Vector3(0, 0, 0.35 + i * 0.012).applyQuaternion(p.q))
    p.q.multiply(DE_FRENTE)
    p.s /= ALTO_BILLETE
    return p
  }
  await Promise.all(billetes.map(async (v, i) => {
    await m.tiempo.espera(i * 30)
    const t = tomarPieza(m.billetes.get(v)!, null)
    if (!t) return
    const x = (i - (n - 1) / 2) * paso
    await m.tiempo.anima(260, k => { const p = frente(lerp(lado * 1.4, x, ease.salida(k)), y, i); t.poner(p.p, p.q, p.s) })
    await m.tiempo.anima(480 - i * 15, () => { const p = frente(x, y, i); t.poner(p.p, p.q, p.s) })
    await m.tiempo.anima(360, k => {
      const p = frente(x, y, i), e = ease.suave(k)
      t.poner(p.p.lerp(puntoCuenta(m, a), e), p.q.slerp(TENDIDO, e), p.s * (1 - 0.9 * e))
    })
    t.soltar()
  }))
}

// ───────────── Construcciones

async function construccion(m: Mundo, casilla: number, nivel: number, antes: number): Promise<void> {
  // Contrapicado, casi al ras: la obra se ve crecer
  tomaCasilla(m, casilla, { zoom: nivel === 5 ? 0.165 : 0.19, theta: 1.16, phi: cercano(mira(casilla) + 0.3, m.toma.phi), punto: enCasilla(casilla, 0.8, 0, nivel === 5 ? 0.42 : 0.28), luz: 0.9 })
  m.escribirMarcas()
  await m.tiempo.espera(300)
  const quitar = async (pred: (c: Mundo['construcciones'][number]) => boolean, alto: number) => {
    const sel = m.construcciones.filter(c => c.casilla === casilla && pred(c))
    if (sel.length === 0) return
    m.sonido.reproducir('quitar')
    await Promise.all(sel.map((c, i) => m.tiempo.espera(i * 60).then(() => m.tiempo.anima(360, k => {
      c.esc = 1 - ease.salida(k)
      c.dy = ease.suave(k) * alto
      m.escribirConstrucciones()
    }))))
    m.construcciones = m.construcciones.filter(c => !sel.includes(c))
    m.escribirConstrucciones()
  }
  // Las cuatro casas suben y en su lugar cae el hotel; al venderlo ocurre al revés
  if (nivel === 5) await quitar(c => c.kind === 'casa', 0.9)
  if (antes === 5 && nivel < 5) await quitar(c => c.kind === 'hotel', 0.9)
  if (nivel < antes && nivel < 5) await quitar(c => c.kind === 'casa' && c.idx >= nivel, 0.5)
  const nuevos: Mundo['construcciones'] = []
  if (nivel === 5) nuevos.push({ casilla, kind: 'hotel', idx: 0, esc: 0, dy: 1.6 })
  else for (let idx = m.construcciones.filter(c => c.casilla === casilla && c.kind === 'casa').length; idx < nivel; idx++) nuevos.push({ casilla, kind: 'casa', idx, esc: 0, dy: 1.5 })
  m.construcciones.push(...nuevos)
  await Promise.all(nuevos.map((c, n) => m.tiempo.espera(n * 150).then(async () => {
    const dy0 = c.dy
    let toco = false
    await m.tiempo.anima(560, k => {
      c.esc = Math.min(1, k * 3)
      c.dy = dy0 * (1 - ease.rebote(k))
      if (!toco && k > 0.36) {
        toco = true
        m.sonido.reproducir(c.kind, 1, c.kind === 'casa' ? 1 + c.idx * 0.06 : 1)
        polvo(m, enCasilla(casilla, 1.15, c.kind === 'casa' ? (c.idx - 1.5) * 0.228 : 0, Y_SUPERFICIE + 0.05), c.kind === 'hotel' ? 16 : 7)
      }
      m.escribirConstrucciones()
    })
  })))
  m.escribirConstrucciones()
  await m.tiempo.espera(350)
}

// ───────────── Cartas

/** La carta sale de la pantalla hacia el lado de su dueño: en su celular aparece en el archivador. */
const alCelular = (m: Mundo, g: Group, desde: () => Pose, jugador: string, alto: number, razon: number): Promise<void> => {
  m.sonido.reproducir('carta')
  return mover(m, g, desde, () => m.presentar(alto, (m.lado(jugador) || 1) * 1.7, -0.15, razon, true), 560, 0.12)
}

/** La carta del mazo sale boca abajo, llega al frente y se voltea para que toda la mesa la lea. */
async function sacarTarjeta(m: Mundo, mazo: NombreMazo, id: string, jugador: string, alSacar?: AlSacar): Promise<void> {
  const datos = tarjetas.get(id)
  if (!datos) return
  const mesa = m.mazos[mazo].position
  tomar(m, { punto: mesa.clone().setY(0.2), zoom: 0.5, theta: 0.8, phi: cercano(0, m.toma.phi), rapidez: 260 })
  m.alFrente(true)
  const c = await crearCarta(m, id, `dorso-${mazo}`)
  const enMazo = (): Pose => ({ p: new Vector3(mesa.x, mesa.y + 0.2, mesa.z), q: tendida(false), s: 0.84 })
  const alFrente = (): Pose => (m.parada() ? m.presentar(0.6, 0, 0.12, MAZO) : m.presentar(0.66, 0, 0.06, MAZO))
  const deEspaldas = (): Pose => { const p = alFrente(); return { ...p, q: volteada(p.q) } }
  m.sonido.reproducir('carta')
  await mover(m, c.grupo, enMazo, () => ({ p: new Vector3(mesa.x, 1.5, mesa.z), q: tendida(false, 0.15), s: 1.1 }), 420)
  // El celular tarda lo mismo en traerla y voltearla (`saca-carta` en escenas.css): las dos se abren a la vez
  alSacar?.(jugador, mazo, id)
  tomar(m, { punto: new Vector3(0, 0.2, -0.6), zoom: 0.8, phi: cercano(0, m.toma.phi), rapidez: 340, luz: 0.5 })
  await mover(m, c.grupo, () => ({ p: new Vector3(mesa.x, 1.5, mesa.z), q: tendida(false, 0.15), s: 1.1 }), deEspaldas, 560, 0.3)
  m.sonido.reproducir('suerte')
  await m.tiempo.anima(260, () => { const p = deEspaldas(); c.grupo.position.copy(p.p); c.grupo.quaternion.copy(p.q); c.grupo.scale.setScalar(p.s) })
  m.sonido.reproducir('voltear')
  await voltear(m, c, alFrente, 560)
  await sostener(m, c.grupo, alFrente, lectura(datos.texto))
  // Las que se guardan vuelan a su dueño; las demás vuelven al mazo
  if (datos.efecto.tipo === 'salvoconducto') await alCelular(m, c.grupo, alFrente, jugador, 0.4, MAZO)
  else await mover(m, c.grupo, alFrente, enMazo, 520, 0.4)
  c.soltar()
  m.alFrente(false)
}

/** Los terrenos de quien empieza su turno laten uno tras otro: se ve de un vistazo cuáles son. */
async function latir(m: Mundo, id: string): Promise<void> {
  if (enCalma()) return
  const suyas = [...m.marcasEstado].filter(([, x]) => x.id === id).sort(([a], [b]) => a - b)
  if (!suyas.length) return
  const paso = Math.min(70, 420 / suyas.length), dur = 420 + paso * suyas.length
  await m.tiempo.anima(dur, k => {
    suyas.forEach(([, x], i) => { x.esc = 1 + 0.3 * ease.arco(clamp01((k * dur - i * paso) / 420)) })
    m.escribirMarcas()
  })
}

/** Al caer en una propiedad con dueño, se dice de quién es sin detener la jugada. */
function decirDueno(m: Mundo, jugador: string, casilla: number, despues: Estado, siguen: Evento[], asientos: Asiento[]): void {
  const t = despues.titulos[casilla]
  if (!t?.dueno || siguen.some(x => x.tipo === 'propiedad' && x.casilla === casilla)) return
  const a = asientos.find(x => x.id === t.dueno), c = colorDe(a?.color ?? '')
  const texto = t.dueno === jugador ? 'Es su terreno' : t.hipotecada ? `De ${a?.nombre ?? ''}, hipotecado` : `De ${a?.nombre ?? ''}`
  m.relatar(relatarLlegada(jugador, casilla, t.dueno, t.hipotecada))
  // El alquiler grande ya muestra el título y quién cobra
  if (siguen.some(x => x.tipo === 'dinero' && x.motivo === 'alquiler' && x.monto > ALQUILER_CORTO)) return
  void flotar(m, texto, enCasilla(casilla, 0.2, 0, 1.5), c.hex, c.tinta, 1300, 1.1)
}

async function marcarDueno(m: Mundo, casilla: number, id: string, color: Color, compra = false): Promise<void> {
  m.marcasEstado.set(casilla, { id, color, esc: 0 })
  m.sonido.reproducir(compra ? 'compra' : 'sello', compra ? 1 : 0.8)
  await m.tiempo.anima(420, k => {
    const s = m.marcasEstado.get(casilla)
    if (s) s.esc = k < 0.6 ? 1.35 * ease.entrada(k / 0.6) : lerp(1.35, 1, (k - 0.6) / 0.4)
    m.escribirMarcas()
  })
}

/** ¿Negocian dos que no tienen el turno? */
const tratoAjeno = (t: Trato, e: Estado): boolean => tratoDeOtros(e, t)

/** Sobre que viaja entre dos fichas (propuesta o respuesta de un trato). */
async function volarSobre(m: Mundo, de: string, para: string): Promise<void> {
  const a = puntoCuenta(m, de), b = puntoCuenta(m, para)
  tomaGeneral(m)
  m.sobre.visible = true
  await m.tiempo.anima(900, k => {
    m.sobre.position.lerpVectors(a, b, ease.suave(k))
    m.sobre.position.y += 1.2 * ease.arco(k)
    m.sobre.rotation.set(0.5, k * Math.PI * 2, 0)
    m.sobre.scale.setScalar(1.3 + 1.5 * ease.arco(k))
  })
  m.sobre.visible = false
}

// ───────────── Remate con pelea

/** Cuántas pujas van en este remate. */
let pujas = 0

/** Quien puja embiste a quien estaba en la tarima, lo saca volando y ocupa su lugar. */
async function embestir(m: Mundo, id: string, lider: string | null, orden: string[], monto: number, asientos: Asiento[]): Promise<void> {
  const f = ficha(m, id)
  if (!f) return
  const ESCALA_REMATE = escalaRemate(orden.length)
  const arriba = TARIMA.clone().setY(TARIMA.y + 0.16)
  const otro = lider && lider !== id ? ficha(m, lider) : undefined
  const ini = f.pivote.position.clone()
  // Toma impulso
  const atras = ini.clone().sub(arriba).setY(0).normalize()
  m.sonido.reproducir('aire', 0.8)
  await m.tiempo.anima(170, k => f.pivote.position.copy(ini).addScaledVector(atras, 0.32 * ease.entrada(k)))
  const golpe = brincar(m, f, arriba, 0, ESCALA_REMATE, 330, otro ? 0.35 : 0.8)
  if (otro && lider) {
    const lugar = puestoRemate(orden.indexOf(lider), orden.length)
    await m.tiempo.espera(190)
    m.sonido.reproducir('choque')
    polvo(m, arriba.clone().setY(0.6), 16, colorDeJugador(asientos, id), 2)
    void sacudir(m, 1.4)
    void brincar(m, otro, lugar, Math.atan2(TARIMA.x - lugar.x, TARIMA.z - lugar.z) * 0.35, ESCALA_REMATE, 620, 1.1, 1)
  } else polvo(m, arriba, 12, colorDeJugador(asientos, id), 1.4)
  await golpe
  // Cada puja suena un tono más arriba que la anterior
  m.sonido.reproducir('puja', 1, 2 ** (Math.min(12, pujas++) / 12))
  await flotar(m, soles(monto), arriba.clone().add(new Vector3(1.55, 0.35, 0.2)), `#${colorDeJugador(asientos, id).getHexString()}`, colorDe(asientos.find(a => a.id === id)?.color ?? '').tinta, 820, 1.25)
}

// ───────────── Alquiler

/** La postal se levanta de su casilla y se abre como un libro con el título del lugar. */
async function levantar(m: Mundo, d: Diptico, casilla: number, pose: () => Pose): Promise<void> {
  const suelo = (): Pose => ({ p: enCasilla(casilla, 0, 0, 0.2), q: tendida(true, mira(casilla)), s: 0.55 })
  d.abrir(0)
  m.sonido.reproducir('carta')
  await Promise.all([
    mover(m, d.grupo, suelo, pose, 620, 0.35),
    m.tiempo.espera(330).then(() => { m.sonido.reproducir('voltear', 0.7); return m.tiempo.anima(430, k => d.abrir(ease.entrada(k))) }),
  ])
}

const filaCobrada = (e: Estado, casilla: number): number => {
  const p = propiedad(casilla), t = titulo(e, casilla)
  if (p.tipo !== 'predio') return Math.max(0, propiedadesDe(e, t.dueno ?? '').filter(x => x.tipo === p.tipo).length - 1)
  return t.nivel > 0 ? t.nivel + 1 : t.dueno && tieneGrupo(e, t.dueno, p.grupo) ? 1 : 0
}

/** Alguien cayó en terreno ajeno: se ve de quién es, qué fila se cobra, y los billetes cruzan la mesa. Los montos chicos van en corto. */
async function cobrarAlquiler(m: Mundo, ev: Pago, casilla: number, e: Estado): Promise<void> {
  const anuncio = { tipo: 'cobro', de: ev.de, a: ev.a, casilla, monto: ev.monto, detalle: detalleAlquiler(e, casilla, ev.monto) } as const
  if (ev.monto <= ALQUILER_CORTO) return pagar(m, ev.de, ev.a, ev.monto)
  const grande = ev.monto >= 500
  tomaCompra(m, casilla)
  m.toma.luz = 0.45
  m.alFrente(true)
  const d = await crearDiptico(m, casilla)
  const pose = (): Pose => (m.parada() ? m.presentar(0.34, 0, 0.48, DIPTICO) : m.cuadrada() ? m.presentar(0.48, 0, 0.72, DIPTICO) : m.presentar(0.6, -0.9, 0.06, DIPTICO))
  await levantar(m, d, casilla, pose)
  m.anunciar(anuncio)
  m.sonido.reproducir(grande ? 'tension' : 'sello')
  void d.marcar(filaCobrada(e, casilla))
  await sostener(m, d.grupo, pose, grande ? 1300 : 800)
  // Los billetes salen mientras la carta se retira
  void mover(m, d.grupo, pose, () => m.presentar(0.5, -0.9, -2.4, DIPTICO, true), 300).then(() => { d.soltar(); m.alFrente(false) })
  // El cartel se va con la carta: el pago se ve en la mesa y en los marcadores
  m.anunciar(null)
  await pagar(m, ev.de, ev.a, ev.monto)
}

// ───────────── Eventos

/** Reproduce la lista de eventos del motor, en fila; al terminar, la escena queda igual que `despues`. */
export async function animarEventos(m: Mundo, eventos: Evento[], despues: Estado, asientos: Asiento[], alLlegar?: () => void, alSacar?: AlSacar): Promise<void> {
  // El celular se entera apenas termina de moverse la ficha; los billetes y las cartas siguen mientras tanto
  const llegada = ultimaLlegada(eventos)
  for (let i = 0; i < eventos.length; i++) {
    if (i === llegada + 1 && i > 0) alLlegar?.()
    const ev = eventos[i]!
    if (hechos.has(ev)) continue
    try {
      const frase = relatar(ev)
      // El resultado de los dados y del remate se dice cuando se ve, no antes
      if (ev.tipo === 'dados') m.relatar([{ jugador: ev.jugador }, ' lanza los dados'])
      else if (frase && ev.tipo !== 'subastaCierra') m.relatar(frase)
      // Al vencer el reloj del remate salen varios a la vez
      const salen = eventos.slice(i).findIndex(x => x.tipo !== 'seRetira')
      const fila = ev.tipo === 'seRetira' ? eventos.slice(i, salen < 0 ? undefined : i + salen) : []
      if (fila.length > 1) {
        i += fila.length - 1
        await Promise.all(fila.map((x, k) => m.tiempo.espera(k * 90).then(() => manejar(m, x, asientos, despues, []))))
        continue
      }
      const juntos = pagosJuntos(eventos, i)
      if (juntos.length > 1) {
        i += juntos.length - 1
        await repartir(m, juntos)
        continue
      }
      // En los planos de cine los marcadores se apartan
      const cine = ev.tipo === 'construccion' || ev.tipo === 'entraComisaria' || ev.tipo === 'sorteo' || ev.tipo === 'orden' || ev.tipo === 'fin' || (ev.tipo === 'propiedad' && ev.de === null)
      if (cine) m.alFrente(true)
      m.acercar(ev.tipo === 'dados' || ev.tipo === 'mover' || ev.tipo === 'turno' || ev.tipo === 'deuda')
      await manejar(m, ev, asientos, despues, eventos.slice(i + 1), alLlegar, alSacar)
      // Del podio se pasa a la tabla final: los marcadores ya no vuelven
      if (cine && ev.tipo !== 'fin' && eventos[i + 1]?.tipo !== ev.tipo) m.alFrente(false)
    } catch (err) {
      m.alFrente(false)
      console.error('[escena] evento', ev.tipo, err)
    }
  }
  if (llegada >= 0 && llegada === eventos.length - 1) alLlegar?.()
  // Al llegar a una propiedad libre, el título aparece de espaldas y se voltea
  const f = faseDelTurno(despues)
  if (f.tipo === 'decidirCompra' && m.expuesta?.casilla !== f.casilla) {
    tomaCompra(m, f.casilla)
    await exponer(m, f.casilla, poseCompra(m))
    const x = m.expuesta
    if (x) {
      await levantar(m, x.carta, f.casilla, x.pose)
    }
  }
  ponerEstado(m, despues, asientos)
}

/** Los dados que se acaban de ver: siguen en pantalla mientras avanza la ficha. */
let sumaVista: { dados: [number, number]; doble: boolean } | null = null
/** Eventos ya mostrados dentro de otro anterior. */
const hechos = new WeakSet<Evento>()

async function manejar(m: Mundo, ev: Evento, asientos: Asiento[], despues: Estado, siguen: Evento[], alLlegar?: () => void, alSacar?: AlSacar): Promise<void> {
  const nombre = (id: string) => asientos.find(a => a.id === id)?.nombre ?? ''
  switch (ev.tipo) {
    case 'sorteo': {
      tomar(m, { punto: new Vector3(0, 0.3, 0.3), zoom: 0.62, theta: 0.72, phi: cercano(0, m.toma.phi) })
      // Apertura: la lámpara se enciende, la cámara sube desde el ras de la mesa y las fichas caen una por una en la Salida
      const fs = asientos.map(a => ficha(m, a.id)).filter(f => !!f)
      if (fs.every(f => f.casilla === 0)) {
        const suelo = fs[0]?.pivote.position.y ?? Y_SUPERFICIE
        fs.forEach(f => { f.pivote.position.y = suelo + 9 })
        m.anillo.visible = false
        tomar(m, { punto: enCasilla(0, 0, 0, 0.5), zoom: 0.3, theta: 1.2, phi: cercano(0.7, m.toma.phi), rapidez: 30, luz: 0.12 })
        await m.tiempo.espera(200)
        tomar(m, { punto: enCasilla(0, -0.4, 0, 0.4), zoom: 0.44, theta: 0.98, phi: 0.35, rapidez: 700 })
        await Promise.all(fs.map((f, i) => m.tiempo.espera(260 + i * 170).then(async () => {
          let toco = false
          await m.tiempo.anima(560, k => {
            f.pivote.position.y = suelo + 4 * (1 - ease.rebote(k))
            if (!toco && k > 0.36) { toco = true; m.sonido.reproducir('caida', 0.8); polvo(m, f.pivote.position.clone().setY(suelo), 6) }
          })
        })))
        await m.tiempo.espera(300)
        tomar(m, { punto: new Vector3(0, 0.3, 0.3), zoom: 0.62, theta: 0.72, phi: cercano(0, m.toma.phi), rapidez: 420 })
        await m.tiempo.espera(350)
      }
      return
    }
    case 'empate': {
      m.anunciar({ tipo: 'empate', jugadores: ev.jugadores })
      m.sonido.reproducir('tension')
      await Promise.all([...ev.jugadores.map(id => { const f = ficha(m, id); return f && brincar(m, f, f.pivote.position.clone(), f.pivote.rotation.y, f.cuerpo.scale.x, 460, 0.5) }), m.tiempo.espera(1700)])
      m.anunciar(null)
      return
    }
    case 'orden': {
      // La cola queda decidida: cada ficha salta cuando se la nombra
      tomaCasilla(m, 0, { zoom: 0.46, theta: 0.98, phi: cercano(0.35, m.toma.phi), dy: -0.24, rapidez: 320 })
      m.anunciar({ tipo: 'orden', orden: ev.orden })
      m.sonido.reproducir('adjudicada')
      await Promise.all([...ev.orden.map(async (id, i) => {
        await m.tiempo.espera(350 + i * 160)
        const f = ficha(m, id)
        if (!f) return
        await brincar(m, f, f.pivote.position.clone(), f.pivote.rotation.y, f.cuerpo.scale.x, 440, i ? 0.45 : 0.9, i ? 0 : 1)
        polvo(m, f.pivote.position, i ? 4 : 14, colorDeJugador(asientos, id))
      }), m.tiempo.espera(2600)])
      m.anunciar(null)
      return
    }
    case 'turno': {
      recogerDados(m)
      const f = ficha(m, ev.jugador)
      if (!f) return
      const faltan = faltanPorJugar(despues)
      const ultima = faltan.length === 1 && faltan[0] === ev.jugador
      if (ultima) await avisarUltimaJugada(m, ev.jugador)
      m.anillo.visible = true
      ;(m.anillo.material as MeshBasicMaterial).color.copy(colorDeJugador(asientos, ev.jugador))
      m.anillo.position.set(f.pivote.position.x, Y_SUPERFICIE + 0.012, f.pivote.position.z)
      const tono = m.filete.color.clone(), suyo = colorDeJugador(asientos, ev.jugador)
      void m.tiempo.anima(700, k => { m.filete.color.lerpColors(tono, suyo, k) })
      if (ultima) return // su escena ya dijo de quién es el turno
      tomaCasilla(m, f.casilla, { zoom: 0.44, theta: 0.95, rapidez: 230 })
      m.relatar([])
      m.anunciar({ tipo: 'turno', jugador: ev.jugador })
      void latir(m, ev.jugador)
      await m.tiempo.espera(260)
      m.sonido.reproducir('pase')
      await brincar(m, f, f.pivote.position.clone(), f.pivote.rotation.y, f.cuerpo.scale.x, 460, 0.55, 1)
      await m.tiempo.espera(220)
      m.anunciar(null)
      return
    }
    case 'dados': {
      await exponer(m, null)
      m.anunciar(null)
      // La cámara baja al ras de la mesa y persigue los dados mientras ruedan
      const punto = new Vector3(0, 0.3, 1.6)
      const lado = m.lado(ev.jugador)
      m.dados.forEach(d => (d.visible = false))
      const cerca = m.parada() ? 0.62 : 0.5
      tomar(m, { punto, zoom: cerca, theta: 1.02, phi: cercano(lado * 0.42, m.toma.phi), rapidez: 210 })
      await m.tiempo.espera(260)
      const c = await lanzar(m, ev.dados, ev.jugador, 1, (a, b, k) => {
        // Dentro del mapa apenas se mueve; si un dado se escapa, la cámara va tras él y se abre un poco
        const fuga = clamp01((Math.max(...[a, b].map(p => Math.max(Math.abs(p.x), -p.z))) - 3.6) / 3) * clamp01(k * 4)
        punto.set((a.x + b.x) * lerp(0.36, 0.44, fuga), 0.3, Math.min(1.8, (a.z + b.z) * 0.42))
        m.toma.zoom = lerp(cerca, cerca + 0.16, fuga)
        m.toma.theta = lerp(1.02, 0.7, ease.suave(k))
        m.toma.punto = punto
      })
      // Quietos: se miran desde arriba, cerca, con la suma en grande
      const separados = m.dados[0].position.distanceTo(m.dados[1].position)
      tomar(m, { punto: c.clone().setY(0.35), zoom: Math.min(0.78, 0.25 + separados * (m.parada() ? 0.11 : 0.055)), theta: 0.34, phi: cercano(0, m.toma.phi), dy: -0.15, rapidez: 170 })
      m.relatar(relatar(ev)!)
      const mueve = siguen.find(x => x.tipo === 'mover' || x.tipo === 'turno' || x.tipo === 'entraComisaria')
      const destino = mueve?.tipo === 'mover' && mueve.jugador === ev.jugador ? destinoDe(ev.jugador, mueve.hasta, despues, siguen.slice(siguen.indexOf(mueve) + 1), nombre) : null
      m.anunciar({ tipo: 'suma', jugador: ev.jugador, dados: ev.dados, doble: ev.doble, destino, enCamino: false })
      sumaVista = destino ? { dados: ev.dados, doble: ev.doble } : null
      if (!ev.doble) m.sonido.reproducir('sello', 0.5)
      polvo(m, m.dados[0].position.clone(), 4)
      if (ev.doble) {
        await m.tiempo.espera(300)
        m.sonido.reproducir('doble')
        for (const d of m.dados) polvo(m, d.position.clone(), 10, COLOR_ORO, 1.4)
        const y0 = m.dados.map(d => d.position.y)
        await m.tiempo.anima(460, k => m.dados.forEach((d, i) => { d.position.y = y0[i]! + 0.42 * ease.arco(clamp01(k * 1.3 - i * 0.2)) }))
        await m.tiempo.espera(520)
      } else await m.tiempo.espera(700)
      if (!destino) m.anunciar(null)
      return
    }
    case 'mover': {
      recogerDados(m)
      // El pago por la vuelta se adelanta al momento en que la ficha cruza la Salida
      const vuelta = siguen.find(x => x.tipo === 'dinero' && x.motivo === 'vuelta' && x.a === ev.jugador)
      const cruza = ev.pasos > 0 && ev.hasta !== 0 && ev.hasta < ev.desde
      if (vuelta?.tipo === 'dinero' && cruza) hechos.add(vuelta)
      const destino = destinoDe(ev.jugador, ev.hasta, despues, siguen, nombre)
      m.anunciar({ tipo: 'suma', jugador: ev.jugador, dados: sumaVista?.dados ?? null, doble: sumaVista?.doble ?? false, destino, enCamino: true })
      sumaVista = null
      await recorrer(m, ev.jugador, ev.desde, ev.hasta, ev.pasos, destino, vuelta?.tipo === 'dinero' && cruza ? () => pagar(m, vuelta.de, vuelta.a, vuelta.monto, false) : undefined)
      m.anunciar(null)
      decirDueno(m, ev.jugador, ev.hasta, despues, siguen, asientos)
      return
    }
    case 'entraComisaria': {
      const f = ficha(m, ev.jugador)
      if (!f) return
      tomaCasilla(m, ev.desde, { zoom: 0.4 })
      m.sonido.reproducir('alto')
      await flotar(m, '¡Alto!', f.pivote.position.clone().setY(1.4), '#2f6be0', '#ffffff', 800)
      tomaCasilla(m, 9, { zoom: 0.36, theta: 1.02, rapidez: 380, luz: 0.6 })
      void m.tiempo.anima(2300, k => { m.sirena = k < 1 ? 0.75 * Math.sin(k * Math.PI) : 0 })
      await saltarA(m, ev.jugador, 9, 1000, 2.6, 2)
      m.rejas.visible = true
      const base = enCasilla(9, 0, 0)
      let sono = false
      await m.tiempo.anima(620, k => {
        m.rejas.position.set(base.x, base.y + 3 * (1 - ease.rebote(k)), base.z)
        if (!sono && k > 0.36) { sono = true; m.sonido.reproducir('reja'); void sacudir(m, 1) }
      })
      return
    }
    case 'saleComisaria': {
      tomaCasilla(m, 9, { zoom: 0.4 })
      await m.tiempo.espera(350)
      m.sonido.reproducir('libre')
      const base = enCasilla(9, 0, 0)
      await m.tiempo.anima(480, k => m.rejas.position.set(base.x, base.y + 3 * ease.suave(k), base.z))
      m.rejas.visible = false
      await saltarA(m, ev.jugador, 9, 480, 0.8, 1)
      return
    }
    case 'tarjeta': return sacarTarjeta(m, ev.mazo, ev.tarjeta, ev.jugador, alSacar)
    case 'dinero': {
      if (ev.monto <= 0) return
      if (ev.motivo === 'compra' && siguen[0]?.tipo === 'propiedad') {
        // Se paga y se recibe el título a la vez: los billetes salen mientras la carta vuela a su dueño
        void pagarCompra(m, ev.de, ev.a, ev.monto)
        return
      }
      // Lo del trato ya se vio cruzar: solo se mueven los saldos
      if (ev.motivo === 'trato') return void pagar(m, ev.de, ev.a, ev.monto, false)
      const donde = ficha(m, ev.de)?.casilla
      if (ev.motivo === 'alquiler' && donde !== undefined && despues.titulos[donde]?.dueno === ev.a) return cobrarAlquiler(m, ev, donde, despues)
      return pagar(m, ev.de, ev.a, ev.monto)
    }
    case 'propiedad': {
      if (ev.a === null) {
        m.marcasEstado.delete(ev.casilla)
        m.escribirMarcas()
        return
      }
      const color = colorDeJugador(asientos, ev.a)
      if (ev.de === null) {
        // Compra: la carta que estaba a la vista se la lleva su nuevo dueño
        const vista = m.expuesta?.casilla === ev.casilla ? m.expuesta : null
        const c = vista?.carta ?? await crearDiptico(m, ev.casilla)
        const desde = vista?.pose ?? poseCompra(m)
        m.expuesta = null
        tomaCompra(m, ev.casilla)
        if (!vista) await sostener(m, c.grupo, desde, 500)
        // Se cierra como un libro y sale hacia el celular de quien la compró
        await m.tiempo.anima(220, k => { const p = desde(); c.grupo.position.copy(p.p); c.grupo.quaternion.copy(p.q); c.grupo.scale.setScalar(p.s); c.abrir(1 - ease.suave(k)) })
        tomaCasilla(m, ev.casilla, { zoom: 0.32 })
        await alCelular(m, c.grupo, desde, ev.a, 0.34, DIPTICO)
        c.soltar()
        const col = colorDe(asientos.find(a => a.id === ev.a)?.color ?? '')
        await Promise.all([marcarDueno(m, ev.casilla, ev.a, color, true), flotar(m, `De ${nombre(ev.a)}`, enCasilla(ev.casilla, 0.2, 0, 1.35), col.hex, col.tinta, 800)])
        return
      }
      return marcarDueno(m, ev.casilla, ev.a, color)
    }
    case 'hipoteca': {
      tomaCasilla(m, ev.casilla, { zoom: 0.32 })
      await m.tiempo.espera(300)
      m.sonido.reproducir('sello')
      await m.volteo(ev.casilla, 720, (k, placa) => {
        placa.position.y = 0.7 * ease.arco(k)
        placa.rotation.x = Math.PI * 2 * ease.suave(k)
        placa.material.color.setScalar(lerp(ev.hipotecada ? 1 : APAGADA, ev.hipotecada ? APAGADA : 1, clamp01((k - 0.4) * 5)))
      })
      m.tinte(ev.casilla, ev.hipotecada ? APAGADA : 1)
      await flotar(m, ev.hipotecada ? 'Hipotecada' : 'Hipoteca pagada', enCasilla(ev.casilla, 0, 0, 0.9), ev.hipotecada ? TINTA : VERDE, '#ffffff', 900)
      return
    }
    case 'construccion': return construccion(m, ev.casilla, ev.nivel, ev.antes)
    case 'subastaAbre': {
      m.lider = null
      const casilla = ev.objeto.clase === 'propiedad' ? ev.objeto.casilla : null
      m.anillo.visible = false
      m.dados.forEach(d => (d.visible = false))
      tomaRemate(m)
      m.tarima.visible = true
      pujas = 0
      m.sonido.reproducir('subasta')
      if (casilla !== null) {
        const previa = m.expuesta?.casilla === casilla
        await exponer(m, casilla, poseRemate(m))
        const x = m.expuesta
        if (x && !previa) await mover(m, x.carta.grupo, () => ({ p: enCasilla(casilla, 0, 0, 0.3), q: tendida(true, mira(casilla)), s: 0.6 }), x.pose, 640, 0.8, 1)
      }
      const orden = despues.jugadores.filter(j => ev.enPie.includes(j.id)).map(j => j.id)
      await Promise.all(orden.map((id, i) => m.tiempo.espera(i * 90).then(() => {
        const f = ficha(m, id)
        const p = puestoRemate(i, orden.length)
        return f && brincar(m, f, p, Math.atan2(TARIMA.x - p.x, TARIMA.z - p.z) * 0.35, escalaRemate(orden.length), 620, 1.4, 1).then(() => m.sonido.reproducir('paso'))
      })))
      await flotar(m, `Desde ${soles(economia.subastaMinima)}`, TARIMA.clone().setY(1.2), SOL, TINTA, 900, 1.2)
      return
    }
    case 'puja': {
      tomaRemate(m)
      const f = cima(despues)
      const orden = f.tipo === 'subasta' ? postores(despues, f) : [ev.jugador]
      await embestir(m, ev.jugador, m.lider, orden, ev.monto, asientos)
      m.lider = ev.jugador
      return
    }
    case 'seRetira': {
      const f = ficha(m, ev.jugador)
      if (!f) return
      m.sonido.reproducir('aire')
      await Promise.all([saltarA(m, ev.jugador, f.casilla, 640, 1.5, -1), flotar(m, `${nombre(ev.jugador)} se retira`, f.pivote.position.clone().setY(1.3), TINTA, '#ffffff', 900)])
      return
    }
    case 'subastaCierra': {
      tomar(m, { punto: new Vector3(0, 0.7, 0.8), zoom: m.parada() ? 0.5 : 0.38, theta: 1.0, phi: cercano(0, m.toma.phi), dy: 0.12, rapidez: 240 })
      m.martillo.visible = true
      m.martillo.scale.setScalar(1.15)
      m.martillo.position.set(1.35, 0.2, 0.9)
      for (let n = 0; n < 3; n++) {
        await m.tiempo.anima(210, k => { m.martillo.rotation.z = lerp(n ? 1.15 : -0.3, -0.3, ease.entrada(k)); m.martillo.position.y = 0.35 + 0.5 * ease.entrada(k) })
        await m.tiempo.anima(120, k => { m.martillo.rotation.z = lerp(-0.3, 1.15, ease.salida(k)); m.martillo.position.y = lerp(0.85, 0.3, ease.salida(k)) })
        m.sonido.reproducir('martillo', 0.6 + n * 0.2)
        polvo(m, new Vector3(0.2, 0.35, 0.9), 6 + n * 4, COLOR_ORO, 1.3)
        await sacudir(m, 0.7 + n * 0.6, 170)
      }
      m.martillo.visible = false
      m.relatar(relatar(ev)!)
      if (ev.ganador) {
        const f = ficha(m, ev.ganador)
        const col = colorDe(asientos.find(a => a.id === ev.ganador)?.color ?? '')
        m.sonido.reproducir('adjudicada')
        if (f) await Promise.all([brincar(m, f, f.pivote.position.clone(), 0, f.cuerpo.scale.x, 700, 0.9, 2), flotar(m, `¡${nombre(ev.ganador)}, ${soles(ev.monto)}!`, TARIMA.clone().add(new Vector3(1.9, 0.9, 0.2)), col.hex, col.tinta, 1300, 1.35)])
      } else await flotar(m, 'Nadie la quiso', TARIMA.clone().setY(1.2), TINTA, '#ffffff', 1100, 1.2)
      // Cada quien vuelve a su casilla
      await Promise.all([...m.fichas.mapa].filter(([, f]) => f.visible && f.pivote.position.distanceTo(enCasilla(f.casilla, 0, 0)) > 1.2).map(([id, f], i) => m.tiempo.espera(i * 60).then(() => saltarA(m, id, f.casilla, 560, 1.3))))
      m.tarima.visible = false
      m.lider = null
      if (!siguen.some(x => x.tipo === 'propiedad')) await exponer(m, null)
      return
    }
    // A espaldas de quien juega, el turno sigue: ni cámara ni espera. Lo que cierren se cuenta después
    case 'tratoPropuesto': {
      if (tratoAjeno(ev.trato, despues)) return
      m.sonido.reproducir('propuesta')
      return volarSobre(m, ev.trato.de, ev.trato.para)
    }
    case 'tratoCerrado': {
      // Una contraoferta cierra la anterior y abre otra: no es un rechazo
      if (ev.como === 'anulado' || tratoAjeno(ev.trato, despues) || siguen.some(x => x.tipo === 'tratoPropuesto')) return
      if (ev.como !== 'aceptado') {
        await volarSobre(m, ev.trato.para, ev.trato.de)
        m.sonido.reproducir('sintrato')
        const f = ficha(m, ev.trato.de)
        if (f) await flotar(m, ev.como === 'rechazado' ? 'No hay trato' : 'Trato retirado', f.pivote.position.clone().setY(1.4), TINTA, '#ffffff', 900)
        return
      }
      tomaGeneral(m)
      m.anunciar({ tipo: 'trato', trato: ev.trato })
      await m.tiempo.espera(450)
      m.sonido.reproducir('aire')
      await m.tiempo.espera(900)
      m.sonido.reproducir('trato')
      await m.tiempo.espera(1300)
      m.anunciar(null)
      return
    }
    case 'deuda': {
      const f = ficha(m, ev.deudor)
      if (!f) return
      tomaCasilla(m, f.casilla, { zoom: 0.4 })
      m.sonido.reproducir('deuda')
      const x0 = f.pivote.position.x
      await Promise.all([flotar(m, `Debe ${soles(ev.partes.reduce((s, p) => s + p.monto, 0))}`, f.pivote.position.clone().setY(1.4), ROJO, '#ffffff', 1300),
        m.tiempo.anima(620, k => { f.pivote.position.x = x0 + Math.sin(k * Math.PI * 9) * 0.07 * (1 - k) })])
      f.pivote.position.x = x0
      return
    }
    case 'deudaPagada': {
      const f = ficha(m, ev.deudor)
      if (f) await saltarA(m, ev.deudor, f.casilla, 320, 0.4)
      return
    }
    case 'eliminado': {
      const f = ficha(m, ev.jugador)
      if (!f) return
      tomaCasilla(m, f.casilla, { zoom: 0.4, rapidez: 420 })
      m.sonido.reproducir('quiebra')
      await flotar(m, `${nombre(ev.jugador)} quebró`, f.pivote.position.clone().setY(1.45), TINTA, '#ffffff', 1200, 1.1)
      m.sonido.reproducir('caida')
      const esc = f.cuerpo.scale.x
      await m.tiempo.anima(900, k => {
        f.pivote.rotation.z = (Math.PI / 2) * ease.rebote(Math.min(1, k * 1.5))
        f.cuerpo.scale.setScalar(esc * (1 - ease.salida(clamp01((k - 0.6) / 0.4))))
      })
      f.pivote.visible = f.visible = false
      return
    }
    case 'ultimaRonda': return avisarUltimaRonda(m, faltanPorJugar(despues))
    case 'fin': return escenaFinal(m, ev, despues, asientos, alLlegar)
  }
}
