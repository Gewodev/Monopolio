import { useEffect, useRef, useState } from 'preact/hooks'
import type { Asiento } from '../comun/contrato.ts'
import type { JSX } from 'preact'
import { Billete } from '../comun/Cartas.tsx'
import { Casa, Hotel } from '../comun/Obra.tsx'
import { soles } from '../comun/catalogo.ts'
import { ajustes } from '../comun/ajustes.ts'
import { desglosar } from './Dinero.tsx'
import { Disco, tono } from './piezas.tsx'
import { Icono } from './iconos.tsx'

/** Cifra que cuenta hacia arriba o abajo hasta el valor nuevo. Con movimiento reducido salta directo. */
export function Contador({ valor }: { valor: number }) {
  const [mostrado, setMostrado] = useState(valor)
  const ultimo = useRef(valor)
  useEffect(() => {
    const desde = ultimo.current
    if (desde === valor || ajustes.value.movimiento) {
      ultimo.current = valor
      setMostrado(valor)
      return
    }
    const t0 = performance.now()
    const dur = 650
    let raf = 0
    const paso = (t: number) => {
      const k = Math.min(1, (t - t0) / dur)
      const e = 1 - (1 - k) ** 3
      const v = Math.round(desde + (valor - desde) * e)
      ultimo.current = v
      setMostrado(v)
      if (k < 1) raf = requestAnimationFrame(paso)
    }
    raf = requestAnimationFrame(paso)
    // Red de seguridad: sin fotogramas (pestaña en segundo plano) la cifra igual llega al valor.
    const fin = setTimeout(() => {
      ultimo.current = valor
      setMostrado(valor)
    }, dur + 80)
    return () => {
      cancelAnimationFrame(raf)
      clearTimeout(fin)
    }
  }, [valor])
  return <>{soles(mostrado)}</>
}

interface Props {
  asiento: Asiento | undefined
  nombre: string
  estado: string
  /** Tengo algo que hacer ahora. */
  toca: boolean
  efectivo: number
  cuenta: { terrenos: number; casas: number; hoteles: number; salvos: number }
  delta: { id: number; monto: number } | null
  onAjustes: () => void
  onBilletera: () => void
}

/** Hasta tres billetes, de mayor a menor, que asoman junto a la cifra. */
function asomados(total: number): number[] {
  const out: number[] = []
  for (const [v, n] of [...desglosar(total)].sort((a, b) => b[0] - a[0])) if (v >= 10) for (let i = 0; i < n && out.length < 3; i++) out.push(v)
  return [...new Set(out)].length === 1 ? out : [...desglosar(total).keys()].filter(v => v >= 10).sort((a, b) => b - a).slice(0, 3)
}

/** Panel del jugador: su color, su ficha, su dinero con los billetes asomando y lo que ha reunido. */
export function Cabecera({ asiento, nombre, estado, toca, efectivo, cuenta, delta, onAjustes, onBilletera }: Props) {
  return (
    <header class="cabecera" style={tono(asiento)}>
      <div class="cabecera-quien">
        <Disco a={asiento} tam={52} />
        <div><p class="nombre">{nombre}</p><p class={toca ? 'chip-turno' : 'cabecera-estado'}>{estado}</p></div>
        <button class="redondo" type="button" aria-label="Ajustes y perfil" onClick={onAjustes}><Icono nombre="ajustes" /></button>
      </div>
      <button type="button" class="cabecera-dinero" aria-label={`Tu dinero: ${soles(efectivo)}. Abrir la billetera`} onClick={onBilletera}>
        <span class="cifra"><small>Tu dinero</small><b><Contador valor={efectivo} /></b></span>
        <span class="asoman" aria-hidden="true">{asomados(efectivo).map((v, i) => <span key={v * 10 + i} style={{ '--i': i }}><Billete valor={v} chico /></span>)}</span>
        {delta && <span key={delta.id} class={`delta ${delta.monto > 0 ? 'sube' : 'baja'}`} aria-hidden="true">{delta.monto > 0 ? '+' : '−'} {soles(Math.abs(delta.monto))}</span>}
      </button>
      <dl class="contadores">
        <Cuenta icono={<Icono nombre="cartas" tam={26} />} n={cuenta.terrenos} que="Terrenos" />
        <Cuenta icono={<Casa alto={26} />} n={cuenta.casas} que="Casas" />
        <Cuenta icono={<Hotel alto={26} />} n={cuenta.hoteles} que="Hoteles" />
        <Cuenta icono={<Icono nombre="llave" tam={26} />} n={cuenta.salvos} que="Salir libre" />
      </dl>
    </header>
  )
}

const Cuenta = ({ icono, n, que }: { icono: JSX.Element; n: number; que: string }) => (
  <div class={n ? '' : 'cero'}><dt>{que}</dt><dd>{icono}<b key={n}>{n}</b></dd></div>
)
