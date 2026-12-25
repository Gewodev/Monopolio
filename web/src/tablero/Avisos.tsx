import { useEffect, useState } from 'preact/hooks'
import { casillas, cima, economia, faseDelTurno, grupos, propiedad, type Estado, type Lote } from '@soles/motor'
import { colorDe, soles } from '../comun/catalogo.ts'
import { Anfitrion } from '../comun/Anfitrion.tsx'
import type { MesaTablero } from '../comun/contrato.ts'
import { Icono } from '../comun/Icono.tsx'
import { Retrato } from '../comun/Retrato.tsx'
import { Disco } from './Placas.tsx'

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
  const f = faseDelTurno(estado)
  // Dos negocian mientras el turno sigue
  const encima = cima(estado), aparte = encima.tipo === 'trato' && f.tipo !== 'trato' ? encima : null
  const quien = (id: string) => asientos.find(a => a.id === id)
  const Nombre = ({ id }: { id: string }) => <strong style={{ '--c': colorDe(quien(id)?.color ?? '').hex, '--t': colorDe(quien(id)?.color ?? '').tinta }}>{quien(id)?.nombre ?? 'El banco'}</strong>
  const turno = estado.jugadores[estado.turno]!
  const Lista = ({ l }: { l: Lote }) => (
    <ul class="lote">
      {l.dinero > 0 && <li class="plata">{soles(l.dinero)}</li>}
      {l.casillas.map(c => { const p = propiedad(c), g = p.tipo === 'predio' ? grupos[p.grupo] : null; return <li key={c} style={g ? { '--g': g.color, '--gt': '#fff' } : undefined}>{p.nombre}</li> })}
      {l.salvoconductos > 0 && <li>Salir libre{l.salvoconductos > 1 ? ` × ${l.salvoconductos}` : ''}</li>}
      {!l.dinero && !l.casillas.length && !l.salvoconductos && <li>Nada</li>}
    </ul>
  )
  const Cara = ({ id }: { id: string }) => { const a = quien(id); return a ? <Disco asiento={a} /> : null }

  let aviso = null
  if (!animando) switch (f.tipo) {
    case 'tirar': aviso = <><Cara id={turno.id} /><p><Nombre id={turno.id} /> {turno.comisaria !== null ? 'busca salir de la Comisaría' : estado.dobles ? 'sacó dobles y lanza otra vez' : 'lanza los dados desde su celular'}</p></>; break
    case 'administrar': aviso = <><Cara id={turno.id} /><p><Nombre id={turno.id} /> puede construir, negociar o terminar</p></>; break
    case 'decidirCompra': {
      const { precio } = propiedad(f.casilla)
      const alcanza = turno.efectivo >= precio
      aviso = (
        <>
          <Cara id={turno.id} />
          <p><Nombre id={turno.id} /> decide</p>
          <ul class="opciones-mesa">
            <li class={alcanza ? 'si' : 'no-puede'}><b>Comprar por {soles(precio)}</b><span>{alcanza ? `Le quedan ${soles(turno.efectivo - precio)}` : `Solo tiene ${soles(turno.efectivo)}`}</span></li>
            <li><b>{estado.config.subastas ? 'Subastar' : 'Dejarla libre'}</b><span>{estado.config.subastas ? 'Pujan todos' : 'Nadie la compra'}</span></li>
          </ul>
        </>
      )
      break
    }
    case 'subasta': aviso = (
      <div class="remate">
        <small>Subasta</small>
        <h2>{f.objeto.clase === 'propiedad' ? casillas[f.objeto.casilla]!.nombre : f.objeto.clase === 'casa' ? 'La última casa' : 'El último hotel'}</h2>
        <output key={f.puja} class={f.lider ? '' : 'desde'}>{f.lider ? soles(f.puja) : `Desde ${soles(economia.subastaMinima)}`}</output>
        <ul>{f.enPie.map(id => { const a = quien(id); return a && <li key={id} class={id === f.lider ? 'gana' : ''}><Retrato ficha={a.ficha} acabado={a.acabado} color={a.color} nombre={a.nombre} /><span>{a.nombre}</span><small>{id === f.lider ? 'Va ganando' : soles(estado.jugadores.find(j => j.id === id)?.efectivo ?? 0)}</small></li> })}</ul>
      </div>
    ); break
    case 'deuda': aviso = <><Anfitrion pose="pobre" clase="aviso-chuto" /><p><Nombre id={f.deudor} /> debe {soles(f.partes.reduce((s, p) => s + p.monto, 0))} {f.partes.length === 1 && quien(f.partes[0]!.a) ? <>a <Nombre id={f.partes[0]!.a} /></> : f.partes.length > 1 ? 'a los demás' : 'al banco'} y está reuniendo el dinero</p></>; break
    case 'trato': aviso = (
      <div class="oferta">
        <div><Cara id={f.de} /><p><Nombre id={f.de} /> da</p><Lista l={f.doy} /></div>
        <Icono nombre="tratos" tam={40} />
        <div><Cara id={f.para} /><p><Nombre id={f.para} /> da</p><Lista l={f.recibo} /></div>
      </div>
    ); break
    case 'colocar': aviso = <><Anfitrion pose="obra" clase="aviso-chuto" /><p><Nombre id={f.jugador} /> elige dónde poner su {f.clase}</p></>; break
  }
  const quedan = limites.decision === null || animando ? null : Math.max(0, Math.ceil((limites.decision - ahora) / 1000))
  const resto = limites.partida === null ? null : Math.max(0, Math.ceil((limites.partida - ahora) / 60_000))

  return (
    <>
      {aviso && <div class={`aviso ${f.tipo}`} key={`${f.tipo}-${estado.turno}`} role="status">{aviso}{quedan !== null && <span class={`cuenta${quedan <= 10 ? ' apura' : ''}`} aria-label={`Quedan ${quedan} segundos`}>{quedan}</span>}</div>}
      {aparte && !animando && <p class="trato-aparte" role="status"><Icono nombre="tratos" tam={24} /><Nombre id={aparte.de} /> y <Nombre id={aparte.para} /> negocian</p>}
      {(resto !== null || estado.tiempoAgotado) && <p class="reloj-mesa">{estado.tiempoAgotado ? 'Última ronda' : `${resto} min`}</p>}
      {/* En una subasta con reloj nadie espera al ausente: sale solo al vencer el tiempo */}
      {ausente && ausente === falta && !animando && !(f.tipo === 'subasta' && limites.decision !== null) && (
        <section class="ausente" role="alertdialog" aria-label="Jugador sin conexión">
          <p>Esperamos a <Nombre id={ausente} />, que perdió la conexión. Al abrir su celular vuelve solo.</p>
          <div>
            <button class="boton accion" onClick={() => mesa.jugarPor(ausente)}>Jugar por su turno</button>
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
