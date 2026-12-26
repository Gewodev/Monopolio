import { useState } from 'preact/hooks'
import { Billete, Moneda } from '../comun/Cartas.tsx'
import { Anfitrion } from '../comun/Anfitrion.tsx'
import { soles } from '../comun/catalogo.ts'
import { Escena } from './piezas.tsx'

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

/** Un fajo por valor: al tocarlo se abre en abanico para contarlo. */
function Fajo({ valor, n, abierto, alTocar }: { valor: number; n: number; abierto: boolean; alTocar: () => void }) {
  const capas = Math.min(n, 6)
  return (
    <button type="button" class={`fajo${abierto ? ' abierto' : ''}`} aria-expanded={abierto} aria-label={`${n} ${n === 1 ? 'billete' : 'billetes'} de ${valor}: ${soles(n * valor)}`} onClick={alTocar}>
      <span class="fajo-pila">{Array.from({ length: capas }, (_, i) => <span key={i} style={{ '--i': i, '--m': i - (capas - 1) / 2 }}><Billete valor={valor} /></span>)}</span>
      <span class="fajo-cuenta"><small>{n} × {valor}</small><b>{soles(n * valor)}</b></span>
    </button>
  )
}

/** La billetera abierta: fajos de mayor a menor y el sencillo al final. */
export function Billetera({ efectivo, alCerrar }: { efectivo: number; alCerrar: () => void }) {
  const [abierto, setAbierto] = useState<number | null>(null)
  const cuentas = desglosar(efectivo)
  const sueltas = MONEDAS.filter(v => cuentas.get(v))
  return (
    <Escena titulo="Tu billetera" clase="billetera" alVolver={alCerrar} saldo={soles(efectivo)} alLado={efectivo > 0 && <div class="billetera-lado"><Anfitrion pose={efectivo >= 700 ? 'fortuna' : 'piensa'} quien="ella" /><p>Toca un fajo para contarlo</p></div>}>
      {efectivo <= 0 ? <div class="aparte"><Anfitrion pose="pobre" quien="el" /><h2>Sin un sol</h2><p>Vende casas o hipoteca una carta para tener efectivo.</p></div> : <>
        {BILLETES.filter(v => cuentas.get(v)).map(v => <Fajo key={v} valor={v} n={cuentas.get(v)!} abierto={abierto === v} alTocar={() => setAbierto(abierto === v ? null : v)} />)}
        {sueltas.length > 0 && <div class="monedero" aria-label={`Monedas: ${soles(sueltas.reduce((s, v) => s + v * cuentas.get(v)!, 0))}`}>
          {sueltas.flatMap(v => Array.from({ length: Math.min(4, cuentas.get(v)!) }, (_, i) => <span key={`${v}-${i}`} class="suelta"><Moneda valor={v} /></span>))}
          <span class="fajo-cuenta"><small>Monedas</small><b>{soles(sueltas.reduce((s, v) => s + v * cuentas.get(v)!, 0))}</b></span>
        </div>}
      </>}
    </Escena>
  )
}
