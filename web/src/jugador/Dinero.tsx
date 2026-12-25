import { useState } from 'preact/hooks'
import { soles } from '../comun/catalogo.ts'
import { Anfitrion } from '../comun/Anfitrion.tsx'

const BILLETES = [200, 100, 50, 20, 10] as const
const MONEDAS = [5, 2, 1] as const

/** Reparte el saldo como lo tendría alguien en la mano: algo de sencillo y el resto en billetes grandes. */
export function desglosar(total: number): Map<number, number> {
  const cuentas = new Map<number, number>()
  let resto = Math.max(0, Math.floor(total))
  const sencillo: [number, number][] = resto >= 700 ? [[10, 3], [20, 4], [50, 2], [100, 3]] : resto >= 200 ? [[10, 2], [20, 2], [50, 1]] : []
  for (const [v, n] of sencillo) { cuentas.set(v, n); resto -= v * n }
  for (const v of [...BILLETES, ...MONEDAS]) {
    const n = Math.floor(resto / v)
    if (n > 0) cuentas.set(v, (cuentas.get(v) ?? 0) + n)
    resto -= n * v
  }
  return cuentas
}

export const Billete = ({ valor }: { valor: number }) => <img class="billete" src={`/impreso/billete-${valor}.webp`} alt="" draggable={false} />
export const Moneda = ({ valor }: { valor: number }) => <img class="moneda" src={`/impreso/moneda-${valor}.webp`} alt="" draggable={false} />

/** Fajo con grosor: cada billete es una lámina desplazada en profundidad; al tocarlo se abre en abanico. */
function Fajo({ valor, n, abierto, alTocar }: { valor: number; n: number; abierto: boolean; alTocar: () => void }) {
  const capas = Math.min(n, abierto ? 7 : 9)
  return (
    <button type="button" class={`fajo${abierto ? ' abierto' : ''}`} aria-expanded={abierto} aria-label={`${n} ${n === 1 ? 'billete' : 'billetes'} de ${valor}: ${soles(n * valor)}`} onClick={alTocar}>
      <span class="fajo-pila" style={{ '--n': capas }}>{Array.from({ length: capas }, (_, i) => <span key={i} style={{ '--i': i, '--m': i - (capas - 1) / 2 }}><Billete valor={valor} /></span>)}</span>
      <span class="fajo-cuenta"><b>× {n}</b><span>{soles(n * valor)}</span></span>
    </button>
  )
}

/** Billetera abierta: fajos ordenados de mayor a menor y el sencillo en el monedero. */
export function Dinero({ efectivo }: { efectivo: number }) {
  const [abierto, setAbierto] = useState<number | null>(null)
  const cuentas = desglosar(efectivo)
  const hay = BILLETES.filter(v => cuentas.get(v))
  const sueltas = MONEDAS.filter(v => cuentas.get(v))
  if (efectivo <= 0) return <div class="pestana dinero sin-plata"><Anfitrion pose="pobre" /><h2>Sin un sol</h2><p>Vende casas o hipoteca un terreno para tener efectivo.</p></div>
  return (
    <div class="pestana dinero">
      <header class="billetera-total"><span>Tu efectivo</span><b>{soles(efectivo)}</b></header>
      <div class="billetera">
        {hay.map(v => <Fajo key={v} valor={v} n={cuentas.get(v)!} abierto={abierto === v} alTocar={() => setAbierto(abierto === v ? null : v)} />)}
        {sueltas.length > 0 && (
          <div class="monedero" aria-label="Monedas">
            {sueltas.map(v => <span key={v} class="pila">{Array.from({ length: Math.min(6, cuentas.get(v)!) }, (_, i) => <span key={i} style={{ '--i': i }}><Moneda valor={v} /></span>)}<b>× {cuentas.get(v)}</b></span>)}
          </div>
        )}
      </div>
    </div>
  )
}
