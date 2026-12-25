import {
  Color, type Group, type Material, Mesh, MeshStandardMaterial, type Object3D, type Texture,
} from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import type { Acabado } from './contrato.ts'
import { primeraQueCargue } from './intentos.ts'

const cargador = new GLTFLoader()
const cache = new Map<string, Promise<Group>>()
/** Carga un GLB una sola vez. Quien lo use debe clonarlo. */
export function cargarModelo(url: string): Promise<Group> {
  let p = cache.get(url)
  if (!p) {
    p = primeraQueCargue([url], u => cargador.loadAsync(u)).then(g => { if (!g) throw new Error(`No cargó ${url}`); return g.scene })
    p.catch(() => cache.delete(url))
    cache.set(url, p)
  }
  return p
}

const METALES = {
  oro: { color: '#ffc861', hueco: '#6b3b0c', rugosidad: 0.27 },
  plata: { color: '#e6eaf0', hueco: '#3f454f', rugosidad: 0.24 },
} as const

/** Clona una ficha con el color de su dueño en el aro y el acabado elegido. Comparte geometría y texturas. */
export function vestirFicha(modelo: Object3D, colorHex: string, acabado: Acabado): Object3D {
  const copia = modelo.clone(true)
  copia.traverse(o => {
    if (!(o instanceof Mesh)) return
    o.castShadow = o.receiveShadow = true
    o.material = Array.isArray(o.material) ? o.material.map(m => vestir(m, colorHex, acabado)) : vestir(o.material, colorHex, acabado)
  })
  return copia
}
function vestir(m: Material, colorHex: string, acabado: Acabado): Material {
  if (!(m instanceof MeshStandardMaterial)) return m
  if (m.name === 'ColorJugador') {
    const c = m.clone()
    c.color = new Color(colorHex)
    return c
  }
  if (acabado === 'pintado') return m
  const metal = METALES[acabado]
  if (m.name === 'Laton') {
    const c = m.clone()
    c.color = new Color(metal.color)
    return c
  }
  if (m.name === 'Ojos') {
    // En una estatua de metal los ojos también son de metal, más pulidos.
    const c = m.clone()
    c.vertexColors = false
    c.color = new Color(metal.color)
    c.metalness = 1
    c.roughness = 0.12
    return c
  }
  if (m.name !== 'Figura') return m
  // Metal fundido: conserva el relieve y usa la oclusión como pátina en los huecos.
  const c = m.clone()
  const patina: Texture | null = m.aoMap
  c.map = null
  c.color = new Color(metal.color)
  // Un metal puro solo refleja: sobre la mesa se vería oscuro. Con algo de color propio se lee dorado o plateado desde cualquier lado.
  c.metalness = 0.84
  c.emissive = new Color(metal.color)
  c.emissiveIntensity = 0.16
  c.metalnessMap = null
  c.roughness = metal.rugosidad
  c.roughnessMap = null
  c.aoMapIntensity = 1.2
  c.onBeforeCompile = s => {
    if (!patina) return
    s.uniforms.hueco = { value: new Color(metal.hueco) }
    s.fragmentShader = `uniform vec3 hueco;\n${s.fragmentShader}`.replace(
      '#include <metalnessmap_fragment>',
      `#include <metalnessmap_fragment>
      float patina = smoothstep(0.25, 0.85, texture2D(aoMap, vAoMapUv).r);
      diffuseColor.rgb = mix(hueco, diffuseColor.rgb, patina);
      roughnessFactor = mix(0.62, roughnessFactor, patina);`)
  }
  c.customProgramCacheKey = () => `metal-${acabado}`
  return c
}
