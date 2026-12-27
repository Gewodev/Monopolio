import { useState } from 'preact/hooks'
import { BotonGuia } from '../guia/BotonGuia.tsx'
import { Anfitrion } from '../comun/Anfitrion.tsx'
import { Creditos } from '../comun/Creditos.tsx'
import { FICHAS, retrato } from '../comun/catalogo.ts'
import { Logo } from '../comun/Logo.tsx'
import { Icono } from '../comun/Icono.tsx'
import { codigoLegible, crearSala, LARGO_SALA, leerSala, rutaDeSala } from '../comun/linea.ts'
import { ultimaMesa, ultimaSala } from '../comun/memoria.ts'
import { irAMesa, leerRegreso } from '../comun/regreso.ts'
import { LEMA } from '../comun/marca.ts'
import { Retrato } from '../comun/Retrato.tsx'
import { Descargar } from './Descargar.tsx'
import { Configuracion, perfilPropio } from './MiPerfil.tsx'
import './sala.css'
import './inicio.css'

const ORDEN = ['totora', 'torito', 'caballo', 'alpaca', 'gallito', 'mototaxi', 'cajon', 'sombrero']
const PASOS = {
  local: [
    ['Pon el tablero', 'Abre esta página en la tablet, o en un celular, y toca Abrir el tablero.'],
    ['Que entren todos', 'Cada quien escanea el QR con su celular. No se instala nada.'],
    ['Elige tu ficha', 'A color, dorada o plateada. Tu nombre y tu color te acompañan en toda la partida.'],
    ['Juega desde tu mano', 'Lanzas los dados deslizando el dedo, compras, pujas y negocias. El tablero lo muestra para todos.'],
  ],
  linea: [
    ['Crea la sala', 'Quien la crea es el anfitrión: elige las reglas y decide cuándo empezar.'],
    ['Invita a tus amigos', 'Manda el enlace por WhatsApp o dicta los seis números. Pueden estar en cualquier lugar. ¿Faltan jugadores? Suma automáticos.'],
    ['Echa tu celular', 'El tablero completo está en tu pantalla: se ve mejor en horizontal.'],
    ['Si se corta, vuelves', 'Tu lugar queda guardado. Si el anfitrión se va, otra persona toma su puesto y la partida sigue.'],
  ],
} as const

type Modo = 'local' | 'linea'

/** La portada: primero con quién se juega y, según eso, solo lo que hace falta. `/linea` abre directo en la parte en línea. */
export default function Inicio() {
  const [modo, setModo] = useState<Modo | null>(() => (location.pathname.startsWith('/linea') ? 'linea' : null))
  const [codigo, setCodigo] = useState('')
  const [abierto, setAbierto] = useState<'unirse' | 'como' | 'creditos' | 'config' | null>(null)
  const [perfil, setPerfil] = useState(perfilPropio)
  const [creando, setCreando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [mesa] = useState(ultimaMesa)
  const [sala] = useState(ultimaSala)
  // En un celular casi siempre se viene a jugar, no a poner el tablero.
  const [celular] = useState(() => matchMedia('(pointer: coarse) and (max-width: 560px), (pointer: coarse) and (max-height: 480px)').matches)
  const enLinea = modo === 'linea', largo = enLinea ? LARGO_SALA : 4
  const ir = (c: string) => { if (c.length === largo) location.assign(enLinea ? rutaDeSala(c) : `/jugar?s=${c}`) }
  const poner = (v: string) => {
    // Un código o un enlace del otro modo también vale: lleva a donde corresponde
    const deLinea = leerSala(v)
    if (deLinea) { setCodigo(deLinea); location.assign(rutaDeSala(deLinea)); return }
    const pegado = v.length > largo ? leerRegreso(v) : null
    if (pegado) { irAMesa(pegado); return }
    const c = enLinea ? v.replace(/\D/g, '').slice(0, largo) : v.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, largo)
    setCodigo(c)
    ir(c)
  }
  const crear = async () => {
    setCreando(true)
    setError(null)
    try { location.assign(rutaDeSala(await crearSala())) } catch (x) { setError(x instanceof Error ? x.message : 'No se pudo crear la sala.'); setCreando(false) }
  }
  const elegir = (m: Modo | null) => { setModo(m); setCodigo(''); setError(null) }
  const abrir = (que: typeof abierto) => { setCodigo(''); setAbierto(que) }
  return (
    <main class="inicio">
      <header class="barra-inicio">
        <button type="button" class="mi-chapa" onClick={() => abrir('config')}><Retrato ficha={perfil.ficha} acabado={perfil.acabado} color={perfil.color} nombre={perfil.nombre} /><span><small>{perfil.nombre ? 'Juegas como' : 'Antes de jugar'}</small><b>{perfil.nombre || 'Pon tu nombre'}</b></span></button>
        <button type="button" class="volver-modo" aria-label="Configuración" onClick={() => abrir('config')}><Icono nombre="ajustes" tam={26} /></button>
      </header>
      <section class="portada">
        <h1><Logo /></h1>
        {!modo ? <>
          <p class="lema">{LEMA}. De 2 a 8 personas.</p>
          {(mesa || sala) && <a class="sigue-partida" href={sala ? rutaDeSala(sala) : `/jugar?s=${mesa}`}><span><small>Tu partida te espera</small><b>{sala ? `Volver a la sala ${codigoLegible(sala)}` : `Volver a la mesa ${mesa}`}</b></span><Icono nombre="flecha" tam={28} /></a>}
          <div class="modos">
            <button type="button" class="modo de-local" onClick={() => elegir('local')}><Icono nombre="tablero" tam={40} /><span><b>Amigos en local</b><small>Juntos, con una pantalla de tablero y tu celular de billetera</small></span></button>
            <button type="button" class="modo de-linea" onClick={() => elegir('linea')}><Icono nombre="conexion" tam={40} /><span><b>Amigos en línea</b><small>Cada quien en su casa, con el tablero en su celular</small></span></button>
          </div>
          <div class="acciones">
            <Descargar />
            <BotonGuia clase="boton guia-inicio" />
          </div>
        </> : <div class="portada-modo" key={modo}>
          <header><button type="button" class="volver-modo" aria-label="Volver a elegir cómo jugar" onClick={() => elegir(null)}><Icono nombre="atras" tam={26} /></button>
            <h2>{enLinea ? 'Amigos en línea' : 'Amigos en local'}</h2></header>
          <p class="lema">{enLinea ? 'Crea una sala y manda el enlace. Cada quien juega desde su celular, esté donde esté.' : 'Una tablet o un celular es el tablero; el celular de cada quien, su billetera.'}</p>
          <div class="acciones">
            {enLinea ? <>
              {sala && <a class="boton sol grande" href={rutaDeSala(sala)}>Volver a la sala {codigoLegible(sala)}</a>}
              <button class={`boton${sala ? '' : ' sol grande'}`} aria-busy={creando} disabled={creando} onClick={() => void crear()}>{creando ? 'Creando la sala' : 'Crear sala'}</button>
              <button class="boton" onClick={() => abrir('unirse')}>Entrar con código</button>
            </> : <>
              {mesa && <a class="boton sol grande" href={`/jugar?s=${mesa}`}>Volver a la mesa {mesa}</a>}
              {celular ? <button class={`boton${mesa ? '' : ' sol grande'}`} onClick={() => abrir('unirse')}>Entrar con un código</button> : <>
                <a class={`boton${mesa ? '' : ' sol grande'}`} href="/tablero">Abrir el tablero</a>
                <button class="boton" onClick={() => abrir('unirse')}>Tengo un código</button>
              </>}
              {celular && <a class="boton" href="/tablero">Ser el tablero</a>}
            </>}
            <button class="enlace" onClick={() => abrir('como')}>{enLinea ? 'Cómo se juega en línea' : 'Cómo conectarse'}</button>
          </div>
          {error && <p class="portada-error" role="alert">{error}</p>}
        </div>}
      </section>
      <Anfitrion pose={enLinea ? 'saluda' : 'baile'} clase="portada-chuto" />
      <ul class="portada-fichas" aria-hidden="true">{ORDEN.map((id, i) => <li key={id} style={{ '--i': i }}><img src={retrato(id, (['oro', 'pintado', 'plata'] as const)[i % 3]!)} alt="" /></li>)}</ul>
      {abierto === 'config' && <Configuracion perfil={perfil} alCambiar={setPerfil} alCerrar={() => setAbierto(null)} alCreditos={() => setAbierto('creditos')} />}
      {abierto && abierto !== 'config' && (
        <div class="velo" onClick={e => e.target === e.currentTarget && setAbierto(null)}>
          <section class="papel" role="dialog" aria-modal="true" aria-label={abierto === 'unirse' ? 'Entrar con código' : abierto === 'como' ? 'Cómo conectarse' : 'Créditos'}>
            {abierto === 'unirse' ? (
              <form onSubmit={e => { e.preventDefault(); ir(codigo) }}>
                <h2>{enLinea ? 'Código de la sala' : 'Código de la mesa'}</h2>
                <p>{enLinea ? 'Son seis números. Te los manda quien creó la sala; también puedes pegar su enlace.' : 'Son las cuatro letras o números que se ven en el tablero, debajo del QR.'}</p>
                <input class={`codigo-entrada${enLinea ? ' numeros' : ''}`} value={codigo} autofocus maxLength={300} autocomplete="off" autocapitalize="characters" inputMode={enLinea ? 'numeric' : 'text'} spellcheck={false} aria-label={enLinea ? 'Código de seis números' : 'Código de cuatro letras'}
                  onInput={e => poner(e.currentTarget.value)} />
                <button class="boton rojo" disabled={codigo.length !== largo}>Entrar</button>
              </form>
            ) : abierto === 'creditos' ? <Creditos /> : (
              <>
                <h2>{enLinea ? 'Cómo se juega en línea' : 'Cómo conectarse'}</h2>
                <ol class="pasos">{PASOS[modo ?? 'local'].map(([t, x]) => <li key={t}><b>{t}</b><span>{x}</span></li>)}</ol>
              </>
            )}
            <button class="enlace" onClick={() => setAbierto(null)}>Cerrar</button>
          </section>
        </div>
      )}
      <span class="solo-lectores">{FICHAS.length} fichas para elegir</span>
    </main>
  )
}
