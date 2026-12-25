import { useEffect, useRef, useState } from 'preact/hooks'
import {
  ACESFilmicToneMapping, Box3, DirectionalLight, Group, type Object3D, PerspectiveCamera, PMREMGenerator,
  Scene, SRGBColorSpace, Vector3, WebGLRenderer,
} from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import type { Acabado } from '../comun/contrato.ts'
import { Retrato } from '../comun/Retrato.tsx'
import { colorDe } from '../comun/catalogo.ts'
import { cargarModelo, vestirFicha } from '../comun/modelos.ts'
import { ajustes } from '../comun/ajustes.ts'

/**
 * Ficha 3D que gira sola y se arrastra. Un solo canvas por pantalla: se libera al salir.
 * Solo dibuja cuando gira o cuando cambia algo; el resto del tiempo no renderiza.
 */
export function FichaVisor({ ficha, color, acabado }: { ficha: string; color: string; acabado: Acabado }) {
  const caja = useRef<HTMLDivElement>(null)
  const [lista, setLista] = useState(false)
  const estado = useRef<{ pivote: Group; girar: () => void } | null>(null)

  useEffect(() => {
    const host = caja.current
    if (!host) return
    const renderer = new WebGLRenderer({ antialias: true, alpha: true })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.outputColorSpace = SRGBColorSpace
    renderer.toneMapping = ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.05
    const lado = host.clientWidth || 220
    renderer.setSize(lado, lado)
    host.appendChild(renderer.domElement)

    const escena = new Scene()
    escena.environment = new PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture
    const camara = new PerspectiveCamera(28, 1, 0.1, 100)
    camara.position.set(0, 0.95, 4.75)
    camara.lookAt(0, 0, 0)
    const luz = new DirectionalLight(0xffffff, 1.1)
    luz.position.set(2, 4, 3)
    escena.add(luz)
    const pivote = new Group()
    escena.add(pivote)

    let giro = 0
    let vivo = true
    let raf = 0
    let arrastrando = false
    let ultimoX = 0
    const sinMovimiento = () => ajustes.value.movimiento
    const dibujar = () => {
      raf = 0
      if (!vivo) return
      if (!arrastrando && !sinMovimiento()) giro += 0.006
      pivote.rotation.y = giro
      renderer.render(escena, camara)
      if (!arrastrando && !sinMovimiento()) raf = requestAnimationFrame(dibujar)
    }
    const pedirDibujo = () => {
      if (!raf) raf = requestAnimationFrame(dibujar)
    }
    estado.current = { pivote, girar: pedirDibujo }

    const bajar = (e: PointerEvent) => {
      arrastrando = true
      ultimoX = e.clientX
      host.setPointerCapture(e.pointerId)
      pedirDibujo()
    }
    const mover = (e: PointerEvent) => {
      if (!arrastrando) return
      giro += (e.clientX - ultimoX) * 0.011
      ultimoX = e.clientX
      pedirDibujo()
    }
    const soltar = () => {
      arrastrando = false
      pedirDibujo()
    }
    host.addEventListener('pointerdown', bajar)
    host.addEventListener('pointermove', mover)
    host.addEventListener('pointerup', soltar)
    host.addEventListener('pointercancel', soltar)

    // Carga lazy: la ficha se pide la primera vez que se ve.
    pedirDibujo()

    return () => {
      vivo = false
      if (raf) cancelAnimationFrame(raf)
      host.removeEventListener('pointerdown', bajar)
      host.removeEventListener('pointermove', mover)
      host.removeEventListener('pointerup', soltar)
      host.removeEventListener('pointercancel', soltar)
      estado.current = null
      renderer.dispose()
      renderer.domElement.remove()
    }
  }, [])

  // Cambiar ficha, color o acabado no reinicia el visor: solo se reemplaza el modelo.
  useEffect(() => {
    let cancelado = false
    void cargarModelo(`/modelos/${ficha}.glb`).then(modelo => {
      const actual = estado.current
      if (cancelado || !actual) return
      const m: Object3D = vestirFicha(modelo, colorDe(color).hex, acabado)
      const tam = new Box3().setFromObject(m)
      const centro = tam.getCenter(new Vector3())
      const dim = tam.getSize(new Vector3())
      const k = 2.1 / Math.max(dim.x, dim.y, dim.z, 0.001)
      m.scale.setScalar(k)
      m.position.set(-centro.x * k, -centro.y * k, -centro.z * k)
      actual.pivote.clear()
      actual.pivote.add(m)
      actual.girar()
      setLista(true)
    }).catch(() => {
      // Sin modelo, la ficha queda con el retrato de respaldo en la pantalla.
    })
    return () => {
      cancelado = true
    }
  }, [ficha, color, acabado])

  // Mientras baja el modelo se ve su retrato: nunca queda el sitio vacío.
  return <div class="ficha-visor" ref={caja} role="img" aria-label="Ficha en 3D; arrástrala para girarla">{!lista && <Retrato ficha={ficha} acabado={acabado} color={color} />}</div>
}
