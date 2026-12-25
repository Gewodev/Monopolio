import { useEffect, useRef } from 'preact/hooks'
import { Titulo } from '../comun/Cartas.tsx'
import { ajustes } from '../comun/ajustes.ts'
import { sonar, vibrar } from '../comun/sonido.ts'

/** Dónde estaba el título en la pantalla de compra: de ahí sale la carta hacia el archivador. */
let origen: DOMRect | null = null
export const recordarOrigen = (r: DOMRect | undefined): void => { origen = r ?? null }

/** Cuánto dura guardar una carta, con el asiento del lomo incluido. */
export const ARCHIVAR = 900

/** La carta recién ganada viaja a su lugar y se mete detrás de las demás hasta que solo asoma su lomo. */
export function Archivar({ id }: { id: number }) {
  const caja = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = caja.current, lomo = document.querySelector<HTMLElement>('.lomo.llega')
    const desde = origen
    origen = null
    if (!el || !lomo || ajustes.value.movimiento || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    lomo.scrollIntoView({ block: 'center' })
    const meta = lomo.getBoundingClientRect()
    const w = desde?.width ?? Math.min(innerWidth * 0.5, innerHeight * 0.4)
    const x0 = desde?.left ?? (innerWidth - w) / 2, y0 = desde?.top ?? innerHeight * 0.2
    el.style.width = `${w}px`
    const k = Math.min(1, (meta.width * 0.8) / w), alto = w * 1.6
    const x1 = meta.left + (meta.width - w * k) / 2
    const mover = (x: number, y: number, giro: number, e: number) => `translate(${x}px, ${y}px) rotate(${giro}deg) scale(${e})`
    // Se levanta, cae sobre su grupo y baja por detrás: el recorte sigue el borde de arriba del lomo.
    const viaje = el.animate([
      { transform: mover(x0, y0, 0, 1), opacity: 1, easing: 'cubic-bezier(.23, 1, .32, 1)' },
      { transform: mover(x0 + (x1 - x0) * 0.2, y0 - 18, -4, 1.04), opacity: 1, offset: 0.2, easing: 'cubic-bezier(.77, 0, .175, 1)' },
      { transform: mover(x1, meta.top - alto * k * 0.55, 0, k), opacity: 1, offset: 0.68, easing: 'cubic-bezier(.32, .72, 0, 1)' },
      { transform: mover(x1, meta.top, 0, k), opacity: 1 },
    ], { duration: 760, fill: 'both' })
    const corte = el.animate([
      { clipPath: 'inset(-20% -20% -20%)' }, { clipPath: 'inset(-20% -20% -4%)', offset: 0.5 },
      { clipPath: 'inset(-20% -20% 45%)', offset: 0.68, easing: 'cubic-bezier(.32, .72, 0, 1)' }, { clipPath: 'inset(-20% -20% 100%)' },
    ], { duration: 760, fill: 'both' })
    const asiento = lomo.animate([
      { transform: 'translateY(0)', easing: 'cubic-bezier(.23, 1, .32, 1)' },
      { transform: 'translateY(7px)', offset: 0.4, easing: 'cubic-bezier(.3, 1.5, .5, 1)' },
      { transform: 'none' },
    ], { duration: 260, delay: 640 })
    const golpe = setTimeout(() => { sonar('toque'); vibrar(18) }, 660)
    return () => { viaje.cancel(); corte.cancel(); asiento.cancel(); clearTimeout(golpe) }
  }, [])
  return <div ref={caja} class="archivar" aria-hidden="true"><Titulo id={id} /></div>
}
