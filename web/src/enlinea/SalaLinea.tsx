import { useEffect, useRef, useState } from 'preact/hooks'
import { Icono } from '../comun/Icono.tsx'
import { Logo } from '../comun/Logo.tsx'
import type { InfoSala, MesaCelular } from '../comun/contrato.ts'
import { codigoLegible, enlaceDeSala } from '../comun/linea.ts'
import { copiar } from '../comun/regreso.ts'
import { sonar } from '../comun/sonido.ts'
import { BotonGuia } from '../guia/BotonGuia.tsx'
import { Personaje } from '../jugador/Entrada.tsx'
import { Disco, tono } from '../jugador/piezas.tsx'
import { Qr } from '../sala/Qr.tsx'
import { Reglas } from '../sala/Reglas.tsx'
import '../sala/sala.css'
import { Victorias } from './Final.tsx'
import { Decir, Globos } from './Saludos.tsx'
import { aPantallaLlena, esCelular } from './pantalla.ts'

/** Marca a quien manda en la sala. */
export const Corona = ({ tam = 34 }: { tam?: number }) => (
  <svg class="corona" width={tam} height={tam * 0.72} viewBox="0 0 100 72" aria-hidden="true"><path d="M8 20 29 38 50 6 71 38 92 20 84 58H16Z" fill="#FFD21F" stroke="#161320" stroke-width="5" stroke-linejoin="round" /><path d="M16 60H84V68H16Z" fill="#E0B400" stroke="#161320" stroke-width="5" stroke-linejoin="round" /></svg>
)

export function SalaLinea({ mesa, info, yo }: { mesa: MesaCelular; info: InfoSala; yo: string }) {
  const [cambia, setCambia] = useState(false), [opciones, setOpciones] = useState(false), [qr, setQr] = useState(false)
  const [dicho, setDicho] = useState<string | null>(null), [error, setError] = useState<string | null>(null), [tocado, setTocado] = useState<string | null>(null)
  const yoMismo = info.asientos.find(a => a.id === yo), anfitrion = info.asientos.find(a => a.id === info.anfitrion), manda = info.anfitrion === yo
  const otros = info.asientos.filter(a => a.id !== anfitrion?.id), faltan = Math.max(0, 2 - info.asientos.length), url = enlaceDeSala(info.sala)
  useEffect(() => mesa.alNegar(m => { setError(m); sonar('error') }), [mesa])
  useEffect(() => { if (!error) return; const t = setTimeout(() => setError(null), 5000); return () => clearTimeout(t) }, [error])
  const cuantos = useRef(info.asientos.length)
  useEffect(() => { if (info.asientos.length > cuantos.current) sonar('entra'); cuantos.current = info.asientos.length }, [info.asientos.length])
  // Los avisos de quien manda no tienen que esperar a que alguien los lea
  useEffect(() => { if (!manda) setTocado(null) }, [manda])

  if (cambia && yoMismo) return <Personaje mesa={mesa} info={info} yo={yoMismo} alCerrar={() => setCambia(false)} />
  const invitar = async (): Promise<void> => {
    if (typeof navigator.share === 'function') return navigator.share({ title: 'PERUPOLY', text: `Juega conmigo PERUPOLY. Sala ${codigoLegible(info.sala)}`, url }).catch(() => undefined)
    window.open(`https://wa.me/?text=${encodeURIComponent(`Juega conmigo PERUPOLY. Sala ${codigoLegible(info.sala)}: ${url}`)}`, '_blank', 'noopener')
  }
  const copia = async (): Promise<void> => { setDicho(await copiar(url) ? 'Enlace copiado' : url); setTimeout(() => setDicho(null), 2500) }
  const elegido = info.asientos.find(a => a.id === tocado)
  const persona = (a: typeof yoMismo & {}, tam: number) => (
    <button type="button" class={`silla${a.conectado ? '' : ' lejos'}${a.id === yo ? ' yo' : ''}`} style={tono(a)} disabled={a.id !== yo && !manda} aria-label={a.id === yo ? `${a.nombre}, tú. Cambiar personaje` : a.nombre} onClick={() => (a.id === yo ? setCambia(true) : setTocado(a.id))}>
      <span class="silla-cara" data-quien={a.id}><Disco a={a} tam={tam} />{a.id === yo && <i><Icono nombre="editar" tam={16} /></i>}{!!info.victorias?.[a.id] && <Victorias n={info.victorias[a.id]!} />}</span><b>{a.id !== yo ? a.nombre : manda ? `${a.nombre} (tú)` : 'Tú'}</b>{a.auto && <small>Auto</small>}{!a.conectado && <small>Sin conexión</small>}
    </button>
  )
  return (
    <main class="pantalla sala-linea">
      <section class="sala-datos">
        <Logo forma="lado" />
        <div class="sala-codigo"><small>Sala en línea</small><strong aria-label={`Código ${info.sala}`}>{codigoLegible(info.sala)}</strong></div>
        <div class="sala-invita">
          <button type="button" class="boton dinero" onClick={() => void invitar()}><Icono nombre="compartir" tam={22} />Invitar</button>
          <button type="button" class="boton oscuro" onClick={() => void copia()}><Icono nombre={dicho ? 'listo' : 'copiar'} tam={22} />{dicho === 'Enlace copiado' ? 'Copiado' : 'Copiar'}</button>
          <button type="button" class="boton oscuro solo-icono" aria-label="Mostrar el código QR" onClick={() => setQr(true)}>QR</button>
        </div>
        <p class="sala-echa"><Icono nombre="girar" tam={26} /><span>Se juega con el celular <b>echado</b>. Gíralo antes de empezar.</span></p>
      </section>
      <section class="sala-gente"><Decir mesa={mesa} />
        <div class="sala-host">{anfitrion ? <><Corona tam={46} />{persona(anfitrion, 92)}<small>Anfitrión</small></> : <p>Eligiendo anfitrión</p>}</div>
        <ul>
          {otros.map(a => <li key={a.id}>{persona(a, 58)}</li>)}
          {Array.from({ length: Math.max(0, 7 - otros.length) }, (_, i) => manda && i === 0
            ? <li key="sumar"><button type="button" class="silla libre sumar" aria-label="Sumar un jugador automático" onClick={() => mesa.mandar({ que: 'sumar' })}><i><Icono nombre="mas" tam={24} /></i><span>Sumar</span></button></li>
            : <li key={`v${i}`} class="silla libre"><i aria-hidden="true" /><span>Libre</span></li>)}
        </ul>
      </section>
      <footer class="sala-manda">
        <p role="status">{error ?? (faltan ? (manda ? 'Invita a alguien o suma un jugador automático' : 'Hacen falta dos para jugar') : manda ? `Están ${info.asientos.length}. El turno se sortea` : `Empieza ${anfitrion?.nombre ?? 'el anfitrión'}`)}</p>
        <button type="button" class="boton oscuro" onClick={() => setOpciones(true)}><Icono nombre="ajustes" tam={22} />Opciones</button>
        {manda ? <button type="button" class="boton accion" disabled={faltan > 0} onClick={() => { if (esCelular()) void aPantallaLlena(); mesa.mandar({ que: 'empezar' }) }}>Empezar</button>
          : <button type="button" class="boton oscuro" onClick={() => setCambia(true)}><Icono nombre="editar" tam={22} />Mi personaje</button>}
        <button type="button" class="boton contorno" onClick={() => { mesa.salir(); location.assign('/linea') }}>Salir</button>
      </footer>

      <Globos mesa={mesa} asientos={info.asientos} />
      {opciones && <div class="velo velo-linea" onClick={e => { if (e.target === e.currentTarget) setOpciones(false) }}>
        <div class="hoja-reglas" role="dialog" aria-label="Opciones de la partida">
          <header><h2>{manda ? 'Opciones de la partida' : 'Así jugarán'}</h2>{!manda && <BotonGuia config={info.config} clase="boton oscuro" texto="Guía" />}<button type="button" class="redondo" aria-label="Cerrar" onClick={() => setOpciones(false)}><Icono nombre="cerrar" tam={22} /></button></header>
          <fieldset disabled={!manda}><Reglas config={info.config} configurar={cambios => mesa.mandar({ que: 'configurar', cambios })} /></fieldset>
        </div></div>}
      {qr && <button type="button" class="velo velo-linea" aria-label="Cerrar" onClick={() => setQr(false)}><span class="hoja-qr"><Qr texto={url} titulo={`Código QR de la sala ${info.sala}`} /><b>{codigoLegible(info.sala)}</b></span></button>}
      {elegido && manda && <div class="velo velo-linea" onClick={e => { if (e.target === e.currentTarget) setTocado(null) }}><div class="hoja-silla" role="dialog" aria-label={elegido.nombre} style={tono(elegido)}>
        <Disco a={elegido} tam={84} /><h2>{elegido.nombre}</h2>
        {elegido.auto ? <p>Juega solo, con las mismas reglas que todos. Si llega alguien y la sala está llena, le deja su lugar.</p> : <button type="button" class="boton dinero" disabled={!elegido.conectado} onClick={() => { mesa.mandar({ que: 'ceder', asiento: elegido.id }); setTocado(null) }}>Hacer anfitrión</button>}
        <button type="button" class="boton contorno peligro" onClick={() => { mesa.mandar({ que: 'sacar', asiento: elegido.id }); setTocado(null) }}>Sacar de la sala</button>
        <button type="button" class="boton oscuro" onClick={() => setTocado(null)}>Volver</button></div></div>}
    </main>
  )
}
