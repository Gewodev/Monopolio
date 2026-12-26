import {
  Color, DirectionalLight, Fog, HemisphereLight, type MeshBasicMaterial, NeutralToneMapping, PCFShadowMap, PerspectiveCamera, Plane, Raycaster,
  Scene, type Sprite, Vector2, Vector3, WebGLRenderer,
} from 'three'
import { casillas, cima, type Estado, type Evento } from '@soles/motor'
import { colorDe } from '../../comun/catalogo.ts'
import type { AlSacar, Animador, Asiento, Gesto } from '../../comun/contrato.ts'
import { animarEventos } from './animaciones.ts'
import { ultimaLlegada, type Anuncio, type Trozo } from './anuncios.ts'
import { crearEntorno } from './entorno.ts'
import { despejar, ponerEstado } from './estado.ts'
import { exponer, poseCompra, tomaCompra, tomaDeFase, tomaGeneral } from './camara.ts'
import { construirMundo, enCasilla, etiquetaSprite, ubicar, Y_MAPA, Y_SUPERFICIE, type Mundo } from './mundo.ts'
import { crearSonido, type OpcionesSonido, type Sonido } from './sonido.ts'
import { texturaEtiqueta } from './recursos.ts'
import { ease, Tiempo, lerp } from './tiempo.ts'

export type Calidad = 'auto' | 'alta' | 'media' | 'baja'

export interface OpcionesEscena {
  calidad?: Calidad
  velocidad?: number
  sonido?: OpcionesSonido
}

/** Cifras de la última parte renderizada; `msCuadro` es el promedio de los últimos 60 cuadros. */
export interface Medidas {
  drawCalls: number
  triangulos: number
  geometrias: number
  texturas: number
  msCuadro: number
  cuadrosPorSegundo: number
}

export interface Escena extends Animador {
  vista(v: 'mesa' | 'inclinada'): void
  calidad(c: Calidad): void
  velocidad(n: number): void
  /** Escucha si hay una carta grande al frente. */
  alMostrarCarta(fn: (si: boolean) => void): void
  /** Antes de empezar: el tablero gira despacio con las fichas de quienes ya entraron. `null` termina el paseo. */
  exhibir(asientos: Asiento[] | null): void
  /** Cuánto de la pantalla puede ocupar el tablero en la vista general (0 a 1), y cuánto se corre hacia arriba. */
  reservar(alto: number, ancho: number, subir?: number): void
  /** Avisa cada vez que el dinero sale de una cuenta o llega a otra, para que los marcadores cambien con los billetes. */
  alMoverDinero(fn: (id: string, cambio: number) => void): void
  /** Avisa cuando la cámara va de cerca y conviene despejar los marcadores de quienes no juegan. */
  alAcercarse(fn: (si: boolean) => void): void
  /** Escucha lo que la escena quiere decir en grande y la línea de relato. */
  alAnunciar(anuncio: (a: Anuncio | null) => void, relato: (t: Trozo[]) => void): void
  proyectar(casilla: number): { x: number; y: number; visible: boolean }
  resaltar(casillas: number[]): void
  sonido(op: OpcionesSonido): void
  medidas(): Medidas
  /** Avisa si el tablero no se pudo construir. */
  alFallar(fn: () => void): void
  destruir(): void
}

/** Inclinación desde la vertical: 'mesa' es casi cenital, para tabletas acostadas. */
const VISTAS = { mesa: 0.22, inclinada: 0.56 } as const
const FOV = 30
/** Esquinas del tablero, para el encuadre general. */
const ESQUINAS_MARCO: [number, number, number][] = [
  [6.46, 0.1, 6.46], [-6.46, 0.1, 6.46], [6.46, 0.1, -6.46], [-6.46, 0.1, -6.46],
]
const CALIDADES = {
  alta: { pixel: 2, sombra: 2048 },
  media: { pixel: 1.5, sombra: 1024 },
  baja: { pixel: 1, sombra: 512 },
  minima: { pixel: 0.75, sombra: 0 },
} as const
type Nivel = keyof typeof CALIDADES
const NIVELES: Nivel[] = ['alta', 'media', 'baja', 'minima']
/** Un equipo modesto arranca con menos detalle: así no se traba en los primeros segundos, mientras se mide. */
const modesto = (): boolean => ((navigator as { deviceMemory?: number }).deviceMemory ?? 8) <= 4 || (navigator.hardwareConcurrency || 8) <= 4
/** Fuerza de la lámpara, del relleno y de los reflejos con la mesa a plena luz. */
const LUZ = { sol: 2.85, relleno: 0.62, entorno: 0.7 }
const LAMPARA = new Color('#ffe9cb'), AZUL = new Color('#3f6bff'), ROJA = new Color('#ff3b3b')

/** Crea la escena 3D del tablero dentro de `contenedor`. Las órdenes que llegan antes de estar lista se guardan. */
export function crearEscena(contenedor: HTMLElement, op: OpcionesEscena = {}): Escena {
  const renderer = new WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
  renderer.toneMapping = NeutralToneMapping
  renderer.toneMappingExposure = 0.95
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = PCFShadowMap
  // Las sombras solo se rehacen cuando algo se mueve sobre la mesa; mover la cámara no las cambia
  renderer.shadowMap.autoUpdate = false
  renderer.domElement.style.display = 'block'
  renderer.domElement.style.width = '100%'
  renderer.domElement.style.height = '100%'
  contenedor.appendChild(renderer.domElement)

  const scene = new Scene()
  scene.background = new Color('#0d0a12')
  // Lejísimos salvo en el podio: así el resto de la mesa se pierde en la oscuridad sin compilar nada en ese momento
  const niebla = scene.fog = new Fog('#0d0a12', 400, 500)
  scene.environment = crearEntorno(renderer)
  scene.environmentIntensity = LUZ.entorno

  // Mesa de noche: una lámpara cálida arriba a la izquierda y un relleno frío
  const relleno = new HemisphereLight('#dfe6ff', '#8d7461', LUZ.relleno)
  const sol = new DirectionalLight('#ffe9cb', LUZ.sol)
  sol.position.set(-6.5, 11, 3.5)
  sol.target.position.set(0, 0, 0)
  sol.castShadow = true
  sol.shadow.mapSize.set(2048, 2048)
  sol.shadow.camera.left = sol.shadow.camera.bottom = -8.5
  sol.shadow.camera.right = sol.shadow.camera.top = 8.5
  sol.shadow.camera.near = 1
  sol.shadow.camera.far = 40
  sol.shadow.bias = -0.0004
  sol.shadow.normalBias = 0.02
  sol.shadow.radius = 3
  const contraluz = new DirectionalLight('#aebfff', 0.45)
  contraluz.position.set(8, 5, -6)
  scene.add(relleno, sol, sol.target, contraluz)

  const camara = new PerspectiveCamera(FOV, 1, 0.1, 100)
  const sonda = new PerspectiveCamera(FOV, 1, 0.1, 200)
  const tiempo = new Tiempo()
  let alFrente: (si: boolean) => void = () => undefined
  let alAcercar: (si: boolean) => void = () => undefined
  let alPagar: (id: string, cambio: number) => void = () => undefined
  let anunciar: (a: Anuncio | null) => void = () => undefined
  let relatar: (t: Trozo[]) => void = () => undefined
  const gestos = new Map<string, Gesto>()
  /** Las placas van la primera mitad a la izquierda y el resto a la derecha, en orden de turno. */
  const lado = (id: string): -1 | 0 | 1 => {
    const js = ultimoEstado?.jugadores ?? []
    const i = js.findIndex(j => j.id === id)
    return i < 0 ? 0 : i < Math.ceil(js.length / 2) ? -1 : 1
  }
  tiempo.velocidad = Math.min(4, Math.max(0.25, op.velocidad ?? 1))
  const sonido: Sonido = crearSonido(op.sonido)

  let mundo: Mundo | null = null
  let destruida = false
  let pendiente: { estado: Estado; asientos: Asiento[] } | null = null
  let sucio = true
  let autoCalidad = op.calidad === undefined || op.calidad === 'auto'
  let nivel: Nivel = autoCalidad ? (modesto() ? 'media' : 'alta') : (op.calidad as Nivel)
  let tamano = { w: 1, h: 1 }
  let thetaObj: number = VISTAS.inclinada
  let theta: number = VISTAS.inclinada
  const mirar = new Vector3()
  let zoom = 1
  let phi = 0
  let dx = 0, dy = 0
  let luz = 1, sirena = false, velo = 0
  /** Giro que el usuario le da a la mesa arrastrando; vuelve solo. */
  let paseo = { phi: 0, theta: 0, hasta: 0 }
  let tocada: number | null = null
  let ultimoEstado: Estado | null = null
  let distancia = 20
  let centroY = 0
  let claveEncuadre = ''
  const resaltados = new Set<number>()
  const muestras: number[] = []
  let medido = 0
  let techo: Nivel = 'alta'
  /** Quien pidió menos movimiento ve cortes de cámara, sin giros, sacudidas ni destellos. */
  const calma = matchMedia('(prefers-reduced-motion: reduce)')
  const tramos: number[] = []
  let ultimo = performance.now()
  let ultimoRender = 0
  let mirarMovido = true
  let info = { drawCalls: 0, triangulos: 0, geometrias: 0, texturas: 0 }

  /** Proyección del marco con la cámara a `dist` del centro, en coordenadas de pantalla (-1 a 1). */
  function proyeccion(th: number, dist: number): { minX: number; maxX: number; minY: number; maxY: number } {
    sonda.position.set(0, Math.cos(th) * dist, Math.sin(th) * dist)
    sonda.lookAt(0, 0, 0)
    sonda.updateMatrixWorld()
    const r = { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity }
    for (const [x, y, z] of ESQUINAS_MARCO) {
      const p = new Vector3(x, y, z).project(sonda)
      r.minX = Math.min(r.minX, p.x)
      r.maxX = Math.max(r.maxX, p.x)
      r.minY = Math.min(r.minY, p.y)
      r.maxY = Math.max(r.maxY, p.y)
    }
    return r
  }

  /** Parte de la pantalla libre para el tablero: el resto es de los jugadores. */
  let margen = { alto: 0.97, ancho: 0.98, subir: 0 }
  /** Distancia mínima en la que el tablero entero cabe en su parte de la pantalla. */
  function distanciaAjuste(th: number): number {
    sonda.aspect = camara.aspect
    sonda.updateProjectionMatrix()
    let lo = 4
    let hi = 80
    for (let it = 0; it < 40; it++) {
      const mid = (lo + hi) / 2
      const r = proyeccion(th, mid)
      const dentro = (r.maxY - r.minY) / 2 <= margen.alto && (r.maxX - r.minX) / 2 <= margen.ancho
      if (dentro) hi = mid
      else lo = mid
    }
    return hi
  }

  /** Con la pantalla parada se mira más desde arriba: el tablero sale más alto y llena mejor. */
  const inclinacion = (): number => (camara.aspect < 1 ? Math.min(thetaObj, 0.2) : thetaObj)

  /** Distancia que llena la pantalla con el tablero y desplazamiento vertical que lo centra. */
  function encuadrar(): void {
    const clave = `${inclinacion().toFixed(4)}|${camara.aspect.toFixed(3)}`
    if (clave === claveEncuadre) return
    claveEncuadre = clave
    distancia = distanciaAjuste(inclinacion())
    const r = proyeccion(inclinacion(), distancia)
    centroY = (r.minY + r.maxY) / 2
  }

  function aplicarTamano(): void {
    tamano = { w: Math.max(1, contenedor.clientWidth), h: Math.max(1, contenedor.clientHeight) }
    renderer.setSize(tamano.w, tamano.h, false)
    camara.aspect = tamano.w / tamano.h
    camara.updateProjectionMatrix()
    claveEncuadre = ''
    // El podio se encuadra a la medida de la pantalla: si cambia, se vuelve a acomodar
    if (mundo && ultimoEstado && !tiempo.activas && cima(ultimoEstado).tipo === 'fin') tomaDeFase(mundo, ultimoEstado)
    sucio = true
  }

  function aplicarCalidad(n: Nivel): void {
    nivel = n
    const c = CALIDADES[n]
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, c.pixel))
    sol.castShadow = c.sombra > 0
    if (c.sombra && sol.shadow.mapSize.x !== c.sombra) {
      sol.shadow.mapSize.set(c.sombra, c.sombra)
      sol.shadow.map?.dispose()
      sol.shadow.map = null
    }
    aplicarTamano()
  }

  /** En calidad automática baja un escalón si los cuadros se caen; sube si sobra margen. */
  function medirCalidad(dtMs: number): void {
    if (!autoCalidad) return
    muestras.push(dtMs)
    medido += dtMs
    // Se mide por tiempo y no por cuadros: el aparato más lento es el que antes necesita el cambio
    if (medido < 1500 || muestras.length < 4) return
    const media = muestras.sort((a, b) => a - b)[muestras.length >> 1]! // la del medio: un tirón suelto no cuenta
    medido = 0
    muestras.length = 0
    // Un nivel que no aguantó no se vuelve a probar: subir y bajar a cada rato se nota más que verse un poco menos fino
    const i = NIVELES.indexOf(nivel)
    if (media > 34 && i < 3) { techo = NIVELES[Math.min(3, i + (media < 70 ? 1 : 2))]!; aplicarCalidad(techo) }
    else if (media < 18 && nivel !== techo) aplicarCalidad(NIVELES[i - 1]!)
  }

  const ro = new ResizeObserver(() => aplicarTamano())
  ro.observe(contenedor)
  aplicarTamano()
  aplicarCalidad(nivel)

  function frame(ahora: number): void {
    if (destruida) return
    const dt = Math.max(0, Math.min(500, ahora - ultimo)), paso = Math.min(100, dt)
    ultimo = ahora
    const m = mundo
    if (!m) return

    tiempo.avanzar(dt)
    m.confeti.actualizar(paso / 1000)
    m.polvo.actualizar(paso / 1000)
    // Sin partículas vivas no se dibujan
    m.confeti.malla.visible = m.confeti.viva
    m.polvo.malla.visible = m.polvo.viva

    // Cámara: persigue la toma pedida con suavidad, sea cual sea la velocidad de cuadros
    encuadrar()
    const t = m.toma
    if (!calma.matches) t.phi += (dt / 1000) * t.orbita
    const k = calma.matches || t.corte ? 1 : 1 - Math.exp(-(dt * Math.max(1, tiempo.velocidad * tiempo.apuro)) / t.rapidez)
    const objetivo = t.sigue ? t.sigue() : t.punto
    if (exhibidos) for (const f of m.fichas.mapa.values()) f.pivote.rotation.y = phi
    const quieta = paseo.hasta < ahora
    if (quieta) { paseo.phi = lerp(paseo.phi, 0, k); paseo.theta = lerp(paseo.theta, 0, k) }
    const antes = camara.position.clone()
    mirar.lerp(objetivo, k)
    zoom = lerp(zoom, t.zoom, k)
    theta = lerp(theta, t.theta ?? inclinacion(), k)
    phi = lerp(phi, t.phi, k)
    dx = lerp(dx, t.dx, k)
    dy = lerp(dy, t.dy, k)
    if (Math.abs(velo - t.niebla) > 0.002) { velo = lerp(velo, t.niebla, k); sucio = true }
    t.corte = false
    if (Math.abs(luz - t.luz) > 0.004 || m.sirena > 0 || sirena) {
      luz = lerp(luz, t.luz, k)
      sol.intensity = LUZ.sol * luz
      relleno.intensity = LUZ.relleno * luz
      scene.environmentIntensity = LUZ.entorno * luz
      sirena = m.sirena > 0
      sol.color.copy(LAMPARA).lerp(calma.matches || Math.sin(ahora / 190) > 0 ? AZUL : ROJA, m.sirena)
      sucio = true
    }
    const th = Math.min(Math.max(1.25, t.theta ?? 0), Math.max(0.05, theta + paseo.theta)), fi = phi + paseo.phi
    const d = distancia * zoom
    camara.position.set(mirar.x + Math.sin(fi) * Math.sin(th) * d, mirar.y + Math.cos(th) * d, mirar.z + Math.cos(fi) * Math.sin(th) * d)
    niebla.near = lerp(400, d + 1.6, velo)
    niebla.far = lerp(500, d + 7.5, velo)
    // Casi al ras, «arriba» es el cielo; desde lo alto, el fondo de la mesa
    if (th > 0.8) camara.up.set(0, 1, 0)
    else camara.up.set(-Math.sin(fi), 0, -Math.cos(fi))
    camara.lookAt(mirar)
    const lejos = Math.min(1, Math.max(0, (zoom - 0.6) / 0.4))
    camara.setViewOffset(tamano.w, tamano.h, -dx * tamano.w, ((-centroY + margen.subir * 2) * tamano.h * lejos) / 2 - dy * tamano.h, tamano.w, tamano.h)
    camara.updateMatrixWorld()
    mirarMovido = antes.distanceToSquared(camara.position) > 1e-6
    if (m.expuesta && !tiempo.activas) {
      const p = m.expuesta.pose()
      const g = m.expuesta.carta.grupo
      g.position.copy(p.p)
      g.quaternion.copy(p.q)
      g.scale.setScalar(p.s)
      g.rotateY(Math.sin(ahora / 1100) * 0.035)
    }

    // Anillo de turno y resaltados laten
    if (m.anillo.visible) {
      const p = 1 + 0.07 * Math.sin(ahora / 260)
      m.anillo.scale.set(p, p, 1)
      ;(m.anillo.material as MeshBasicMaterial).opacity = 0.75 + 0.2 * Math.sin(ahora / 260)
    }
    if (resaltados.size > 0) m.resaltarCasillas([...resaltados], calma.matches ? 0.7 : 0.6 + 0.45 * Math.sin(ahora / 340))

    const activo = tiempo.activas || sucio || m.confeti.viva || m.polvo.viva || mirarMovido
    // Sin nada que moverse no se dibuja; solo el anillo de turno, limitado a 30 cuadros por segundo
    if (!activo) {
      if ((!m.anillo.visible && !m.expuesta && resaltados.size === 0) || ahora - ultimoRender < 33) return
    }
    if (tiempo.activas || sucio || m.confeti.viva || m.polvo.viva || exhibidos || (m.expuesta && mirarMovido)) renderer.shadowMap.needsUpdate = true
    renderer.render(scene, camara)
    const r = renderer.info.render
    info = { drawCalls: r.calls, triangulos: r.triangles, geometrias: renderer.info.memory.geometries, texturas: renderer.info.memory.textures }
    if (ultimoRender > 0) {
      tramos.push(ahora - ultimoRender)
      if (tramos.length > 60) tramos.shift()
    }
    ultimoRender = ahora
    sucio = false
    if (activo) medirCalidad(dt)
  }
  renderer.setAnimationLoop(frame)

  // ───────────── Tocar la mesa: una casilla se acerca y muestra su título; arrastrar gira la vista un momento
  const rayo = new Raycaster()
  const plano = new Plane(new Vector3(0, 1, 0), -Y_SUPERFICIE)
  function casillaEn(x: number, y: number): number | null {
    const r = renderer.domElement.getBoundingClientRect()
    rayo.setFromCamera(new Vector2(((x - r.left) / r.width) * 2 - 1, 1 - ((y - r.top) / r.height) * 2), camara)
    const p = rayo.ray.intersectPlane(plano, new Vector3())
    if (!p || Math.max(Math.abs(p.x), Math.abs(p.z)) < 4) return null
    for (let i = 0; i < 36; i++) {
      const u = ubicar(i)
      const fuera = (p.x - u.x) * u.nx + (p.z - u.z) * u.nz, largo = (p.x - u.x) * u.lx + (p.z - u.z) * u.lz
      if (Math.abs(largo) <= (u.esquina ? 0.8 : 0.5) && fuera >= -0.8 && fuera <= (u.esquina ? 0.8 : 1.5)) return i
    }
    return null
  }
  function soltarTocada(): void {
    if (tocada === null || !mundo) return
    tocada = null
    if (ultimoEstado) tomaDeFase(mundo, ultimoEstado)
    else tomaGeneral(mundo)
  }
  let dedo: { x: number; y: number; id: number; movio: boolean } | null = null
  const alBajar = (e: PointerEvent) => { dedo = { x: e.clientX, y: e.clientY, id: e.pointerId, movio: false } }
  const alMover = (e: PointerEvent) => {
    if (!dedo || dedo.id !== e.pointerId) return
    const mx = e.clientX - dedo.x, my = e.clientY - dedo.y
    if (!dedo.movio && Math.hypot(mx, my) < 9) return
    dedo.movio = true
    paseo.phi -= (mx / tamano.w) * 3.4
    paseo.theta = Math.min(0.6, Math.max(-0.5, paseo.theta - (my / tamano.h) * 1.6))
    paseo.hasta = performance.now() + 4500
    dedo.x = e.clientX
    dedo.y = e.clientY
    sucio = true
  }
  const alSoltar = (e: PointerEvent) => {
    const era = dedo
    dedo = null
    if (!era || era.movio || !mundo) return
    // En plena escena, un toque la acelera hasta que termine
    if (tiempo.activas) { if (!exhibidos) tiempo.apuro = 3; return }
    if (ultimoEstado && cima(ultimoEstado).tipo === 'fin') return
    const c = casillaEn(e.clientX, e.clientY)
    if (c === null || c === tocada) return soltarTocada()
    tocada = c
    const comprable = ['predio', 'terminal', 'servicio'].includes(casillas[c]!.tipo)
    tomaCompra(mundo, c)
    if (!comprable) { mundo.toma.dx = mundo.toma.dy = 0; void exponer(mundo, null) } else void exponer(mundo, c, poseCompra(mundo))
    sucio = true
  }
  renderer.domElement.style.touchAction = 'none'
  renderer.domElement.addEventListener('pointerdown', alBajar)
  renderer.domElement.addEventListener('pointermove', alMover)
  renderer.domElement.addEventListener('pointerup', alSoltar)
  renderer.domElement.addEventListener('pointercancel', () => (dedo = null))

  let exhibidos: Asiento[] | null = null
  const rotulos = new Map<string, Sprite>()
  function mostrarExhibidos(m: Mundo, estaba: boolean): void {
    if (!exhibidos) {
      for (const r of rotulos.values()) r.removeFromParent()
      rotulos.clear()
      if (estaba) tomaGeneral(m, 500)
      return
    }
    if (!estaba && ultimoEstado) { despejar(m); ultimoEstado = null }
    const ids = exhibidos.map(a => a.id)
    for (const id of [...m.fichas.mapa.keys()]) if (!ids.includes(id)) { m.fichas.quitar(id); rotulos.get(id)?.removeFromParent(); rotulos.delete(id) }
    exhibidos.forEach((a, k) => {
      const nueva = !m.fichas.mapa.has(a.id)
      const c = colorDe(a.color), f = m.fichas.asegurar(a.id, a.ficha, c.hex, a.acabado)
      f.casilla = 0
      f.visible = f.pivote.visible = true
      // En ronda sobre el mapa; quien llega cae con un golpe seco y su nombre encima
      const n = exhibidos!.length, ang = (k / n) * Math.PI * 2 + 0.4, r = n < 2 ? 0 : 1.5 + n * 0.12
      const suelo = Y_MAPA + 0.01, x = Math.sin(ang) * r, z = Math.cos(ang) * r
      f.pivote.position.set(x, f.pivote.position.y || suelo, z)
      f.cuerpo.scale.setScalar(1.55)
      rotulos.get(a.id)?.removeFromParent()
      const rotulo = etiquetaSprite(texturaEtiqueta(a.nombre, c.hex, c.tinta, m.tex), 1.5, 0.52)
      rotulo.position.y = 1.95
      f.pivote.add(rotulo)
      rotulos.set(a.id, rotulo)
      if (!nueva) { f.pivote.position.y = suelo; return }
      rotulo.visible = false
      let toco = false
      void tiempo.anima(620, q => {
        f.pivote.position.y = suelo + 5 * (1 - ease.rebote(q))
        if (toco || q < 0.36) return
        toco = true
        sonido.reproducir('caida')
        for (let i = 0; i < 14; i++) m.polvo.emitir(new Vector3(x, 0.25, z), new Vector3((Math.random() - 0.5) * 2.4, 0.5 + Math.random(), (Math.random() - 0.5) * 2.4), 0.7, 1.3)
      }).then(() => { rotulo.visible = true })
    })
    Object.assign(m.toma, { punto: new Vector3(0, 0, 0), zoom: (camara.aspect > 1 ? 0.62 : 0.8) + Math.max(0, exhibidos.length - 3) * 0.045 * Math.max(1, 1.6 / camara.aspect), theta: 0.98, dx: camara.aspect > 1 ? 0.15 : 0, dy: camara.aspect > 1 ? 0.01 : 0.1, sigue: null, rapidez: 700, luz: 1, orbita: 0.06, niebla: 0 })
  }

  let cola: Promise<void> = Promise.resolve()
  /** Jugadas en fila, contando la que se ve. */
  let enFila = 0
  /** La jugada que se ve ya mostró dónde cayó la ficha: lo que queda se puede apurar. */
  let llego = false
  /** Si alguien ya hizo la jugada siguiente, billetes y cartas terminan rápido; los dados y el recorrido, nunca. */
  const apurar = (): void => { if (enFila > 1 && llego) tiempo.apuro = Math.max(tiempo.apuro, 2.2) }
  const listo = construirMundo(renderer, tiempo, sonido, nivel === 'baja' || modesto()).then(m => {
    if (destruida) {
      m.destruir()
      return
    }
    mundo = m
    const dir = new Vector3()
    m.parada = () => camara.aspect < 1
    m.cuadrada = () => camara.aspect >= 1 && camara.aspect <= 1.5
    m.encuadre = (alto, ancho) => { encuadrar(); return Math.max(alto, ancho / camara.aspect) / (2 * Math.tan((FOV / 2) * (Math.PI / 180))) / distancia }
    m.alFrente = si => alFrente(si)
    m.alRepintar = () => { sucio = true }
    m.acercar = si => alAcercar(si)
    m.pagado = (id, cambio) => alPagar(id, cambio)
    m.anunciar = a => anunciar(a)
    m.relatar = t => relatar(t)
    m.lado = lado
    m.lanzamiento = id => {
      const g = gestos.get(id)
      gestos.delete(id)
      return { lado: lado(id), fuerza: g?.fuerza ?? 0.4 + Math.random() * 0.25, angulo: g?.angulo ?? (Math.random() - 0.5) * 16 }
    }
    m.presentar = (alto, x = 0, y = 0, razon = 1.6, libre = false) => {
      const lejos = Math.min(7, camara.position.distanceTo(mirar) * 0.45)
      const a = Math.min(alto, (0.92 * camara.aspect) / razon), mx = 1 - (a * razon) / camara.aspect - 0.05, my = 1 - a - 0.05
      if (!libre) { x = Math.max(-mx, Math.min(mx, x)); y = Math.max(-my, Math.min(my, y)) }
      dir.set(x, y, 0.5).unproject(camara).sub(camara.position).normalize()
      const visible = 2 * lejos * Math.tan((FOV / 2) * (Math.PI / 180))
      // La distancia se mide sobre el eje de la cámara: la carta mide lo mismo en el centro que en un costado
      const eje = camara.getWorldDirection(new Vector3()).dot(dir)
      return { p: camara.position.clone().addScaledVector(dir, lejos / eje), q: camara.quaternion.clone(), s: a * visible }
    }
    scene.add(m.raiz)
    if (pendiente) ponerEstado(m, pendiente.estado, pendiente.asientos)
    else if (exhibidos) mostrarExhibidos(m, false)
    pendiente = null
    sucio = true
    // Lo que aún está oculto (dados, tarima, podio) se deja compilado: su primera aparición no traba la mesa
    void renderer.compileAsync(scene, camara).catch(() => undefined)
  })
  listo.catch(err => console.error('[escena] no se pudo construir el tablero', err))

  return {
    alFallar(fn) { listo.catch(() => { if (!destruida) fn() }) },
    poner(estado, asientos) {
      if (!mundo) {
        pendiente = { estado, asientos }
        return
      }
      tiempo.vaciar()
      ultimoEstado = estado
      ponerEstado(mundo, estado, asientos)
      sucio = true
    },
    animar(eventos: Evento[], despues: Estado, asientos: Asiento[], alLlegar?: () => void, alSacar?: AlSacar) {
      const correr = async () => {
        await listo.catch(() => undefined)
        if (!mundo || destruida) return
        soltarTocada()
        ultimoEstado = despues
        llego = ultimaLlegada(eventos) < 0
        apurar()
        try {
          await animarEventos(mundo, eventos, despues, asientos, () => { llego = true; apurar(); alLlegar?.() }, alSacar)
        } catch (err) {
          console.error('[escena] animación', err)
          anunciar(null)
          ponerEstado(mundo, despues, asientos)
        }
        tiempo.apuro = 1
        alAcercar(false)
        sucio = true
      }
      enFila++
      apurar()
      cola = cola.then(correr, correr).finally(() => { enFila--; llego = false })
      return cola
    },
    gesto(jugador, g) {
      gestos.set(jugador, g)
    },
    alAnunciar(anuncio, relato) {
      anunciar = anuncio
      relatar = relato
    },
    alMoverDinero(fn) {
      alPagar = fn
    },
    alAcercarse(fn) {
      alAcercar = fn
    },
    alMostrarCarta(fn) {
      alFrente = fn
    },
    vista(v) {
      thetaObj = VISTAS[v]
    },
    calidad(c) {
      if (c === 'auto') {
        autoCalidad = true
        return
      }
      autoCalidad = false
      aplicarCalidad(c)
    },
    exhibir(asientos) {
      const estaba = exhibidos !== null
      exhibidos = asientos
      if (mundo) mostrarExhibidos(mundo, estaba)
      sucio = true
    },
    reservar(alto, ancho, subir = 0) {
      margen = { alto, ancho, subir }
      claveEncuadre = ''
      if (mundo && ultimoEstado && !tiempo.activas && cima(ultimoEstado).tipo === 'fin') tomaDeFase(mundo, ultimoEstado)
      sucio = true
    },
    velocidad(n) {
      tiempo.velocidad = Math.min(4, Math.max(0.25, n))
    },
    proyectar(casilla) {
      const p = enCasilla(casilla, 0, 0, Y_SUPERFICIE + 0.2).project(camara)
      const x = ((p.x + 1) / 2) * tamano.w
      const y = ((1 - p.y) / 2) * tamano.h
      return { x, y, visible: p.z < 1 && x >= 0 && x <= tamano.w && y >= 0 && y <= tamano.h }
    },
    resaltar(lista) {
      resaltados.clear()
      for (const c of lista) resaltados.add(c)
      mundo?.resaltarCasillas([...resaltados], 0.3)
      sucio = true
    },
    sonido(opciones) {
      sonido.ajustar(opciones)
    },
    medidas() {
      const media = tramos.length ? tramos.reduce((a, b) => a + b, 0) / tramos.length : 0
      return {
        ...info,
        msCuadro: media,
        cuadrosPorSegundo: media > 0 ? 1000 / media : 0,
      }
    },
    destruir() {
      if (destruida) return
      destruida = true
      renderer.setAnimationLoop(null)
      ro.disconnect()
      tiempo.vaciar()
      if (mundo) {
        scene.remove(mundo.raiz)
        mundo.destruir()
        mundo = null
      }
      scene.environment?.dispose()
      sonido.destruir()
      renderer.dispose()
      renderer.forceContextLoss()
      renderer.domElement.remove()
    },
  }
}
