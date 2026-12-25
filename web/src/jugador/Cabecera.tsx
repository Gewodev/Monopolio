import { useEffect, useRef, useState } from 'preact/hooks'
import type { Asiento } from '../comun/contrato.ts'
import { colorDe, soles } from '../comun/catalogo.ts'
import { ajustes } from '../comun/ajustes.ts'
import { Retrato } from './retrato.tsx'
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
  efectivo: number
  debe: number | null
  delta: { id: number; monto: number } | null
  onAjustes: () => void
  onDeuda: () => void
}

/** Cabecera del color del jugador: su ficha, su nombre y su efectivo siempre a la vista. */
export function Cabecera({ asiento, nombre, efectivo, debe, delta, onAjustes, onDeuda }: Props) {
  const c = colorDe(asiento?.color ?? '')
  return (
    <header class="cabecera" style={{ '--c': c.hex, '--t': c.tinta }}>
      {asiento && <Retrato ficha={asiento.ficha} acabado={asiento.acabado} color={asiento.color} nombre={nombre} tam={62} />}
      <div class="cabecera-datos">
        <p class="nombre">{nombre}</p>
        <p class="saldo" aria-live="polite"><Contador valor={efectivo} /></p>
        {delta && <span key={delta.id} class={`delta ${delta.monto > 0 ? 'sube' : 'baja'}`} aria-hidden="true">{delta.monto > 0 ? '+' : '−'} {soles(Math.abs(delta.monto))}</span>}
      </div>
      {debe !== null && <button class="debe" type="button" onClick={onDeuda}>Debes<b>{soles(debe)}</b></button>}
      <button class="ajustes-btn" type="button" aria-label="Ajustes y perfil" onClick={onAjustes}><Icono nombre="ajustes" tam={26} /></button>
    </header>
  )
}
