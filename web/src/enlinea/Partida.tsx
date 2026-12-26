import type { ComponentChildren } from 'preact'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks'
import { faseDe, tratosPendientes, type Accion, type Vista } from '@soles/motor'
import { Anfitrion } from '../comun/Anfitrion.tsx'
import type { Asiento, Gesto, InfoSala, MesaCelular } from '../comun/contrato.ts'
import { soles } from '../comun/catalogo.ts'
import { Casa, Hotel } from '../comun/Obra.tsx'
import { Icono, type NombreIcono } from '../comun/Icono.tsx'
import { sonar, vibrar } from '../comun/sonido.ts'
import { Archivador } from '../jugador/Archivador.tsx'
import { avisoDe, type Aviso } from '../jugador/avisos.ts'
import { BORRADOR, borradorVigente, type Borrador } from '../jugador/borrador.ts'
import { Contador } from '../jugador/Cabecera.tsx'
import { armando, ArmarTrato, Cambiar, CambiosEnEspera, TratoLlegado } from '../jugador/Cambiar.tsx'
import { CartaAbierta } from '../jugador/CartaAbierta.tsx'
import { cierreDe, VerCierre, type Cierre } from '../jugador/Cierres.tsx'
import { Billetera } from '../jugador/Dinero.tsx'
import { Construir, EscenaDe, textoEscena } from '../jugador/Escenas.tsx'
import { Gente } from '../jugador/Gente.tsx'
import { Disco, Tacos, tono } from '../jugador/piezas.tsx'
import { sonidosDe } from '../jugador/sonidos.ts'
import { claveEscena, contar, miEstado, nombreDe } from '../jugador/util.ts'
import { Centro } from './Centro.tsx'
import type { Cola } from './cola.ts'
import { Final } from './Final.tsx'
import { Decir, Globos } from './Saludos.tsx'
import { Opciones } from './Opciones.tsx'
import { TableroChico, TableroVivo, type Talla } from './TableroVivo.tsx'

type Cajon = 'propiedades' | 'cambios' | 'jugadores' | 'ajustes'
const LENGUETAS: { id: Cajon; texto: string; icono: NombreIcono }[] = [
  { id: 'propiedades', texto: 'Propiedades', icono: 'cartas' },
  { id: 'cambios', texto: 'Intercambios', icono: 'tratos' },
  { id: 'jugadores', texto: 'Jugadores', icono: 'gente' },
  { id: 'ajustes', texto: 'Opciones', icono: 'ajustes' },
]

/** El tablero más grande que cabe en su hueco: echado, algo más ancho que alto para que los nombres se lean. */
function useTalla(): [(el: HTMLElement | null) => void, Talla | null] {
  const [talla, setTalla] = useState<Talla | null>(null)
  const mira = useRef<ResizeObserver | null>(null)
  const ref = useCallback((el: HTMLElement | null) => {
    mira.current?.disconnect()
    if (!el) return
    const medir = () => {
      const w = el.clientWidth, h = el.clientHeight
      if (w < 100 || h < 100) return
      const alto = Math.floor(Math.min(h, w / (w < 440 ? 0.86 : 0.98))), ancho = Math.floor(Math.min(w, alto * 1.38))
      setTalla(t => (t && t.ancho === ancho && t.alto === alto ? t : { ancho, alto }))
    }
    medir()
    mira.current = new ResizeObserver(medir)
    mira.current.observe(el)
  }, [])
  return [ref, talla]
}

/** La partida entera en el celular: el tablero al centro, yo a un lado y mi dinero al otro. Nada más ocupa la pantalla si no se pide. */
export function Partida({ mesa, cola, info, yo }: { mesa: MesaCelular; cola: Cola; info: InfoSala; yo: string }) {
  const vista = cola.vista.value as Vista, vivo = cola.vivo.value, momento = cola.momento.value, ocupada = cola.ocupada.value || mesa.animando.value !== null
  const asientos = info.asientos, asiento = asientos.find(a => a.id === yo), jugador = vista.jugadores.find(j => j.id === yo)
  const [cajon, setCajon] = useState<Cajon | null>(null)
  const [ver, setVer] = useState<number | null>(null)
  const [carta, setCarta] = useState<{ id: number; entre: number[] } | null>(null)
  const [obra, setObra] = useState<string | null>(null)
  const [billetera, setBilletera] = useState(false)
  const [cerrada, setCerrada] = useState<string | null>(null)
  const [guardado, setBorrador] = useState<Borrador>(BORRADOR)
  const borrador = useMemo(() => borradorVigente(guardado, vista, yo), [guardado, vista, yo])
  const [contestado, setContestado] = useState<number | null>(null), [viendo, setViendo] = useState<number | null>(null)
  const [aviso, setAviso] = useState<Aviso | null>(null), [noticia, setNoticia] = useState<string | null>(null)
  const [cierres, setCierres] = useState<Cierre[]>([])
  const [delta, setDelta] = useState<{ id: number; monto: number } | null>(null)
  const [nuevas, setNuevas] = useState<number[]>([])
  const [tiro, setTiro] = useState(0)
  const [historia, setHistoria] = useState<Hecho[]>([])
  const [hueco, talla] = useTalla()
  const reloj = useRef<ReturnType<typeof setTimeout>>(undefined)
  const avisar = (a: Aviso) => { setAviso(a); clearTimeout(reloj.current); reloj.current = setTimeout(() => setAviso(null), 3200) }

  useEffect(() => cola.alContar((ev, v) => {
    for (const [sonido, como] of sonidosDe([ev], v, yo)) sonar(sonido, como)
    if (ev.tipo === 'dados') setTiro(t => t + 1)
    if (ev.tipo === 'turno') { setNoticia(null); setVer(null); if (ev.jugador === yo) vibrar([45, 70, 45]) }
    if (ev.tipo === 'propiedad' && ev.a === yo) { setNuevas(n => [...n, ev.casilla]); setTimeout(() => setNuevas(n => n.filter(x => x !== ev.casilla)), 1600) }
    if (ev.tipo === 'dinero' && ev.motivo !== 'inicio' && (ev.a === yo || ev.de === yo)) {
      setDelta({ id: Math.random(), monto: ev.a === yo ? ev.monto : -ev.monto })
      sonar(ev.a === yo ? 'cobrar' : 'pagar')
      vibrar(ev.a === yo ? 30 : [40, 60, 40])
    }
    const cierre = ev.tipo === 'tratoCerrado' && ev.como === 'aceptado' ? null : cierreDe(ev, v, yo)
    if (cierre) setCierres(c => [...c, cierre].slice(-2))
    const a = avisoDe(ev, yo, id => nombreDe(v, id, yo), v)
    if (a && ev.tipo !== 'turno') setHistoria(h => [{ id: a.id, texto: a.texto, tono: a.tono, quien: 'jugador' in ev ? ev.jugador : ev.tipo === 'propiedad' ? ev.a : ev.tipo === 'dinero' ? yo : ev.tipo === 'subastaCierra' ? ev.ganador : ev.tipo === 'tratoPropuesto' || ev.tipo === 'tratoCerrado' ? ev.trato.de : null }, ...h].slice(0, 30))
    if (!a || ev.tipo === 'turno' || ev.tipo === 'dados' || (ev.tipo === 'tratoCerrado' && ev.como === 'aceptado')) return
    setNoticia(a.texto)
    // El centro del tablero ya cuenta los dados, la carta, el dinero y la compra
    const paraMi = ev.tipo === 'tratoPropuesto' && ev.trato.para === yo && v.jugadores[v.turno]?.id === yo // en mi turno no se abre solo: que al menos se note
    if (!cierre && (!a.deFondo || paraMi) && ev.tipo !== 'dinero' && ev.tipo !== 'tarjeta' && ev.tipo !== 'propiedad') avisar(a)
  }), [cola, yo])
  useEffect(() => mesa.alNegar(motivo => { sonar('error'); avisar({ id: Date.now(), texto: motivo, tono: 'mal' }) }), [mesa])

  // El gesto o botón de volver no saca de la partida por accidente: cierra lo abierto o muestra las opciones
  useEffect(() => {
    history.pushState({ partida: true }, '')
    const atras = () => {
      history.pushState({ partida: true }, '')
      setCarta(null); setObra(null); setBilletera(false); setVer(null)
      setCajon(c => (c ? null : 'ajustes'))
    }
    addEventListener('popstate', atras)
    return () => removeEventListener('popstate', atras)
  }, [])
  // Con la partida en otra pestaña o la app detrás, el título avisa
  useEffect(() => {
    const titulo = document.title
    const poner = () => { document.title = document.hidden && mesa.esperando.value.includes(yo) ? '¡Te toca! PERUPOLY' : titulo }
    const dejar = mesa.esperando.subscribe(poner)
    document.addEventListener('visibilitychange', poner)
    return () => { dejar(); document.removeEventListener('visibilitychange', poner); document.title = titulo }
  }, [mesa, yo])

  const jugar = (a: Accion, gesto?: Gesto): Promise<boolean> => mesa.jugar(a, gesto).then(r => {
    if (!r.ok && a.tipo === 'pujar' && r.error?.startsWith('La puja mínima')) avisar({ id: Date.now(), texto: 'Ofrecieron antes que tú. Elige otro monto.', tono: 'neutro' })
    else if (!r.ok) { sonar('error'); avisar({ id: Date.now(), texto: r.error ?? 'No se pudo. Prueba de nuevo.', tono: 'mal' }) }
    else if ('trato' in a) setContestado(a.trato)
    return r.ok
  })

  // Hasta que se termina de contar lo que pasó, lo nuevo no se puede tocar
  const opciones = ocupada ? [] : mesa.opciones.value, esperando = ocupada ? [] : mesa.esperando.value
  const f = faseDe(vista, yo), enviando = mesa.enviando.value
  const clave = claveEscena(vista, yo, esperando), aCentro = f.tipo === 'tirar' || f.tipo === 'decidirCompra'
  const vigente = clave !== null && !aCentro && f.tipo !== 'fin' && !ocupada && !(f.tipo === 'trato' && f.id === contestado)
  const escena = vigente && cerrada !== clave && borrador.contra === null
  const tratando = !escena && armando(borrador, vista, yo)
  const tratos = tratosPendientes(vista), abierto = !tratando && !escena ? tratos.find(t => t.id === viendo && t.id !== contestado && (t.de === yo || t.para === yo)) : undefined
  useEffect(() => { if (escena) { setObra(null); setCarta(null); setBilletera(false); setCajon(null); setBorrador(b => (f.tipo !== 'trato' && b.abierto && b.contra === null ? { ...b, abierto: false } : b)) } }, [escena ? clave : null])
  useEffect(() => { if (f.tipo === 'trato') setCerrada(null) }, [f.tipo])
  // Lo que toca decidir en el centro no puede quedar detrás de lo que se estaba mirando
  const toca = !ocupada && esperando.includes(yo)
  useEffect(() => { if (toca && f.tipo === 'decidirCompra') { setVer(null); setCajon(null); setCarta(null) } }, [toca, f.tipo, vista.numeroTurno])
  useEffect(() => { if (tratando) setCajon(null) }, [tratando])

  const abrir = (id: number, entre: number[]) => setCarta({ id, entre })
  const pedir = (a: string, casilla: number) => { setVer(null); setBorrador({ ...BORRADOR, con: a, abierto: true, recibo: { dinero: 0, casillas: [casilla], salvoconductos: 0 } }) }
  const contraofertar = (id: number) => {
    const t = tratos.find(x => x.id === id)
    if (!t) return
    setViendo(null)
    setBorrador({ con: t.de, doy: t.recibo, recibo: t.doy, contra: id, abierto: true })
  }
  const tocarCasilla = useCallback((id: number) => { setCajon(null); setVer(v => (v === id ? null : id)) }, [])
  const comunes = { mesa, vista, opciones, yo, asientos, jugar, abrir, contraofertar, alTratar: () => { setCerrada(clave); setCajon('cambios') } }

  const mios = tratos.filter(t => t.para === yo && t.id !== contestado).length
  const quien = vivo.turno ?? yo, hablando = momento?.tipo === 'pago' ? momento.casilla : momento?.tipo === 'compra' ? momento.casilla : !ocupada && f.tipo === 'decidirCompra' ? f.casilla : !ocupada && f.tipo === 'subasta' ? f.objeto.casilla : ver
  const vuelve = vigente && !escena ? textoEscena(vista, yo) : null
  const ancha = tratando || !!abierto || escena
  const mia = tratando || !!abierto || (escena && f.tipo === 'trato')
  const cuenta = contar(vista, yo)

  return (
    <main class={`juego linea${quien === yo ? ' mi-turno-linea' : ''}`} style={tono(asiento)}>
      <div class="linea-mesa" inert={ancha || !!carta || !!obra || billetera}>
        <section class={`yo-linea${quien === yo ? ' juega' : ''}`} aria-label="Tú" data-quien={yo}>
          <Disco a={asiento} tam={52} /><p><b>{jugador?.nombre}</b><small>{ocupada ? (quien === yo ? 'Es tu turno' : 'Esperas tu turno') : miEstado(vista, yo, esperando)}</small></p>
          <span class="yo-tiene" aria-label={`${cuenta.terrenos} terrenos, ${cuenta.casas} casas y ${cuenta.hoteles} hoteles`}><span><Icono nombre="cartas" tam={16} />{cuenta.terrenos}</span><span><Casa alto={13} />{cuenta.casas}</span><span><Hotel alto={13} />{cuenta.hoteles}</span></span>
          <Decir mesa={mesa} />
        </section>
        <Otros vista={vista} vivo={vivo.efectivo} turno={quien} yo={yo} asientos={asientos} anfitrion={info.anfitrion ?? null} alTocar={() => setCajon('jugadores')} />
        <div class="hueco" ref={hueco}>
          {talla && <TableroVivo vista={vista} vivo={vivo} yo={yo} asientos={asientos} talla={talla} luz={hablando ?? null} alTocar={tocarCasilla}>
            <Centro mesa={mesa} vista={vista} vivo={vivo} momento={momento} ocupada={ocupada} opciones={opciones} esperando={esperando} yo={yo} asientos={asientos} tiro={tiro} ver={ver} noticia={noticia} jugar={jugar}
              cerrarVer={() => setVer(null)} seguir={() => cola.seguir()} abrir={abrir} pedir={pedir} construir={setObra} irACambiar={() => setCajon('cambios')} volver={vuelve && { texto: vuelve.texto, alTocar: () => { setBorrador(BORRADOR); setCerrada(null) } }} />
          </TableroVivo>}
        </div>
        <button type="button" class="plata-linea" aria-label={`Tu dinero: ${soles(vivo.efectivo[yo] ?? 0)}. Abrir la billetera`} onClick={() => setBilletera(true)}>
          <small>Tu dinero</small><b><Contador valor={vivo.efectivo[yo] ?? 0} /></b>
          {delta && <span key={delta.id} class={`delta-linea ${delta.monto > 0 ? 'sube' : 'baja'}`} aria-hidden="true">{delta.monto > 0 ? '+' : '−'} {soles(Math.abs(delta.monto))}</span>}
        </button>
        <nav class="lenguetas" aria-label="Lo tuyo y los demás">{LENGUETAS.map(l => (
          <button key={l.id} type="button" class={`de-${l.id}`} aria-expanded={cajon === l.id} onClick={() => setCajon(cajon === l.id ? null : l.id)}>
            <Icono nombre={l.icono} tam={24} /><span>{l.texto}</span>{l.id === 'cambios' && mios > 0 && <i>{mios}</i>}{l.id === 'cambios' && !mios && vista.tratosPermitidos && <i class="punto" />}
          </button>
        ))}</nav>
      </div>

      {cajon && <CajonLateral titulo={LENGUETAS.find(l => l.id === cajon)!.texto} clase={`de-${cajon}`} alCerrar={() => setCajon(null)}>
        {cajon === 'propiedades' && (jugador?.activo ? <Archivador vista={vista} opciones={opciones} yo={yo} asientos={asientos} nuevas={nuevas} abrir={abrir} construir={setObra} pedir={pedir} /> : <Fuera />)}
        {cajon === 'cambios' && (jugador?.activo ? <><CambiosEnEspera menos={null} contestado={contestado} yo={yo} vista={vista} asientos={asientos} opciones={opciones} enviando={enviando} jugar={jugar} ver={id => { setCajon(null); setViendo(id) }} />
          <Cambiar vista={vista} opciones={opciones} yo={yo} asientos={asientos} borrador={borrador} setBorrador={setBorrador} /></> : <Fuera />)}
        {cajon === 'jugadores' && <Gente vista={vista} yo={yo} asientos={asientos} esperando={esperando} opciones={opciones} abrir={abrir} cambiarCon={id => setBorrador({ ...BORRADOR, con: id, abierto: true })} />}
        {cajon === 'jugadores' && historia.length > 0 && <Historia hechos={historia} asientos={asientos} />}
        {cajon === 'ajustes' && <Opciones mesa={mesa} info={info} yo={yo} vista={vista} alCerrar={() => setCajon(null)} />}
      </CajonLateral>}

      {escena && <EscenaDe key={clave} {...comunes} alVolver={() => setCerrada(clave)} />}
      {abierto && <TratoLlegado key={`ver-${abierto.id}`} trato={abierto} {...comunes} alVolver={() => setViendo(null)} />}
      {tratando && <ArmarTrato key={borrador.con} mesa={mesa} vista={vista} opciones={opciones} yo={yo} asientos={asientos} borrador={borrador} setBorrador={setBorrador} jugar={jugar} />}
      {mia && <TableroChico vista={vista} vivo={vivo} yo={yo} asientos={asientos} urge={quien === yo} texto={quien === yo ? '¡Te toca!' : `Juega ${nombreDe(vista, quien, yo)}`}
        alTocar={() => { if (tratando) setBorrador(b => (b.contra === null ? { ...b, abierto: false } : BORRADOR)); setViendo(null); if (escena) setCerrada(clave) }} />}
      {obra && <Construir clave={obra} mesa={mesa} vista={vista} opciones={opciones} yo={yo} jugar={jugar} alVolver={() => setObra(null)} />}
      {billetera && <Billetera efectivo={vivo.efectivo[yo] ?? 0} alCerrar={() => setBilletera(false)} />}
      {carta && <CartaAbierta {...carta} vista={vista} opciones={opciones} yo={yo} asientos={asientos} ocupado={enviando} jugar={jugar} cambiar={id => setCarta({ ...carta, id })} alCerrar={() => setCarta(null)} />}
      {cierres[0] && !momento && <VerCierre key={cierres[0].id} cierre={cierres[0]} asientos={asientos} alTerminar={() => setCierres(c => c.slice(1))} />}
      <Globos mesa={mesa} asientos={asientos} />
      <p class={`aviso${aviso && !cierres[0] ? ` ${aviso.tono}` : ' nada'}`} role="status" aria-live="polite">{aviso?.texto}</p>
      {!ocupada && f.tipo === 'fin' && <Final fase={f} mesa={mesa} info={info} vista={vista} yo={yo} />}
      {info.pausada && <div class="pausa" role="alert"><Anfitrion pose="piensa" quien="ella" /><h2>Partida en pausa</h2>{info.anfitrion === yo ? <button type="button" class="boton accion" onClick={() => mesa.mandar({ que: 'pausar', si: false })}>Seguir jugando</button> : <p>Sigue cuando la reanude {asientos.find(a => a.id === info.anfitrion)?.nombre ?? 'el anfitrión'}.</p>}</div>}
    </main>
  )
}

interface Hecho { id: number; texto: string; tono: Aviso['tono']; quien: string | null }
/** Lo último que pasó, por si no estabas mirando. */
const Historia = ({ hechos, asientos }: { hechos: Hecho[]; asientos: Asiento[] }) => (
  <section class="historia"><h3>Lo último que pasó</h3>
    <ol>{hechos.map(h => <li key={h.id} class={h.tono}><Disco a={asientos.find(a => a.id === h.quien)} tam={26} /><span>{h.texto}</span></li>)}</ol></section>
)

const Fuera = () => <div class="aparte"><Anfitrion pose="saluda" quien="pareja" /><h2>Quedaste fuera</h2><p>Entregaste tu dinero y tus cartas. Mira cómo sigue la partida.</p></div>

/** Los demás, en el orden en que juegan: su dinero y cuánto tienen. */
function Otros({ vista, vivo, turno, yo, asientos, anfitrion, alTocar }: { vista: Vista; vivo: Record<string, number>; turno: string; yo: string; asientos: Asiento[]; anfitrion: string | null; alTocar: () => void }) {
  const i = vista.jugadores.findIndex(j => j.id === yo), n = vista.jugadores.length
  const orden = Array.from({ length: n - 1 }, (_, k) => vista.jugadores[(i + 1 + k) % n]!)
  return (
    <ul class={`otros-linea${orden.length > 4 ? ' muchos' : orden.length < 4 ? ' pocos' : ''}`}>{orden.map(j => {
      const a = asientos.find(x => x.id === j.id), c = contar(vista, j.id)
      return <li key={j.id} data-quien={j.id}><button type="button" class={`${turno === j.id ? 'juega' : ''}${j.activo ? '' : ' quebro'}${a && !a.conectado ? ' sin-red' : ''}`} style={tono(a)} onClick={alTocar}>
        <Disco a={a} tam={32} /><span><b>{j.nombre}{anfitrion === j.id && <span class="solo-lectores">, anfitrión</span>}</b><small>{!j.activo ? 'Quebró' : a && !a.conectado ? 'Sin conexión' : <><strong>{soles(vivo[j.id] ?? j.efectivo)}</strong><em><Icono nombre="cartas" tam={12} />{c.terrenos}</em></>}</small></span>
        {orden.length < 4 && j.activo && <Tacos vista={vista} de={j.id} />}
      </button></li>
    })}</ul>
  )
}

function CajonLateral({ titulo, clase, alCerrar, children }: { titulo: string; clase: string; alCerrar: () => void; children: ComponentChildren }) {
  const raiz = useRef<HTMLElement>(null)
  useLayoutEffect(() => { raiz.current?.focus({ preventScroll: true }) }, [])
  return <>
    <button type="button" class="cajon-velo" aria-label="Volver al tablero" onClick={alCerrar} />
    <aside ref={raiz} tabIndex={-1} class={`cajon ${clase}`} aria-label={titulo} onKeyDown={e => { if (e.key === 'Escape') alCerrar() }}>
      <header><h2>{titulo}</h2><button type="button" class="redondo" aria-label="Cerrar" onClick={alCerrar}><Icono nombre="cerrar" tam={22} /></button></header>
      <div class="cajon-cuerpo contenido">{children}</div>
    </aside>
  </>
}
