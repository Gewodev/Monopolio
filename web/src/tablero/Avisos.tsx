import { useEffect, useRef, useState } from 'preact/hooks'
import { casillas, cima, deTurno, economia, faltanPorJugar, faseDelTurno, propiedad, tratoDeOtros, tratosPendientes, type Estado } from '@soles/motor'
import { colorDe, soles } from '../comun/catalogo.ts'
import { Anfitrion } from '../comun/Anfitrion.tsx'
import type { MesaTablero } from '../comun/contrato.ts'
import { Retrato } from '../comun/Retrato.tsx'
import { HoraDeCambios, MesaDeCambios, Suceso, TratoAparte } from './EscenaTrato.tsx'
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
  // La mesa de cambio va a pantalla llena. Si negocian a espaldas de quien juega, o falta decidir una compra, etiquetas: la jugada manda
  const suceso = mesa.porContar.value[0], tratos = animando || suceso ? [] : tratosPendientes(estado)
  const alLado = (t: typeof tratos[number]) => f.tipo === 'decidirCompra' || (estado.config.tratosEnTurnoAjeno !== false && tratoDeOtros(estado, t))
  const enMesa = tratos.filter(t => !alLado(t)), aparte = tratos.filter(alLado)
  /** Lo que ya se anunció: cada negociación, una sola vez aunque haya contraofertas. */
  const anunciados = useRef(new Set<string>())
  const [hora, setHora] = useState(false)
  const permiso = estado.tratosPermitidos ? `hora-${estado.partida}-${estado.numeroTurno}` : null
  useEffect(() => {
    if (!permiso) return setHora(false)
    if (animando || anunciados.current.has(permiso)) return
    anunciados.current.add(permiso)
    setHora(true)
  }, [permiso, animando])
  const quien = (id: string) => asientos.find(a => a.id === id)
  const Nombre = ({ id }: { id: string }) => <strong style={{ '--c': colorDe(quien(id)?.color ?? '').hex, '--t': colorDe(quien(id)?.color ?? '').tinta }}>{quien(id)?.nombre ?? 'El banco'}</strong>
  const turno = estado.jugadores[estado.turno]!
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
    case 'colocar': aviso = <><Anfitrion pose="obra" clase="aviso-chuto" /><p><Nombre id={f.jugador} /> elige dónde poner su {f.clase}</p></>; break
  }
  // Con la mesa de cambio abierta y nada más por decidir, la escena ya dice a quién se espera
  if (enMesa.length && f.tipo === 'administrar') aviso = null
  const quedan = limites.decision === null || animando ? null : Math.max(0, Math.ceil((limites.decision - ahora) / 1000))
  // Sigue lo que ya se vio: si no, la etiqueta se adelanta a la animación
  const visto = mesa.mostrado.value ?? estado, faltan = faltanPorJugar(visto).length, enJuego = cima(estado).tipo !== 'fin'
  const resto = limites.partida === null ? null : Math.max(0, Math.ceil((limites.partida - ahora) / 60_000))

  return (
    <>
      {aviso && <div class={`aviso ${f.tipo}`} key={`${f.tipo}-${estado.turno}`} role="status">{aviso}{quedan !== null && <span class={`cuenta${quedan <= 10 ? ' apura' : ''}`} aria-label={`Quedan ${quedan} segundos`}>{quedan}</span>}</div>}
      {hora && !animando && !suceso ? <HoraDeCambios asiento={quien(deTurno(estado).id)} alTerminar={() => setHora(false)} />
        : enMesa.length > 0 && <MesaDeCambios tratos={enMesa} estado={estado} asientos={asientos} quedan={aviso ? null : quedan} anunciados={anunciados.current} />}
      {aparte.length > 0 && <div class="tratos-aparte">{aparte.map(t => <TratoAparte key={t.id} trato={t} asientos={asientos} />)}</div>}
      {suceso && <Suceso key={suceso.id} trato={suceso} estado={estado} asientos={asientos} apartado={false} alTerminar={() => mesa.contado(suceso.id)} />}
      {enJuego && (resto !== null || faltan > 0) && <p key={faltan === 1 ? 'fin' : faltan ? 'ronda' : 'min'} class={`reloj-mesa${faltan ? ' ultima' : ''}`}>{faltan === 1 ? 'Última jugada' : faltan ? `Última ronda: quedan ${faltan} turnos` : `${resto} min`}</p>}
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
