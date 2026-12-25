import type { ComponentChildren } from 'preact'
import { useState } from 'preact/hooks'
import {
  BANCO, cima, casillas, economia, grupos, nivelesDe, precioVenta, prediosDe, propiedad, titulo, totalDeuda, type Accion, type Fase,
  type NombreGrupo, type Opcion, type Vista,
} from '@soles/motor'
import type { Pose } from '../comun/Anfitrion.tsx'
import { Anfitrion } from '../comun/Anfitrion.tsx'
import type { Asiento, MesaCelular } from '../comun/contrato.ts'
import { soles } from '../comun/catalogo.ts'
import { diferido } from '../comun/diferido.tsx'
import { opcion, nombreDe, unir, type Pestana } from './util.ts'
import { empuje } from './empuje.ts'
import { Icono, type NombreIcono } from './iconos.tsx'
import { Barrios, foto, Obras, Titulo } from './piezas.tsx'
import { Retrato } from './retrato.tsx'
import { TratoResumen } from './Tratos.tsx'

/** El módulo de los dados se carga aparte; esta señal los hace volar desde el botón. */
const Dados3D = diferido(() => import('./Dados3D.tsx').then(m => m.Dados3D), <div class="dados-mano" />)

export interface Reciente { id: number; texto: string; tono: 'bien' | 'mal' | 'neutro' }

interface Props {
  mesa: MesaCelular
  vista: Vista
  opciones: Opcion[]
  esperando: string[]
  yo: string
  asientos: Asiento[]
  animando: string | null
  enviando: boolean
  recientes: Reciente[]
  irA: (p: Pestana) => void
  alContraofertar: (id: number) => void
}

const grupoNombre = (g: NombreGrupo) => grupos[g].nombre

/** La acción que más importa ahora. Solo sale si está en `opciones`. */
export function principal(ops: Opcion[], vista: Vista): { accion: Accion; texto: string; icono: NombreIcono; clase: string } | null {
  const f = cima(vista)
  if (opcion(ops, 'tirar')) return { accion: { tipo: 'tirar' }, texto: 'Lanzar los dados', icono: 'turno', clase: 'sol' }
  if (opcion(ops, 'comprar') && f.tipo === 'decidirCompra') return { accion: { tipo: 'comprar' }, texto: `Comprar ${soles(propiedad(f.casilla).precio)}`, icono: 'propiedad', clase: 'verde' }
  if (opcion(ops, 'pagarDeuda') && f.tipo === 'deuda') return { accion: { tipo: 'pagarDeuda' }, texto: `Pagar ${soles(totalDeuda(f))}`, icono: 'dinero', clase: 'sol' }
  const trato = opcion(ops, 'aceptarTrato')
  if (trato) return { accion: { tipo: 'aceptarTrato', trato: trato.trato }, texto: 'Aceptar el trato', icono: 'mano', clase: 'verde' }
  if (opcion(ops, 'pagarFianza')) return { accion: { tipo: 'pagarFianza' }, texto: `Pagar fianza ${soles(economia.fianza)}`, icono: 'dinero', clase: 'sol' }
  if (opcion(ops, 'terminarTurno')) return { accion: { tipo: 'terminarTurno' }, texto: 'Terminar turno', icono: 'flecha', clase: 'azul' }
  return null
}

function Ultimo({ recientes }: { recientes: Reciente[] }) {
  if (!recientes.length) return null
  return <ul class="lo-ultimo" aria-label="Lo último">{recientes.slice(-3).reverse().map(r => <li key={r.id} class={r.tono}>{r.texto}</li>)}</ul>
}

/** Qué está haciendo quien juega, en palabras de mesa. */
function haciendo(f: Fase, vista: Vista): string {
  const lugar = (c: number) => casillas[c]?.nombre ?? ''
  switch (f.tipo) {
    case 'tirar': return vista.dobles ? 'sacó dobles y lanza otra vez' : 'va a lanzar los dados'
    case 'decidirCompra': return `piensa si compra ${lugar(f.casilla)}`
    case 'administrar': return 'organiza sus terrenos'
    case 'subasta': return `disputa ${f.objeto.clase === 'propiedad' ? lugar(f.objeto.casilla) : 'una construcción'}`
    case 'deuda': return `reúne ${soles(totalDeuda(f))} para pagar`
    case 'trato': return 'piensa un trato'
    case 'colocar': return 'elige dónde construir'
    default: return 'está jugando'
  }
}

/** Pantalla principal: lo que pasa ahora, a toda la altura del celular. */
export function Momento(p: Props) {
  const { vista, opciones, yo, mesa } = p
  const f: Fase = cima(vista)
  const yoJ = vista.jugadores.find(j => j.id === yo)
  const nombre = (id: string) => nombreDe(vista, id, yo)
  const esperaYo = p.esperando.includes(yo)

  if (f.tipo === 'fin') {
    const gane = f.ganadores.includes(yo)
    return (
      <section class="momento fin">
        <Anfitrion pose={gane ? 'gana' : 'saluda'} clase="fin-chuto" />
        <h2>{gane ? '¡Ganaste!' : `Ganó ${unir(f.ganadores.map(nombre))}`}</h2>
        <ol class="clasificacion">{f.clasificacion.map((id, i) => <li key={id} class={id === yo ? 'yo' : ''}><b>{i + 1}</b>{nombre(id)}</li>)}</ol>
      </section>
    )
  }

  if (f.tipo === 'decidirCompra' && esperaYo) {
    const c = propiedad(f.casilla)
    const queda = (yoJ?.efectivo ?? 0) - c.precio
    const mios = c.tipo === 'predio' ? prediosDe(c.grupo).filter(x => titulo(vista, x.id).dueno === yo).length + 1 : 0
    const total = c.tipo === 'predio' ? prediosDe(c.grupo).length : 0
    return (
      <section class="momento compra-cel">
        <header><h2>¿Compras {c.nombre}?</h2></header>
        <Titulo id={c.id} />
        <dl class="cuentas">
          <div><dt>Tienes</dt><dd>{soles(yoJ?.efectivo ?? 0)}</dd></div>
          <div class={queda < 0 ? 'mal' : ''}><dt>{queda < 0 ? 'Te faltan' : 'Te quedarían'}</dt><dd>{soles(queda)}</dd></div>
        </dl>
        {c.tipo === 'predio' && (
          <p class="avance-barrio" style={{ '--g': grupos[c.grupo].color }}>
            <span>{Array.from({ length: total }, (_, i) => <i key={i} class={i < mios ? 'si' : ''} />)}</span>
            {mios === total ? `Completas ${grupoNombre(c.grupo)}: ya podrás construir` : `Tendrías ${mios} de ${total} en ${grupoNombre(c.grupo)}`}
          </p>
        )}
        <h3>Tus barrios</h3>
        <Barrios vista={vista} de={yo} />
      </section>
    )
  }

  if (f.tipo === 'trato' && (f.para === yo || f.de === yo)) {
    return (
      <section class="momento">
        <Escenario tono="trato" figura={p.asientos.find(a => a.id === (f.para === yo ? f.de : f.para))} titulo={f.para === yo ? `${nombre(f.de)} te propone un trato` : `${nombre(f.para)} está pensando`} />
        <TratoResumen trato={f} vista={vista} yo={yo} />
        {opcion(opciones, 'contraofertar') && <button class="boton" type="button" onClick={() => p.alContraofertar(f.id)}>Proponer otra cosa</button>}
      </section>
    )
  }
  if (f.tipo === 'subasta' && f.enPie.includes(yo)) return <Subasta {...p} fase={f} nombre={nombre} />

  const puedeTirar = !!opcion(opciones, 'tirar')
  // Los dados siguen en pantalla mientras vuelan: la vista cambia cuando el tablero responde.
  if (esperaYo && f.tipo === 'tirar') {
    const detenido = yoJ?.comisaria !== null && yoJ?.comisaria !== undefined
    const salvo = opcion(opciones, 'usarSalvoconducto')
    const fianza = opcion(opciones, 'pagarFianza')
    const ultimos = vista.dobles > 0 ? vista.dados : null
    return (
      <section class={`momento lanzar${detenido ? ' detenido' : ''}${p.animando !== null ? ' volaron' : ''}`}>
        {detenido ? (
          <header class="celda"><Anfitrion pose="preso" /><div><h2>Intento {yoJ!.comisaria! + 1} de 3</h2><p>Con dobles sales libre.</p>
            <span>{salvo && <button class="boton" type="button" onClick={() => void mesa.jugar(salvo)}>Usar salvoconducto</button>}{fianza && puedeTirar && <button class="boton" type="button" onClick={() => void mesa.jugar(fianza)}>Pagar {soles(economia.fianza)}</button>}</span></div></header>
        ) : <header><h2>{ultimos ? `¡Dobles! Sacaste ${ultimos[0] + ultimos[1]}` : 'Es tu turno'}</h2>{vista.dobles > 0 && <p>{vista.dobles === 2 ? 'Un tercer doble te lleva a la Comisaría.' : 'Lanzas otra vez.'}</p>}</header>}
        <Dados3D activo={puedeTirar && !p.enviando && !p.animando} alLanzar={() => void mesa.jugar({ tipo: 'tirar' })} />
        <p class="lanzar-guia" aria-hidden="true"><svg viewBox="0 0 48 40"><path d="M8 22L24 8l16 14M8 36l16-14 16 14" /></svg>Desliza los dados hacia arriba</p>
        {p.animando !== null && <div class="mira-tablero" role="status"><Anfitrion pose="senala" /><b>Mira el tablero</b></div>}
      </section>
    )
  }

  if (!esperaYo) {
    const quien = p.esperando[0] ?? vista.jugadores[vista.turno]?.id ?? yo
    const j = vista.jugadores.find(x => x.id === quien)
    const a = p.asientos.find(x => x.id === quien)
    const lugar = f.tipo === 'decidirCompra' ? f.casilla : f.tipo === 'subasta' && f.objeto.clase === 'propiedad' ? f.objeto.casilla : j?.casilla ?? 0
    return (
      <section class="momento espera">
        <article class="juega-otro">
          <img src={foto(lugar)} alt="" />
          <div>{a && <Retrato ficha={a.ficha} acabado={a.acabado} color={a.color} nombre={a.nombre} tam={76} />}<p><b>{nombre(quien)}</b> {haciendo(f, vista)}</p><small>{casillas[lugar]?.nombre}</small></div>
        </article>
        <h3>Tus barrios</h3>
        <Barrios vista={vista} de={yo} />
        <Ultimo recientes={p.recientes} />
        {opcion(opciones, 'proponerTrato') && <button class="boton" type="button" onClick={() => p.irA('tratos')}>Proponer un trato</button>}
      </section>
    )
  }

  if (f.tipo === 'deuda') return <Deuda {...p} fase={f} nombre={nombre} efectivo={yoJ?.efectivo ?? 0} />

  if (f.tipo === 'colocar') {
    const sitios = opciones.filter((o): o is Extract<Opcion, { tipo: 'colocar' }> => o.tipo === 'colocar')
    return (
      <section class="momento">
        <Escenario tono="obra" pose="obra" titulo={`¿Dónde pones ${f.clase === 'hotel' ? 'el hotel' : 'la casa'}?`} />
        <Obra lista={sitios.map(s => ({ casilla: s.casilla, accion: s, costo: null }))} vista={vista} mesa={mesa} />
      </section>
    )
  }

  // administrar: el turno sigue; se puede construir, vender o negociar antes de terminar.
  const obras = opciones.filter((o): o is Extract<Opcion, { tipo: 'construir' }> => o.tipo === 'construir')
  const estoy = yoJ?.casilla ?? 0
  return (
    <section class="momento">
      <article class="juega-otro mio"><img src={foto(estoy)} alt="" /><div><p>Estás en <b>{casillas[estoy]?.nombre}</b></p></div></article>
      {obras.length > 0 ? (
        <><h3>Puedes construir</h3><Obra lista={obras.map(o => { const c = propiedad(o.casilla); return { casilla: o.casilla, accion: o, costo: c.tipo === 'predio' ? grupos[c.grupo].casa : null } })} vista={vista} mesa={mesa} /></>
      ) : <><h3>Tus barrios</h3><Barrios vista={vista} de={yo} /></>}
      <Ultimo recientes={p.recientes} />
      <div class="dos-botones">
        <button class="boton" type="button" onClick={() => p.irA('propiedades')}>Mis terrenos</button>
        {opcion(opciones, 'proponerTrato') && <button class="boton" type="button" onClick={() => p.irA('tratos')}>Hacer un trato</button>}
      </div>
    </section>
  )
}

/**
 * Bloque que cuenta la situación con una figura grande: el Chuto o la ficha de quien manda.
 * Crece hasta llenar lo que sobra de la pantalla; si es alto, la figura va arriba y el texto debajo.
 */
function Escenario({ tono, pose = 'piensa', figura, titulo: rotulo, children }: { tono: string; pose?: Pose; figura?: Asiento | undefined; titulo?: string; children?: ComponentChildren }) {
  return (
    <header class={`escenario ${tono}`}><div>
      {figura ? <Retrato ficha={figura.ficha} acabado={figura.acabado} color={figura.color} nombre={figura.nombre} tam={120} /> : <Anfitrion pose={pose} />}
      <div class="escenario-texto">{rotulo && <h2>{rotulo}</h2>}{children}</div>
    </div></header>
  )
}

/** Terrenos donde se puede construir ahora: foto, casitas que ya tiene y lo que cuesta la siguiente. */
function Obra({ lista, vista, mesa }: { lista: { casilla: number; accion: Accion; costo: number | null }[]; vista: Vista; mesa: MesaCelular }) {
  return (
    <ul class="obra">
      {lista.map(o => {
        const c = propiedad(o.casilla)
        const nivel = titulo(vista, o.casilla).nivel
        return (
          <li key={o.casilla}>
            <button type="button" disabled={mesa.enviando.value} style={{ '--g': c.tipo === 'predio' ? grupos[c.grupo].color : '#5b6478' }} onClick={() => void mesa.jugar(o.accion)}>
              <img src={foto(o.casilla)} alt="" />
              <span><b>{c.nombre}</b><Obras nivel={nivel} /></span>
              <strong>{nivel === 4 ? 'Hotel' : 'Casa'}{o.costo !== null && <small>{soles(o.costo)}</small>}</strong>
            </button>
          </li>
        )
      })}
    </ul>
  )
}

interface SubastaProps extends Props {
  fase: Extract<Fase, { tipo: 'subasta' }>
  nombre: (id: string) => string
}
function Subasta({ fase, opciones, vista, mesa, nombre, asientos, yo, recientes }: SubastaProps) {
  const pujar = opcion(opciones, 'pujar')
  const [monto, setMonto] = useState<number | null>(null)
  const obj = fase.objeto
  const etiqueta = obj.clase === 'propiedad' ? casillas[obj.casilla]?.nombre ?? '' : obj.clase === 'hotel' ? 'Hotel del banco' : 'Casa del banco'
  const valido = pujar && monto !== null && monto >= pujar.minimo && monto <= pujar.maximo
  const rapidas = pujar ? [pujar.minimo, pujar.minimo + 20, pujar.minimo + 50].filter(m => m <= pujar.maximo) : []
  const enPie = fase.enPie.map(id => asientos.find(a => a.id === id)).filter((a): a is Asiento => !!a)
  const lider = asientos.find(a => a.id === fase.lider)
  const efectivo = vista.jugadores.find(j => j.id === yo)?.efectivo ?? 0
  return (
    <section class="momento subasta">
      <header class="subasta-lugar">
        {obj.clase === 'propiedad' ? <img src={foto(obj.casilla)} alt="" /> : <Anfitrion pose="remate" />}
        <div><h2>{etiqueta}</h2><p>{obj.clase === 'propiedad' ? `Vale ${soles(propiedad(obj.casilla).precio)}` : 'La última del banco'}. Tienes {soles(efectivo)}.</p></div>
      </header>
      <Escenario tono={fase.lider === yo ? 'gano' : 'remate'} pose="remate" figura={lider}>
        <span>{fase.lider === yo ? 'Vas ganando' : fase.lider ? `Gana ${nombre(fase.lider)}` : 'Nadie ha pujado. Empieza en'}</span>
        <b class="puja" key={fase.puja}>{soles(fase.puja || economia.subastaMinima)}</b>
      </Escenario>
      <ul class="en-pie" aria-label="Siguen en el remate">{enPie.map(a => <li key={a.id} class={a.id === fase.lider ? 'gana' : ''}><Retrato ficha={a.ficha} acabado={a.acabado} color={a.color} nombre={a.nombre} tam={44} /><span>{a.id === yo ? 'Tú' : a.nombre}</span></li>)}</ul>
      {pujar ? (
        <>
          <div class="rapidas">{rapidas.map((m, i) => <button key={m} class={`boton ${i ? 'azul' : 'sol'}`} type="button" disabled={mesa.enviando.value} onClick={() => void mesa.jugar({ tipo: 'pujar', monto: m })}>{soles(m)}</button>)}</div>
          <div class="otro-monto">
            <input aria-label={`Otro monto, máximo ${soles(pujar.maximo)}`} inputMode="numeric" value={monto ?? ''} placeholder={`Otro, hasta ${pujar.maximo}`} onInput={e => {
              const v = Number((e.target as HTMLInputElement).value.replace(/\D/g, ''))
              setMonto(v || null)
            }} />
            <button class="boton" type="button" disabled={!valido || mesa.enviando.value} onClick={() => void mesa.jugar({ tipo: 'pujar', monto: monto! })}>Pujar</button>
          </div>
        </>
      ) : <p class="ayuda">{fase.lider === yo ? 'Aguanta: los demás deciden si suben.' : 'Ya no te alcanza para subir la puja.'}</p>}
      {recientes.length > 0 && <p class="ayuda">{recientes.at(-1)?.texto}</p>}
    </section>
  )
}

interface Sugerencia { clave: string; texto: string; valor: number; accion: Accion; casilla?: number }
interface DeudaProps extends Props {
  fase: Extract<Fase, { tipo: 'deuda' }>
  nombre: (id: string) => string
  efectivo: number
}
function Deuda({ fase, opciones, vista, mesa, efectivo, nombre }: DeudaProps) {
  const [confirmar, setConfirmar] = useState(false)
  const total = totalDeuda(fase)
  const faltan = Math.max(0, total - efectivo)
  const cubierto = Math.min(100, Math.round((efectivo / total) * 100))
  const sugerencias: Sugerencia[] = opciones.flatMap((o): Sugerencia[] => {
    if (o.tipo === 'hipotecar') return [{ clave: `h${o.casilla}`, casilla: o.casilla, texto: `Hipotecar ${casillas[o.casilla]?.nombre}`, valor: propiedad(o.casilla).hipoteca, accion: o }]
    if (o.tipo === 'venderConstruccion') {
      const p = propiedad(o.casilla)
      if (p.tipo !== 'predio') return []
      return [{ clave: `c${o.casilla}`, casilla: o.casilla, texto: `Vender una casa de ${p.nombre}`, valor: precioVenta(p.grupo), accion: o }]
    }
    if (o.tipo === 'venderGrupo') {
      const total2 = nivelesDe(vista, o.grupo).reduce((s, n) => s + n, 0) * precioVenta(o.grupo)
      return total2 > 0 ? [{ clave: `g${o.grupo}`, texto: `Vender todas las construcciones de ${grupoNombre(o.grupo)}`, valor: total2, accion: o }] : []
    }
    return []
  })
  const quiebra = opcion(opciones, 'declararBancarrota')
  return (
    <section class="momento deuda">
      <Escenario tono="debe" pose="pobre" titulo={`Debes ${soles(total)}`}>
        <p>A {unir(fase.partes.map(p => (p.a === BANCO ? 'el banco' : nombre(p.a))))}. {faltan ? <>Te faltan <b>{soles(faltan)}</b>.</> : 'Ya te alcanza.'}</p>
      </Escenario>
      <div class="barra-deuda" role="progressbar" aria-label="Cuánto cubres" aria-valuemin={0} aria-valuemax={100} aria-valuenow={cubierto}>
        <span style={{ transform: `scaleX(${cubierto / 100})` }} />
      </div>
      {sugerencias.length > 0 && (
        <ul class="sugerencias">
          {sugerencias.map(s => {
            const quedan = Math.max(0, faltan - s.valor)
            return (
              <li key={s.clave}>
                <button class="fila-accion" type="button" disabled={mesa.enviando.value} onClick={() => void mesa.jugar(s.accion)}>
                  {s.casilla !== undefined && <img src={foto(s.casilla)} alt="" />}
                  <span>{s.texto}</span>
                  <span class="monto-accion">+{soles(s.valor)}<small>{quedan ? `faltan ${soles(quedan)}` : 'alcanza'}</small></span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
      {quiebra && !confirmar && <button class="boton rojo" type="button" onClick={() => setConfirmar(true)}>Declararme en bancarrota</button>}
      {quiebra && confirmar && (
        <div class="confirmar" role="alertdialog" aria-label="Confirmar bancarrota">
          <Icono nombre="alerta" />
          <p>Entregas todo lo que tienes a los acreedores. No se puede deshacer.</p>
          <div class="acciones-en-linea">
            <button class="boton" type="button" onClick={() => setConfirmar(false)}>No, volver</button>
            <button class="boton rojo" type="button" onClick={() => void mesa.jugar({ tipo: 'declararBancarrota' })}>Sí, declarar</button>
          </div>
        </div>
      )}
    </section>
  )
}

/** Lo contrario de la acción principal: siempre a la vista, más discreto. */
function secundaria(ops: Opcion[]): { accion: Accion; texto: string } | null {
  if (opcion(ops, 'rechazarCompra')) return { accion: { tipo: 'rechazarCompra' }, texto: 'A remate' }
  const rechazar = opcion(ops, 'rechazarTrato')
  if (rechazar) return { accion: rechazar, texto: 'Rechazar' }
  const retirar = opcion(ops, 'retirarTrato')
  if (retirar) return { accion: retirar, texto: 'Retirar mi oferta' }
  if (opcion(ops, 'retirarse')) return { accion: { tipo: 'retirarse' }, texto: 'Me retiro' }
  return null
}

/** Barra fija sobre la repisa: el botón del momento o a quién le toca. */
export function BarraMomento({ mesa, vista, opciones, esperando, yo, enviando, animando }: {
  mesa: MesaCelular; vista: Vista; opciones: Opcion[]; esperando: string[]; yo: string; enviando: boolean; animando: string | null
}) {
  const p = principal(opciones, vista)
  const nombre = (id: string) => nombreDe(vista, id, yo)
  const s = secundaria(opciones)
  if (cima(vista).tipo === 'fin') return <p class="barra-estado" role="status" aria-live="polite">La partida terminó</p>
  const f = cima(vista)
  // Mientras el tablero cuenta la jugada, lo que se ve aquí ya se jugó. En el remate sí se puede seguir pujando.
  if ((!p && !s) || (animando !== null && f.tipo !== 'subasta')) {
    const faltan = f.tipo === 'deuda' ? totalDeuda(f) - (vista.jugadores.find(j => j.id === yo)?.efectivo ?? 0) : 0
    const texto = animando !== null ? 'Mira el tablero' : f.tipo === 'deuda' && f.deudor === yo ? `Reúne ${soles(faltan)} más para pagar` : esperando.includes(yo) ? 'Te toca decidir' : `Espera a ${unir(esperando.map(nombre))}`
    return <p class="barra-estado" role="status" aria-live="polite">{texto}</p>
  }
  return (
    <div class={`barra-accion${p && s ? ' doble' : ''}`}>
      {p && (
        <button class={`boton grande boton-principal ${p.clase} ${esperando.includes(yo) ? 'destello' : ''}`} type="button" disabled={enviando} onClick={() => { if (p.accion.tipo === 'tirar' && document.querySelector('.dados-mano.lista')) empuje.value++; else void mesa.jugar(p.accion) }}>
          <Icono nombre={p.icono} tam={32} />
          <span>{enviando ? 'Enviando…' : p.texto}</span>
        </button>
      )}
      {s && <button class="boton boton-contrario" type="button" disabled={enviando} onClick={() => void mesa.jugar(s.accion)}>{s.texto}</button>}
    </div>
  )
}
