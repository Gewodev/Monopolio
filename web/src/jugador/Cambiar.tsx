import { useState } from 'preact/hooks'
import { interes, propiedad, propiedadesDe, revisarTrato, titulo, type Lote, type Opcion, type Trato, type Vista } from '@soles/motor'
import { Anfitrion } from '../comun/Anfitrion.tsx'
import type { Asiento, MesaCelular } from '../comun/contrato.ts'
import { soles } from '../comun/catalogo.ts'
import { Icono } from './iconos.tsx'
import { Disco, Escena, foto, Lomo, Tacos, tono } from './piezas.tsx'
import type { PropsEscena } from './Escenas.tsx'
import { contar, nombreDe, opcion } from './util.ts'

export const VACIO: Lote = { dinero: 0, casillas: [], salvoconductos: 0 }
/** Lo que se está armando. Vive arriba para no perderse al mirar otra pestaña. */
export interface Borrador { con: string | null; doy: Lote; recibo: Lote; contra: number | null; abierto: boolean }
export const BORRADOR: Borrador = { con: null, doy: VACIO, recibo: VACIO, contra: null, abierto: false }

const saldo = (v: Vista, id: string) => v.jugadores.find(j => j.id === id)?.efectivo ?? 0
/** Lo que cobra el banco por recibir cartas hipotecadas. */
const cargo = (v: Vista, l: Lote) => l.casillas.reduce((t, c) => t + (titulo(v, c).hipotecada ? interes(propiedad(c)) : 0), 0)
const vacio = (l: Lote) => !l.dinero && !l.casillas.length && !l.salvoconductos

function Contenido({ lote, vista }: { lote: Lote; vista: Vista }) {
  return (
    <div class="bandeja-lista">
      {lote.dinero > 0 && <span class="ficha-dinero">{soles(lote.dinero)}</span>}
      {lote.casillas.map(c => <Lomo key={c} id={c} vista={vista} dato="" />)}
      {lote.salvoconductos > 0 && <span class="ficha-salvo"><Icono nombre="llave" tam={18} />Salir libre{lote.salvoconductos > 1 ? ` × ${lote.salvoconductos}` : ''}</span>}
      {vacio(lote) && <p class="nota">Nada</p>}
    </div>
  )
}

/** Un trato sobre la mesa, visto desde quien lo mira: lo que da y lo que recibe, con el efectivo final. */
export function TratoLlegado({ mesa, vista, opciones, yo, asientos, jugar, alVolver, contraofertar, trato }: PropsEscena & { trato: Trato }) {
  const mio = trato.de === yo
  const otro = mio ? trato.para : trato.de
  const [doy, recibo] = mio ? [trato.doy, trato.recibo] : [trato.recibo, trato.doy]
  const a = asientos.find(x => x.id === otro)
  const nombre = nombreDe(vista, otro, yo)
  const pago = cargo(vista, recibo)
  // La carta más valiosa del trato pone la escena.
  const estrella = [...recibo.casillas, ...doy.casillas].sort((x, y) => propiedad(y).precio - propiedad(x).precio)[0]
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
    </>}>
      <div class={`trato-quien${estrella === undefined ? '' : ' con-foto'}`}>{estrella !== undefined && <img src={foto(estrella)} alt="" />}<Disco a={a} tam={112} /><p>{mio ? `${nombre} está pensando tu oferta.` : 'Mira bien antes de aceptar.'}</p></div>
      <div class="bandejas">
        <section class="bandeja"><h2>Recibes</h2><Contenido lote={recibo} vista={vista} /></section>
        <section class="bandeja"><h2>Das</h2><Contenido lote={doy} vista={vista} /></section>
      </div>
      <p class="trato-final">Quedarías con <b>{soles(queda)}</b>{pago > 0 && <small>Incluye {soles(pago)} al banco por recibir cartas hipotecadas.</small>}</p>
    </Escena>
  )
}

/** Con quién se puede tratar ahora mismo. */
const destinosDe = (b: Borrador, opciones: Opcion[]) => (b.contra !== null && b.con ? [b.con] : opcion(opciones, 'proponerTrato')?.con ?? [])
export const armando = (b: Borrador, opciones: Opcion[]): boolean => b.abierto && b.con !== null && destinosDe(b, opciones).includes(b.con)

interface PropsCambiar { vista: Vista; opciones: Opcion[]; yo: string; asientos: Asiento[]; borrador: Borrador; setBorrador: (b: Borrador) => void }

/** La pestaña: con quién quieres tratar. Lo que quedó a medias con alguien se retoma al tocarlo. */
export function Cambiar({ vista, opciones, yo, asientos, borrador, setBorrador }: PropsCambiar) {
  const { con, doy, recibo } = borrador
  const destinos = destinosDe(borrador, opciones)
  const aMedias = !vacio(doy) || !vacio(recibo)
  if (!destinos.length) {
    return <div class="aparte"><Anfitrion pose="piensa" quien="ella" /><h2>Ahora no se puede cambiar</h2><p>Podrás proponer un trato en tu turno, cuando termine lo que pasa en la mesa.</p></div>
  }
  return (
      <div class="con-quien"><h2>¿Con quién cambias?</h2>
        <ul>{destinos.map(id => {
          const c = contar(vista, id)
          return <li key={id}><button type="button" style={tono(asientos.find(a => a.id === id))} onClick={() => setBorrador(id === con ? { ...borrador, abierto: true } : { ...BORRADOR, con: id, abierto: true })}>
            <Disco a={asientos.find(a => a.id === id)} tam={64} />
            <span><b>{nombreDe(vista, id, yo)}</b><small>{id === con && aMedias ? 'Seguir armando el trato' : c.terrenos === 1 ? '1 carta' : `${c.terrenos} cartas`}</small></span>
            <strong>{soles(saldo(vista, id))}</strong>
            <Tacos vista={vista} de={id} />
          </button></li>
        })}</ul>
      </div>
  )
}

/** Intercambio con dos bandejas: se toca una carta para pasarla de la mano a la mesa. */
export function ArmarTrato({ mesa, vista, yo, asientos, borrador, setBorrador, jugar }: PropsCambiar & { mesa: MesaCelular; jugar: PropsEscena['jugar'] }) {
  const { doy, recibo, contra } = borrador
  const con = borrador.con!
  const [lado, setLado] = useState<'doy' | 'recibo'>(propiedadesDe(vista, con).length ? 'recibo' : 'doy')
  const nombre = nombreDe(vista, con, yo)
  const error = revisarTrato(vista, yo, con, doy, recibo)
  const empezado = !vacio(doy) || !vacio(recibo)
  const poner = (cual: 'doy' | 'recibo', l: Lote) => setBorrador({ ...borrador, [cual]: l })
  const actual = lado === 'doy' ? doy : recibo
  const deQuien = lado === 'doy' ? yo : con
  const suyas = propiedadesDe(vista, deQuien).filter(p => !actual.casillas.includes(p.id))
  const salvos = (vista.jugadores.find(j => j.id === deQuien)?.salvoconductos.length ?? 0) - actual.salvoconductos
  const final = (id: string, da: Lote, toma: Lote) => saldo(vista, id) - da.dinero + toma.dinero - cargo(vista, toma)
  const enviar = () => {
    jugar(contra !== null ? { tipo: 'contraofertar', trato: contra, doy, recibo } : { tipo: 'proponerTrato', para: con, doy, recibo })
    setBorrador(BORRADOR)
  }
  return (
    <Escena titulo={contra !== null ? `Contraoferta a ${nombre}` : `Cambias con ${nombre}`} clase="cambiar" mesa={mesa} estilo={tono(asientos.find(a => a.id === con))}
      alVolver={() => setBorrador(contra !== null ? BORRADOR : { ...borrador, abierto: false })} pie={<>
        {empezado && error && <p class="error" role="status">{error}</p>}
        <button class="boton accion principal" type="button" disabled={!empezado || error !== null || mesa.enviando.value} onClick={enviar}>{empezado ? `Proponer a ${nombre}` : 'Pon algo en la mesa'}</button>
      </>}>
      <div class="bandejas">
        {(['doy', 'recibo'] as const).map(k => {
          const l = k === 'doy' ? doy : recibo, de = k === 'doy' ? yo : con
          const dinero = (n: number) => poner(k, { ...l, dinero: Math.max(0, Math.min(saldo(vista, de), n)) })
          return (
            <section key={k} class={`bandeja${lado === k ? ' activa' : ''}`} onClick={() => setLado(k)}>
              <h2>{k === 'doy' ? 'Das' : 'Recibes'}</h2>
              <label class="monto"><span>S/</span><input inputMode="numeric" aria-label={`Dinero que ${k === 'doy' ? 'das' : 'recibes'}, hasta ${saldo(vista, de)}`} value={l.dinero || ''} placeholder="0" onFocus={() => setLado(k)} onInput={e => dinero(Number(e.currentTarget.value.replace(/\D/g, '')) || 0)} /></label>
              <div class="sumas">{[10, 50, 100].map(n => <button key={n} type="button" disabled={l.dinero + n > saldo(vista, de)} aria-label={`Sumar ${n}`} onClick={() => dinero(l.dinero + n)}>+{n}</button>)}</div>
              <div class="bandeja-lista">
                {l.casillas.map(c => <Lomo key={c} id={c} vista={vista} dato={<Icono nombre="cerrar" tam={16} />} alTocar={() => poner(k, { ...l, casillas: l.casillas.filter(x => x !== c) })} />)}
                {l.salvoconductos > 0 && <button type="button" class="ficha-salvo" onClick={() => poner(k, { ...l, salvoconductos: l.salvoconductos - 1 })}><Icono nombre="llave" tam={18} />Salir libre{l.salvoconductos > 1 ? ` × ${l.salvoconductos}` : ''}</button>}
              </div>
              <p class="bandeja-final">{k === 'doy' ? 'Quedas' : `${nombre} queda`} con <b>{soles(k === 'doy' ? final(yo, doy, recibo) : final(con, recibo, doy))}</b></p>
            </section>
          )
        })}
      </div>
      <section class="mano-de">
        <div class="selector" role="group" aria-label="De quién son las cartas">
          <button type="button" aria-pressed={lado === 'doy'} onClick={() => setLado('doy')}>Tus cartas</button>
          <button type="button" aria-pressed={lado === 'recibo'} onClick={() => setLado('recibo')}>Cartas de {nombre}</button>
        </div>
        <div class="lomos sueltos">
          {suyas.map(p => <Lomo key={p.id} id={p.id} vista={vista} alTocar={() => poner(lado, { ...actual, casillas: [...actual.casillas, p.id] })} />)}
          {salvos > 0 && <button type="button" class="ficha-salvo" onClick={() => poner(lado, { ...actual, salvoconductos: actual.salvoconductos + 1 })}><Icono nombre="llave" tam={18} />Salir libre{salvos > 1 ? ` × ${salvos}` : ''}</button>}
          {!suyas.length && salvos <= 0 && <p class="nota">{actual.casillas.length ? 'Ya están todas en la mesa.' : lado === 'doy' ? 'No tienes cartas. Puedes ofrecer dinero.' : `${nombre} no tiene cartas todavía.`}</p>}
        </div>
      </section>
    </Escena>
  )
}
