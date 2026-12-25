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

/** Lo que cuenta del dedo son sus últimos 80 ms. Por debajo de 0.35 px/ms los dados vuelven a la mano. */
const VENTANA = 80
const MINIMA = 0.35
const MAXIMA = 2.6

/** Fuerza 0–1 y ángulo −40..40 (positivo hacia la derecha) de un lanzamiento hacia arriba, o `null` si no llegó a serlo. */
export function gestoDe(rastro: readonly [number, number, number][], ahora: number): Gesto | null {
  const fin = rastro.at(-1), ini = rastro.find(r => ahora - r[0] <= VENTANA + 20)
  if (!fin || !ini || ini === fin) return null
  const dt = Math.max(8, fin[0] - ini[0]), vx = (fin[1] - ini[1]) / dt, vy = (ini[2] - fin[2]) / dt
  if (vy < MINIMA) return null
  const recorta = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n))
  return { fuerza: recorta((Math.hypot(vx, vy) - MINIMA) / (MAXIMA - MINIMA), 0, 1), angulo: recorta((Math.atan2(vx, vy) * 180) / Math.PI, -40, 40) }
}

interface Dado { grupo: Group; sombra: Mesh; p: Vector3; v: Vector3; w: Vector3; casa: Vector3 }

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
    let renderer: WebGLRenderer
    try { renderer = new WebGLRenderer({ antialias: true, alpha: true }) } catch { return }
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
    renderer.toneMapping = NeutralToneMapping
    host.appendChild(renderer.domElement)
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
    const manchaTx = new CanvasTexture(lienzo)
    manchaTx.colorSpace = SRGBColorSpace

    const dados: Dado[] = []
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
      sonar('dados')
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
      const dt = lapso(ahora, t0)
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

    void cargarModelo('/piezas/dado.glb').then(m => {
      if (muerto) return
      for (const i of [0, 1]) {
        const grupo = new Group()
        const copia = m.clone(true)
        copia.scale.setScalar(2.15)
        grupo.add(copia)
        grupo.rotation.set(0.5 - i * 0.9, 0.6 + i, 0.3 * i)
        const sombra = new Mesh(new PlaneGeometry(2.1, 2.1), new MeshBasicMaterial({ map: manchaTx, transparent: true, depthWrite: false }))
        sombra.rotation.x = -Math.PI / 2
        const casa = new Vector3(i ? 0.78 : -0.78, 0.1, i ? 0.24 : -0.2)
        const x: Dado = { grupo, sombra, p: casa.clone().setZ(3.4), v: new Vector3(), w: new Vector3(-6, 2, 1), casa }
        dados.push(x)
        escena.add(grupo, sombra)
      }
      pedir()
    }).catch(() => undefined)

    const bajar = (e: PointerEvent) => {
      if (!vivo.current.activo || fuera) return
      const p = enMesa(e)
      mano = { id: e.pointerId, p, ultimo: p.clone(), t: performance.now(), v: new Vector3(), rastro: [[performance.now(), e.clientX, e.clientY]], choque: 0 }
      host.setPointerCapture(e.pointerId)
      host.classList.add('en-mano')
      vibrar(10)
      pedir()
    }
    const mover = (e: PointerEvent) => {
      if (!mano || mano.id !== e.pointerId) return
      const p = enMesa(e), t = performance.now(), dt = Math.max(6, t - mano.t) / 1000
      mano.rastro.push([t, e.clientX, e.clientY])
      while (mano.rastro.length > 2 && t - mano.rastro[0]![0] > VENTANA) mano.rastro.shift()
      const antes = mano.v.clone()
      mano.v.lerp(p.clone().sub(mano.ultimo).divideScalar(dt), 0.55)
      // Al sacudirlos de un lado a otro, los dados chocan entre sí.
      if (antes.dot(mano.v) < -12 && t - mano.choque > 110) {
        mano.choque = t
        sonar('toque')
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
      const gesto = e.type === 'pointerup' ? gestoDe(rastro, performance.now()) : null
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
      escena.environment?.dispose()
      manchaTx.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
      renderer.domElement.remove()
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
