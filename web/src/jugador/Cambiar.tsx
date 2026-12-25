import { useState } from 'preact/hooks'
import { economia, grupoConstruido, interes, propiedad, propiedadesDe, revisarTrato, titulo, type Lote, type Opcion, type Trato, type Vista } from '@soles/motor'
import { Anfitrion } from '../comun/Anfitrion.tsx'
import { Billete, CartaMazo, Titulo } from '../comun/Cartas.tsx'
import type { Asiento, MesaCelular } from '../comun/contrato.ts'
import { colorDe, soles } from '../comun/catalogo.ts'
import { FlechasCambio } from '../comun/FlechasCambio.tsx'
import { decirLote } from '../comun/narrar.ts'
import { Retrato } from '../comun/Retrato.tsx'
import { Icono } from './iconos.tsx'
import { Disco, Escena, foto, Tacos, tono } from './piezas.tsx'
import { BORRADOR, VACIO, type Borrador } from './borrador.ts'
import type { PropsEscena } from './Escenas.tsx'
import { avance, billetesDe, costoDe, gruposQueCierra, igualar, oportunidades, valorCarta, valorLote, type Oportunidad } from './cuentas.ts'
import { cobraHoy, contar, lugar, nombreDe, opcion, serieDe, unir } from './util.ts'

const saldo = (v: Vista, id: string) => v.jugadores.find(j => j.id === id)?.efectivo ?? 0
/** Lo que cobra el banco por recibir cartas hipotecadas. */
const cargo = (v: Vista, l: Lote) => l.casillas.reduce((t, c) => t + (titulo(v, c).hipotecada ? interes(propiedad(c)) : 0), 0)
const piezasDe = (l: Lote) => l.casillas.length + Number(l.dinero > 0) + Number(l.salvoconductos > 0)
const vacio = (l: Lote) => !l.dinero && !l.casillas.length && !l.salvoconductos

/** La ficha entera sobre el color de su dueño, igual que en la pantalla grande. */
const Ficha = ({ a }: { a: Asiento | undefined }) => <span class="ficha-color" style={tono(a)}>{a && <Retrato ficha={a.ficha} acabado={a.acabado} color={a.color} nombre={a.nombre} />}</span>
const flechas = (a: Asiento | undefined, b: Asiento | undefined) => <FlechasCambio de={colorDe(a?.color ?? '').hex} para={colorDe(b?.color ?? '').hex} />

/** Una carta sobre la mesa de cambio: su foto, su grupo y su precio. */
function Prenda({ id, vista, alTocar }: { id: number; vista: Vista; alTocar?: () => void }) {
  const s = serieDe(id), t = titulo(vista, id)
  const cuerpo = <><img src={foto(id, true)} alt="" /><span><b>{lugar(id)}</b><strong>{soles(valorCarta(vista, id))}</strong>{t.hipotecada && <small>Hipotecada</small>}{!alTocar && costoDe(vista, id) && <small class="costo">{costoDe(vista, id)}</small>}</span>{alTocar && <Icono nombre="cerrar" tam={16} />}</>
  const props = { class: `prenda${t.hipotecada ? ' hipotecada' : ''}`, style: { '--g': s.color } }
  return alTocar ? <button type="button" {...props} aria-label={`Quitar ${lugar(id)}`} onClick={e => { e.stopPropagation(); alTocar() }}>{cuerpo}</button> : <div {...props}>{cuerpo}</div>
}

/** Un lado de la mesa: de quién es, cuánto suma y todo lo que entrega. Una sola cosa se ve como la carta o los billetes de verdad. */
function Lado({ rotulo, quien, lote, vista, clase = '', vacia, quitar, alTocar }: {
  rotulo: string; quien: Asiento | undefined; lote: Lote; vista: Vista; clase?: string; vacia: string
  /** Solo al armar: recibe el lado sin lo que se tocó. */
  quitar?: (l: Lote) => void; alTocar?: () => void
}) {
  const total = valorLote(vista, lote), sola = !quitar && piezasDe(lote) === 1
  const quita = (l: Partial<Lote>) => quitar && ((e: Event) => { e.stopPropagation(); quitar({ ...lote, ...l }) })
  const Pieza = quitar ? 'button' : 'div'
  const salir = `Salir libre${lote.salvoconductos > 1 ? ` × ${lote.salvoconductos}` : ''}`
  const carta = vista.jugadores.find(j => j.id === quien?.id)?.salvoconductos[0]
  return (
    <section class={`lado-mesa ${clase}`} onClick={alTocar}>
      <header><Ficha a={quien} /><h2>{rotulo}<strong key={total}>{soles(total)}</strong></h2></header>
      {sola ? <figure class="lado-sola">
        {lote.dinero > 0 && <span class="fajo-mesa">{billetesDe(lote.dinero).map((b, i) => <Billete key={i} valor={b} />)}</span>}
        {lote.casillas.map(c => <span key={c} class={titulo(vista, c).hipotecada ? 'hipotecada' : ''}><Titulo id={c} /></span>)}
        {lote.salvoconductos > 0 && (carta ? <span><CartaMazo id={carta} /></span> : <Icono nombre="llave" tam={48} />)}
        <figcaption><b>{lote.dinero > 0 ? 'Dinero' : lote.casillas.length ? lugar(lote.casillas[0]!) : salir}</b>{lote.casillas.map(c => <small key={c}>{titulo(vista, c).hipotecada ? 'Hipotecada' : costoDe(vista, c)}</small>)}</figcaption>
      </figure> : <div class="lado-cosas">
        {lote.dinero > 0 && <Pieza class="prenda de-plata" {...(quitar ? { type: 'button' as const, 'aria-label': 'Quitar el dinero' } : {})} onClick={quita({ dinero: 0 })}><Billete valor={billetesDe(lote.dinero)[0]!} chico /><span><b>Dinero</b><strong>{soles(lote.dinero)}</strong></span>{quitar && <Icono nombre="cerrar" tam={16} />}</Pieza>}
        {lote.casillas.map(c => <Prenda key={c} id={c} vista={vista} {...(quitar ? { alTocar: () => quitar({ ...lote, casillas: lote.casillas.filter(x => x !== c) }) } : {})} />)}
        {lote.salvoconductos > 0 && <Pieza class="prenda de-llave" {...(quitar ? { type: 'button' as const, 'aria-label': 'Quitar una carta Salir libre' } : {})} onClick={quita({ salvoconductos: lote.salvoconductos - 1 })}><Icono nombre="llave" tam={26} /><span><b>{salir}</b><strong>{soles(economia.fianza * lote.salvoconductos)}</strong></span>{quitar && <Icono nombre="cerrar" tam={16} />}</Pieza>}
        {vacio(lote) && <p class="lado-vacio">{vacia}</p>}
      </div>}
    </section>
  )
}

/** Quién sale ganando según los precios impresos. Es una guía: la estrategia la pone cada uno. */
function Balanza({ vista, doy, recibo }: { vista: Vista; doy: Lote; recibo: Lote }) {
  const da = valorLote(vista, doy), toma = valorLote(vista, recibo), dif = toma - da
  return (
    <div class={`balanza${dif > 0 ? ' favor' : dif < 0 ? ' contra' : ''}`}>
      <p>{dif === 0 ? <b>Cambio parejo</b> : <><b>{dif > 0 ? 'Ganas' : 'Pierdes'} {soles(Math.abs(dif))}</b> según los precios</>}</p>
      <span class="balanza-barra" aria-hidden="true"><i style={{ transform: `scaleX(${da + toma ? da / (da + toma) : 0.5})` }} /></span>
    </div>
  )
}

/** Lo que cambia en el tablero si se cierra: grupos que se completan, para bien o para mal. */
function Consecuencias({ vista, doy, recibo, yo, otro, nombre }: { vista: Vista; doy: Lote; recibo: Lote; yo: string; otro: string; nombre: string }) {
  const mias = gruposQueCierra(vista, recibo.casillas, yo, doy.casillas), suyas = gruposQueCierra(vista, doy.casillas, otro, recibo.casillas)
  if (!mias.length && !suyas.length) return null
  return <ul class="consecuencias">
    {mias.map(s => <li key={s.clave} class="bien" style={{ '--g': s.color }}><i />Completas {s.nombre}</li>)}
    {suyas.map(s => <li key={s.clave} class="mal" style={{ '--g': s.color }}><i />Ojo: {nombre} completa {s.nombre}</li>)}
  </ul>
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
  const aceptar = opcion(opciones, 'aceptarTrato'), rechazar = opcion(opciones, 'rechazarTrato'), contra = opcion(opciones, 'contraofertar'), retirar = opcion(opciones, 'retirarTrato')
  return (
    <Escena titulo={mio ? `Esperas a ${nombre}` : `${nombre} te propone`} clase="trato" alVolver={alVolver} mesa={mesa} saldo={soles(saldo(vista, yo))} estilo={tono(a)} pie={<>
      {aceptar && <button class="boton accion principal" type="button" disabled={enviando} onClick={() => jugar(aceptar)}>Aceptar el trato</button>}
      {(contra || rechazar) && <div class="par">
        {contra && <button class="boton oscuro" type="button" onClick={() => contraofertar(trato.id)}>Cambiar algo</button>}
        {rechazar && <button class="boton contorno" type="button" disabled={enviando} onClick={() => jugar(rechazar)}>Rechazar</button>}
      </div>}
      {retirar && <button class="boton contorno" type="button" disabled={enviando} onClick={() => jugar(retirar)}>Retirar mi oferta</button>}
    </>}
      alLado={<Balanza vista={vista} doy={doy} recibo={recibo} />}>
      <Consecuencias vista={vista} doy={doy} recibo={recibo} yo={yo} otro={otro} nombre={nombre} />
      <div class={`mesa-cambio${Math.max(piezasDe(doy), piezasDe(recibo)) > 2 ? ' muchas' : ''}`}>
        <Lado rotulo="Das" quien={mia} lote={doy} vista={vista} vacia="Nada" />
        {flechas(mia, a)}
        <Lado rotulo="Recibes" quien={a} lote={recibo} vista={vista} vacia="Nada" clase="recibe" />
      </div>
      <p class="trato-final"><span>Tu dinero</span><s>{soles(saldo(vista, yo))}</s><Icono nombre="flecha" tam={18} /><b>{soles(queda)}</b>{pago > 0 && <small>Incluye {soles(pago)} al banco por recibir cartas hipotecadas.</small>}</p>
    </Escena>
  )
}

/** Con quién se puede tratar ahora mismo. */
const destinosDe = (b: Borrador, opciones: Opcion[]) => (b.contra !== null && b.con ? [b.con] : opcion(opciones, 'proponerTrato')?.con ?? [])
export const armando = (b: Borrador, opciones: Opcion[]): boolean => b.abierto && b.con !== null && destinosDe(b, opciones).includes(b.con)

interface PropsCambiar { vista: Vista; opciones: Opcion[]; yo: string; asientos: Asiento[]; borrador: Borrador; setBorrador: (b: Borrador) => void }

/** Un cambio que acerca a completar un grupo: qué carta, quién la tiene y cuánto vale. */
function Idea({ o, vista, yo, asientos, alTocar }: { o: Oportunidad; vista: Vista; yo: string; asientos: Asiento[]; alTocar?: () => void }) {
  const costo = o.cartas.length === 1 ? costoDe(vista, o.cartas[0]!) : ''
  const cuerpo = <>
    <span class="idea-fotos">{o.cartas.slice(0, 2).map(c => <img key={c} src={foto(c, true)} alt="" />)}</span>
    <span class="idea-que"><b>{unir(o.cartas.map(lugar))}</b><small class={o.faltan ? '' : 'completa'}>{o.faltan ? `Te ${o.faltan === 1 ? 'faltaría' : 'faltarían'} ${o.faltan} más de ${o.serie.nombre}` : `Completas ${o.serie.nombre}`}</small></span>
    <strong>{soles(o.cartas.reduce((s, c) => s + valorCarta(vista, c), 0))}{costo && <small>{costo}</small>}</strong>
    <span class="idea-de"><Disco a={asientos.find(a => a.id === o.de)} tam={26} />{o.cartas.length === 1 ? 'La' : 'Las'} tiene {nombreDe(vista, o.de, yo)}{alTocar && <i>Proponer</i>}</span>
  </>
  const props = { class: 'idea', style: { '--g': o.serie.color } }
  return <li>{alTocar ? <button type="button" {...props} onClick={alTocar}>{cuerpo}</button> : <div {...props}>{cuerpo}</div>}</li>
}

/** Un trato en el que participo mientras los dados siguen: quien lo mandó puede retirarlo; quien lo recibió lo verá al terminar de jugar. */
export function CambioEnEspera({ trato, yo, vista, asientos, opciones, enviando, jugar }: { trato: Trato; yo: string; vista: Vista; asientos: Asiento[]; opciones: Opcion[]; enviando: boolean; jugar: PropsEscena['jugar'] }) {
  const mio = trato.de === yo, otro = mio ? trato.para : trato.de, nombre = nombreDe(vista, otro, yo)
  const retirar = opcion(opciones, 'retirarTrato')
  const [doy, recibo] = mio ? [trato.doy, trato.recibo] : [trato.recibo, trato.doy]
  return (
    <section class="en-espera">
      <Ficha a={asientos.find(a => a.id === otro)} />
      <p><b>{mio ? `${nombre} está viendo tu cambio` : `${nombre} te propone un cambio`}</b><small>{mio ? `Das ${decirLote(doy)} por ${decirLote(recibo)}` : 'Juega con calma: lo verás al terminar tu jugada'}</small></p>
      {retirar && <button type="button" class="boton oscuro" disabled={enviando} onClick={() => void jugar(retirar)}>Retirar</button>}
    </section>
  )
}

/** La pestaña: los cambios que más te acercan a un grupo y con quién quieres tratar. Lo que quedó a medias se retoma al tocarlo. */
export function Cambiar({ vista, opciones, yo, asientos, borrador, setBorrador }: PropsCambiar) {
  const { con, doy, recibo } = borrador
  const destinos = destinosDe(borrador, opciones)
  const aMedias = !vacio(doy) || !vacio(recibo)
  const ideas = oportunidades(vista, yo).slice(0, 3)
  if (!destinos.length && !ideas.length) {
    return <div class="aparte"><Anfitrion pose="piensa" quien="ella" /><h2>Ahora no se puede cambiar</h2><p>Podrás proponer un trato en tu turno, cuando termine lo que pasa en la mesa.</p></div>
  }
  /** Abre el trato ya emparejado con dinero: solo queda ajustarlo o enviarlo. */
  const pedir = (o: Oportunidad) => {
    const pido: Lote = { ...VACIO, casillas: o.cartas }
    setBorrador({ ...BORRADOR, con: o.de, abierto: true, recibo: pido, doy: { ...VACIO, dinero: igualar(vista, VACIO, pido, saldo(vista, yo), 0).doy } })
  }
  return (
    <div class="cambios">
      {ideas.length > 0 && <section>
        <h2>Cambios que te convienen</h2>
        {!destinos.length && <p>Podrás proponerlos en tu turno. Ve pensando qué ofrecer.</p>}
        <ul>{ideas.map(o => <Idea key={o.serie.clave + o.de} o={o} vista={vista} yo={yo} asientos={asientos} {...(destinos.includes(o.de) ? { alTocar: () => pedir(o) } : {})} />)}</ul>
      </section>}
      {destinos.length > 0 && <section class="con-quien"><h2>¿Con quién cambias?</h2>
        <ul>{destinos.map(id => {
          const c = contar(vista, id), sigue = id === con && aMedias
          return <li key={id}><button type="button" class={sigue ? 'sigue' : ''} style={tono(asientos.find(a => a.id === id))} onClick={() => setBorrador(id === con ? { ...borrador, abierto: true } : { ...BORRADOR, con: id, abierto: true })}>
            <Ficha a={asientos.find(a => a.id === id)} />
            <span><b>{nombreDe(vista, id, yo)}</b><small>{sigue ? 'Seguir armando el trato' : c.terrenos === 1 ? '1 carta' : `${c.terrenos} cartas`}</small></span>
            <strong>{soles(saldo(vista, id))}</strong>
            <Tacos vista={vista} de={id} />
          </button></li>
        })}</ul>
      </section>}
    </div>
  )
}

/** Armar un trato: la mesa con lo que das y recibes, el dinero que lo empareja y las cartas de cada uno. */
export function ArmarTrato({ mesa, vista, yo, asientos, borrador, setBorrador, jugar }: PropsCambiar & { mesa: MesaCelular; jugar: PropsEscena['jugar'] }) {
  const { doy, recibo, contra } = borrador
  const con = borrador.con!, mia = asientos.find(a => a.id === yo), otra = asientos.find(a => a.id === con)
  const [lado, setLado] = useState<'doy' | 'recibo'>(propiedadesDe(vista, con).length ? 'recibo' : 'doy')
  const [enPlata, setEnPlata] = useState(false)
  const [paga, setPaga] = useState<'doy' | 'recibo'>(recibo.dinero > 0 ? 'recibo' : 'doy')
  const nombre = nombreDe(vista, con, yo)
  const error = revisarTrato(vista, yo, con, doy, recibo)
  const empezado = !vacio(doy) || !vacio(recibo)
  const poner = (cual: 'doy' | 'recibo', l: Lote) => setBorrador({ ...borrador, [cual]: l })
  const actual = lado === 'doy' ? doy : recibo
  const deQuien = lado === 'doy' ? yo : con, aQuien = lado === 'doy' ? con : yo
  const salvos = (vista.jugadores.find(j => j.id === deQuien)?.salvoconductos.length ?? 0) - actual.salvoconductos
  // Primero lo que más acerca a completar un grupo a quien lo recibe; lo construido, al final.
  const sueltas = propiedadesDe(vista, deQuien).filter(p => !actual.casillas.includes(p.id))
    .map(p => ({ p, fija: grupoConstruido(vista, p), a: avance(vista, p.id, actual.casillas, aQuien, (lado === 'doy' ? recibo : doy).casillas) }))
    .sort((x, y) => Number(x.fija) - Number(y.fija) || (x.a.serie.ids.length - x.a.tiene) - (y.a.serie.ids.length - y.a.tiene) || x.p.id - y.p.id)
  const elegir = (l: 'doy' | 'recibo') => { setLado(l); setEnPlata(false) }
  const tope = saldo(vista, paga === 'doy' ? yo : con)
  const monto = paga === 'doy' ? doy.dinero : recibo.dinero
  /** Solo uno pone dinero: al cambiar de lado, el monto se muda. */
  const dinero = (n: number, quien = paga) => {
    const v = Math.max(0, Math.min(saldo(vista, quien === 'doy' ? yo : con), n))
    setPaga(quien)
    setBorrador({ ...borrador, doy: { ...doy, dinero: quien === 'doy' ? v : 0 }, recibo: { ...recibo, dinero: quien === 'recibo' ? v : 0 } })
  }
  const parejo = igualar(vista, doy, recibo, saldo(vista, yo), saldo(vista, con))
  const yaParejo = parejo.doy === doy.dinero && parejo.recibo === recibo.dinero
  const falta = vacio(recibo) ? `Elige qué recibes de ${nombre}` : vacio(doy) ? 'Elige qué das a cambio' : error
  const volando = contra === null && mesa.animando.value !== null
  const enviar = () => {
    // Si el tablero la rechaza, lo armado sigue en la mesa
    void jugar(contra !== null ? { tipo: 'contraofertar', trato: contra, doy, recibo } : { tipo: 'proponerTrato', para: con, doy, recibo }).then(ok => { if (ok) setBorrador(BORRADOR) })
  }
  return (
    <Escena titulo={contra !== null ? `Contraoferta a ${nombre}` : `Cambias con ${nombre}`} clase="cambiar" mesa={mesa} saldo={soles(saldo(vista, yo) - doy.dinero + recibo.dinero - cargo(vista, recibo))} estilo={tono(otra)}
      alVolver={() => setBorrador(contra !== null ? BORRADOR : { ...borrador, abierto: false })} pie={<>
        {empezado && !error && <div class="cuadre">
          <Balanza vista={vista} doy={doy} recibo={recibo} />
          {!yaParejo && <button class="boton dinero" type="button" onClick={() => (parejo.recibo > 0 ? dinero(parejo.recibo, 'recibo') : dinero(parejo.doy, 'doy'))}>Emparejar</button>}
        </div>}
        {empezado && error && !vacio(doy) && !vacio(recibo) && <p class="error" role="status">{error}</p>}
        <button class="boton accion principal" type="button" disabled={!empezado || error !== null || mesa.enviando.value || volando} onClick={enviar}>{volando ? 'Espera a los dados' : !error || (!vacio(doy) && !vacio(recibo)) ? `Proponer a ${nombre}` : falta}</button>
      </>}
      alLado={<>
        <div class="mesa-cambio armando">
          <Lado rotulo="Das" quien={mia} lote={doy} vista={vista} clase={!enPlata && lado === 'doy' ? 'activa' : ''} vacia="Toca una carta tuya o pon dinero" quitar={l => poner('doy', l)} alTocar={() => elegir('doy')} />
          {flechas(mia, otra)}
          <Lado rotulo="Recibes" quien={otra} lote={recibo} vista={vista} clase={`recibe${!enPlata && lado === 'recibo' ? ' activa' : ''}`} vacia={`Toca una carta de ${nombre} o pide dinero`} quitar={l => poner('recibo', l)} alTocar={() => elegir('recibo')} />
        </div>
        <Consecuencias vista={vista} doy={doy} recibo={recibo} yo={yo} otro={con} nombre={nombre} />
      </>}>
      <section class="mano-de">
        <div class="selector" role="group" aria-label="Qué poner en la mesa">
          <button type="button" aria-pressed={!enPlata && lado === 'doy'} onClick={() => elegir('doy')}>Tus cartas</button>
          <button type="button" aria-pressed={!enPlata && lado === 'recibo'} onClick={() => elegir('recibo')}>De {nombre}</button>
          <button type="button" aria-pressed={enPlata} onClick={() => setEnPlata(true)}>Dinero</button>
        </div>
        {enPlata ? <section class="plata" aria-label="Dinero del trato">
          <div class="selector" role="group" aria-label="Quién pone dinero">
            <button type="button" aria-pressed={paga === 'doy'} onClick={() => dinero(monto, 'doy')}>Tú pagas</button>
            <button type="button" aria-pressed={paga === 'recibo'} onClick={() => dinero(monto, 'recibo')}>{nombre} paga</button>
          </div>
          <div class="plata-monto">
            <button type="button" class="redondo" aria-label="Quitar 10" disabled={monto === 0} onClick={() => dinero(monto - 10)}><Icono nombre="menos" /></button>
            <label><span>S/</span><input inputMode="numeric" aria-label={`Dinero, hasta ${tope}`} value={monto || ''} placeholder="0" style={{ width: `${Math.max(1, String(monto).length) + 0.3}ch` }} onInput={e => dinero(Number(e.currentTarget.value.replace(/\D/g, '')) || 0)} /></label>
            <button type="button" class="redondo" aria-label="Sumar 10" disabled={monto >= tope} onClick={() => dinero(monto + 10)}><Icono nombre="mas" /></button>
          </div>
          <div class="plata-saltos">
            {[20, 50, 100].map(n => <button key={n} type="button" disabled={monto + n > tope} onClick={() => dinero(monto + n)}>+{n}</button>)}
          </div>
        </section> : <div class="escoger">
          {sueltas.map(({ p, fija, a }) => <button key={p.id} type="button" class={`escoge${titulo(vista, p.id).hipotecada ? ' hipotecada' : ''}`} style={{ '--g': a.serie.color }} disabled={fija} onClick={() => poner(lado, { ...actual, casillas: [...actual.casillas, p.id] })}>
            <img src={foto(p.id, true)} alt="" />
            <span><b>{p.nombre}</b><strong>{soles(valorCarta(vista, p.id))}</strong>{a.completa && !fija && <small class="completa">Completa {a.serie.nombre}</small>}<small>{fija ? 'Tiene casas en el grupo' : titulo(vista, p.id).hipotecada ? 'Hipotecada' : costoDe(vista, p.id) || `Cobra ${cobraHoy(vista, p.id)}`}</small></span>
          </button>)}
          {salvos > 0 && <button type="button" class="escoge de-llave" onClick={() => poner(lado, { ...actual, salvoconductos: actual.salvoconductos + 1 })}><Icono nombre="llave" tam={26} /><span><b>Salir libre{salvos > 1 ? ` × ${salvos}` : ''}</b><strong>{soles(economia.fianza)}</strong></span></button>}
          {!sueltas.length && salvos <= 0 && <p class="nota">{actual.casillas.length ? 'Ya están todas en la mesa.' : lado === 'doy' ? 'No tienes cartas. Puedes ofrecer dinero.' : `${nombre} no tiene cartas todavía.`}</p>}
        </div>}
      </section>
    </Escena>
  )
}
