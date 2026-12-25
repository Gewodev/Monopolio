import { BackSide, Color, DoubleSide, Mesh, MeshBasicMaterial, PlaneGeometry, PMREMGenerator, Scene, SphereGeometry, type Texture, type WebGLRenderer } from 'three'

/** Estudio claro para los reflejos: cielo suave y ventanales blancos. El oro y la plata toman esas franjas. */
export function crearEntorno(renderer: WebGLRenderer): Texture {
  const escena = new Scene()
  const fondo = new Mesh(new SphereGeometry(50, 24, 16), new MeshBasicMaterial({ color: new Color('#5d6c86'), side: BackSide }))
  escena.add(fondo)
  const panel = (color: string, fuerza: number, x: number, y: number, z: number, ancho: number, alto: number) => {
    const m = new Mesh(new PlaneGeometry(ancho, alto), new MeshBasicMaterial({ color: new Color(color).multiplyScalar(fuerza), side: DoubleSide }))
    m.position.set(x, y, z)
    m.lookAt(0, 0, 0)
    escena.add(m)
  }
  panel('#fff6e8', 5.5, -18, 15, 8, 14, 9)
  panel('#ffffff', 2.6, 0, 26, 0, 24, 24)
  panel('#ffe9cc', 3.2, 14, 10, -12, 10, 6)
  panel('#dbe8ff', 2.6, 18, 9, 12, 10, 9)
  panel('#fff3e0', 3.0, -4, 6, 22, 14, 5)
  panel('#2a3246', 1, 0, -20, 0, 60, 60)
  const pm = new PMREMGenerator(renderer)
  const tex = pm.fromScene(escena, 0.03).texture
  pm.dispose()
  escena.traverse(o => { if (o instanceof Mesh) { o.geometry.dispose(); (o.material as MeshBasicMaterial).dispose() } })
  return tex
}
