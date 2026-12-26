import { useEffect, useRef, useState } from 'preact/hooks'
import type { Gesto } from '../comun/contrato.ts'
import { sonar, vibrar } from '../comun/sonido.ts'

/** Qué giro deja cada cara mirando arriba. */
const CARA: Record<number, [number, number]> = { 1: [0, 0], 2: [-90, 0], 3: [0, -90], 4: [0, 90], 5: [90, 0], 6: [0, 180] }
const PUNTOS: Record<number, number[]> = { 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] }

function Dado({ valor, tiro, i }: { valor: number; /** Cambia con cada lanzamiento: el dado da vueltas y termina en su número. */ tiro: number; i: number }) {
  const cubo = useRef<HTMLSpanElement>(null), caja = useRef<HTMLSpanElement>(null)
  const [x, y] = CARA[valor]!
  useEffect(() => {
    if (!tiro) return
    const s = i ? 1 : -1, llega = { duration: 820, easing: 'cubic-bezier(.16, .8, .3, 1)' }
    cubo.current?.animate([{ transform: `rotateX(${x - 720 - i * 90}deg) rotateY(${y + s * 630}deg) rotateZ(${s * 200}deg)` }, { transform: `rotateX(${x}deg) rotateY(${y}deg) rotateZ(0deg)` }], llega)
    caja.current?.animate([
      { transform: `translate(${s * -60}%, 190%) scale(1.25)`, easing: 'cubic-bezier(.2, .7, .4, 1)' },
      { transform: `translate(${s * 14}%, -46%) scale(1.3)`, offset: 0.38, easing: 'cubic-bezier(.5, 0, .8, .5)' },
      { transform: 'translate(0, 0) scale(1)', offset: 0.7, easing: 'cubic-bezier(.2, .6, .5, 1)' },
      { transform: 'translate(0, -14%) scale(1.03)', offset: 0.83 }, { transform: 'none' },
    ], { duration: 820 })
    const t = setTimeout(() => { sonar('chocar') }, 560 + i * 90)
    return () => clearTimeout(t)
  }, [tiro])
  return (
    <span class="dl" ref={caja}><i class="dl-sombra" /><span class="dl-cubo" ref={cubo} style={{ transform: `rotateX(${x}deg) rotateY(${y}deg)` }}>
      {[1, 2, 3, 4, 5, 6].map(n => <span key={n} class={`dl-cara c${n}`}>{PUNTOS[n]!.map(p => <i key={p} style={{ gridArea: `${Math.ceil(p / 3)} / ${((p - 1) % 3) + 1}` }} />)}</span>)}
    </span></span>
  )
}

/** Los dos dados sobre el mapa. Si me toca, se lanzan deslizando el dedo o con un toque. */
export function Dados({ valores, tiro, alLanzar, enviando = false }: { valores: [number, number] | null; tiro: number; alLanzar?: ((g: Gesto) => void) | undefined; enviando?: boolean }) {
  const dedo = useRef<{ x: number; y: number; t: number } | null>(null)
  const [mano, setMano] = useState(false)
  const v = valores ?? [6, 3]
  const soltar = (e: PointerEvent) => {
    const d = dedo.current
    dedo.current = null
    setMano(false)
    if (!d || !alLanzar) return
    const dx = e.clientX - d.x, dy = d.y - e.clientY, vel = Math.hypot(dx, dy) / Math.max(40, e.timeStamp - d.t)
    vibrar(18)
    alLanzar({ fuerza: Math.min(1, 0.35 + vel / 2), angulo: Math.max(-40, Math.min(40, (Math.atan2(dx, Math.max(30, dy)) * 180) / Math.PI)) })
  }
  const dados = v.map((n, i) => <Dado key={i} valor={n} tiro={tiro} i={i} />)
  return alLanzar || enviando ? (
    <button type="button" class={`dados-linea listos${mano || enviando ? ' agita' : ''}`} aria-label="Lanzar los dados" disabled={enviando}
      onPointerDown={e => { dedo.current = { x: e.clientX, y: e.clientY, t: e.timeStamp }; setMano(true); sonar('chocar'); e.currentTarget.setPointerCapture(e.pointerId) }}
      onPointerUp={soltar} onPointerCancel={() => { dedo.current = null; setMano(false) }}
      onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); alLanzar?.({ fuerza: 0.6, angulo: 0 }) } }}>{dados}</button>
  ) : <span class="dados-linea" role="img" aria-label={valores ? `Salió ${v[0]} y ${v[1]}` : 'Dados'}>{dados}</span>
}
