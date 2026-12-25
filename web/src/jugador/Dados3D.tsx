import { useEffect, useRef } from 'preact/hooks'
import {
  CanvasTexture, DirectionalLight, Group, Mesh, MeshBasicMaterial, NeutralToneMapping, PerspectiveCamera, PlaneGeometry, PMREMGenerator,
  Quaternion, Scene, SRGBColorSpace, Vector3, WebGLRenderer,
} from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import type { Gesto } from '../comun/contrato.ts'
import { ajustes } from '../comun/ajustes.ts'
import { lapso } from '../comun/lapso.ts'
import { cargarModelo } from '../comun/modelos.ts'
import { sonar, vibrar } from '../comun/sonido.ts'
import { empuje } from './empuje.ts'
import { gestoDe, VENTANA } from './gesto.ts'

interface Dado { grupo: Group; sombra: Mesh; p: Vector3; v: Vector3; w: Vector3; casa: Vector3 }

interface Taller { renderer: WebGLRenderer; escena: Scene; camara: PerspectiveCamera; dados: Dado[]; listos: Promise<void> }
let guardado: Taller | null = null

/**
 * Los dados se montan una vez y se guardan entre turnos: abrir el dibujo 3D y cargar sus materiales
 * congela un celular modesto justo cuando se avisa «¡Te toca!».
 */
function tallerDeDados(): Taller | null {
  if (guardado) return guardado
  let renderer: WebGLRenderer
  try { renderer = new WebGLRenderer({ antialias: true, alpha: true }) } catch { return null }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  renderer.toneMapping = NeutralToneMapping
  const escena = new Scene()
  const pm = new PMREMGenerator(renderer)
  escena.environment = pm.fromScene(new RoomEnvironment(), 0.03).texture
  escena.environmentIntensity = 0.75
  pm.dispose()
  const luz = new DirectionalLight('#fff4e2', 1.7)
  luz.position.set(-2, 5, 3)
  escena.add(luz)
  const camara = new PerspectiveCamera(30, 1, 0.1, 50)
  camara.position.set(0, 7.2, 3.1)
  camara.lookAt(0, 0, 0)

  const lienzo = document.createElement('canvas')
  lienzo.width = lienzo.height = 128
  const g = lienzo.getContext('2d')!
  const d = g.createRadialGradient(64, 64, 8, 64, 64, 62)
  d.addColorStop(0, 'rgba(6,12,30,.62)')
  d.addColorStop(1, 'rgba(6,12,30,0)')
  g.fillStyle = d
  g.fillRect(0, 0, 128, 128)
  const mancha = new CanvasTexture(lienzo)
  mancha.colorSpace = SRGBColorSpace

  const dados: Dado[] = []
  const listos = cargarModelo('/piezas/dado.glb').then(async m => {
    for (const i of [0, 1]) {
      const grupo = new Group()
      const copia = m.clone(true)
      copia.scale.setScalar(2.15)
      grupo.add(copia)
      const sombra = new Mesh(new PlaneGeometry(2.1, 2.1), new MeshBasicMaterial({ map: mancha, transparent: true, depthWrite: false }))
      sombra.rotation.x = -Math.PI / 2
      dados.push({ grupo, sombra, p: new Vector3(), v: new Vector3(), w: new Vector3(), casa: new Vector3(i ? 0.78 : -0.78, 0.1, i ? 0.24 : -0.2) })
      escena.add(grupo, sombra)
    }
    await renderer.compileAsync(escena, camara)
    renderer.render(escena, camara)
  })
  const taller: Taller = { renderer, escena, camara, dados, listos }
  const olvidar = () => { if (guardado === taller) guardado = null }
  // El sistema puede quitarle la tarjeta gráfica a la página, o la descarga fallar: el turno que sigue arma otro.
  renderer.domElement.addEventListener('webglcontextlost', olvidar)
  listos.catch(olvidar)
  guardado = taller
  return taller
}

/** Deja los dados listos mientras juegan los demás. */
export function prepararDados(): void { tallerDeDados() }

/**
 * Dos dados en la mano. Se arrastran con el dedo, ruedan según el movimiento y, al soltarlos hacia arriba,
 * salen volando por el borde: en ese instante se pide la tirada y el tablero los recibe.
 */
export function Dados3D({ activo, alLanzar }: { activo: boolean; alLanzar: (gesto?: Gesto) => void }) {
  const caja = useRef<HTMLDivElement>(null)
  const vivo = useRef({ activo, alLanzar, volar: (_vx: number, _vy: number, _g?: Gesto) => {}, volver: () => {} })
  vivo.current.activo = activo
  vivo.current.alLanzar = alLanzar

  useEffect(() => {
    const host = caja.current
    if (!host) return
    const taller = tallerDeDados()
    if (!taller) return
    const { renderer, escena, camara } = taller
    let nitidez = renderer.getPixelRatio(), lentos = 0
    host.appendChild(renderer.domElement)
    let dados: Dado[] = []
    let raf = 0, muerto = false, t0 = performance.now(), fuera = false, mano: { id: number; p: Vector3; ultimo: Vector3; t: number; v: Vector3; rastro: [number, number, number][]; choque: number } | null = null
    let alto = 4, ancho = 3
    const eje = new Vector3(), dq = new Quaternion()

    const medir = () => {
      const w = Math.max(1, host.clientWidth), h = Math.max(1, host.clientHeight)
      renderer.setSize(w, h)
      camara.aspect = w / h
      // En pantallas angostas la cámara se aleja para que quepan los dos dados
      const k = Math.max(1, 0.78 / camara.aspect)
      camara.position.set(0, 7.2 * k, 3.1 * k)
      camara.updateProjectionMatrix()
      camara.lookAt(0, 0, 0)
      alto = 2 * camara.position.length() * Math.tan((15 * Math.PI) / 180)
      ancho = alto * camara.aspect
      pedir()
    }
    const enMesa = (e: PointerEvent): Vector3 => {
      const r = host.getBoundingClientRect()
      return new Vector3(((e.clientX - r.left) / r.width - 0.5) * ancho, 0.75, ((e.clientY - r.top) / r.height - 0.5) * alto * 1.06)
    }
    const volar = (vx: number, vz: number, gesto?: Gesto) => {
      if (fuera) return
      fuera = true
      mano = null
      const fuerza = Math.min(-9, vz)
      dados.forEach((x, i) => {
        x.v.set(vx * 0.6 + (i ? 0.7 : -0.7), 3.2, fuerza * (i ? 1 : 1.12))
        x.w.set(-17 - Math.random() * 6, (Math.random() - 0.5) * 12, (Math.random() - 0.5) * 16)
      })
      sonar('lanzar')
      vibrar(35)
      host.classList.add('lanzados')
      vivo.current.alLanzar(gesto)
      pedir()
    }
    const volver = () => {
      fuera = false
      host.classList.remove('lanzados')
      dados.forEach(x => {
        x.p.copy(x.casa).add(new Vector3(0, 0, alto * 0.75))
        x.v.set(0, 0, 0)
        x.w.set(-6, 3, 2)
      })
      pedir()
    }
    vivo.current.volar = volar
    vivo.current.volver = volver

    const paso = (ahora: number) => {
      raf = 0
      if (muerto) return
      const reposo = !mano && !fuera && dados.every(x => x.v.lengthSq() < 0.02)
      // Flotando en su sitio basta con la mitad de los cuadros: cuida la batería mientras se piensa.
      if (reposo && ahora - t0 < 28) { pedir(); return }
      const dt = lapso(ahora, t0)
      // Un celular que no llega a 40 cuadros dibuja con menos nitidez hasta ir fluido.
      if (!reposo && dados.length) {
        lentos = ahora - t0 > 25 ? lentos + 1 : Math.max(0, lentos - 1)
        if (lentos > 8 && nitidez > 1) { lentos = 0; nitidez = Math.max(1, nitidez - 0.5); renderer.setPixelRatio(nitidez) }
      }
      t0 = ahora
      const quietos = ajustes.value.movimiento
      let mueve = false
      dados.forEach((x, i) => {
        if (fuera) {
          x.v.y -= 5 * dt
          x.p.addScaledVector(x.v, dt)
        } else {
          // Resorte hacia la mano o hacia su sitio
          const meta = mano ? eje.copy(mano.p).add(new Vector3(i ? 0.5 : -0.5, i ? 0.12 : 0, i ? 0.16 : -0.16)) : eje.copy(x.casa).setY(x.casa.y + (quietos ? 0 : Math.sin(ahora / 620 + i * 1.7) * 0.05))
          const fuerza = mano ? 190 : 70, freno = mano ? 20 : 11
          const a = meta.clone().sub(x.p).multiplyScalar(fuerza).addScaledVector(x.v, -freno)
          x.v.addScaledVector(a, dt)
          x.p.addScaledVector(x.v, dt)
          // Ruedan según hacia dónde van
          x.w.lerp(new Vector3(x.v.z * 2.1, vivo.current.activo && !quietos ? 0.35 : 0, -x.v.x * 2.1), Math.min(1, dt * 7))
        }
        const vel = x.w.length()
        if (vel > 0.01) x.grupo.quaternion.premultiply(dq.setFromAxisAngle(eje.copy(x.w).divideScalar(vel), vel * dt))
        x.grupo.position.copy(x.p)
        x.sombra.position.set(x.p.x + x.p.y * 0.18, -0.55, x.p.z + x.p.y * 0.12)
        x.sombra.scale.setScalar(1 + x.p.y * 0.25)
        if (fuera ? x.p.z > -alto : x.v.lengthSq() > 0.0004 || vel > 0.02) mueve = true
      })
      renderer.render(escena, camara)
      if (mueve || mano || (vivo.current.activo && !fuera && !quietos)) pedir()
    }
    const pedir = () => { if (!raf && !muerto) { if (performance.now() - t0 > 100) t0 = performance.now(); raf = requestAnimationFrame(paso) } }

    taller.dados.forEach(x => { x.grupo.visible = x.sombra.visible = false })
    void taller.listos.then(() => {
      if (muerto) return
      dados = taller.dados
      dados.forEach((x, i) => {
        x.grupo.visible = x.sombra.visible = true
        x.grupo.rotation.set(0.5 - i * 0.9, 0.6 + i, 0.3 * i)
        x.p.copy(x.casa).setZ(3.4)
        x.v.set(0, 0, 0)
        x.w.set(-6, 2, 1)
      })
      pedir()
    }).catch(() => undefined)

    const bajar = (e: PointerEvent) => {
      if (!vivo.current.activo || fuera) return
      const p = enMesa(e)
      mano = { id: e.pointerId, p, ultimo: p.clone(), t: performance.now(), v: new Vector3(), rastro: [[e.timeStamp, e.clientX, e.clientY]], choque: 0 }
      host.setPointerCapture(e.pointerId)
      host.classList.add('en-mano')
      vibrar(10)
      pedir()
    }
    const mover = (e: PointerEvent) => {
      if (!mano || mano.id !== e.pointerId) return
      const p = enMesa(e), t = performance.now(), dt = Math.max(6, t - mano.t) / 1000
      // La hora del toque y no la de ahora: en un celular lento los eventos llegan con retraso.
      mano.rastro.push([e.timeStamp, e.clientX, e.clientY])
      while (mano.rastro.length > 2 && e.timeStamp - mano.rastro[0]![0] > VENTANA) mano.rastro.shift()
      const antes = mano.v.clone()
      mano.v.lerp(p.clone().sub(mano.ultimo).divideScalar(dt), 0.55)
      // Al sacudirlos de un lado a otro, los dados chocan entre sí.
      if (antes.dot(mano.v) < -12 && t - mano.choque > 110) {
        mano.choque = t
        sonar('chocar', { volumen: Math.min(1, 0.45 + mano.v.length() * 0.04) })
        vibrar(12)
        dados.forEach((x, i) => { x.v.x += i ? 5 : -5; x.w.y += i ? 9 : -9 })
      }
      mano.ultimo.copy(p)
      mano.p.copy(p)
      mano.t = t
      pedir()
    }
    const soltar = (e: PointerEvent) => {
      if (!mano || mano.id !== e.pointerId) return
      const { v, rastro } = mano
      host.classList.remove('en-mano')
      const gesto = e.type === 'pointerup' ? gestoDe(rastro, e.timeStamp) : null
      if (gesto) volar(v.x, v.z, gesto)
      else mano = null
      pedir()
    }
    host.addEventListener('pointerdown', bajar)
    host.addEventListener('pointermove', mover)
    host.addEventListener('pointerup', soltar)
    host.addEventListener('pointercancel', soltar)
    const ro = new ResizeObserver(medir)
    ro.observe(host)
    medir()
    return () => {
      muerto = true
      cancelAnimationFrame(raf)
      ro.disconnect()
      // Si otro lanzamiento ya tomó los dados, el dibujo es suyo.
      if (renderer.domElement.parentElement === host) renderer.domElement.remove()
    }
  }, [])

  // Al tocarle otra vez (o por dobles) los dados vuelven a la mano
  const antes = useRef(activo)
  useEffect(() => {
    if (activo && !antes.current) vivo.current.volver()
    antes.current = activo
  }, [activo])
  const inicial = useRef(empuje.value)
  useEffect(() => { if (empuje.value !== inicial.current && activo) { inicial.current = empuje.value; vivo.current.volar(0, -12) } }, [empuje.value])

  return <div class={`dados-mano${activo ? ' lista' : ''}`} ref={caja} role="img" aria-label="Tus dados. Deslízalos hacia arriba para lanzarlos, o usa el botón Lanzar." />
}
