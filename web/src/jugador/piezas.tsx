import { casillas, titulo, type Vista } from '@soles/motor'
import type { ComponentChildren } from 'preact'
import { useEffect, useRef, useState } from 'preact/hooks'
import { fotoDe, Titulo, TituloReves } from '../comun/Cartas.tsx'
import { Casa, Hotel } from '../comun/Obra.tsx'
import type { Asiento, MesaCelular } from '../comun/contrato.ts'
import { ajustes } from '../comun/ajustes.ts'
import { colorDe } from '../comun/catalogo.ts'
import { sonar, vibrar } from '../comun/sonido.ts'
import { Icono, type NombreIcono } from './iconos.tsx'
import { Retrato } from './retrato.tsx'
import { cobraHoy, lugar, SERIES, serieDe } from './util.ts'

/** Foto de un lugar, la misma del tablero. */
export const foto = fotoDe

/** Foto grande con la chica debajo: el lugar se ve al instante y se afina cuando termina de bajar. */
export const fotoViva = (id: number) => ({ src: foto(id), decoding: 'async' as const, style: { background: `url(${foto(id, true)}) 50% / cover` } })

/** Foto de cualquier casilla. Los mazos y las esquinas sin foto llevan su dibujo sobre un color pleno. */
export function FotoLugar({ id, chica }: { id: number; chica?: boolean }) {
  const c = casillas[id]!
  if (c.tipo === 'tarjeta') return <span class={`foto-lugar mazo-${c.mazo}`}><Icono nombre="cartas" tam={30} /></span>
  if (c.tipo === 'salida' || c.tipo === 'comisaria' || c.tipo === 'control') return <span class={`foto-lugar es-${c.tipo}`}><Icono nombre={c.tipo === 'salida' ? 'bandera' : 'comisaria'} tam={30} /></span>
  return chica ? <img class="foto-lugar" src={foto(id, true)} decoding="async" alt="" /> : <img class="foto-lugar" {...fotoViva(id)} alt="" />
}

/** Color y tinta de un jugador para quien los use dentro. */
export const tono = (a: Asiento | undefined) => {
  const c = colorDe(a?.color ?? '')
  return { '--c': c.hex, '--t': c.tinta }
}

/** La ficha de un jugador en su disco de papel, con el aro de su color. */
export function Disco({ a, tam = 48 }: { a: Asiento | undefined; tam?: number }) {
  return <span class="disco" style={{ ...tono(a), '--d': `${tam}px` }}>{a && <Retrato ficha={a.ficha} acabado={a.acabado} color={a.color} nombre={a.nombre} />}</span>
}

/** Botón con el verbo a la izquierda y el dinero en su propia etiqueta. */
export function Boton({ clase, texto, monto, icono, ocupado, desactivado, alTocar }: {
  clase: string; texto: string; monto?: string | undefined; icono?: NombreIcono; ocupado?: boolean; desactivado?: boolean; alTocar: () => void
}) {
  return (
    <button class={`boton ${clase}${monto ? ' con-monto' : ''}`} type="button" disabled={desactivado || ocupado} onClick={alTocar}>
      {icono && <Icono nombre={icono} />}<span>{texto}</span>{monto && <span class="etiqueta">{monto}</span>}
    </button>
  )
}

/** Las casas que hay en un terreno, o su hotel. */
export function Obras({ nivel }: { nivel: number }) {
  if (nivel === 0) return null
  return (
    <span class="obras" role="img" aria-label={nivel >= 5 ? 'Hotel' : `${nivel} ${nivel === 1 ? 'casa' : 'casas'}`}>
      {nivel >= 5 ? <Hotel /> : Array.from({ length: nivel }, (_, i) => <Casa key={i} />)}
    </span>
  )
}

/** Lomo de una carta archivada: su color, su nombre, lo construido y lo que cobra hoy. */
export function Lomo({ id, vista, clase = '', elegida, alTocar, dato }: {
  id: number; vista: Vista; clase?: string; elegida?: boolean; alTocar?: (() => void) | undefined; dato?: ComponentChildren
}) {
  const t = titulo(vista, id), s = serieDe(id)
  const cuerpo = <><img src={foto(id, true)} alt="" /><b>{lugar(id)}</b><Obras nivel={t.nivel} /><span>{dato ?? (t.hipotecada ? 'Hipotecada' : cobraHoy(vista, id))}</span></>
  const props = { class: `lomo ${clase}${t.hipotecada ? ' hipotecada' : ''}${elegida ? ' elegida' : ''}`, style: { '--g': s.color, '--gt': s.tinta } }
  return alTocar ? <button type="button" {...props} aria-pressed={elegida} onClick={alTocar}>{cuerpo}</button> : <span {...props}>{cuerpo}</span>
}

/** Título de propiedad que se toca para voltearlo. El contenido cambia cuando la carta está de canto. */
export function TituloVolteable({ id, reves = false, resalta, alTocar }: { id: number; reves?: boolean; resalta?: number; alTocar?: () => void }) {
  const [giro, setGiro] = useState(reves ? 1 : 0)
  useEffect(() => { setGiro(g => (g % 2 === 1) === reves ? g : g + 1) }, [reves])
  const cuerpo = useRef<HTMLSpanElement>(null)
  const voltear = () => {
    setGiro(g => g + 1)
    sonar('voltear')
    vibrar(8)
    // Se despega de la mesa mientras gira.
    if (!ajustes.value.movimiento) cuerpo.current?.animate([{ scale: '1' }, { scale: '1.07', offset: 0.45 }, { scale: '1' }], { duration: 420, easing: 'ease-in-out' })
  }
  return (
    <button type="button" class="volteable" style={{ '--giro': `${giro * 180}deg` }} aria-label={`Título de ${lugar(id)}. Toca para ${alTocar ? 'verlo grande' : 'voltearlo'}.`} onClick={alTocar ?? voltear}>
      <span ref={cuerpo} class="volteable-cuerpo">
        <span class="cara"><Titulo id={id} {...(resalta === undefined ? {} : { resalta })} /></span>
        <span class="cara cara-atras" aria-hidden={giro % 2 === 0}><TituloReves id={id} /></span>
      </span>
    </button>
  )
}

/** Resumen de los grupos de alguien: un taco por terreno, lleno si es suyo. */
export function Tacos({ vista, de }: { vista: Vista; de: string }) {
  return (
    <span class="tacos" aria-hidden="true">
      {SERIES.map(s => <span key={s.clave} style={{ '--g': s.color }}>{s.ids.map(id => <i key={id} class={titulo(vista, id).dueno === de ? 'si' : ''} />)}</span>)}
    </span>
  )
}

/** Lo que queda para decidir. Solo aparece si la mesa juega con límite. */
/** `callado`: es el tiempo de otro. No suena, y se ve solo cuando ya le queda poco. */
export function Reloj({ mesa, callado = false }: { mesa: MesaCelular; callado?: boolean }) {
  const vence = mesa.vence.value
  const total = useRef(1)
  const [quedan, setQuedan] = useState(() => (vence === null ? 0 : Math.max(0, vence - Date.now())))
  useEffect(() => {
    if (vence === null) return
    total.current = Math.max(1, vence - Date.now())
    const medir = () => setQuedan(Math.max(0, vence - Date.now()))
    medir()
    const t = setInterval(medir, 250)
    return () => clearInterval(t)
  }, [vence])
  const s = Math.ceil(quedan / 1000)
  // Los últimos segundos se oyen
  useEffect(() => { if (!callado && vence !== null && s > 0 && s <= 5) sonar('tic', { volumen: 1.1 - s * 0.12 }) }, [s, vence])
  if (vence === null || (callado && (s > 30 || s === 0))) return null
  return <span class={`reloj${s <= 10 ? ' apura' : ''}`} role="timer" aria-label={`Quedan ${s} segundos`}><Icono nombre="reloj" tam={18} />{s}</span>
}

const ECHADO = matchMedia('(orientation: landscape) and (max-height: 520px)')
/** Celular echado: lo que acompaña a la decisión va a la izquierda, sobre los botones. */
export function useEchado(): boolean {
  const [si, setSi] = useState(ECHADO.matches)
  useEffect(() => {
    const mirar = () => setSi(ECHADO.matches)
    ECHADO.addEventListener('change', mirar)
    return () => ECHADO.removeEventListener('change', mirar)
  }, [])
  return si
}

/** Pantalla de una situación: título arriba, el objeto al centro y las acciones al alcance del pulgar. */
export function Escena({ titulo: rotulo, clase = '', alVolver, mesa, saldo, children, pie, estilo, alLado }: {
  titulo: string; clase?: string; alVolver?: (() => void) | undefined; mesa?: MesaCelular; saldo?: string; children: ComponentChildren; pie?: ComponentChildren; estilo?: Record<string, string>
  /** Abre el cuerpo; con el celular echado pasa a la columna izquierda. */
  alLado?: ComponentChildren
}) {
  const raiz = useRef<HTMLElement>(null)
  const echado = useEchado()
  useEffect(() => { raiz.current?.focus({ preventScroll: true }) }, [])
  return (
    <section ref={raiz} tabIndex={-1} class={`escena ${clase}${ajustes.value.movimiento ? '' : ' viva'}`} style={estilo} role="dialog" aria-modal="true" aria-label={rotulo}>
      <header class="escena-alto">
        {alVolver && <button type="button" class="redondo" aria-label="Volver a mis cartas" onClick={alVolver}><Icono nombre="atras" /></button>}
        <h1>{rotulo}</h1>
        {mesa && <Reloj mesa={mesa} />}
        {saldo && <span key={saldo} class="escena-saldo" aria-label={`Tienes ${saldo}`}>{saldo}</span>}
      </header>
      {echado && alLado && <div class="escena-lado">{alLado}</div>}
      <div class="escena-cuerpo">{!echado && alLado}{children}</div>
      {pie && <footer class="escena-pie">{pie}</footer>}
    </section>
  )
}
