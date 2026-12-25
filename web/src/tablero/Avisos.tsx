import { useEffect, useState } from 'preact/hooks'
import { casillas, cima, economia, propiedad, type Estado, type Lote } from '@soles/motor'
import { colorDe, soles } from '../comun/catalogo.ts'
import { Anfitrion } from '../comun/Anfitrion.tsx'
import type { MesaTablero } from '../comun/contrato.ts'
import { Retrato } from '../comun/Retrato.tsx'

function useAhora(activo: boolean) {
  const [t, setT] = useState(Date.now())
  useEffect(() => {
    if (!activo) return
    const id = setInterval(() => setT(Date.now()), 250)
    return () => clearInterval(id)
  }, [activo])
  return t
}

/** Banda central: qué está pasando y a quién se espera. Se lee desde cualquier lado de la mesa. */
export function Avisos({ mesa, estado }: { mesa: MesaTablero; estado: Estado }) {
  const { asientos } = mesa.info.value
  const limites = mesa.limites.value
  const ausentes = mesa.ausentes.value
  const ahora = useAhora(limites.decision !== null || limites.partida !== null)
  const animando = mesa.animando.value
  // Un parpadeo del Wi-Fi no debe interrumpir la mesa: se avisa si la ausencia dura.
  const falta = ausentes[0] ?? null
  const [ausente, setAusente] = useState<string | null>(null)
  useEffect(() => {
    if (!falta) { setAusente(null); return }
    const t = setTimeout(() => setAusente(falta), 4000)
    return () => clearTimeout(t)
  }, [falta])
  const f = cima(estado)
  const quien = (id: string) => asientos.find(a => a.id === id)
  const Nombre = ({ id }: { id: string }) => <strong style={{ '--c': colorDe(quien(id)?.color ?? '').hex, '--t': colorDe(quien(id)?.color ?? '').tinta }}>{quien(id)?.nombre ?? 'El banco'}</strong>
  const turno = estado.jugadores[estado.turno]!
  const lote = (l: Lote) => [...l.casillas.map(c => casillas[c]!.nombre), ...(l.dinero ? [soles(l.dinero)] : []), ...(l.salvoconductos ? [`${l.salvoconductos} salvoconducto${l.salvoconductos > 1 ? 's' : ''}`] : [])].join(', ')

  const Cara = ({ id }: { id: string }) => { const a = quien(id); return a ? <Retrato ficha={a.ficha} acabado={a.acabado} color={a.color} nombre={a.nombre} /> : null }

  let aviso = null
  if (!animando) switch (f.tipo) {
    case 'tirar': aviso = <><Cara id={turno.id} /><p><Nombre id={turno.id} /> {turno.comisaria !== null ? 'busca salir de la Comisaría' : estado.dobles ? 'sacó dobles y tira otra vez' : 'lanza los dados desde su celular'}</p></>; break
    case 'administrar': aviso = <><Cara id={turno.id} /><p><Nombre id={turno.id} /> puede construir, negociar o terminar</p></>; break
    case 'decidirCompra': {
      const { precio } = propiedad(f.casilla)
      const alcanza = turno.efectivo >= precio
      aviso = (
        <>
          <Anfitrion pose={alcanza ? 'piensa' : 'pobre'} clase="aviso-chuto" />
          <div class="compra">
            <p><Nombre id={turno.id} /> {alcanza ? 'está decidiendo…' : `tiene ${soles(turno.efectivo)}: no le alcanza`}</p>
            <ul>
              <li class={`si${alcanza ? '' : ' no-puede'}`}><b>Comprar</b><span>{soles(precio)}{alcanza ? `, le quedan ${soles(turno.efectivo - precio)}` : ''}</span></li>
              <li><b>{estado.config.subastas ? 'Que se remate' : 'Dejarla libre'}</b><span>{estado.config.subastas ? 'pujan todos' : 'nadie la compra'}</span></li>
            </ul>
          </div>
          <Cara id={turno.id} />
        </>
      )
      break
    }
    case 'subasta': aviso = (
      <>
        <Anfitrion pose="remate" clase="aviso-chuto" />
        <div class="remate">
          <span>{f.objeto.clase === 'propiedad' ? casillas[f.objeto.casilla]!.nombre : f.objeto.clase === 'casa' ? 'La última casa' : 'El último hotel'}</span>
          <output key={f.puja}>{f.lider ? soles(f.puja) : `Desde ${soles(economia.subastaMinima)}`}</output>
          <ul>{f.enPie.map(id => <li key={id} class={id === f.lider ? 'gana' : ''}><Cara id={id} /><b>{quien(id)?.nombre}</b><small>{soles(estado.jugadores.find(j => j.id === id)?.efectivo ?? 0)}</small></li>)}</ul>
        </div>
      </>
    ); break
    case 'deuda': aviso = <><Anfitrion pose="pobre" clase="aviso-chuto" /><p><Nombre id={f.deudor} /> debe <b>{soles(f.partes.reduce((s, p) => s + p.monto, 0))}</b> {f.partes.length === 1 && quien(f.partes[0]!.a) ? <>a <Nombre id={f.partes[0]!.a} /></> : f.partes.length > 1 ? 'a los demás' : 'al banco'} y está reuniendo el dinero</p></>; break
    case 'trato': aviso = (
      <div class="oferta">
        <div><Cara id={f.de} /><p><Nombre id={f.de} /> da</p><b>{lote(f.doy) || 'Nada'}</b></div>
        <svg viewBox="0 0 48 48" width="48" height="48" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 17h34l-9-9M42 31H8l9 9" /></svg>
        <div><Cara id={f.para} /><p><Nombre id={f.para} /> da</p><b>{lote(f.recibo) || 'Nada'}</b></div>
      </div>
    ); break
    case 'colocar': aviso = <><Anfitrion pose="obra" clase="aviso-chuto" /><p><Nombre id={f.jugador} /> elige dónde poner su {f.clase}</p></>; break
  }
  const quedan = limites.decision === null || animando ? null : Math.max(0, Math.ceil((limites.decision - ahora) / 1000))
  const resto = limites.partida === null ? null : Math.max(0, Math.ceil((limites.partida - ahora) / 60_000))

  return (
    <>
      {aviso && <div class={`aviso ${f.tipo}`} key={`${f.tipo}-${estado.turno}`} role="status">{aviso}{quedan !== null && <span class={`cuenta${quedan <= 10 ? ' apura' : ''}`} aria-label={`Quedan ${quedan} segundos`}>{quedan}</span>}</div>}
      {(resto !== null || estado.tiempoAgotado) && <p class="reloj-mesa">{estado.tiempoAgotado ? 'Última ronda' : `${resto} min`}</p>}
      {ausente && ausente === falta && !animando && (
        <section class="ausente" role="alertdialog" aria-label="Jugador sin conexión">
          <p>Esperamos a <Nombre id={ausente} />, que perdió la conexión. Al abrir su celular vuelve solo.</p>
          <div>
            <button class="boton sol" onClick={() => mesa.jugarPor(ausente)}>Jugar por su turno</button>
            <Retirar mesa={mesa} id={ausente} />
          </div>
        </section>
      )}
    </>
  )
}

/** Retirar no se puede deshacer: pide un segundo toque. */
export function Retirar({ mesa, id }: { mesa: MesaTablero; id: string }) {
  const [seguro, setSeguro] = useState(false)
  useEffect(() => {
    if (!seguro) return
    const t = setTimeout(() => setSeguro(false), 4000)
    return () => clearTimeout(t)
  }, [seguro])
  return <button class={`boton ${seguro ? 'rojo' : 'noche'}`} onClick={() => (seguro ? mesa.retirar(id) : setSeguro(true))}>{seguro ? 'Sí, sacarlo' : 'Retirar'}</button>
}
