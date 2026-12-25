import { useEffect, useState } from 'preact/hooks'
import { economia, type Estado, type Lote, type Trato } from '@soles/motor'
import { fotoDe } from '../comun/Cartas.tsx'
import { colorDe, soles } from '../comun/catalogo.ts'
import type { Asiento } from '../comun/contrato.ts'
import { Icono } from '../comun/Icono.tsx'
import { costoDe, gruposQueCierra, oportunidades, valorCarta, valorLote } from '../jugador/cuentas.ts'
import { lugar, serieDe, unir } from '../jugador/util.ts'
import { Disco } from './Placas.tsx'
import './trato.css'

const TOPE_FILAS = 5
const tono = (a: Asiento | undefined) => { const c = colorDe(a?.color ?? ''); return { '--c': c.hex, '--t': c.tinta } }

/** Lo que pone uno: cada cosa con su precio y lo que le costó. */
function Bandeja({ de, lote, trae, estado, lado }: { de: Asiento; lote: Lote; trae: Lote; estado: Estado; lado: 'izq' | 'der' }) {
  const filas = lote.casillas.length + Number(lote.dinero > 0) + Number(lote.salvoconductos > 0)
  const caben = lote.casillas.slice(0, TOPE_FILAS - (filas - lote.casillas.length))
  const mas = lote.casillas.length - caben.length
  const completa = gruposQueCierra(estado, trae.casillas, de.id, lote.casillas)
  return (
    <section class={`trueque-lado ${lado}`} style={tono(de)}>
      <header><Disco asiento={de} /><p><b>{de.nombre}</b><span>entrega</span></p><strong>{soles(valorLote(estado, lote))}</strong></header>
      <ul>
        {lote.dinero > 0 && <li class="plata"><Icono nombre="monedas" tam={30} /><p><b>Dinero</b></p><strong>{soles(lote.dinero)}</strong></li>}
        {caben.map(c => <li key={c} class="terreno" style={{ '--g': serieDe(c).color }}><img src={fotoDe(c, true)} alt="" /><p><b>{lugar(c)}</b><span>{costoDe(estado, c) || serieDe(c).nombre}</span></p><strong>{soles(valorCarta(estado, c))}</strong></li>)}
        {mas > 0 && <li class="mas"><p><b>y {mas === 1 ? '1 terreno' : `${mas} terrenos`} más</b></p></li>}
        {lote.salvoconductos > 0 && <li><Icono nombre="llave" tam={30} /><p><b>Salir libre{lote.salvoconductos > 1 ? ` × ${lote.salvoconductos}` : ''}</b></p><strong>{soles(economia.fianza * lote.salvoconductos)}</strong></li>}
        {!filas && <li class="mas"><p><b>Nada</b></p></li>}
      </ul>
      {completa.length > 0 && <footer>Completaría {unir(completa.map(s => s.nombre))}</footer>}
    </section>
  )
}

/** Ideas para quienes solo miran: qué le falta a cada uno y quién lo tiene. */
export function ideasPara(e: Estado, trato: Trato): string[] {
  const enJuego = [...trato.doy.casillas, ...trato.recibo.casillas]
  const nombre = (id: string) => e.jugadores.find(j => j.id === id)?.nombre ?? ''
  const suyas = e.jugadores.filter(j => j.activo && j.id !== trato.de && j.id !== trato.para).flatMap(j => {
    const o = oportunidades(e, j.id).find(o => !o.cartas.some(c => enJuego.includes(c)))
    return o ? [`${j.nombre}: ${nombre(o.de)} tiene ${unir(o.cartas.map(lugar))}. ${o.faltan ? 'Te acerca a completar' : 'Con eso completas'} ${o.serie.nombre}.`] : []
  })
  return [...suyas, 'Un grupo completo cobra más y ya deja construir.', 'Mira en tu celular a quién le falta una carta que tú tienes.']
}

function Ideas({ estado, trato }: { estado: Estado; trato: Trato }) {
  const [i, setI] = useState(0)
  const ideas = ideasPara(estado, trato)
  useEffect(() => { const t = setInterval(() => setI(n => n + 1), 6500); return () => clearInterval(t) }, [])
  return <aside class="trueque-ideas"><b>Mientras tanto, piensa en tu próximo cambio</b><p key={i}>{ideas[i % ideas.length]}</p></aside>
}

/** Un cambio de quien tiene el turno: el signo al centro y lo que entrega cada uno a su lado. */
export function EscenaTrato({ trato, estado, asientos, quedan }: { trato: Trato; estado: Estado; asientos: Asiento[]; quedan: number | null }) {
  const de = asientos.find(a => a.id === trato.de), para = asientos.find(a => a.id === trato.para)
  if (!de || !para) return null
  return (
    <div class="trueque" role="status">
      <Bandeja de={de} lote={trato.doy} trae={trato.recibo} estado={estado} lado="izq" />
      <div class="trueque-centro">
        <span class="trueque-signo" aria-hidden="true"><i /><i /></span>
        <p><span><b>{para.nombre}</b> decide en su celular</span>{quedan !== null && <span class={`cuenta${quedan <= 10 ? ' apura' : ''}`} aria-label={`Quedan ${quedan} segundos`}>{quedan}</span>}</p>
      </div>
      <Bandeja de={para} lote={trato.recibo} trae={trato.doy} estado={estado} lado="der" />
      <Ideas estado={estado} trato={trato} />
    </div>
  )
}

/** Un cambio entre otros dos mientras el turno sigue: chico y a un lado, para no tapar los dados ni la ficha. */
export function TratoAparte({ trato, asientos }: { trato: Trato; asientos: Asiento[] }) {
  const de = asientos.find(a => a.id === trato.de), para = asientos.find(a => a.id === trato.para)
  return de && para ? <div class="trato-aparte" role="status"><span><Disco asiento={de} /><Icono nombre="tratos" tam={24} /><Disco asiento={para} /></span><p>{de.nombre} y {para.nombre} negocian aparte. El turno sigue.</p></div> : null
}
