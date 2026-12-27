import { useEffect, useMemo, useRef, useState } from 'preact/hooks'
import { faltanPorJugar, faseDe, tratosPendientes, type Accion, type Vista } from '@soles/motor'
import type { Asiento, EstadoConexion, Gesto, InfoSala, MesaCelular } from '../comun/contrato.ts'
import { ajustes } from '../comun/ajustes.ts'
import { useAtras } from '../comun/aplicacion.ts'
import { Anfitrion, type Pose } from '../comun/Anfitrion.tsx'
import { Logo } from '../comun/Logo.tsx'
import { iniciarSonido, sonar, vibrar } from '../comun/sonido.ts'
import { sonidosDe } from './sonidos.ts'
import { crearMesaCelular } from '../comun/red.ts'
import { perfilRecordado, ultimaMesa } from '../comun/memoria.ts'
import { crearMesaDemo } from './demo.ts'
import { BotonGuia } from '../guia/BotonGuia.tsx'
import { Ajustes } from './Ajustes.tsx'
import { Archivador } from './Archivador.tsx'
import { avisoDe, type Aviso } from './avisos.ts'
import { Cabecera } from './Cabecera.tsx'
import { ARCHIVAR, Archivar } from './Archivar.tsx'
import { BORRADOR, borradorVigente, type Borrador } from './borrador.ts'
import { armando, ArmarTrato, Cambiar, CambiosEnEspera, TratoLlegado } from './Cambiar.tsx'
import { CartaAbierta } from './CartaAbierta.tsx'
import { cierreDe, VerCierre, type Cierre } from './Cierres.tsx'
import { Billetera } from './Dinero.tsx'
import { Entrada, CodigoSala, Personaje } from './Entrada.tsx'
import { Construir, EscenaDe, textoEscena } from './Escenas.tsx'
import { vigilarFotos } from './fotos.ts'
import { Gente } from './Gente.tsx'
import { Icono, type NombreIcono } from './iconos.tsx'
import { Mapa } from './Mapa.tsx'
import { Llegada } from './Llegada.tsx'
import { VerPaso } from './Paso.tsx'
import { conPantalla, pasoDeCarta, pasosDe, queSigue, type Paso } from './pasos.ts'
import { Disco, Reloj, tono, useEchado } from './piezas.tsx'
import { claveEscena, contar, haciendo, miEstado, nombreDe, opcion, turnosHasta, type Pestana } from './util.ts'
import { Vuelos, type Vuelo } from './Vuelos.tsx'
import { RecordarCodigo, CodigoRegreso } from './CodigoRegreso.tsx'
import { Reconectando } from './Reconectando.tsx'
import { SeAcabo } from './Fin.tsx'
import { useSorteo } from './Sorteo.tsx'
import { AlInicio, Atras, Salir } from './Salir.tsx'
import { EmpiezaTurno, MiTurno, QuienJuega } from './Turno.tsx'
import './jugador.css'
import './escenas.css'
import './turno.css'
import './negocios.css'

vigilarFotos()
iniciarSonido('celular')

// Demo solo en desarrollo: `/jugar?demo=compra` (ver demo.ts). En producción la sala llega en `?s=ABCD`.
const escenario = import.meta.env.DEV ? new URLSearchParams(location.search).get('demo') : null
// Sin código en la dirección se vuelve a la última mesa, salvo que se pida otra (`?otra`).
const pedida = new URLSearchParams(location.search)
const sala = pedida.get('s')?.trim().toUpperCase() || (escenario === null && !pedida.has('otra') ? ultimaMesa() : null)
if (sala && !pedida.has('s')) history.replaceState(null, '', `/jugar?s=${sala}`)

const PESTANAS: { id: Pestana; texto: string; icono: NombreIcono }[] = [
  { id: 'cartas', texto: 'Mis cartas', icono: 'cartas' },
  { id: 'cambiar', texto: 'Cambiar', icono: 'tratos' },
  { id: 'tablero', texto: 'Tablero', icono: 'tablero' },
  { id: 'jugadores', texto: 'Jugadores', icono: 'gente' },
]

const DE_LA_CARTA = new Set(['construccion', 'ventaConstruccion', 'hipoteca', 'levantarHipoteca'])

export default function Jugador() {
  const [mesa] = useState<MesaCelular | null>(() => (escenario !== null ? crearMesaDemo(escenario) : sala ? crearMesaCelular(sala) : null))
  const pref = ajustes.value

  useEffect(() => {
    const html = document.documentElement
    html.classList.toggle('sin-movimiento', pref.movimiento)
    html.classList.toggle('texto-grande', pref.textoGrande)
  }, [pref.movimiento, pref.textoGrande])
  useEffect(() => () => mesa?.cerrar(), [mesa])
  // Con la pantalla apagada el celular corta la conexión y no avisa cuando llega el turno.
  useEffect(() => {
    if (!mesa) return
    let seguro: WakeLockSentinel | undefined
    const pedir = () => { if (document.visibilityState === 'visible') navigator.wakeLock?.request('screen').then(x => { seguro = x }, () => {}) }
    pedir()
    document.addEventListener('visibilitychange', pedir)
    return () => { document.removeEventListener('visibilitychange', pedir); void seguro?.release() }
  }, [mesa])

  const sorteo = useSorteo(mesa)
  const [saliendo, setSaliendo] = useState(false)

  if (!mesa) return <CodigoSala />

  const conexion: EstadoConexion | 'sinTablero' | 'salaNoExiste' | 'lleno' | 'fuera' = mesa.conexion.value
  const info = mesa.info.value, vista = mesa.vista.value, yo = mesa.yo.value

  if (conexion === 'salaNoExiste') return <CodigoSala error={`No hay ninguna mesa ${sala ?? ''} abierta. Revisa el código en la pantalla grande.`} />
  // En plena partida el tablero que se cae no borra la pantalla: el juego sigue ahí para cuando vuelva.
  if ((conexion === 'sinTablero' && !vista) || conexion === 'lleno' || conexion === 'fuera') {
    const nombre = perfilRecordado().nombre
    const [rotulo, texto] = {
      sinTablero: !yo ? ['La pantalla grande está cerrada', 'Ábrela otra vez y entrarás solo.'] : {
        continuar: ['Falta un toque', 'Toca «Continuar» en la pantalla grande y volverás a tu lugar.'],
        terminada: ['La partida terminó', 'Si juegan otra en la misma mesa, entrarás solo.'],
        cerrado: ['La pantalla grande está cerrada', `Tu lugar está guardado${nombre ? `, ${nombre}` : ''}. Cuando la abran, volverás solo: no hace falta el código.`],
      }[mesa.espera.value === 'continuar' || mesa.espera.value === 'terminada' ? mesa.espera.value : 'cerrado'],
      lleno: ['La mesa está llena', 'Ya hay 8 personas en la partida.'],
      fuera: ['Saliste de la mesa', mesa.motivoFuera.value ?? 'Tu lugar te espera: vuelve cuando quieras.'],
    }[conexion] as [string, string]
    // Mientras la pantalla grande no esté, se sigue buscando: hay que ver que no hace falta hacer nada.
    return (
      <Pantalla pose={conexion === 'sinTablero' ? 'piensa' : 'pobre'}>
        {conexion !== 'lleno' && <MiAsiento guardado={conexion === 'sinTablero' && !!yo} buscando={conexion === 'sinTablero'} />}
        <h1>{rotulo}</h1><p>{texto}</p>
        <div class="espera-botones">
          {conexion !== 'lleno' && <button class="boton accion principal" type="button" onClick={() => mesa.reintentar()}>{conexion === 'fuera' ? 'Volver a entrar' : 'Buscar ahora'}</button>}
          <a class="boton contorno" href="/jugar?otra">Entrar a otra mesa</a>
          <a class="boton contorno" href="/">Ir al inicio</a>
        </div>
      </Pantalla>
    )
  }
  if (!info) return <Pantalla pose="pututu"><AlInicio /><h1>Buscando la mesa {sala}</h1><span class="cargando" role="status" aria-label="Conectando" /></Pantalla>

  return (
    <div class="app">
      {conexion !== 'lista' && <Reconectando mesa={mesa} sala={info.sala} />}
      {!yo ? <Entrada mesa={mesa} info={info} /> : !vista ? <SalaEspera mesa={mesa} info={info} pin={mesa.pin.value} yoId={yo} /> : sorteo ?? <Juego mesa={mesa} vista={vista} yo={yo} info={info} alSalir={() => setSaliendo(true)} />}
      {yo && (!vista || sorteo) && <Atras hacer={() => setSaliendo(s => !s)} />}
      {saliendo && yo && <Salir mesa={mesa} jugando={!!vista} alQuedarse={() => setSaliendo(false)} />}
    </div>
  )
}

function Pantalla({ children, pose = 'saluda' }: { children: preact.ComponentChildren; pose?: Pose }) {
  return <main class="pantalla centrada codigo-sala"><Logo /><Anfitrion pose={pose} quien="pareja" /><div class="codigo-pie">{children}</div></main>
}

/** Mi ficha, mi nombre y la mesa: se reconoce de un vistazo que es la partida de uno. */
function MiAsiento({ guardado, buscando }: { guardado: boolean; buscando: boolean }) {
  const p = perfilRecordado()
  const quien: Asiento | null = p.nombre && p.ficha && p.color ? { id: 'yo', nombre: p.nombre, ficha: p.ficha, color: p.color, acabado: p.acabado === 'oro' || p.acabado === 'plata' ? p.acabado : 'pintado', conectado: true } : null
  return (
    <div class="mi-asiento">
      {quien && <Disco a={quien} tam={52} />}
      <p>{quien && <b>{quien.nombre}</b>}<span>Mesa {sala}{guardado ? ', lugar guardado' : ''}</span></p>
      {buscando && <span class="cargando" role="status" aria-label="Buscando la mesa" />}
    </div>
  )
}

/** Manda el enlace de la mesa por WhatsApp o lo que tenga el celular; si no hay menú de compartir, lo copia. */
function Invitar({ sala }: { sala: string }) {
  const [copiado, setCopiado] = useState(false)
  const url = `${location.origin}/jugar?s=${sala}`
  const compartir = typeof navigator.share === 'function', copiar = !!(navigator.clipboard as Clipboard | undefined)
  const invitar = async (): Promise<void> => {
    if (compartir) return navigator.share({ title: 'PERUPOLY', text: `Entra a mi mesa de PERUPOLY: ${sala}`, url }).catch(() => undefined)
    await navigator.clipboard.writeText(url).then(() => setCopiado(true), () => undefined)
  }
  if (!compartir && !copiar) return null
  return <button class="boton contorno" type="button" onClick={() => void invitar()}>{copiado ? 'Copiado' : 'Invitar'}</button>
}

function SalaEspera({ mesa, info, pin, yoId }: { mesa: MesaCelular; info: InfoSala; pin: string | null; yoId: string }) {
  const yo = info.asientos.find(a => a.id === yoId)
  const otros = info.asientos.filter(a => a.id !== yoId)
  // Los dados se bajan mientras se espera, para que en el primer turno ya estén en la mano.
  useEffect(() => {
    const t = setTimeout(() => { void import('./Dados3D.tsx').then(m => m.prepararDados()).catch(() => {}) }, 700)
    return () => clearTimeout(t)
  }, [])
  const [cambia, setCambia] = useState(false)
  if (cambia && yo) return <Personaje mesa={mesa} info={info} yo={yo} alCerrar={() => setCambia(false)} />
  return (
    <main class="pantalla sala-espera" style={tono(yo)}>
      <section class="mi-lugar">
        <Logo forma="lado" />
        <Disco a={yo} tam={132} />
        <h1>{yo?.nombre}</h1>
        <p>Ya tienes asiento en la mesa {info.sala}</p>
        <button class="boton cambia-personaje" type="button" onClick={() => setCambia(true)}><Icono nombre="editar" tam={20} />Cambiar personaje</button>
      </section>
      <section class="sillas">
        <h2>{otros.length ? `En la mesa contigo` : 'Eres la primera persona en llegar'}</h2>
        <ul>
          {otros.map(a => <li key={a.id} class={a.conectado ? '' : 'lejos'}><Disco a={a} tam={60} /><b>{a.nombre}</b></li>)}
          {Array.from({ length: Math.max(0, (otros.length < 4 ? 4 : 7) - otros.length) }, (_, i) => <li key={`v${i}`} class="libre"><i /><span>Libre</span></li>)}
        </ul>
        <div class="sala-anfitrion"><Anfitrion pose={otros.length ? 'baile' : 'pututu'} quien="pareja" /></div>
      </section>
      <footer><div class="par"><Invitar sala={info.sala} /><BotonGuia config={info.config} texto="Guía" /></div><p>{otros.length ? 'La partida empieza en la pantalla grande.' : 'Llama a los demás: hacen falta dos para jugar.'}</p><CodigoRegreso sala={info.sala} asiento={yoId} pin={pin} /></footer>
    </main>
  )
}

/** Hay sitio para el panel y, al lado, el tablero o la carta abierta. */
const ANCHO = matchMedia('(min-width: 700px) and (min-height: 521px)')
function useAncho(): boolean {
  const [si, setSi] = useState(ANCHO.matches)
  useEffect(() => {
    const mirar = () => setSi(ANCHO.matches)
    ANCHO.addEventListener('change', mirar)
    return () => ANCHO.removeEventListener('change', mirar)
  }, [])
  return si
}

/** Todo lo que pasa en la partida: panel, pestañas y, encima, la pantalla de lo que toca decidir. */
function Juego({ mesa, vista, yo, info, alSalir }: { mesa: MesaCelular; vista: Vista; yo: string; info: InfoSala; /** Pregunta si de verdad se va, o deja de preguntar. */ alSalir: () => void }) {
  const [elegida, setPestana] = useState<Pestana>('cartas')
  const [cerrada, setCerrada] = useState<string | null>(null)
  const [carta, setCarta] = useState<{ id: number; entre: number[] } | null>(null)
  const [obra, setObra] = useState<string | null>(null)
  const [capa, setCapa] = useState<'ajustes' | 'billetera' | null>(null)
  const [guardado, setBorrador] = useState<Borrador>(BORRADOR)
  const borrador = useMemo(() => borradorVigente(guardado, vista, yo), [guardado, vista, yo])
  /** Trato que ya contesté: su pantalla se cierra al instante, aunque el tablero siga animando otra cosa. */
  const [contestado, setContestado] = useState<number | null>(null)
  /** Trato que abrí yo desde la lista, sin esperar a que me toque contestarlo. */
  const [viendo, setViendo] = useState<number | null>(null)
  const [aviso, setAviso] = useState<Aviso | null>(null)
  const [recientes, setRecientes] = useState<Aviso[]>([])
  const [vuelos, setVuelos] = useState<Vuelo[]>([])
  const [pasos, setPasos] = useState<Paso[]>([])
  const [cierres, setCierres] = useState<Cierre[]>([])
  const [delta, setDelta] = useState<{ id: number; monto: number } | null>(null)
  const [nuevas, setNuevas] = useState<number[]>([])
  const [movido, setMovido] = useState(0)
  /** Lo último que se vio en el turno de otra persona: que compró, que puso una casa. */
  const [hecho, setHecho] = useState<string | null>(null)
  /** Turno que ya se anunció a pantalla llena. */
  const [anunciado, setAnunciado] = useState(-1)
  // Quien entra con la partida empezada no pasó por la sala: sus dados se preparan aquí, en un momento libre.
  useEffect(() => {
    const t = setTimeout(() => { void import('./Dados3D.tsx').then(m => m.prepararDados()).catch(() => {}) }, 1500)
    return () => clearTimeout(t)
  }, [])
  const reloj = useRef<ReturnType<typeof setTimeout>>(undefined)
  const armandoAhora = useRef(false)

  const ancho = useAncho(), echado = useEchado()
  // En una tablet el tablero ya está a la vista, al lado.
  const pestana = ancho && elegida === 'tablero' ? 'cartas' : elegida

  const enCola = useRef<Vuelo[]>([])
  const volar = (v: Vuelo) => {
    sonar(v.monto > 0 ? 'cobrar' : 'pagar')
    setVuelos(prev => [...prev, v].slice(-2))
    setTimeout(() => setVuelos(prev => prev.filter(x => x.id !== v.id)), 1700)
  }
  useEffect(() => {
    if (pasos.some(p => p.tipo !== 'llega') || !enCola.current.length) return
    enCola.current.splice(0).forEach(volar)
  }, [pasos.length])

  const avisar = (a: Aviso) => {
    setAviso(a)
    clearTimeout(reloj.current)
    reloj.current = setTimeout(() => setAviso(null), 3000)
  }

  // La carta se abre aquí cuando sale del mazo en el tablero, sin esperar a que termine de contarla.
  const leyendo = useRef(false)
  leyendo.current = pasos.some(p => p.tipo === 'carta')
  const sacadas = mesa.sacadas.value
  useEffect(() => {
    const c = sacadas.at(-1)
    if (c) { sonar('voltear'); setPasos(prev => [...prev, pasoDeCarta(c.mazo, c.tarjeta)].slice(-4)) }
  }, [sacadas])
  useEffect(() => mesa.alPasar((eventos, v) => {
    const nombre = (id: string) => nombreDe(v, id, yo)
    const entran = pasosDe(eventos, v, yo, mesa.sacadas.peek().map(c => c.tarjeta))
    // Terminó el turno: el cartel de dónde caí ya no viene al caso.
    if (eventos.some(e => e.tipo === 'turno')) setPasos(prev => prev.filter(p => p.tipo !== 'llega'))
    if (entran.length) setPasos(prev => [...prev, ...entran].slice(-4))
    const cartas = eventos.flatMap(e => (e.tipo === 'propiedad' && e.a === yo ? [e.casilla] : []))
    if (cartas.length) {
      setNuevas(cartas)
      // Otro cambio se cerró mientras armo uno: la carta se archiva, pero no me saca de lo que hago.
      if (!armandoAhora.current) setPestana('cartas')
      setTimeout(() => setNuevas([]), ARCHIVAR + 100)
    }
    for (const [sonido, como] of sonidosDe(eventos, v, yo)) sonar(sonido, como)
    for (const ev of eventos) {
      if (ev.tipo === 'turno' && ev.jugador === yo) vibrar([45, 70, 45])
      if (ev.tipo === 'dinero' && (ev.a === yo || ev.de === yo)) {
        const monto = ev.a === yo ? ev.monto : -ev.monto
        const id = Date.now() + Math.random()
        setDelta({ id, monto })
        // Lo que hago yo mismo sobre una carta se ve ahí: un cartel encima estorbaría para seguir tocando.
        if (DE_LA_CARTA.has(ev.motivo) || (ev.motivo === 'compra' && cartas.length)) { sonar(monto > 0 ? 'moneda' : 'billetes'); continue }
        // Lo que se paga o cobra por caer en un lugar ya tiene su propia pantalla con billetes.
        if (!conPantalla(ev.motivo, entran)) {
          // Si salió una carta, el dinero se mueve cuando ya se leyó.
          if (entran.some(p => p.tipo !== 'llega') || leyendo.current) enCola.current.push({ id, monto })
          else volar({ id, monto })
        }
      }
      // Una contraoferta cierra el trato anterior, pero nadie lo rechazó: la negociación sigue.
      if (ev.tipo === 'tratoCerrado' && ev.como !== 'aceptado' && eventos.some(x => x.tipo === 'tratoPropuesto')) continue
      const cierre = cierreDe(ev, v, yo)
      if (cierre) setCierres(prev => [...prev, cierre].slice(-3))
      const a = avisoDe(ev, yo, nombre, v)
      if (ev.tipo === 'turno') setHecho(null)
      else if (a && a.tono !== 'mal') setHecho(a.texto)
      if (a) {
        setRecientes(prev => [...prev, a].slice(-8))
        // La carta que se guarda sola, o el cartel de cierre, ya lo cuentan.
        if (!cierre && !(ev.tipo === 'propiedad' && ev.a === yo)) avisar(a)
      }
    }
  }), [mesa, yo])

  // Volver cierra lo que esté abierto encima; sin nada abierto, pregunta si se sale
  useAtras(() => {
    if (carta) setCarta(null)
    else if (obra) setObra(null)
    else if (capa) setCapa(null)
    else if (borrador.abierto) setBorrador(b => ({ ...b, abierto: false }))
    else if (viendo !== null) setViendo(null)
    else if (pestana !== 'cartas') setPestana('cartas')
    else alSalir()
  })

  const opciones = mesa.opciones.value, esperando = mesa.esperando.value, animando = mesa.animando.value, enviando = mesa.enviando.value
  const jugador = vista.jugadores.find(j => j.id === yo)
  const asiento = info.asientos.find(a => a.id === yo)
  const cuenta = useMemo(() => contar(vista, yo), [vista, yo])
  const jugar = (a: Accion, gesto?: Gesto): Promise<boolean> => mesa.jugar(a, gesto).then(r => {
    // Dos dedos a la vez: no es un error suyo, solo cambió el precio.
    if (!r.ok && a.tipo === 'pujar' && r.error?.startsWith('La puja mínima')) avisar({ id: Date.now(), texto: 'Ofrecieron antes que tú. Elige otro monto.', tono: 'neutro' })
    else if (!r.ok) { sonar('error'); avisar({ id: Date.now(), texto: r.error ?? 'No se pudo. Prueba de nuevo.', tono: 'mal' }) }
    else if ('trato' in a) setContestado(a.trato)
    return r.ok
  })
  const abrir = (id: number, entre: number[]) => setCarta({ id, entre })
  const f = faseDe(vista, yo), tratos = tratosPendientes(vista)
  const clave = claveEscena(vista, yo, esperando)
  // Mientras el tablero cuenta una jugada, solo siguen abiertas la pantalla de quien lanzó, la subasta y el trato que no la detiene.
  const vigente = clave !== null && !(f.tipo === 'trato' && f.id === contestado) && (animando === null || f.tipo === 'subasta' || f.tipo === 'trato' || (f.tipo === 'tirar' && animando === yo))
  // Una carta recién comprada cae en el archivador antes de que se abra lo siguiente.
  const escenaAbierta = vigente && (nuevas.length === 0 || f.tipo === 'subasta') && cerrada !== clave && borrador.contra === null
  // Lo que toca decidir (la última casa sale a subasta mientras construyes, por ejemplo) no puede quedar debajo de otra pantalla.
  const urgente = escenaAbierta && f.tipo !== 'tirar' ? clave : null
  useEffect(() => { if (urgente) { setObra(null); setCarta(null); setCapa(null) } }, [urgente])
  // Una deuda se pudo dejar a un lado para proponer un trato: al resolverse, vuelve a la vista.
  useEffect(() => { if (f.tipo === 'trato') setCerrada(null) }, [f.tipo])
  // Lo que se estaba armando queda guardado, pero no vuelve a saltar solo después de los dados.
  const alFrente = escenaAbierta && f.tipo !== 'trato' ? clave : null // al contestar un trato se vuelve a lo que se armaba
  useEffect(() => { if (alFrente) setBorrador(b => (b.abierto && b.contra === null ? { ...b, abierto: false } : b)) }, [alFrente])
  const tratando = pestana === 'cambiar' && !escenaAbierta && armando(borrador, vista, yo)
  armandoAhora.current = tratando
  const abierto = !tratando && !(escenaAbierta && f.tipo !== 'tirar') ? tratos.find(t => t.id === viendo && t.id !== contestado && (t.de === yo || t.para === yo)) : undefined
  const contraofertar = (id: number) => {
    const t = tratos.find(x => x.id === id)
    if (!t) return
    setViendo(null)
    setBorrador({ con: t.de, doy: t.recibo, recibo: t.doy, contra: id, abierto: true })
    setPestana('cambiar')
  }
  const primero = pasos[0]
  const seguirPaso = () => setPasos(prev => prev.slice(1))
  // Lo que solo informa no tapa nada: se sigue jugando debajo.
  const paso = primero?.tipo === 'llega' ? undefined : primero
  // En cuanto se toca «Pagar» o «Cobrar» ya se puede jugar lo que sigue, aunque la pantalla todavía esté saliendo.
  const pagando = !!paso && paso.id !== movido
  // El dinero de un cobro que todavía no se vio entra en la cuenta cuando se toca «Cobrar».
  const visto = (jugador?.efectivo ?? 0) - pasos.reduce((s, p) => s + (p.tipo === 'cobras' && p.id !== movido ? p.monto : 0), 0)
  const quien = esperando.find(id => id !== yo) ?? vista.jugadores[vista.turno]?.id ?? yo
  const miTurno = esperando.includes(yo)
  const estado = miEstado(vista, yo, esperando)
  const enJuego = !!jugador?.activo && f.tipo !== 'fin'
  const faltan = faltanPorJugar(vista)
  const esMio = enJuego && vista.jugadores[vista.turno]?.id === yo
  const empieza = escenaAbierta && f.tipo === 'tirar' && vista.dobles === 0 && !primero && anunciado !== vista.numeroTurno
  // Quien quebró ya no tiene cartas ni con qué negociar
  const fuera = !jugador?.activo && (pestana === 'cartas' || pestana === 'cambiar')
  // La barra de abajo ya cuenta lo que hacen los demás: el cartel solo hace falta si algo la tapa.
  const sinBarra = tratando || !!carta || !!obra || capa !== null
  const avisoVisto = primero || (aviso?.deFondo && (escenaAbierta || !sinBarra)) ? null : aviso
  const tapado = escenaAbierta || !!abierto || pagando || !!carta || !!obra || tratando || capa !== null

  return (
    <main class={`juego${ancho ? ' ancho' : ''}${esMio && animando === null ? ' mio' : ''}`} style={tono(asiento)}>
      <div class="panel" inert={tapado && (!ancho || pagando)}>
        <Cabecera asiento={asiento} nombre={jugador?.nombre ?? ''} estado={estado} toca={enJuego && miTurno} efectivo={visto} cuenta={cuenta} delta={paso ? null : delta} onAjustes={() => setCapa('ajustes')} onBilletera={() => setCapa('billetera')} />
        <div class={`contenido en-${pestana}`} role="region" aria-label={PESTANAS.find(p => p.id === pestana)?.texto}>
          {fuera && <div class="aparte"><Anfitrion pose="saluda" quien="pareja" /><h2>Quedaste fuera</h2><p>Entregaste tu dinero y tus cartas. {f.tipo === 'fin' ? 'La partida ya terminó.' : 'Mira cómo sigue la partida en Tablero y en Jugadores.'}</p></div>}
          {enJuego && <CambiosEnEspera menos={escenaAbierta && f.tipo === 'trato' ? f.id : null} contestado={contestado} yo={yo} vista={vista} asientos={info.asientos} opciones={opciones} enviando={enviando} jugar={jugar} ver={setViendo} />}
          {!fuera && pestana === 'cartas' && <Archivador vista={vista} opciones={opciones} yo={yo} asientos={info.asientos} nuevas={nuevas} abrir={abrir} construir={setObra}
            pedir={(a, casilla) => { setBorrador({ ...BORRADOR, con: a, abierto: true, recibo: { dinero: 0, casillas: [casilla], salvoconductos: 0 } }); setPestana('cambiar') }} />}
          {enJuego && pestana === 'cartas' && <RecordarCodigo sala={info.sala} asiento={yo} pin={mesa.pin.value} />}
          {!fuera && pestana === 'cambiar' && <Cambiar vista={vista} opciones={opciones} yo={yo} asientos={info.asientos} borrador={borrador} setBorrador={setBorrador} />}
          {pestana === 'tablero' && <Mapa vista={vista} yo={yo} asientos={info.asientos} recientes={recientes} abrir={abrir} />}
          {pestana === 'jugadores' && <Gente vista={vista} yo={yo} asientos={info.asientos} esperando={esperando} opciones={opciones} abrir={abrir} cambiarCon={id => { setBorrador({ ...BORRADOR, con: id, abierto: true }); setPestana('cambiar') }} />}
        </div>
        <div class="pie">
          <Accionar />
          {echado && recientes.length > 0 && <ul class="lo-ultimo" aria-hidden="true">{recientes.slice(-2).reverse().map(r => <li key={r.id} class={r.tono}>{r.texto}</li>)}</ul>}
          <nav class="pestanas" aria-label="Secciones">
            {PESTANAS.filter(p => !ancho || p.id !== 'tablero').map(p => (
              <button key={p.id} type="button" class={pestana === p.id ? 'activa' : ''} aria-current={pestana === p.id ? 'page' : undefined} onClick={() => setPestana(p.id)}>
                <Icono nombre={p.icono} /><span>{p.texto}</span>
              </button>
            ))}
          </nav>
        </div>
      </div>

      {ancho && <aside class="lado" aria-label="Tablero"><Mapa vista={vista} yo={yo} asientos={info.asientos} recientes={recientes} abrir={abrir} /></aside>}
      {escenaAbierta && <EscenaDe key={clave} mesa={mesa} vista={vista} opciones={opciones} yo={yo} asientos={info.asientos} jugar={jugar} abrir={abrir} alVolver={() => setCerrada(clave)} alTratar={() => { setCerrada(clave); setPestana('cambiar') }}
        contraofertar={contraofertar} />}
      {abierto && <TratoLlegado key={`ver-${abierto.id}`} trato={abierto} mesa={mesa} vista={vista} opciones={opciones} yo={yo} asientos={info.asientos} jugar={jugar} abrir={abrir} alVolver={() => setViendo(null)} alTratar={() => setPestana('cambiar')} contraofertar={contraofertar} />}
      {empieza && <EmpiezaTurno key={vista.numeroTurno} asiento={asiento} faltan={faltan.length} alTerminar={() => setAnunciado(vista.numeroTurno)} />}
      {tratando && <ArmarTrato key={borrador.con} mesa={mesa} vista={vista} opciones={opciones} yo={yo} asientos={info.asientos} borrador={borrador} setBorrador={setBorrador} jugar={jugar} />}
      {obra && <Construir clave={obra} mesa={mesa} vista={vista} opciones={opciones} yo={yo} jugar={jugar} alVolver={() => setObra(null)} />}
      {capa === 'billetera' && <Billetera efectivo={visto} alCerrar={() => setCapa(null)} />}
      {capa === 'ajustes' && <Ajustes mesa={mesa} asiento={asiento} pin={mesa.pin.value} asientos={info.asientos} onCerrar={() => setCapa(null)} alSalir={alSalir} />}
      {carta && <CartaAbierta {...carta} vista={vista} opciones={opciones} yo={yo} asientos={info.asientos} ocupado={enviando} jugar={jugar} cambiar={id => setCarta({ ...carta, id })} alCerrar={() => setCarta(null)} />}
      {paso && <VerPaso key={paso.id} paso={paso} asientos={info.asientos} yo={yo} efectivo={visto} sigue={queSigue(vista, yo)} alMover={() => setMovido(paso.id)} alSeguir={seguirPaso} />}
      {primero?.tipo === 'llega' && <Llegada key={primero.id} paso={primero} asientos={info.asientos} yo={yo} alSeguir={seguirPaso} />}
      {nuevas[0] !== undefined && !paso && <Archivar key={nuevas[0]} id={nuevas[0]} />}
      <Vuelos items={vuelos} />
      {cierres[0] && !paso && <VerCierre key={cierres[0].id} cierre={cierres[0]} asientos={info.asientos} alTerminar={() => setCierres(prev => prev.slice(1))} />}
      <p class={`aviso${avisoVisto ? ` ${avisoVisto.tono}` : ' nada'}${escenaAbierta || tratando || obra ? ' en-alto' : ''}`} role="status" aria-live="polite">{avisoVisto?.texto}</p>
      {mesa.acabando.value && <SeAcabo asiento={asiento} />}
      {info.pausada && <div class="pausa" role="alert"><Anfitrion pose="piensa" quien="ella" /><h2>Partida en pausa</h2><p>Sigue cuando la reanuden en la pantalla grande.</p></div>}
    </main>
  )

  /** Lo único que toca hacer ahora, o a quién se espera. */
  function Accionar() {
    const vuelve = vigente && !escenaAbierta && nuevas.length === 0 ? textoEscena(vista, yo) : null
    if (vuelve) {
      const boton = <button class="boton accion principal" type="button" onClick={() => { setBorrador(BORRADOR); setCerrada(null) }}><Icono nombre={vuelve.icono} tam={28} />{vuelve.texto}<Reloj mesa={mesa} /></button>
      return esMio && f.tipo === 'tirar' ? <MiTurno texto={vista.dobles ? 'Sacaste dobles: lanzas otra vez.' : 'Todavía no lanzas los dados.'}>{boton}</MiTurno> : boton
    }
    if (animando === null && opcion(opciones, 'terminarTurno')) return (
      <MiTurno texto="Ya lanzaste. Construye, cambia o termina.">
        <button class="boton accion principal" type="button" disabled={enviando} onClick={() => jugar({ tipo: 'terminarTurno' })}>Terminar mi turno<Reloj mesa={mesa} /></button>
      </MiTurno>
    )
    // En la última ronda, a quien ya jugó no le vuelve a tocar
    const espero = enJuego && !miTurno && !esMio && (!faltan.length || faltan.includes(yo)) ? turnosHasta(vista, yo) : 0
    const delTurno = vista.jugadores[vista.turno]?.id ?? yo
    const accion = quien === delTurno ? haciendo(f, vista) : `${nombreDe(vista, quien, yo)} ${haciendo(f, vista)}`
    const detalle = f.tipo === 'fin' ? undefined : mesa.contando.value ? '¡Alto! Mira el tablero: hubo un cambio' : animando !== null && delTurno === yo ? 'Mira el tablero' : miTurno ? 'Te toca decidir' : hecho ?? (animando !== null ? 'Mira el tablero' : accion.charAt(0).toUpperCase() + accion.slice(1))
    return <QuienJuega asiento={info.asientos.find(a => a.id === delTurno)} faltan={espero} detalle={detalle}
      rotulo={f.tipo === 'fin' ? 'La partida terminó' : faltan.length ? `${faltan.length === 1 ? 'Última jugada' : 'Última ronda'}: ${nombreDe(vista, delTurno, yo)}` : delTurno === yo ? 'Tu turno' : `Turno de ${nombreDe(vista, delTurno, yo)}`} />
  }
}
