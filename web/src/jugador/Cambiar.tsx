import { useEffect, useState } from 'preact/hooks'
import { grupoConstruido, interes, propiedad, propiedadesDe, puedeProponer, revisar, revisarTrato, titulo, tratosPendientes, type Lote, type Opcion, type Trato, type Vista } from '@soles/motor'
import { Billete } from '../comun/Cartas.tsx'
import type { Asiento, MesaCelular } from '../comun/contrato.ts'
import { colorDe, soles } from '../comun/catalogo.ts'
import { FlechasCambio } from '../comun/FlechasCambio.tsx'
import { decirLote } from '../comun/narrar.ts'
import { Monton } from '../comun/Monton.tsx'
import { Retrato } from '../comun/Retrato.tsx'
import { Icono } from './iconos.tsx'
import { Escena, foto, Tacos, tono } from './piezas.tsx'
import { BORRADOR, type Borrador } from './borrador.ts'
import type { PropsEscena } from './Escenas.tsx'
import { billetesDe, costoDe, valorCarta } from './cuentas.ts'
import { cobraHoy, contar, lugar, nombreDe, opcion, serieDe, unir } from './util.ts'

const saldo = (v: Vista, id: string) => v.jugadores.find(j => j.id === id)?.efectivo ?? 0
/** Lo que cobra el banco por recibir cartas hipotecadas. */
const cargo = (v: Vista, l: Lote) => l.casillas.reduce((t, c) => t + (titulo(v, c).hipotecada ? interes(propiedad(c)) : 0), 0)
const vacio = (l: Lote) => !l.dinero && !l.casillas.length && !l.salvoconductos

/** La ficha entera sobre el color de su dueño, igual que en la pantalla grande. */
const Ficha = ({ a }: { a: Asiento | undefined }) => <span class="ficha-color" style={tono(a)}>{a && <Retrato ficha={a.ficha} acabado={a.acabado} color={a.color} nombre={a.nombre} />}</span>
const flechas = (a: Asiento | undefined, b: Asiento | undefined) => <FlechasCambio de={colorDe(a?.color ?? '').hex} para={colorDe(b?.color ?? '').hex} />

/** Un lado de la mesa: quién es y el montón de lo que pone, igual que en la pantalla grande. */
function Lado({ rotulo, quien, lote, vista, clase = '', vacia, alTocar }: { rotulo: string; quien: Asiento | undefined; lote: Lote; vista: Vista; clase?: string; vacia: string; alTocar?: () => void }) {
  const salvo = vista.jugadores.find(j => j.id === quien?.id)?.salvoconductos[0]
  const cuerpo = <>
    <span class="lado-quien"><Ficha a={quien} /><b>{rotulo}</b></span>
    <span class="lado-monton">{vacio(lote) ? <em>{vacia}</em> : <Monton lote={lote} salvo={salvo} />}</span>
  </>
  return alTocar ? <button type="button" class={`lado-mesa ${clase}`} onClick={alTocar}>{cuerpo}</button> : <div class={`lado-mesa ${clase}`}>{cuerpo}</div>
}

/** Lo que hay en un lado, pieza por pieza: el detalle que la pantalla grande no da. */
function Detalle({ lote, vista }: { lote: Lote; vista: Vista }) {
  return (
    <ul class="detalle">
      {lote.dinero > 0 && <li class="de-plata"><Billete valor={billetesDe(lote.dinero)[0]!} chico /><p><b>Dinero</b><strong>{soles(lote.dinero)}</strong></p></li>}
      {lote.casillas.map(c => {
        const { hipotecada } = titulo(vista, c)
        return <li key={c} class={hipotecada ? 'hipotecada' : ''} style={{ '--g': serieDe(c).color }}><img src={foto(c, true)} alt="" /><p><b>{lugar(c)}</b><strong>{soles(valorCarta(vista, c))}</strong><small>{hipotecada ? 'Hipotecada' : costoDe(vista, c)}</small></p></li>
      })}
      {lote.salvoconductos > 0 && <li class="de-llave"><Icono nombre="llave" tam={24} /><p><b>Salir libre{lote.salvoconductos > 1 ? ` × ${lote.salvoconductos}` : ''}</b><small>De la Comisaría</small></p></li>}
    </ul>
  )
}

/** Un trato sobre la mesa, visto desde quien lo mira: lo que da y lo que recibe, con el efectivo final. */
export function TratoLlegado({ mesa, vista, opciones, yo, asientos, jugar, alVolver, contraofertar, trato }: PropsEscena & { trato: Trato }) {
  const mio = trato.de === yo
  const otro = mio ? trato.para : trato.de
  const [doy, recibo] = mio ? [trato.doy, trato.recibo] : [trato.recibo, trato.doy]
  const a = asientos.find(x => x.id === otro), mia = asientos.find(x => x.id === yo)
  const nombre = nombreDe(vista, otro, yo)
  const pago = cargo(vista, recibo)
  const queda = saldo(vista, yo) - doy.dinero + recibo.dinero - pago
  const enviando = mesa.enviando.value
  const suyas = opciones.filter(o => 'trato' in o && o.trato === trato.id) // puede haber varios tratos a la vez
  const otros = tratosPendientes(vista).filter(t => t.para === yo && t.id !== trato.id).map(t => nombreDe(vista, t.de, yo))
  const aceptar = opcion(suyas, 'aceptarTrato'), rechazar = opcion(suyas, 'rechazarTrato'), contra = opcion(suyas, 'contraofertar'), retirar = opcion(suyas, 'retirarTrato')
  return (
    <Escena titulo={mio ? `Esperas a ${nombre}` : `${nombre} te propone`} clase="trato" alVolver={alVolver} mesa={mesa} saldo={soles(saldo(vista, yo))} estilo={tono(a)} pie={<>
      {otros.length > 0 && <p class="trato-otros">También te propone{otros.length > 1 ? 'n' : ''} un cambio {unir(otros)}</p>}
      {aceptar && <button class="boton accion principal" type="button" disabled={enviando} onClick={() => jugar(aceptar)}>Aceptar el trato</button>}
      {(contra || rechazar) && <div class="par">
        {contra && <button class="boton oscuro" type="button" onClick={() => contraofertar(trato.id)}>Cambiar algo</button>}
        {rechazar && <button class="boton contorno" type="button" disabled={enviando} onClick={() => jugar(rechazar)}>Rechazar</button>}
      </div>}
      {retirar && <button class="boton contorno" type="button" disabled={enviando} onClick={() => jugar(retirar)}>Retirar mi oferta</button>}
    </>}
      alLado={<p class="trato-final"><span>Tu dinero</span><s>{soles(saldo(vista, yo))}</s><Icono nombre="flecha" tam={18} /><b>{soles(queda)}</b>{pago > 0 && <small>Incluye {soles(pago)} al banco por recibir cartas hipotecadas.</small>}</p>}>
      <div class="mesa-cambio">
        <Lado rotulo="Das" quien={mia} lote={doy} vista={vista} vacia="Nada" />
        {flechas(mia, a)}
        <Lado rotulo="Recibes" quien={a} lote={recibo} vista={vista} vacia="Nada" clase="recibe" />
      </div>
      <div class="detalles"><Detalle lote={doy} vista={vista} /><Detalle lote={recibo} vista={vista} /></div>
    </Escena>
  )
}

/** Con quién se puede armar un trato. Se puede preparar en cualquier momento: lo que espera su turno es enviarlo. */
const destinosDe = (v: Vista, yo: string) => v.jugadores.filter(j => j.activo && j.id !== yo).map(j => j.id)
export const armando = (b: Borrador, v: Vista, yo: string): boolean => b.abierto && b.con !== null && destinosDe(v, yo).includes(b.con)

interface PropsCambiar { vista: Vista; opciones: Opcion[]; yo: string; asientos: Asiento[]; borrador: Borrador; setBorrador: (b: Borrador) => void }

/** Los tratos en los que participo y que no están ya en pantalla: se pueden ver, contestar o retirar sin esperar a nada. */
export function CambiosEnEspera({ vista, yo, menos, contestado = null, asientos, opciones, enviando, jugar, ver }: { vista: Vista; yo: string; /** El que ya está a pantalla llena. */ menos: number | null; /** El que acabo de contestar y el tablero todavía no cerró. */ contestado?: number | null; asientos: Asiento[]; opciones: Opcion[]; enviando: boolean; jugar: PropsEscena['jugar']; ver: (id: number) => void }) {
  const mios = [...tratosPendientes(vista), ...(vista.tratosEnEspera ?? [])].filter(t => t.id !== menos && t.id !== contestado && (t.de === yo || t.para === yo))
  return <>{mios.map(t => {
    const mio = t.de === yo, otro = mio ? t.para : t.de, nombre = nombreDe(vista, otro, yo)
    const enPausa = vista.tratosEnEspera?.some(x => x.id === t.id)
    const retirar = opciones.find(o => o.tipo === 'retirarTrato' && o.trato === t.id) as Extract<Opcion, { tipo: 'retirarTrato' }> | undefined
    const [doy, recibo] = mio ? [t.doy, t.recibo] : [t.recibo, t.doy]
    return (
      <section class="en-espera" key={t.id}>
        <Ficha a={asientos.find(a => a.id === otro)} />
        <p><b>{mio ? `${nombre} está viendo tu cambio` : `${nombre} te propone un cambio`}</b><small>{enPausa ? 'En pausa: sigue apenas se resuelva lo de la mesa' : `Das ${decirLote(doy)} por ${decirLote(recibo)}`}</small></p>
        {!enPausa && (mio ? retirar && <button type="button" class="boton oscuro" disabled={enviando} onClick={() => void jugar(retirar)}>Retirar</button> : <button type="button" class="boton oscuro" onClick={() => ver(t.id)}>Ver</button>)}
      </section>
    )
  })}</>
}

/** Quien tiene el turno deja que todos negocien hasta que termine. Va al lado de «Terminar», con menos peso. Nada si ya se puede. */
export function PermitirCambios({ opciones, enviando, jugar }: { opciones: Opcion[]; enviando: boolean; jugar: PropsEscena['jugar'] }) {
  const permitir = opcion(opciones, 'permitirTratos')
  return permitir ? <button type="button" class="boton contorno permitir" disabled={enviando} onClick={() => void jugar(permitir)}><Icono nombre="tratos" tam={22} />Permitir intercambios</button> : null
}

/** Me avisa que otra persona permitió negociar en su turno. */
export function InvitaACambiar({ vista, yo, opciones, asientos, alIr }: { vista: Vista; yo: string; opciones: Opcion[]; asientos: Asiento[]; alIr: () => void }) {
  const dueno = vista.jugadores[vista.turno]!
  if (!vista.tratosPermitidos || dueno.id === yo || !opcion(opciones, 'proponerTrato')) return null
  return <section class="en-espera invita"><Ficha a={asientos.find(a => a.id === dueno.id)} /><p><b>¡Hora de intercambios!</b><small>{dueno.nombre} deja negociar en su turno</small></p><button type="button" class="boton oscuro" onClick={alIr}>Negociar</button></section>
}

/** La pestaña: con quién quieres tratar y lo que tienes para poner en la mesa. Lo que quedó a medias se retoma al tocarlo. */
export function Cambiar({ vista, yo, asientos, borrador, setBorrador }: PropsCambiar) {
  const { con, doy, recibo } = borrador
  const destinos = destinosDe(vista, yo), espera = puedeProponer(vista, yo)
  const aMedias = !vacio(doy) || !vacio(recibo)
  const mias = propiedadesDe(vista, yo).filter(p => !grupoConstruido(vista, p)).map(p => p.id), salvos = vista.jugadores.find(j => j.id === yo)?.salvoconductos ?? []
  return (
    <div class="cambios">
      <section class="con-quien"><h2>¿Con quién cambias?</h2>
        {espera && <p class="nota">{espera} Puedes ir armando el tuyo.</p>}
        <ul>{destinos.map(id => {
          const c = contar(vista, id), sigue = id === con && aMedias
          return <li key={id}><button type="button" class={sigue ? 'sigue' : ''} style={tono(asientos.find(a => a.id === id))} onClick={() => setBorrador(id === con ? { ...borrador, abierto: true } : { ...BORRADOR, con: id, abierto: true })}>
            <Ficha a={asientos.find(a => a.id === id)} />
            <span><b>{nombreDe(vista, id, yo)}</b><small>{sigue ? 'Seguir armando el trato' : c.terrenos === 1 ? '1 carta' : `${c.terrenos} cartas`}</small></span>
            <strong>{soles(saldo(vista, id))}</strong>
            <Tacos vista={vista} de={id} />
          </button></li>
        })}</ul>
      </section>
      <section class="mi-billetera" style={tono(asientos.find(a => a.id === yo))}>
        <p><b>Tu billetera</b><span>{mias.length === 1 ? '1 carta' : `${mias.length} cartas`} para cambiar{salvos.length > 0 && ' y tu Salir libre'}</span></p>
        <Monton lote={{ dinero: saldo(vista, yo), casillas: mias, salvoconductos: 0 }} />
      </section>
    </div>
  )
}

/** Los billetes que se tocan para sumar. */
const BILLETES = [10, 20, 50, 100, 200]

/** Armar un trato: arriba la mesa con los dos montones; abajo, la billetera de cada uno, de donde se saca y se devuelve con un toque. */
export function ArmarTrato({ mesa, vista, yo, asientos, borrador, setBorrador, jugar }: PropsCambiar & { mesa: MesaCelular; jugar: PropsEscena['jugar'] }) {
  const { doy, recibo, contra } = borrador
  const con = borrador.con!, mia = asientos.find(a => a.id === yo), otra = asientos.find(a => a.id === con)
  const [lado, setLado] = useState<'doy' | 'recibo'>(propiedadesDe(vista, con).length ? 'recibo' : 'doy')
  const nombre = nombreDe(vista, con, yo)
  const error = contra !== null ? revisarTrato(vista, yo, con, doy, recibo) : revisar(vista, yo, { tipo: 'proponerTrato', para: con, doy, recibo })
  const actual = lado === 'doy' ? doy : recibo, deQuien = lado === 'doy' ? yo : con, tope = saldo(vista, deQuien)
  const salvos = vista.jugadores.find(j => j.id === deQuien)?.salvoconductos.length ?? 0
  const poner = (l: Partial<Lote>) => setBorrador({ ...borrador, [lado]: { ...actual, ...l } })
  /** Solo uno pone dinero: al ponerlo de este lado, se quita del otro. */
  const dinero = (n: number) => {
    const v = Math.max(0, Math.min(tope, n))
    setBorrador({ ...borrador, doy: { ...doy, dinero: lado === 'doy' ? v : 0 }, recibo: { ...recibo, dinero: lado === 'recibo' ? v : 0 } })
  }
  // Las construidas no se cambian: van al final
  const cartas = propiedadesDe(vista, deQuien).map(p => ({ p, fija: grupoConstruido(vista, p) })).sort((x, y) => Number(x.fija) - Number(y.fija) || x.p.id - y.p.id)
  const falta = vacio(recibo) ? `Elige qué recibes de ${nombre}` : vacio(doy) ? 'Elige qué das a cambio' : null
  const volando = contra === null && mesa.animando.value !== null
  /** Se tocó «Proponer» con los dados en el aire: sale solo en cuanto caen. */
  const [listo, setListo] = useState(false)
  useEffect(() => {
    if (!listo || volando) return
    setListo(false)
    if (!error) enviar()
  }, [listo, volando])
  const enviar = () => {
    // Si el tablero la rechaza, lo armado sigue en la mesa
    void jugar(contra !== null ? { tipo: 'contraofertar', trato: contra, doy, recibo } : { tipo: 'proponerTrato', para: con, doy, recibo }).then(ok => { if (ok) setBorrador(BORRADOR) })
  }
  return (
    <Escena titulo={contra !== null ? `Contraoferta a ${nombre}` : `Cambias con ${nombre}`} clase="cambiar" mesa={mesa} saldo={soles(saldo(vista, yo) - doy.dinero + recibo.dinero - cargo(vista, recibo))} estilo={tono(otra)}
      alVolver={() => setBorrador(contra !== null ? BORRADOR : { ...borrador, abierto: false })} pie={<>
        {error && !falta && <p class="error" role="status">{error}</p>}
        <button class="boton accion principal" type="button" disabled={error !== null || mesa.enviando.value || listo} onClick={() => (volando ? setListo(true) : enviar())}>{listo ? 'Se envía al terminar la jugada' : falta ?? `Proponer a ${nombre}`}</button>
      </>}
      alLado={<div class="mesa-cambio armando">
        <Lado rotulo="Das" quien={mia} lote={doy} vista={vista} clase={lado === 'doy' ? 'activa' : ''} vacia="Pon algo de tu billetera" alTocar={() => setLado('doy')} />
        {flechas(mia, otra)}
        <Lado rotulo="Recibes" quien={otra} lote={recibo} vista={vista} clase={`recibe${lado === 'recibo' ? ' activa' : ''}`} vacia={`Elige algo de ${nombre}`} alTocar={() => setLado('recibo')} />
      </div>}>
      <section class="cartera">
        <div class="selector" role="group" aria-label="De quién es la billetera">
          <button type="button" aria-pressed={lado === 'doy'} onClick={() => setLado('doy')}>Tu billetera</button>
          <button type="button" aria-pressed={lado === 'recibo'} onClick={() => setLado('recibo')}>La de {nombre}</button>
        </div>
        <div class="cartera-plata">
          <label><span>S/</span><input inputMode="numeric" aria-label={`Dinero, hasta ${tope}`} value={actual.dinero || ''} placeholder="0" style={{ width: `${Math.max(1, String(actual.dinero).length) + 0.3}ch` }} onInput={e => dinero(Number(e.currentTarget.value.replace(/\D/g, '')) || 0)} /></label>
          <small>de {soles(tope)}</small>
          <button type="button" class="redondo" aria-label="Quitar el dinero" disabled={!actual.dinero} onClick={() => dinero(0)}><Icono nombre="cerrar" tam={18} /></button>
          <div>{BILLETES.map(b => <button key={b} type="button" aria-label={`Sumar ${b} soles`} disabled={actual.dinero + b > tope} onClick={() => dinero(actual.dinero + b)}><Billete valor={b} chico /></button>)}</div>
        </div>
        <div class="naipes">
          {cartas.map(({ p, fija }) => {
            const puesta = actual.casillas.includes(p.id), { hipotecada } = titulo(vista, p.id)
            return <button key={p.id} type="button" class={`naipe${hipotecada ? ' hipotecada' : ''}`} style={{ '--g': serieDe(p.id).color }} disabled={fija} aria-pressed={puesta} onClick={() => poner({ casillas: puesta ? actual.casillas.filter(x => x !== p.id) : [...actual.casillas, p.id] })}>
              <img src={foto(p.id, true)} alt="" loading="lazy" decoding="async" />
              <b>{p.nombre}</b><strong>{soles(valorCarta(vista, p.id))}</strong><small>{fija ? 'Con casas' : hipotecada ? 'Hipotecada' : costoDe(vista, p.id) || `Cobra ${cobraHoy(vista, p.id)}`}</small>
              {puesta && <i><Icono nombre="listo" tam={16} /></i>}
            </button>
          })}
          {salvos > 0 && <button type="button" class="naipe de-llave" aria-pressed={actual.salvoconductos > 0} onClick={() => poner({ salvoconductos: (actual.salvoconductos + 1) % (salvos + 1) })}>
            <Icono nombre="llave" tam={36} /><b>Salir libre</b><small>{salvos > 1 ? `${actual.salvoconductos} de ${salvos}` : 'De la Comisaría'}</small>
            {actual.salvoconductos > 0 && <i><Icono nombre="listo" tam={16} /></i>}
          </button>}
          {!cartas.length && salvos === 0 && <p class="nota">{lado === 'doy' ? 'No tienes cartas. Puedes ofrecer dinero.' : `${nombre} no tiene cartas todavía.`}</p>}
        </div>
      </section>
    </Escena>
  )
}
