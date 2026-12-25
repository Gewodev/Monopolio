import { useEffect, useState } from 'preact/hooks'
import { cima, totalDeuda, type Evento, type Vista } from '@soles/motor'
import type { EstadoConexion, InfoSala, MesaCelular } from '../comun/contrato.ts'
import { ajustes } from '../comun/ajustes.ts'
import { colorDe } from '../comun/catalogo.ts'
import { sonar, vibrar, type Sonido } from '../comun/sonido.ts'
import { crearMesaDemo } from './demo.ts'
import { crearMesaCelular } from '../comun/red.ts'
import { Entrada } from './Entrada.tsx'
import { vigilarFotos } from './fotos.ts'
import { Cabecera } from './Cabecera.tsx'
import { Momento, BarraMomento, type Reciente } from './Momento.tsx'
import { Dinero } from './Dinero.tsx'
import { Propiedades } from './Propiedades.tsx'
import { Tratos } from './Tratos.tsx'
import { Gente } from './Gente.tsx'
import { Ajustes } from './Ajustes.tsx'
import { Icono, type NombreIcono } from './iconos.tsx'
import { Retrato } from './retrato.tsx'
import { avisoDe, type Aviso } from './avisos.ts'
import { Chuto } from '../comun/Chuto.tsx'
import { cargarModelo } from '../comun/modelos.ts'
import { JUEGO } from '../comun/marca.ts'
import type { PoseChuto } from '../arte/chuto.ts'
import { Vuelos, type Vuelo } from './Vuelos.tsx'
import { nombreDe, type Pestana } from './util.ts'
import './jugador.css'

// Demo solo en desarrollo: `/jugar?demo=compra` (ver demo.ts). En producción la sala llega en `?s=ABCD`.
vigilarFotos()

const escenario = import.meta.env.DEV ? new URLSearchParams(location.search).get('demo') : null
const sala = new URLSearchParams(location.search).get('s')?.trim().toUpperCase() || null

const PESTANAS: { id: Pestana; texto: string; icono: NombreIcono }[] = [
  { id: 'turno', texto: 'Jugar', icono: 'turno' },
  { id: 'dinero', texto: 'Dinero', icono: 'dinero' },
  { id: 'propiedades', texto: 'Terrenos', icono: 'propiedad' },
  { id: 'tratos', texto: 'Tratos', icono: 'tratos' },
  { id: 'gente', texto: 'Mesa', icono: 'gente' },
]

const SONIDO_DE: Partial<Record<Evento['tipo'], Sonido>> = { dinero: 'moneda', dados: 'dados', deuda: 'alerta', eliminado: 'alerta', tratoCerrado: 'exito', subastaCierra: 'exito' }

export default function Jugador() {
  const [mesa] = useState<MesaCelular | null>(() => (escenario !== null ? crearMesaDemo(escenario) : sala ? crearMesaCelular(sala) : null))
  const [pestana, setPestana] = useState<Pestana>('turno')
  const [ajustesAbiertos, setAjustesAbiertos] = useState(false)
  const [avisos, setAvisos] = useState<Aviso[]>([])
  const [recientes, setRecientes] = useState<Reciente[]>([])
  const [vuelos, setVuelos] = useState<Vuelo[]>([])
  const [delta, setDelta] = useState<{ id: number; monto: number } | null>(null)
  const pref = ajustes.value

  useEffect(() => {
    const html = document.documentElement
    html.classList.toggle('sin-movimiento', pref.movimiento)
    html.classList.toggle('texto-grande', pref.textoGrande)
  }, [pref.movimiento, pref.textoGrande])

  useEffect(() => {
    if (!mesa) return
    const quitar = mesa.alPasar((eventos, vista) => {
      const yo = mesa.yo.value
      if (!yo) return
      const nombre = (id: string) => nombreDe(vista, id, yo)
      for (const ev of eventos) {
        const sonido = SONIDO_DE[ev.tipo]
        if (sonido) sonar(sonido)
        if (ev.tipo === 'dinero' && (ev.a === yo || ev.de === yo)) {
          vibrar(ev.a === yo ? 30 : 15)
          const monto = ev.a === yo ? ev.monto : -ev.monto
          setDelta({ id: Date.now(), monto })
        }
        if (ev.tipo === 'dinero' && (ev.a === yo || ev.de === yo)) {
          const id = Date.now() + Math.random()
          const monto = ev.a === yo ? ev.monto : -ev.monto
          const texto = avisoDe(ev, yo, nombre)?.texto ?? ''
          setVuelos(prev => [...prev, { id, monto, texto }].slice(-3))
          setTimeout(() => setVuelos(prev => prev.filter(x => x.id !== id)), 2000)
        }
        const aviso = avisoDe(ev, yo, nombre)
        if (aviso) {
          setAvisos([aviso])
          setRecientes(prev => [...prev, { id: aviso.id, texto: aviso.texto, tono: aviso.tono }].slice(-6))
          setTimeout(() => setAvisos(prev => prev.filter(x => x.id !== aviso.id)), 2600)
        }
      }
    })
    return () => {
      quitar()
      mesa.cerrar()
    }
  }, [mesa])

  if (!mesa) return <CodigoSala />

  const conexion: EstadoConexion | 'sinTablero' | 'salaNoExiste' | 'lleno' | 'fuera' = mesa.conexion.value
  const info = mesa.info.value
  const vista = mesa.vista.value
  const yo = mesa.yo.value

  if (conexion === 'sinTablero' || conexion === 'salaNoExiste' || conexion === 'lleno' || conexion === 'fuera') {
    const textos = {
      sinTablero: ['El tablero no responde', 'Revisa que la tablet siga abierta y en la misma red.'],
      salaNoExiste: ['Esa sala no existe', 'Escanea de nuevo el código de la tablet.'],
      lleno: ['La mesa está llena', 'Ya hay 8 personas en la sala.'],
      fuera: ['Saliste de la mesa', 'Entra de nuevo con tu PIN cuando quieras.'],
    }[conexion]
    return <Pantalla pose="pobre"><h1>{textos[0]}</h1><p>{textos[1]}</p></Pantalla>
  }
  if (!info) return <Pantalla pose="pututu"><h1>Conectando con el tablero…</h1></Pantalla>

  const reconectando = conexion !== 'lista'
  const cuerpo = !yo || !info ? (
    <Entrada mesa={mesa} info={info} />
  ) : !vista ? (
    <SalaEspera info={info} pin={mesa.pin.value} yoId={yo} />
  ) : (
    <Juego
      mesa={mesa}
      vista={vista}
      pestana={pestana}
      setPestana={setPestana}
      yo={yo}
      info={info}
      delta={delta}
      avisos={avisos}
      recientes={recientes}
      onAjustes={() => setAjustesAbiertos(true)}
    />
  )

  return (
    <div class="app">
      {reconectando && <p class="banda-conexion" role="status">Reconectando con el tablero…</p>}
      {cuerpo}
      <Vuelos items={vuelos} />
      {ajustesAbiertos && (
        <Ajustes
          mesa={mesa}
          asiento={info.asientos.find(a => a.id === yo)}
          pin={mesa.pin.value}
          asientos={info.asientos}
          onCerrar={() => setAjustesAbiertos(false)}
        />
      )}
    </div>
  )
}

function Pantalla({ children, pose = 'saluda' }: { children: preact.ComponentChildren; pose?: PoseChuto }) {
  return <main class="pantalla centrada"><p class="logo">{JUEGO}</p><Chuto pose={pose} />{children}</main>
}

function SalaEspera({ info, pin, yoId }: { info: InfoSala; pin: string | null; yoId: string }) {
  const yo = info.asientos.find(a => a.id === yoId)
  // Los dados se bajan mientras se espera, para que en el primer turno ya estén en la mano.
  useEffect(() => {
    const t = setTimeout(() => { void import('./Dados3D.tsx').catch(() => {}); void cargarModelo('/piezas/dado.glb').catch(() => {}) }, 700)
    return () => clearTimeout(t)
  }, [])
  return (
    <main class="pantalla sala-espera">
      <p class="logo">{JUEGO}</p>
      {yo && <section class="mi-ficha" style={{ '--c': colorDe(yo.color).hex, '--t': colorDe(yo.color).tinta }}><Retrato ficha={yo.ficha} acabado={yo.acabado} color={yo.color} nombre={yo.nombre} tam={148} /><div><h1>{yo.nombre}</h1><p>Ya estás en la mesa <b>{info.sala}</b></p></div></section>}
      <ul>
        {info.asientos.filter(a => a.id !== yoId).map(a => <li key={a.id} class={a.conectado ? '' : 'lejos'}><Retrato ficha={a.ficha} acabado={a.acabado} color={a.color} nombre={a.nombre} tam={64} /><b>{a.nombre}</b></li>)}
      </ul>
      {info.asientos.length < 5 && <div class="espera-chuto"><div><Chuto pose={info.asientos.length === 1 ? 'pututu' : 'baile'} /><p>{info.asientos.length === 1 ? 'Eres la primera persona en llegar. ¡Llama a los demás!' : 'Ya casi. Falta que toquen «Empezar» en el tablero.'}</p></div></div>}
      <footer><p>La partida empieza desde el tablero. Si se te cierra esto, vuelves con tu PIN <b>{pin ?? '----'}</b></p></footer>
    </main>
  )
}

interface JuegoProps {
  mesa: MesaCelular
  vista: Vista
  pestana: Pestana
  setPestana: (p: Pestana) => void
  yo: string
  info: InfoSala
  delta: { id: number; monto: number } | null
  avisos: Aviso[]
  recientes: Reciente[]
  onAjustes: () => void
}

function Juego({ mesa, vista, pestana, setPestana, yo, info, delta, avisos, recientes, onAjustes }: JuegoProps) {
  const f = cima(vista)
  const [contra, setContra] = useState<number | null>(null)
  const jugador = vista.jugadores.find(j => j.id === yo)
  const asiento = info.asientos.find(a => a.id === yo)
  const debe = f.tipo === 'deuda' && f.deudor === yo ? totalDeuda(f) : null
  const opciones = mesa.opciones.value
  const esperando = mesa.esperando.value

  return (
    <main class="juego">
      <Cabecera
        asiento={asiento}
        nombre={jugador?.nombre ?? ''}
        efectivo={jugador?.efectivo ?? 0}
        debe={debe}
        delta={delta}
        onAjustes={onAjustes}
        onDeuda={() => setPestana('turno')}
      />
      {avisos.length > 0 && (
        <ul class="avisos" aria-live="polite">
          {avisos.map(a => <li key={a.id} class={`aviso ${a.tono}`}>{a.texto}</li>)}
        </ul>
      )}
      <div class={`contenido en-${pestana}`} role="region" aria-label={PESTANAS.find(p => p.id === pestana)?.texto}>
        {pestana === 'turno' && (
          <Momento
            mesa={mesa}
            vista={vista}
            opciones={opciones}
            esperando={esperando}
            yo={yo}
            asientos={info.asientos}
            animando={mesa.animando.value}
            enviando={mesa.enviando.value}
            irA={setPestana}
            recientes={recientes}
            alContraofertar={(id) => { setContra(id); setPestana('tratos') }}
          />
        )}
        {pestana === 'dinero' && <Dinero efectivo={jugador?.efectivo ?? 0} />}
        {pestana === 'propiedades' && <Propiedades mesa={mesa} vista={vista} opciones={opciones} yo={yo} asientos={info.asientos} />}
        {pestana === 'tratos' && <Tratos mesa={mesa} vista={vista} opciones={opciones} yo={yo} contra={contra} setContra={setContra} />}
        {pestana === 'gente' && <Gente vista={vista} yo={yo} asientos={info.asientos} esperando={esperando} />}
      </div>
      <div class="pie">
        {pestana !== 'tratos' && <BarraMomento mesa={mesa} vista={vista} opciones={opciones} esperando={esperando} yo={yo} enviando={mesa.enviando.value} animando={mesa.animando.value} />}
        <nav class="pestanas" aria-label="Secciones">
          {PESTANAS.map(p => (
            <button key={p.id} type="button" class={pestana === p.id ? 'activa' : ''} aria-current={pestana === p.id ? 'page' : undefined} onClick={() => setPestana(p.id)}>
              <Icono nombre={p.icono} />
              <span>{p.texto}</span>
            </button>
          ))}
        </nav>
      </div>
    </main>
  )
}

/** Sin código en la dirección: el jugador escribe el de la tablet. */
function CodigoSala() {
  const [codigo, setCodigo] = useState('')
  return (
    <Pantalla>
      <h1>Entra a la mesa</h1>
      <p>Escribe el código de cuatro letras o números que ves en la tablet.</p>
      <form class="bloque" onSubmit={e => {
        e.preventDefault()
        const limpio = codigo.trim().toUpperCase()
        if (limpio.length === 4) location.search = `?s=${encodeURIComponent(limpio)}`
      }}>
        <label class="campo">
          <span>Código de sala</span>
          <input value={codigo} maxLength={4} autoCapitalize="characters" autoComplete="off" onInput={e => setCodigo((e.target as HTMLInputElement).value.replace(/[^a-zA-Z0-9]/g, ''))} />
        </label>
        <button class="boton sol grande" type="submit" disabled={codigo.length !== 4}>Entrar</button>
      </form>
    </Pantalla>
  )
}
