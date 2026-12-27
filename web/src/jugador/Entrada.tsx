import { useEffect, useRef, useState } from 'preact/hooks'
import type { Acabado, Asiento, InfoSala, MesaCelular } from '../comun/contrato.ts'
import { ACABADOS, COLORES, FICHAS, colorDe, fichaDe } from '../comun/catalogo.ts'
import { Anfitrion } from '../comun/Anfitrion.tsx'
import { Logo } from '../comun/Logo.tsx'
import { codigoLegible, esSalaEnLinea } from '../comun/linea.ts'
import { perfilRecordado, recordarPerfil, ultimaMesa } from '../comun/memoria.ts'
import { irAMesa, leerRegreso, tomarRegreso } from '../comun/regreso.ts'
import { diferido } from '../comun/diferido.tsx'
import { BotonGuia } from '../guia/BotonGuia.tsx'
import { Icono } from './iconos.tsx'
import { Disco, tono } from './piezas.tsx'
import { Retrato } from './retrato.tsx'
import { AlInicio } from './Salir.tsx'

/** Primero se ve y se puede escribir; el visor 3D se monta cuando el celular queda libre. Mientras, está el retrato. */
const desocupado = (): Promise<void> => new Promise(r => {
  if (typeof requestIdleCallback === 'function') requestIdleCallback(() => r(), { timeout: 1200 })
  else setTimeout(r, 400) // Safari
})
const FichaVisor = diferido(() => import('./FichaVisor.tsx').then(async m => { await desocupado(); return m.FichaVisor }),
  p => <div class="ficha-visor"><Retrato ficha={p.ficha} acabado={p.acabado} color={p.color} /></div>)

/** Si la página se abrió con el enlace de regreso, el asiento y el PIN que traía. */
const pedido = tomarRegreso()

/** Sin código en la dirección: se escribe el de la pantalla grande, o se pega el de regreso, y entra solo al completarlo. */
export function CodigoSala({ error }: { error?: string }) {
  const [codigo, setCodigo] = useState('')
  const campo = useRef<HTMLInputElement>(null)
  const [anterior] = useState(ultimaMesa)
  // Con una mesa a la que volver, el teclado no debe taparla
  useEffect(() => { if (!anterior) campo.current?.focus() }, [])
  const poner = (v: string) => {
    const pegado = v.length > 4 ? leerRegreso(v) : null
    if (pegado) { setCodigo(pegado.sala); irAMesa(pegado); return }
    const limpio = v.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 4)
    setCodigo(limpio)
    if (limpio.length === 4) irAMesa({ sala: limpio, asiento: null, pin: null })
  }
  return (
    <main class="pantalla centrada codigo-sala">
      <AlInicio />
      <Logo />
      <Anfitrion pose="saluda" quien="pareja" />
      <div class="codigo-pie">
        <h1>Entra a la mesa</h1>
        {anterior && <a class="boton accion" href={`/jugar?s=${anterior}`}>Volver a la mesa {anterior}</a>}
        <p>Escribe el código que ves en la pantalla grande, o escanea su QR con la cámara.</p>
        <label class={`cuadros${error && !codigo ? ' mal' : ''}`}>
          <span class="solo-lectores">Código de la mesa, cuatro letras o números</span>
          <input ref={campo} value={codigo} maxLength={300} autoCapitalize="characters" autoComplete="off" autoCorrect="off" spellcheck={false} enterkeyhint="go" onInput={e => poner(e.currentTarget.value)} />
          {[0, 1, 2, 3].map(i => <i key={i} aria-hidden="true" class={codigo.length === i ? 'aqui' : ''}>{codigo[i] ?? ''}</i>)}
        </label>
        {error && !codigo && <p class="error" role="alert">{error}</p>}
        {codigo.length === 4 && <span class="cargando" role="status" aria-label="Entrando" />}
      </div>
    </main>
  )
}

/** Quien llega: elige y se sienta. Con la partida en marcha ya no se reparten asientos: solo se vuelve al propio. */
export function Entrada({ mesa, info }: { mesa: MesaCelular; info: InfoSala }) {
  if (info.etapa !== 'sala' || (pedido && info.asientos.length > 0)) return <Retomar mesa={mesa} info={info} alVolver={() => location.assign(esSalaEnLinea(info.sala) ? '/linea' : '/jugar?otra')} />
  return <Personaje mesa={mesa} info={info} />
}

/** Mi personaje en una sola pantalla: la ficha en grande, su color, su acabado y mi nombre. Con `yo` cambia el que ya tengo, mientras no empiece la partida. */
export function Personaje({ mesa, info: { asientos, sala, config }, yo, alCerrar }: { mesa: MesaCelular; info: InfoSala; yo?: Asiento | undefined; alCerrar?: () => void }) {
  const info = { asientos: asientos.filter(a => a.id !== yo?.id && !a.auto), sala, config }
  const [antes] = useState(() => yo ?? perfilRecordado())
  /** Lo que usó la última vez, si nadie lo tomó; si no, lo primero que quede. */
  const libre = <T extends { id: string }>(lista: readonly T[], campo: 'ficha' | 'color') => {
    const quedan = lista.filter(x => !info.asientos.some(a => a[campo] === x.id))
    return (quedan.find(x => x.id === antes[campo]) ?? quedan[0] ?? lista[0]!).id
  }
  const [nombre, setNombre] = useState(antes.nombre ?? '')
  const [ficha, setFicha] = useState(() => libre(FICHAS, 'ficha'))
  const [color, setColor] = useState(() => libre(COLORES, 'color'))
  const [acabado, setAcabado] = useState<Acabado>(() => ACABADOS.find(a => a.id === antes.acabado)?.id ?? 'pintado')
  const [error, setError] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const dueno = (campo: 'ficha' | 'color', valor: string) => info.asientos.find(a => a[campo] === valor)
  const tomada = dueno('ficha', ficha), tomado = dueno('color', color)

  // Si alguien toma mi ficha o mi color mientras escribo o justo al sentarme, paso al siguiente libre.
  useEffect(() => { if (tomada && !ocupado) setFicha(libre(FICHAS, 'ficha')) }, [tomada?.id, ocupado])
  useEffect(() => { if (tomado && !ocupado) setColor(libre(COLORES, 'color')) }, [tomado?.id, ocupado])

  async function entrar(): Promise<void> {
    setError(null)
    setOcupado(true)
    const nuevo = { nombre: nombre.trim(), ficha, color, acabado }
    const r = await (yo ? mesa.perfil(nuevo) : mesa.entrar(nuevo))
    setOcupado(false)
    if (r.ok) { recordarPerfil(nuevo); alCerrar?.() }
    else setError(r.motivo)
  }
  const falta = !nombre.trim() ? 'Escribe tu nombre' : tomada ? `${tomada.nombre} ya tiene esa ficha` : tomado ? `${tomado.nombre} ya usa ese color` : null
  const c = colorDe(color)
  return (
    <form class="pantalla entrada" style={{ '--c': c.hex, '--t': c.tinta }} onSubmit={e => { e.preventDefault(); if (!falta && !ocupado) void entrar() }}>
      <section class="vitrina">
        <header>{!yo && <AlInicio />}<Logo forma="lado" /><span>{esSalaEnLinea(info.sala) ? 'Sala' : 'Mesa'} <b>{codigoLegible(info.sala)}</b></span></header>
        <FichaVisor ficha={ficha} color={color} acabado={acabado} />
        <div class="vitrina-pie">
          <p><b>{fichaDe(ficha).nombre}</b>{fichaDe(ficha).lema}</p>
          <div class="acabados" role="radiogroup" aria-label="Acabado">{ACABADOS.map(a => (
            <button key={a.id} type="button" role="radio" aria-checked={acabado === a.id} aria-label={a.nombre} class={a.id} onClick={() => setAcabado(a.id)}><i /></button>
          ))}</div>
        </div>
      </section>
      <div class="carrusel" role="radiogroup" aria-label="Fichas" data-desliza>
        {FICHAS.map(x => {
          const d = dueno('ficha', x.id)
          return (
            <button key={x.id} type="button" role="radio" aria-checked={ficha === x.id} aria-label={d ? `${x.nombre}, la tiene ${d.nombre}` : x.nombre} disabled={!!d} class="ficha-opcion"
              onClick={e => { setFicha(x.id); e.currentTarget.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }) }}>
              <Retrato ficha={x.id} acabado="pintado" color={color} />
              {d && <small>{d.nombre}</small>}
            </button>
          )
        })}
      </div>
      <div class="muestras" role="radiogroup" aria-label="Tu color">
        {COLORES.map(x => {
          const d = dueno('color', x.id)
          return <button key={x.id} type="button" role="radio" aria-checked={color === x.id} class="muestra" style={{ '--c': x.hex }} aria-label={d ? `${x.nombre}, lo usa ${d.nombre}` : x.nombre} disabled={!!d} onClick={() => setColor(x.id)}><i /></button>
        })}
      </div>
      <label class="campo"><span>Tu nombre</span>
        <input value={nombre} maxLength={14} autoComplete="given-name" autoCapitalize="words" enterkeyhint="go" placeholder="Como te dicen en la mesa" onInput={e => setNombre(e.currentTarget.value)} />
      </label>
      {(error ?? mesa.motivoFuera.value) && <p class="error" role="alert">{error ?? mesa.motivoFuera.value}</p>}
      <footer>
        <button class="boton accion principal" type="submit" disabled={!!falta || ocupado}>{yo ? (ocupado ? 'Guardando' : falta ?? 'Listo, así voy') : ocupado ? 'Entrando' : falta ?? 'Sentarme a jugar'}</button>
        {alCerrar ? <button class="boton oscuro bajo" type="button" onClick={alCerrar}>Volver sin cambiar</button> : <BotonGuia config={info.config} clase="boton oscuro bajo" />}
      </footer>
    </form>
  )
}

function Retomar({ mesa, info, alVolver }: { mesa: MesaCelular; info: InfoSala; alVolver: () => void }) {
  const [asiento, setAsiento] = useState<string | null>(pedido?.asiento ?? null)
  const [pin, setPin] = useState(pedido?.pin ?? '')
  const [error, setError] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)
  useEffect(() => { if (pedido?.asiento) void entrar() }, [])
  async function entrar(): Promise<void> {
    if (!asiento) return
    setError(null)
    setOcupado(true)
    const r = await mesa.retomar(asiento, pin)
    setOcupado(false)
    if (!r.ok) setError(r.motivo)
  }
  return (
    <form class="pantalla retomar" onSubmit={e => { e.preventDefault(); void entrar() }}>
      <header><button class="redondo" type="button" aria-label="Volver" onClick={alVolver}><Icono nombre="atras" /></button><h1>Vuelve a tu asiento</h1></header>
      <p>{info.etapa === 'sala' ? 'Elige tu nombre y escribe tu PIN.' : 'La partida ya empezó. Si juegas en ella, elige tu nombre y escribe tu PIN.'}</p>
      <ul>{info.asientos.filter(a => !a.auto).sort((a, b) => Number(a.conectado) - Number(b.conectado)).map(a => (
        <li key={a.id}><button type="button" style={tono(a)} aria-pressed={asiento === a.id} onClick={() => setAsiento(a.id)}><Disco a={a} tam={56} /><b>{a.nombre}</b></button></li>
      ))}</ul>
      <label class="campo"><span>{esSalaEnLinea(info.sala) ? 'Tu código para volver, está en Opciones del celular donde jugabas' : 'Tu PIN, está en los ajustes o en la pantalla grande'}</span>
        <input class="pin" inputMode="numeric" autoComplete="one-time-code" maxLength={4} value={pin} onInput={e => setPin(e.currentTarget.value.replace(/\D/g, ''))} />
      </label>
      {(error ?? mesa.motivoFuera.value) && <p class="error" role="alert">{error ?? mesa.motivoFuera.value}</p>}
      <footer><button class="boton accion principal" type="submit" disabled={!asiento || pin.length !== 4 || ocupado}>{!asiento ? 'Elige tu nombre' : 'Volver a jugar'}</button></footer>
    </form>
  )
}
