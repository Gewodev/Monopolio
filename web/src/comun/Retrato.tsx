import { useEffect, useState } from 'preact/hooks'
import { colorDe, fichaDe, retrato } from './catalogo.ts'
import type { Acabado } from './contrato.ts'

/** Imágenes que ya se vieron bien en esta sesión: aparecen sin esperar y sin parpadeo. */
const vistas = new Set<string>()

/**
 * Retrato de una ficha sobre el color de su dueño. Si la imagen falla (red cortada, archivo que aún no llega)
 * reintenta y, mientras tanto, muestra la inicial: nunca queda un hueco.
 */
export function Retrato({ ficha, acabado = 'pintado', color, nombre = '', clase = '' }: { ficha: string; acabado?: Acabado; color: string; nombre?: string; clase?: string }) {
  const clave = `${ficha}-${acabado}`
  // El intento y la carga pertenecen a una imagen concreta: al cambiar de ficha dejan de valer solos.
  const [fallo, setFallo] = useState({ clave, n: 0 })
  const [cargada, setCargada] = useState('')
  const n = fallo.clave === clave ? fallo.n : 0
  const src = `${retrato(ficha, n % 3 === 2 ? 'pintado' : acabado)}${n > 0 ? `?r=${n}` : ''}`
  const lista = cargada === src || vistas.has(src)
  const bien = () => { vistas.add(src); setCargada(src) }
  const [espera, setEspera] = useState(0)
  useEffect(() => {
    if (!espera) return
    const t = setTimeout(() => { setEspera(0); setFallo({ clave, n: n + 1 }) }, Math.min(8000, 250 * 2 ** n))
    return () => clearTimeout(t)
  }, [espera])
  const c = colorDe(color)
  return (
    <span class={`retrato ${clase}${lista ? ' lista' : ''}`} style={{ '--c': c.hex, '--t': c.tinta }}>
      <b aria-hidden="true">{(nombre || fichaDe(ficha).nombre).slice(0, 1).toUpperCase()}</b>
      <img key={src} src={src} alt={fichaDe(ficha).nombre} draggable={false} ref={im => { if (im?.complete && im.naturalWidth > 0 && !vistas.has(src)) bien() }}
        onLoad={bien} onError={() => setEspera(Date.now())} />
    </span>
  )
}

