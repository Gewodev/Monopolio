import type { ComponentChildren } from 'preact'
import { useEffect, useState } from 'preact/hooks'
import {
  BANCO, casillas, colaSorteo, economia, esPropiedad, faltanPorJugar, faseDe, POZO, propiedad, titulo, totalDeuda, tratosPendientes, type Accion, type Motivo, type Opcion, type Trato, type Vista,
} from '@soles/motor'
import { Billete, CartaMazo, DorsoMazo, Titulo, TituloReves } from '../comun/Cartas.tsx'
import type { Asiento, Gesto, MesaCelular } from '../comun/contrato.ts'
import { colorDe, soles } from '../comun/catalogo.ts'
import { FlechasCambio } from '../comun/FlechasCambio.tsx'
import { Icono } from '../comun/Icono.tsx'
import { Monton } from '../comun/Monton.tsx'
import { Anfitrion } from '../comun/Anfitrion.tsx'
import { decirLote } from '../comun/narrar.ts'
import { billetesDe } from '../jugador/cuentas.ts'
import { Contador } from '../jugador/Cabecera.tsx'
import { QUE } from '../jugador/Mapa.tsx'
import { Boton, Disco, FotoLugar, Obras, Reloj, tono } from '../jugador/piezas.tsx'
import { cobraHoy, filaAlquiler, haciendo, lugar, nombreDe, opcion, opcionEn, serieDe, turnosHasta } from '../jugador/util.ts'
import type { Momento, Vivo } from './cola.ts'
import { Dados } from './Dados.tsx'

export interface PropsCentro {
  mesa: MesaCelular; vista: Vista; vivo: Vivo; momento: Momento | null; ocupada: boolean; opciones: Opcion[]; esperando: string[]
  yo: string; asientos: Asiento[]; /** Cambia con cada tirada. */ tiro: number
  /** Casilla que se tocó para verla. */
  ver: number | null
  /** Lo último que pasó, en una línea. */
  noticia: string | null
  jugar: (a: Accion, g?: Gesto) => Promise<boolean>
  cerrarVer: () => void
  seguir: () => void
  abrir: (id: number, entre: number[]) => void
  pedir: (a: string, casilla: number) => void
  construir: (clave: string) => void
  /** Vuelve a abrir la pantalla de lo que toca decidir, si se dejó a un lado. */
  volver: { texto: string; alTocar: () => void } | null
}

const de = (asientos: Asiento[], id: string) => asientos.find(a => a.id === id)

/** Lo que pasa ahora, en el centro del tablero: los dados, la decisión de quien juega, el dinero que se mueve y la carta que salió. */
export function Centro(p: PropsCentro) {
  const { momento, vista, yo, ver, asientos } = p
  if (momento?.tipo === 'sorteo') return <Placa clase="aviso-sorteo" clave={momento.id}><Anfitrion pose="pututu" quien="pareja" /><div><h2 aria-live="polite">¿Quién va primero?</h2><p>Cada persona lanza sus dados. El número más alto empieza.</p></div></Placa>
  if (momento?.tipo === 'empate') return <Placa clase="aviso-sorteo empate" clave={momento.id}><h2 aria-live="polite">¡Empate!</h2><p class="empatan">{momento.jugadores.map(id => <span key={id}><Disco a={de(asientos, id)} tam={52} /><b>{nombreDe(vista, id, yo)}</b></span>)}</p><p>Sacaron lo mismo y vuelven a lanzar.</p></Placa>
  if (momento?.tipo === 'orden') return <Orden {...p} m={momento} />
  if (momento?.tipo === 'carta') return (
    <Placa clase="sale-carta" clave={momento.id}>
      <p class="pl-quien"><Disco a={de(asientos, momento.jugador)} tam={34} /><b>{momento.jugador === yo ? 'Te salió' : `A ${nombreDe(vista, momento.jugador, yo)} le salió`}</b></p>
      <button type="button" class="carta-gira" aria-label="Seguir" onClick={p.seguir}><span><CartaMazo id={momento.tarjeta} /></span><span aria-hidden="true"><DorsoMazo mazo={momento.mazo} /></span></button>
    </Placa>
  )
  if (momento?.tipo === 'pago') return <Pago {...p} m={momento} />
  if (momento?.tipo === 'compra') return (
    <Placa clase="comprado" clave={momento.id} estilo={tono(de(asientos, momento.jugador))}>
      <span class="comprado-carta"><Titulo id={momento.casilla} /></span>
      <div><Disco a={de(asientos, momento.jugador)} tam={58} /><h2>{momento.jugador === yo ? '¡Es tuyo!' : `Es de ${nombreDe(vista, momento.jugador, yo)}`}</h2><p>{lugar(momento.casilla)}</p></div>
    </Placa>
  )
  if (momento?.tipo === 'trueque') return <Trueque trato={momento.trato} asientos={asientos} vista={vista} yo={yo} rotulo="¡Trato hecho!" clase="cruza" clave={momento.id} />
  if (momento?.tipo !== 'dados' && ver !== null) return <Lugar {...p} id={ver} />
  return <Turno {...p} />
}

function Placa({ children, clase = '', estilo, clave }: { children: ComponentChildren; clase?: string; estilo?: Record<string, string> | undefined; clave?: number | string }) {
  return <section key={clave} class={`placa ${clase}`} style={estilo}>{children}</section>
}

/** Quién juega y qué toca. */
function Turno(p: PropsCentro) {
  const { mesa, vista, vivo, momento, ocupada, opciones, esperando, yo, asientos, tiro, jugar, noticia, volver } = p
  const f = faseDe(vista, yo), quien = vivo.turno ?? vista.jugadores[vista.turno]!.id, mio = quien === yo
  const enviando = mesa.enviando.value, libre = !ocupada
  const tirar = opcion(opciones, 'tirar'), comprar = f.tipo === 'decidirCompra' && libre && mio
  const [lance, setLance] = useState(false)
  useEffect(() => { if (!enviando) setLance(false) }, [enviando, tiro])
  // El número se dice cuando los dados ya cayeron
  const tirada = momento?.tipo === 'dados' ? momento.id : null, [caida, setCaida] = useState<typeof tirada>(null)
  useEffect(() => {
    if (tirada === null) return
    const t = setTimeout(() => setCaida(tirada), 780)
    return () => clearTimeout(t)
  }, [tirada])
  const lanzar = (g?: Gesto) => { setLance(true); void jugar({ tipo: 'tirar' }, g) }

  if (comprar) return <Compra {...p} casilla={f.casilla} />
  const cambio = libre && !(mio && (tirar || opcion(opciones, 'terminarTurno'))) ? tratosPendientes(vista).filter(t => t.de !== yo && t.para !== yo) : []
  if (cambio.length) {
    const t = cambio[cambio.length - 1]!
    return <Trueque trato={t} asientos={asientos} vista={vista} yo={yo} clave={t.id} rotulo="¡Hay un intercambio!" pie={`${nombreDe(vista, t.para, yo)} lo está pensando${cambio.length > 1 ? `. Hay ${cambio.length} a la vez` : ''}`} />
  }
  if (libre && f.tipo === 'subasta' && !f.enPie.includes(yo)) return (
    <Placa clase="comprado subasta-ajena" clave="subasta"><span class="comprado-carta"><Titulo id={f.objeto.casilla} /></span>
      <div><h2>Subasta</h2><p>{f.lider ? `${nombreDe(vista, f.lider, yo)} ofrece` : 'Nadie ofrece todavía'}</p><strong key={f.puja}>{soles(f.puja || economia.subastaMinima)}</strong></div></Placa>
  )

  const j = vista.jugadores.find(x => x.id === quien), preso = !!vivo.preso[quien]
  const salvo = opcion(opciones, 'usarSalvoconducto'), fianza = opcion(opciones, 'pagarFianza')
  const sorteo = f.tipo === 'sorteo' ? colaSorteo(f) : null, desempata = !!sorteo?.find(p => p.id === quien)?.empatado
  const toca = libre && mio && !!tirar, termina = libre && mio && f.tipo === 'administrar'
  const faltan = faltanPorJugar(vista), espero = !mio && libre && !faltan.length && !sorteo && vista.jugadores.find(x => x.id === yo)?.activo ? turnosHasta(vista, yo) : 0
  const conDados = momento?.tipo === 'dados' || toca || (lance && mio) || (!!vivo.dados && !termina)
  const rotulo = momento?.tipo === 'dados' && caida !== tirada ? (mio ? '¡Ahí van!' : `Lanza ${nombreDe(vista, momento.jugador, yo)}`)
    : momento?.tipo === 'dados' ? `${mio ? 'Sacaste' : `${nombreDe(vista, momento.jugador, yo)} sacó`} ${momento.dados[0] + momento.dados[1]}${momento.doble ? ', ¡dobles!' : ''}`
    : sorteo ? (mio ? '¡Te toca lanzar!' : `Lanza ${nombreDe(vista, quien, yo)}`)
    : mio ? (toca ? (preso ? 'Estás en la Comisaría' : vista.dobles ? '¡Dobles! Lanzas otra vez' : '¡Te toca!') : 'Tu turno') : `Juega ${nombreDe(vista, quien, yo)}`
  const ido = libre && !esperando.includes(yo) ? mesa.info.value?.ausente : undefined
  const linea = !libre ? noticia
    : ido ? quien === ido.quien ? 'Sin conexión, le esperamos' : `Esperamos a ${nombreDe(vista, ido.quien, yo)}`
    : sorteo ? (desempata ? 'Desempate: vuelven a lanzar' : 'El número más alto empieza')
    : toca ? (preso ? `Intento ${(j?.comisaria ?? 0) + 1} de 3: con dobles sales` : vista.dobles === 2 ? 'Un tercer doble te lleva a la Comisaría' : 'Desliza los dados o tócalos')
    : termina ? 'Construye, cambia o termina'
    : esperando.includes(yo) ? 'Te toca decidir' : f.tipo === 'deuda' ? `${nombreDe(vista, f.deudor, yo)} junta ${soles(totalDeuda(f))}` : f.tipo === 'tirar' ? (vista.dobles ? 'Sacó dobles y lanza otra vez' : 'Va a lanzar los dados') : haciendo(f, vista).replace(/^./, x => x.toUpperCase())
  return (
    <div class={`turno-linea${mio ? ' mio' : ''}${toca ? ' toca' : ''}`} style={tono(de(asientos, quien))}>
      <header><Disco a={de(asientos, quien)} tam={42} /><p role="status"><b>{rotulo}</b>{linea && <small key={linea}>{linea}</small>}</p>
        {libre && !ido && <Reloj mesa={mesa} callado={!esperando.includes(yo)} />}{ido && <Vuelve key={ido.quien} quedan={ido.quedan} />}{espero > 0 && !ido && <span class={`espero${espero === 1 ? ' sigues' : ''}`}>{espero === 1 ? 'Sigues tú' : `En ${espero} turnos`}</span>}</header>
      <div class="pano">{conDados && <Dados valores={vivo.dados} tiro={tiro} enviando={lance && mio && momento?.tipo !== 'dados'} alLanzar={toca && !enviando ? lanzar : undefined} />}
        {toca && !lance && <Icono nombre="arriba" tam={30} />}</div>
      <footer>
        {toca && preso && <>{salvo && <Boton clase="oscuro" icono="llave" texto="Usar tarjeta" ocupado={enviando} alTocar={() => void jugar(salvo)} />}{fianza && <Boton clase="dinero" texto="Pagar fianza" monto={soles(economia.fianza)} ocupado={enviando} alTocar={() => void jugar(fianza)} />}</>}
        {termina && opcion(opciones, 'terminarTurno') && <button type="button" class="boton accion" disabled={enviando} onClick={() => void jugar({ tipo: 'terminarTurno' })}>Terminar turno</button>}
        {libre && volver && <button type="button" class="boton accion" onClick={volver.alTocar}>{volver.texto}</button>}
      </footer>
    </div>
  )
}

/** Llegué a un lugar libre: su carta, cómo quedo si lo compro y qué gano con él. */
function Compra({ mesa, vista, opciones, yo, casilla, jugar, abrir }: PropsCentro & { casilla: number }) {
  const c = propiedad(casilla), s = serieDe(casilla), efectivo = vista.jugadores.find(j => j.id === yo)?.efectivo ?? 0, queda = efectivo - c.precio
  const tengo = s.ids.filter(id => titulo(vista, id).dueno === yo).length
  const comprar = opcion(opciones, 'comprar'), dejar = opcion(opciones, 'rechazarCompra'), ocupado = mesa.enviando.value
  const hipotecas = queda < 0 ? opciones.flatMap(o => (o.tipo === 'hipotecar' ? [propiedad(o.casilla)] : [])).sort((a, b) => a.hipoteca - b.hipoteca) : []
  const juntar = hipotecas.find(p => p.hipoteca >= -queda) ?? hipotecas.at(-1)
  return (
    <Placa clase="comprar" clave={`compra${casilla}`} estilo={{ '--g': s.color }}>
      <button type="button" class="comprar-carta" aria-label={`Ver la carta de ${c.nombre}`} onClick={() => abrir(casilla, s.ids)}><Titulo id={casilla} /></button>
      <div class="comprar-dato">
        <header><span class="sello">Está libre</span><Reloj mesa={mesa} /></header>
        <h2>{c.nombre}</h2>
        <dl><div><dt>Precio</dt><dd>{soles(c.precio)}</dd></div><div class={queda < 0 ? 'mal' : ''}><dt>{queda < 0 ? 'Te faltan' : 'Te quedan'}</dt><dd>{soles(queda)}</dd></div><div><dt>Te pagan</dt><dd>{cobraHoy(vista, casilla)}</dd></div></dl>
        <p>{tengo + 1 === s.ids.length ? `Completas ${s.nombre}` : `${tengo + 1} de ${s.ids.length} en ${s.nombre}`}</p>
        <footer>
          {dejar && <button type="button" class="boton contorno" disabled={ocupado} onClick={() => void jugar(dejar)}>{vista.config.subastas ? 'Subastar' : 'Dejar'}</button>}
          {!comprar && juntar ? <button type="button" class="boton dinero" onClick={() => abrir(juntar.id, hipotecas.map(p => p.id))}>Hipotecar</button> : <button type="button" class="boton dinero" disabled={!comprar || ocupado} onClick={() => void jugar({ tipo: 'comprar' })}>Comprar</button>}
        </footer>
      </div>
    </Placa>
  )
}

const POR: Partial<Record<Motivo, string>> = { vuelta: 'Por pasar por la Plaza de Armas', tarjeta: 'Por la carta', fianza: 'Fianza de la Comisaría', pozo: 'El pozo del Mirador', interesHipoteca: 'Interés de hipoteca' }

/** El dinero cambia de manos solo: aquí se ve grande quién paga, quién cobra y cuánto. */
function Pago({ m, yo, vista, vivo, asientos }: PropsCentro & { m: Extract<Momento, { tipo: 'pago' }> }) {
  const mia = m.movidas.find(x => x.de === yo || x.a === yo), una = m.movidas.length === 1, x = mia ?? m.movidas[0]!
  const todosPagan = !una && m.movidas.every(y => y.a === x.a), todosCobran = !una && !todosPagan
  const cobro = mia?.a === yo, pago = mia?.de === yo
  const monto = (cobro && todosPagan) || (pago && todosCobran) ? m.movidas.reduce((s, y) => s + y.monto, 0) : x.monto
  const cara = (id: string, varios: boolean) => varios
    ? <figure><span class="pago-varios">{m.movidas.slice(0, 4).map(y => <Disco key={y.de + y.a} a={de(asientos, todosPagan ? y.de : y.a)} tam={38} />)}</span><figcaption>{todosPagan ? 'Todos' : 'A todos'}</figcaption></figure>
    : <figure>{de(asientos, id) ? <Disco a={de(asientos, id)} tam={64} /> : <span class="pago-caja"><Icono nombre="banco" tam={36} /></span>}<figcaption>{id === BANCO ? 'Banco' : id === POZO ? 'Pozo' : nombreDe(vista, id, yo)}</figcaption></figure>
  const motivo = x.motivo === 'alquiler' && m.casilla !== null ? `Alquiler de ${lugar(m.casilla)}` : x.motivo === 'pago' && m.casilla !== null ? lugar(m.casilla) : POR[x.motivo] ?? ''
  return (
    <Placa clase={`pago-linea${cobro ? ' cobro' : pago ? ' pago' : ''}`} clave={m.id}>
      <h2 aria-live="polite">{cobro ? '¡Cobras!' : pago ? 'Pagas' : 'Pago'}</h2>
      <div class="pago-paso">{cara(x.de, todosPagan && !pago)}<span class="pago-billetes" aria-hidden="true">{billetesDe(monto).slice(0, 4).map((v, i) => <span key={i} style={{ '--i': i }}><Billete valor={v} chico /></span>)}</span>{cara(x.a, todosCobran && !cobro)}</div>
      <strong>{cobro ? '+' : pago ? '−' : ''} {soles(monto)}</strong>
      <p>{motivo}{mia && <> · Tienes <b><Contador valor={vivo.efectivo[yo] ?? 0} /></b></>}</p>
    </Placa>
  )
}

/** Dos montones y las flechas entre ellos: todos ven qué se está cambiando. */
function Trueque({ trato, asientos, vista, yo, rotulo, pie, clase = '', clave }: { trato: Trato; asientos: Asiento[]; vista: Vista; yo: string; rotulo: string; pie?: string; clase?: string; clave: number }) {
  const [a, b] = [trato.de, trato.para].map(id => de(asientos, id))
  const lado = (x: Asiento | undefined, id: string, lote: Trato['doy']) => <figure style={tono(x)}><figcaption><Disco a={x} tam={34} /><b>{nombreDe(vista, id, yo)}</b></figcaption><div>{lote.dinero || lote.casillas.length || lote.salvoconductos ? <Monton lote={lote} /> : <em>Nada</em>}</div></figure>
  return (
    <Placa clase={`trueque-linea ${clase}`} clave={clave}>
      <h2 aria-live="polite">{rotulo}</h2>
      <div class="trueque-mesa">{lado(a, trato.de, trato.doy)}<FlechasCambio de={colorDe(a?.color ?? '').hex} para={colorDe(b?.color ?? '').hex} />{lado(b, trato.para, trato.recibo)}</div>
      <p>{pie ?? `${nombreDe(vista, trato.de, yo)} ${trato.de === yo ? 'recibes' : 'recibe'} ${decirLote(trato.recibo)}`}</p>
    </Placa>
  )
}

/** La casilla que se tocó: su carta, de quién es y qué se puede hacer con ella. */
function Lugar({ id, vista, yo, asientos, opciones, abrir, pedir, construir, cerrarVer }: PropsCentro & { id: number }) {
  const c = casillas[id]!, aca = vista.jugadores.filter(j => j.activo && j.casilla === id)
  const cerrar = <button type="button" class="redondo cerrar-lugar" aria-label="Cerrar" onClick={cerrarVer}><Icono nombre="cerrar" tam={20} /></button>
  if (!esPropiedad(c)) return (
    <Placa clase="lugar-linea sin-titulo" clave={`ver${id}`}>{cerrar}<span class="lugar-foto"><FotoLugar id={id} /></span>
      <div><h2>{c.nombre}</h2><p>{c.tipo === 'pago' ? `Quien cae paga ${soles(c.monto)}` : c.tipo === 'tarjeta' ? 'Quien cae saca una carta del mazo' : c.tipo === 'salida' ? `Al pasar se cobra ${soles(vista.config.vuelta)}` : c.tipo === 'descanso' && vista.config.pozoMirador ? `Quien cae se lleva el pozo: ${soles(vista.pozo)}` : QUE[c.tipo]}</p><Presentes ids={aca.map(j => j.id)} asientos={asientos} /></div></Placa>
  )
  const t = titulo(vista, c.id), dueno = de(asientos, t.dueno ?? ''), s = serieDe(c.id)
  const obra = t.dueno === yo && s.ids.some(x => opcionEn(opciones, 'construir', x) || opcionEn(opciones, 'venderConstruccion', x))
  return (
    <Placa clase={`lugar-linea${dueno ? ' con-dueno' : ''}`} clave={`ver${id}`} estilo={dueno ? tono(dueno) : undefined}>{cerrar}
      <button type="button" class="comprar-carta" aria-label={`Ver en grande la carta de ${c.nombre}`} onClick={() => abrir(c.id, s.ids)}>{t.hipotecada ? <TituloReves id={c.id} /> : <Titulo id={c.id} {...(dueno ? { resalta: filaAlquiler(vista, c.id) } : {})} />}</button>
      <div>
        <h2>{c.nombre}</h2>
        <p class="lugar-dueno">{dueno ? <><Disco a={dueno} tam={34} /><b>{t.dueno === yo ? 'Es tuyo' : `De ${dueno.nombre}`}</b></> : <b>Está libre</b>}<Obras nivel={t.nivel} /></p>
        <dl><div><dt>{t.dueno ? 'Cobra' : 'Precio'}</dt><dd>{t.dueno ? cobraHoy(vista, c.id) : soles(c.precio)}</dd></div>{t.hipotecada && <div class="mal"><dt>Estado</dt><dd>Hipotecada</dd></div>}</dl>
        <Presentes ids={aca.map(j => j.id)} asientos={asientos} />
        <footer>{obra ? <button type="button" class="boton dinero" onClick={() => construir(s.clave)}>Construir</button>
          : t.dueno && t.dueno !== yo ? <button type="button" class="boton oscuro" onClick={() => pedir(t.dueno!, c.id)}>Proponer cambio</button> : <button type="button" class="boton oscuro" onClick={() => abrir(c.id, s.ids)}>Ver carta</button>}</footer>
      </div>
    </Placa>
  )
}
const Presentes = ({ ids, asientos }: { ids: string[]; asientos: Asiento[] }) => ids.length ? <p class="presentes"><span>Aquí</span>{ids.map(id => <Disco key={id} a={de(asientos, id)} tam={28} />)}</p> : null

/** Lo que falta para que el juego decida por quien se cayó. */
function Vuelve({ quedan }: { quedan: number }) {
  const [s, setS] = useState(Math.ceil(quedan / 1000))
  useEffect(() => { const hasta = Date.now() + quedan, t = setInterval(() => setS(Math.max(0, Math.ceil((hasta - Date.now()) / 1000))), 500); return () => clearInterval(t) }, [])
  return <span class="reloj" role="timer" aria-label={`Se le espera ${s} segundos`}><Icono nombre="sinconexion" tam={18} />{s}</span>
}

/** Al empezar se tiran los dados para saber quién va primero. */
function Orden({ m, asientos, vista, yo }: PropsCentro & { m: Extract<Momento, { tipo: 'orden' }> }) {
  const primera = m.ev.rondas[0] ?? []
  return (
    <Placa clase="orden-linea" clave={m.id}>
      <Anfitrion pose="pututu" quien="pareja" />
      <div><h2 aria-live="polite">{m.ev.orden[0] === yo ? 'Empiezas tú' : `Empieza ${nombreDe(vista, m.ev.orden[0]!, yo)}`}</h2>
        <ol>{m.ev.orden.map((id, i) => { const r = primera.find(x => x.jugador === id); return <li key={id} style={{ ...tono(de(asientos, id)), '--i': i }}><Disco a={de(asientos, id)} tam={30} /><b>{nombreDe(vista, id, yo)}</b><span>{r ? r.dados[0] + r.dados[1] : ''}</span></li> })}</ol></div>
    </Placa>
  )
}
