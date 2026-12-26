import type { ComponentChildren } from 'preact'
import { useEffect, useState } from 'preact/hooks'
import {
  accionesPermitidas, alquiler, casillas, cima, costoLevantar, economia, grupos, interes, jugador, liquidable, MAX_INTENTOS_COMISARIA,
  MAX_TRATOS_POR_TURNO, mazos, minimoPuja, nombresGrupos, patrimonio, precioVenta, prediosDe, propiedad, propiedades, titulo, totalDeuda,
  type Accion, type Casilla, type Config, type Estado, type Evento, type NombreGrupo,
} from '@soles/motor'
import { soles } from '../comun/catalogo.ts'
import { Billete, CartaMazo, DorsoMazo, fotoDe, Titulo, TituloReves } from '../comun/Cartas.tsx'
import { Icono, type NombreIcono } from '../comun/Icono.tsx'
import { Casa, Hotel } from '../comun/Obra.tsx'
import { Retrato } from '../comun/Retrato.tsx'
import { sonar, vibrar } from '../comun/sonido.ts'
import {
  BRUNO, CAIDA, ELENCO, hastaHotel, jugadorDe, jugarPractica, lanzarPractica, LOTE_SUBASTA, mesaDados, mesaDeuda, mesaObra, mesaPatrimonio, mesaSubasta,
  respuestaRival, ROSA, YO,
} from './practica.ts'

type Props = { config: Config }

// ───────────────────────────── Piezas de la guía

const tono = (g: NombreGrupo) => ({ '--g': `var(--g-${g})`, '--gt': `var(--t-${g})` })
const Persona = ({ id }: { id: string }) => { const p = ELENCO[id]!; return <Retrato ficha={p.ficha} color={p.color} nombre={p.nombre} clase="guia-persona" /> }
/** Una regla: la idea en negrita y su explicación. */
const Regla = ({ si, children }: { si: string; children: ComponentChildren }) => <li><b>{si}</b><span>{children}</span></li>
const Reglas = ({ children }: { children: ComponentChildren }) => <ul class="guia-reglas">{children}</ul>
const Cifras = ({ datos }: { datos: [string, string][] }) => <dl class="guia-cifras">{datos.map(([que, cuanto]) => <div key={que}><dt>{que}</dt><dd>{cuanto}</dd></div>)}</dl>
/** Zona que se toca. Todo lo de dentro responde. */
const Prueba = ({ titulo: t, children, clase = '' }: { titulo: string; children: ComponentChildren; clase?: string }) =>
  <section class={`guia-prueba ${clase}`} aria-label={t}><h2><Icono nombre="seguir" tam={20} />{t}</h2>{children}</section>
const Obras = ({ nivel, alto = 20 }: { nivel: number; alto?: number }) =>
  <span class="guia-obras">{nivel >= 5 ? <Hotel alto={alto * 1.2} /> : Array.from({ length: nivel }, (_, i) => <Casa key={i} alto={alto} />)}</span>
const Elegir = <T extends string>({ de, valor, alElegir, nombre }: { de: readonly (readonly [T, string])[]; valor: T; alElegir: (v: T) => void; nombre: string }) => (
  <div class="guia-elegir" role="group" aria-label={nombre}>{de.map(([v, t]) => <button key={v} type="button" aria-pressed={valor === v} onClick={() => { sonar('toque'); alElegir(v) }}>{t}</button>)}</div>
)

// ───────────────────────────── 1. En un minuto

export function Minuto({ config }: Props) {
  const p = propiedad(8)
  return (
    <>
      <p class="guia-entrada">Empiezas con <b>{soles(config.inicial)}</b>. Das vueltas al Perú, compras terrenos y cobras a quien pare en ellos. Gana quien queda en pie cuando los demás quiebran.</p>
      <ol class="guia-historia">
        <li><div class="dibujo dados"><Dado n={5} /><Dado n={3} /></div><div><h2>Lanza</h2><p>Desliza los dados hacia arriba en tu celular. Caen en el tablero y tu ficha avanza sola.</p></div></li>
        <li><div class="dibujo carta-chica"><Titulo id={p.id} /></div><div><h2>Compra</h2><p>Si el terreno no tiene dueño, puedes comprarlo al precio de su carta. {config.subastas ? 'Si no lo quieres, sale a subasta entre todos.' : 'Si no lo quieres, queda libre.'}</p></div></li>
        <li><div class="dibujo billetes"><Billete valor={50} chico /><Billete valor={20} chico /><Billete valor={10} chico /></div><div><h2>Cobra</h2><p>Cuando otra persona pare en lo tuyo, te paga alquiler. El juego cobra solo: no hay que reclamar.</p></div></li>
        <li><div class="dibujo obra"><Casa alto={34} /><Hotel alto={48} /></div><div><h2>Construye</h2><p>Con todos los terrenos de un color puedes poner casas y después un hotel. Ahí el alquiler se dispara.</p></div></li>
        <li><div class="dibujo trofeo"><Icono nombre="trofeo" tam={72} /></div><div><h2>Resiste</h2><p>Quien no puede pagar ni vendiendo todo, quiebra y sale. El último en pie gana.</p></div></li>
      </ol>
    </>
  )
}

// ───────────────────────────── 2. Tu turno

const PUNTOS: Record<number, number[]> = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] }
const Dado = ({ n }: { n: number }) => <span class="guia-dado" role="img" aria-label={`Dado: ${n}`}>{Array.from({ length: 9 }, (_, i) => <i key={i} class={PUNTOS[n]!.includes(i) ? 'si' : ''} />)}</span>

export function Turno({ config }: Props) {
  const [mesa, setMesa] = useState<Estado>(() => mesaDados(config))
  const [tiro, setTiro] = useState<{ n: number; dados: [number, number]; frases: string[] }>({ n: 0, dados: [6, 6], frases: [] })
  const yo = jugadorDe(mesa, YO)
  const lanzar = () => {
    const r = lanzarPractica(mesa, Math.random)
    sonar('dados')
    vibrar(20)
    setMesa(r.estado)
    setTiro({ n: tiro.n + 1, dados: r.dados, frases: r.frases })
  }
  return (
    <>
      <Reglas>
        <Regla si="Lanza los dados.">Tu ficha avanza lo que sumen. Al llegar a la Plaza de Armas o pasar por ella cobras {soles(config.vuelta)}.</Regla>
        <Regla si="Resuelve dónde caíste.">Comprar, pagar o sacar una carta: el celular te muestra solo lo que toca.</Regla>
        <Regla si="Organiza lo tuyo.">Antes de lanzar o antes de terminar puedes construir, vender, hipotecar y negociar.</Regla>
        <Regla si="Termina el turno.">Toca «Terminar mi turno». Hasta entonces los demás esperan.</Regla>
      </Reglas>
      <Prueba titulo="Lanza y mira qué pasa" clase="lanza">
        <Vuelta marca={yo.casilla} centro={
          <div class="guia-tiro">
            <div key={tiro.n} class={`guia-dados${tiro.n ? ' rueda' : ''}`}><Dado n={tiro.dados[0]} /><Dado n={tiro.dados[1]} /></div>
            <div role="status">{tiro.frases.length ? tiro.frases.map(f => <p key={f}>{f}</p>) : <p>Tu ficha está en la Plaza de Armas.</p>}</div>
          </div>} />
        <div class="guia-dobles"><span>Dobles seguidos</span>{[1, 2, 3].map(k => <i key={k} class={mesa.dobles >= k ? 'si' : ''} />)}<span>al tercero, Comisaría</span></div>
        <button type="button" class="boton dinero" onClick={lanzar}><Icono nombre="dados" />{yo.comisaria !== null ? 'Buscar dobles para salir' : 'Lanzar los dados'}</button>
      </Prueba>
      <h2>Si salen dobles</h2>
      <p>Juegas esa casilla y lanzas otra vez. Con tres dobles seguidos no avanzas: vas directo a la Comisaría y se acaba tu turno.</p>
      <h2>Quién empieza</h2>
      <p>Al comenzar, el tablero lanza por cada persona. El número más alto va primero y los demás siguen de mayor a menor.</p>
    </>
  )
}

// ───────────────────────────── 3. Las casillas

const LADO = casillas.length / 4
/** Fila y columna en la vuelta, con la salida abajo a la derecha como en el tablero. */
function sitio(id: number) {
  const n = LADO + 1, k = id % LADO, lado = Math.floor(id / LADO)
  if (lado === 0) return { gridColumn: n - k, gridRow: n }
  if (lado === 1) return { gridColumn: 1, gridRow: n - k }
  if (lado === 2) return { gridColumn: k + 1, gridRow: 1 }
  return { gridColumn: n, gridRow: k + 1 }
}
const ICONO: Record<string, NombreIcono> = { salida: 'bandera', comisaria: 'comisaria', control: 'escudo', descanso: 'ojo', tarjeta: 'cartas', pago: 'monedas' }
const iconoDe = (c: Casilla): NombreIcono | null => {
  if (c.tipo === 'terminal') return ({ 5: 'barco', 14: 'tren', 23: 'bus', 32: 'avion' } as Record<number, NombreIcono>)[c.id] ?? 'tren'
  if (c.tipo === 'servicio') return c.id === 12 ? 'luz' : 'agua'
  return ICONO[c.tipo] ?? null
}
/** El tablero en chico. Enciende las casillas que se piden y pone mi ficha en una. */
function Vuelta({ prende, marca, centro }: { prende?: (c: Casilla) => boolean; marca?: number; centro: ComponentChildren }) {
  return (
    <div class="guia-vuelta" style={{ '--n': LADO + 1 }}>
      {casillas.map(c => {
        const icono = iconoDe(c)
        return (
          <span key={c.id} aria-hidden="true" class={`l${Math.floor(c.id / LADO)}${c.id % LADO === 0 ? ' esquina' : ''}${prende && !prende(c) ? ' apagada' : ''}${marca === c.id ? ' aqui' : ''}`}
            style={{ ...sitio(c.id), ...(c.tipo === 'predio' ? tono(c.grupo) : {}) }}>
            {c.tipo === 'predio' ? <i /> : icono && <Icono nombre={icono} tam={18} />}
            {marca === c.id && <Persona id={YO} />}
          </span>
        )
      })}
      <div class="guia-centro">{centro}</div>
    </div>
  )
}

const CLASES = [
  ['predio', 'Terrenos'], ['terminal', 'Terminales'], ['servicio', 'Servicios'], ['tarjeta', 'Cartas'], ['pago', 'Pagos'], ['esquina', 'Esquinas'],
] as const
type Clase = (typeof CLASES)[number][0]

export function Casillas({ config }: Props) {
  const [clase, setClase] = useState<Clase>('predio')
  const son = (c: Casilla) => (clase === 'esquina' ? c.id % LADO === 0 : c.tipo === clase)
  const cuantas = casillas.filter(son).length
  const [t1, , , t4] = economia.alquilerTerminal, [s1, s2] = economia.multiplicadorServicio
  const pagos = casillas.filter(c => c.tipo === 'pago')
  const TEXTO: Record<Clase, ComponentChildren> = {
    predio: <>Hay {nombresGrupos.length} grupos de color. Sin dueño, lo puedes comprar. Con dueño, pagas alquiler. Si es tuyo, no pasa nada.</>,
    terminal: <>Puerto, tren, bus y avión. Cuestan {soles(propiedades.find(p => p.tipo === 'terminal')!.precio)} cada uno y cobran más mientras más tengas: de {soles(t1!)} con uno a {soles(t4!)} con los cuatro.</>,
    servicio: <>Luz y agua. Cobran según los dados de quien cae: {s1} veces la tirada con uno, {s2} veces con los dos.</>,
    tarjeta: <>Sacas la carta de arriba del mazo Chasqui o Feria y se cumple al momento. Cada mazo tiene {mazos.chasqui.length} cartas.</>,
    pago: <>{pagos.map(c => `${c.nombre}: ${soles(c.tipo === 'pago' ? c.monto : 0)}`).join('. ')}. {config.pozoMirador ? 'En esta mesa ese dinero va al pozo del Mirador.' : 'Se le paga al banco.'}</>,
    esquina: <>Plaza de Armas, Comisaría, Mirador y Control Policial. Abajo está qué hace cada una.</>,
  }
  return (
    <>
      <Prueba titulo="Toca un tipo de casilla">
        <Vuelta prende={son} centro={<div class="guia-clase" role="status"><b>{cuantas}</b><h3>{CLASES.find(c => c[0] === clase)![1]}</h3></div>} />
        <Elegir nombre="Tipo de casilla" de={CLASES} valor={clase} alElegir={setClase} />
        <p class="guia-respuesta">{TEXTO[clase]}</p>
      </Prueba>
      <h2>Las cuatro esquinas</h2>
      <Reglas>
        <Regla si="Plaza de Armas.">Es la salida. Cobras {soles(config.vuelta)} al llegar o al pasar.</Regla>
        <Regla si="Comisaría.">Si llegas con los dados estás de visita y no pasa nada.</Regla>
        <Regla si="Mirador.">{config.pozoMirador ? 'Te llevas el pozo: todo lo que se juntó en pagos, multas y fianzas.' : 'Descansas. No pagas ni cobras.'}</Regla>
        <Regla si="Control Policial.">Vas directo a la Comisaría, sin cobrar la vuelta.</Regla>
      </Reglas>
      <h2>Las cartas</h2>
      <div class="guia-mazos"><div><DorsoMazo mazo="chasqui" /></div><div><CartaMazo id="ch07" /></div><div><DorsoMazo mazo="feria" /></div><div><CartaMazo id="fe02" /></div></div>
      <p>Pueden darte dinero, cobrarte, moverte o mandarte a la Comisaría. Las que dicen «sales libre una vez» se guardan hasta que las uses o las cambies en un trato.</p>
    </>
  )
}

// ───────────────────────────── 4. Comprar y cobrar

/** 0 terreno solo, 1 grupo completo, 2 a 5 una a cuatro casas, 6 hotel. */
const FILAS = ['Solo el terreno', 'Grupo completo', '1 casa', '2 casas', '3 casas', '4 casas', 'Hotel'] as const
export function Alquiler({ config }: Props) {
  const [g, setG] = useState<NombreGrupo>('centro')
  const [fila, setFila] = useState(0)
  const p = prediosDe(g).at(-1)!
  const monto = fila === 0 ? p.alquiler[0]! : fila === 1 ? p.alquiler[0]! * 2 : p.alquiler[fila - 1]!
  const mover = (d: number) => { sonar('moneda'); setFila(f => Math.min(6, Math.max(0, f + d))) }
  return (
    <>
      <Reglas>
        <Regla si="Compras al banco.">Solo cuando paras ahí en tu turno y nadie es dueño. El precio está en la carta.</Regla>
        <Regla si="Cobras sin pedirlo.">Quien pare en lo tuyo te paga en el momento, aunque estés en la Comisaría.</Regla>
        <Regla si="Completa el color.">Con todos los terrenos de un grupo, los que no tienen casas cobran el doble.</Regla>
      </Reglas>
      <Prueba titulo="Mira cómo sube el alquiler">
        <div class="guia-colores" role="group" aria-label="Grupo">{nombresGrupos.map(x => <button key={x} type="button" style={tono(x)} aria-pressed={x === g} aria-label={grupos[x].nombre} onClick={() => { sonar('toque'); setG(x) }}><i /></button>)}</div>
        <div class="guia-alquiler">
          <div class="guia-carta"><Titulo id={p.id} resalta={[0, 6, 1, 2, 3, 4, 5][fila]!} /></div>
          <div class="guia-cobro">
            <small>{FILAS[fila]}</small>
            <Obras nivel={Math.max(0, fila - 1)} alto={24} />
            <strong key={monto} role="status">{soles(monto)}</strong>
            <div class="guia-pasos">
              <button type="button" class="guia-redondo" aria-label="Menos" disabled={fila === 0} onClick={() => mover(-1)}><Icono nombre="menos" /></button>
              <button type="button" class="guia-redondo" aria-label="Más" disabled={fila === 6} onClick={() => mover(1)}><Icono nombre="mas" /></button>
            </div>
          </div>
        </div>
      </Prueba>
      <h2>Terminales</h2>
      <p>Cobran por cuántos tenga su dueño, no por casas.</p>
      <Cifras datos={economia.alquilerTerminal.map((v, i) => [`Con ${i + 1}`, soles(v)])} />
      <h2>Servicios</h2>
      <p>Se multiplica lo que salió en los dados. Si alguien saca 8 y tienes uno, paga {soles(8 * economia.multiplicadorServicio[0]!)}; si tienes los dos, {soles(8 * economia.multiplicadorServicio[1]!)}.</p>
      <h2>Si no quieres comprar</h2>
      <p>{config.subastas ? 'Toca «Subastar» y el terreno sale a remate para toda la mesa. Tú también puedes ofertar.' : 'El terreno queda libre para quien pare después. En esta mesa no hay subastas.'}</p>
    </>
  )
}

// ───────────────────────────── 5. La subasta

const mesaInicialSubasta = mesaSubasta()
export function Subasta({ config }: Props) {
  const [mesa, setMesa] = useState(mesaSubasta)
  const [nota, setNota] = useState('')
  const f = cima(mesa)
  const viva = f.tipo === 'subasta' ? f : null
  const minimo = viva ? minimoPuja(viva) : 0
  const p = propiedad(LOTE_SUBASTA)
  const dueno = titulo(mesa, LOTE_SUBASTA).dueno
  const hacer = (id: string, a: Accion) => {
    const r = jugarPractica(mesa, id, a)
    if (r.error) return setNota(r.error)
    sonar(r.estado.titulos[LOTE_SUBASTA]!.dueno ? 'exito' : a.tipo === 'pujar' ? 'moneda' : 'toque')
    setNota('')
    setMesa(r.estado)
  }
  // Los rivales contestan después de un respiro, como en la mesa.
  useEffect(() => {
    const r = respuestaRival(mesa)
    if (!r) return
    const t = setTimeout(() => hacer(r.id, r.accion), 850)
    return () => clearTimeout(t)
  }, [mesa])
  const pagado = dueno ? jugadorDe(mesaInicialSubasta, dueno).efectivo - jugadorDe(mesa, dueno).efectivo : 0
  return (
    <>
      {!config.subastas && <p class="guia-ojo">En esta mesa las subastas de terrenos están apagadas. Se prenden en las reglas, antes de empezar.</p>}
      <p class="guia-entrada">Cuando alguien no compra el terreno donde cayó, lo pueden pelear todos, también quien lo rechazó. Se lo lleva la oferta más alta, aunque sea menos que el precio.</p>
      <Prueba titulo="Practica con Rosa y Bruno">
        <div class="guia-lote" style={tono('norte')}><img src={fotoDe(LOTE_SUBASTA)} alt="" /><div><h3>{p.nombre}</h3><span>Su precio es {soles(p.precio)}</span></div></div>
        <ul class="guia-postores">{[YO, ROSA, BRUNO].map(id => {
          const gana = viva ? viva.lider === id : dueno === id, esta = viva ? viva.enPie.includes(id) : gana
          return <li key={id} class={gana ? 'gana' : esta ? '' : 'fuera'}><Persona id={id} /><b>{ELENCO[id]!.nombre}</b><small>{gana ? (viva ? 'Va ganando' : 'Ganó') : esta ? 'Sigue' : 'Se retiró'}</small></li>
        })}</ul>
        <p class="guia-puja" role="status">{viva ? <>Oferta más alta<strong key={viva.puja}>{viva.lider ? soles(viva.puja) : 'Nadie aún'}</strong></> : dueno ? <>{dueno === YO ? 'Te lo llevas por' : `${ELENCO[dueno]!.nombre} se lo lleva por`}<strong>{soles(pagado)}</strong></> : <>Nadie ofertó<strong>Queda libre</strong></>}</p>
        {nota && <p class="guia-no" role="alert">{nota}</p>}
        {viva?.enPie.includes(YO)
          ? <div class="guia-par"><button type="button" class="boton contorno" disabled={viva.lider === YO} onClick={() => hacer(YO, { tipo: 'retirarse' })}>Me retiro</button>
              <button type="button" class="boton dinero" disabled={viva.lider === YO} onClick={() => hacer(YO, { tipo: 'pujar', monto: viva.lider ? minimo + 5 : minimo })}>{viva.lider === YO ? 'Esperando respuesta' : <>Ofrecer <em>{soles(viva.lider ? minimo + 5 : minimo)}</em></>}</button></div>
          : <button type="button" class="boton" disabled={!!viva} onClick={() => { setNota(''); setMesa(mesaSubasta()) }}><Icono nombre="girar" />Otra subasta</button>}
      </Prueba>
      <Reglas>
        <Regla si={`Se empieza en ${soles(economia.subastaMinima)}.`}>Cada oferta sube al menos {soles(economia.subastaIncremento)}.</Regla>
        <Regla si="Quien va ganando no se retira.">Si te retiras, ya no vuelves a esa subasta.</Regla>
        {config.segundosSubasta !== null
          ? <Regla si={`Hay ${config.segundosSubasta} segundos.`}>Cada oferta nueva deja al menos 10 para contestar. Al acabarse, gana quien va adelante.</Regla>
          : <Regla si="No hay reloj.">En esta mesa la subasta dura hasta que quede una sola persona.</Regla>}
        <Regla si="Puedes juntar dinero mientras se subasta un terreno.">Vende casas o hipoteca para subir tu oferta. Solo vale el dinero que tienes en la mano.</Regla>
        <Regla si="Si nadie ofrece,">el terreno sigue libre.</Regla>
      </Reglas>
    </>
  )
}

// ───────────────────────────── 6. Casas y hotel

export function Construir(_: Props) {
  const [g, setG] = useState<NombreGrupo>('centro')
  const [mesa, setMesa] = useState(() => mesaObra('centro'))
  const [nota, setNota] = useState<string | null>(null)
  const [quitar, setQuitar] = useState(false)
  const lotes = prediosDe(g), casa = grupos[g].casa
  const niveles = lotes.map(p => titulo(mesa, p.id).nivel)
  const hoteles = niveles.filter(n => n === 5).length
  const empezar = (x: NombreGrupo) => { setG(x); setMesa(mesaObra(x)); setNota(null); setQuitar(false) }
  const tocar = (casilla: number) => {
    const r = jugarPractica(mesa, YO, { tipo: quitar ? 'venderConstruccion' : 'construir', casilla })
    setNota(r.error)
    if (r.error) { sonar('alerta'); vibrar(30); return }
    sonar(r.estado.titulos[casilla]!.nivel === 5 ? 'exito' : 'moneda')
    vibrar(12)
    setMesa(r.estado)
  }
  const guia = nota ?? (hoteles === lotes.length ? '¡Grupo lleno de hoteles! Más no se puede construir.'
    : hoteles ? 'Ya tienes hotel. Las cuatro casas volvieron al banco.'
    : Math.min(...niveles) === 4 ? 'Todos tienen cuatro casas: el siguiente toque es un hotel.'
    : niveles.every(n => n === 0) ? 'Toca un terreno para poner la primera casa.' : 'Sigue parejo hasta que todos tengan cuatro.')
  return (
    <>
      <ol class="guia-escalera">
        <li><span class="guia-tacos" style={tono('centro')}><i /><i /><i /></span><b>Completa un color</b><span>Compra, gana en subasta o negocia los que te falten.</span></li>
        <li><Obras nivel={1} alto={34} /><b>Construye parejo</b><span>Una casa en cada terreno antes de poner la segunda en alguno.</span></li>
        <li><Obras nivel={4} alto={22} /><b>Llega a cuatro casas</b><span>En todos los terrenos del grupo.</span></li>
        <li><Obras nivel={5} alto={34} /><b>Pon el hotel</b><span>Pagas una casa más, devuelves las cuatro y queda el hotel.</span></li>
      </ol>
      <Prueba titulo="Construye hasta el hotel">
        <div class="guia-colores" role="group" aria-label="Grupo">{nombresGrupos.map(x => <button key={x} type="button" style={tono(x)} aria-pressed={x === g} aria-label={grupos[x].nombre} onClick={() => { sonar('toque'); empezar(x) }}><i /></button>)}</div>
        <ul class="guia-lotes" style={tono(g)}>{lotes.map((p, i) => (
          <li key={p.id}><button type="button" onClick={() => tocar(p.id)}>
            <img src={fotoDe(p.id, true)} alt="" /><span class="guia-lote-obra" key={niveles[i]}><Obras nivel={niveles[i]!} alto={18} /></span>
            <b>{p.nombre}</b><small>Cobra {soles(alquiler(mesa, p.id, 0))}</small>
          </button></li>
        ))}</ul>
        <p class={nota ? 'guia-no' : 'guia-respuesta'} role="status">{guia}</p>
        <Cifras datos={[['Te queda', soles(jugadorDe(mesa, YO).efectivo)], [quitar ? 'Te dan por cada una' : 'Cada casa cuesta', soles(quitar ? precioVenta(g) : casa)]]} />
        <div class="guia-par ancha">
          <Elegir nombre="Qué hacer" de={[['si', 'Construir'], ['no', 'Vender']]} valor={quitar ? 'no' : 'si'} alElegir={v => { setQuitar(v === 'no'); setNota(null) }} />
          <button type="button" class="boton" onClick={() => empezar(g)}><Icono nombre="girar" />De nuevo</button>
        </div>
      </Prueba>
      <h2>Cuánto cuesta y cuánto rinde</h2>
      <table class="guia-tabla">
        <thead><tr><th scope="col">Grupo</th><th scope="col">Una casa</th><th scope="col">Hasta el primer hotel</th><th scope="col">Alquiler con hotel</th></tr></thead>
        <tbody>{nombresGrupos.map(x => <tr key={x} style={tono(x)}><th scope="row">{grupos[x].nombre}</th><td>{soles(grupos[x].casa)}</td><td>{soles(hastaHotel(x, grupos[x].casa))}</td><td><b>{soles(prediosDe(x).at(-1)!.alquiler[5]!)}</b></td></tr>)}</tbody>
      </table>
      <p class="guia-chica">«Hasta el primer hotel» cuenta las casas de todo el grupo más el hotel, sin el precio de los terrenos. El alquiler es el del terreno más caro del grupo.</p>
      <Reglas>
        <Regla si="Se construye en tu turno,">antes de lanzar o antes de terminar. No hace falta estar parado ahí.</Regla>
        <Regla si="Sin hipotecas.">Si un terreno del grupo está hipotecado, no se construye en ninguno.</Regla>
        <Regla si={`El banco tiene ${economia.casasBanco} casas y ${economia.hotelesBanco} hoteles.`}>Si se acaban, hay que esperar a que alguien venda. Si dos quieren la última, sale a subasta.</Regla>
        <Regla si="Vender devuelve la mitad.">También se vende parejo, y al bajar un hotel vuelven cuatro casas.</Regla>
        <Regla si="Terminales y servicios">no llevan casas.</Regla>
      </Reglas>
    </>
  )
}

// ───────────────────────────── 7. Los tratos

export function Trato({ config }: Props) {
  const [hecho, setHecho] = useState(false)
  const doy = propiedad(5), recibo = propiedad(8)
  return (
    <>
      <p class="guia-entrada">Casi nadie completa un color solo con los dados. Se consigue negociando.</p>
      <Prueba titulo="Un trato que conviene a los dos">
        <div class={`guia-trato${hecho ? ' hecho' : ''}`}>
          <div class="guia-lado"><Persona id={YO} /><b>Tú</b></div><div class="guia-lado"><Persona id={ROSA} /><b>Rosa</b></div>
          <div class="guia-pasa mio"><Titulo id={doy.id} /></div><div class="guia-pasa suyo"><Titulo id={recibo.id} /></div>
          <span class="guia-pasa mio billete-pasa"><Billete valor={50} chico /></span>
        </div>
        <p class="guia-respuesta" role="status">{hecho
          ? <>Ya tenías Máncora: con {recibo.nombre} completas el grupo Norte y puedes construir. Rosa se queda con {doy.nombre} y {soles(50)}.</>
          : <>Tienes Máncora y te falta {recibo.nombre}. Ofreces {doy.nombre} y {soles(50)}.</>}</p>
        <button type="button" class={`boton ${hecho ? '' : 'dinero'}`} onClick={() => { sonar(hecho ? 'toque' : 'exito'); setHecho(!hecho) }}><Icono nombre={hecho ? 'girar' : 'tratos'} />{hecho ? 'Ver otra vez' : 'Rosa acepta'}</button>
      </Prueba>
      <Reglas>
        <Regla si="Entra a «Cambiar»">y elige con quién. Marca lo que das y lo que pides.</Regla>
        <Regla si="Se puede cambiar">terrenos, terminales, servicios, cartas de salir libre y dinero. El dinero lo pone uno solo de los dos.</Regla>
        <Regla si="Los dos dan algo.">No se regala ni se presta.</Regla>
        <Regla si="Responde la otra persona.">Puede aceptar, rechazar o proponer otra cosa. Mientras tanto puedes retirar tu oferta.</Regla>
        <Regla si={config.tratosEnTurnoAjeno === false ? 'Propones en tu turno,' : 'En esta mesa puedes proponer en cualquier turno,'}>si no hay otra decisión pendiente. Son hasta {MAX_TRATOS_POR_TURNO} propuestas por persona en cada turno.{config.tratosEnTurnoAjeno === false && ' Quien tiene el turno puede tocar «Permitir intercambios», al lado de «Terminar mi turno», y todos negocian hasta que termine. Para que siempre se pueda, actívenlo en «Reglas» antes de empezar.'}</Regla>
        <Regla si="Puede haber varios tratos a la vez:">cada quien propone uno y espera la respuesta, o lo retira. Si se abre una subasta o alguien debe dinero, los tratos esperan y vuelven solos.</Regla>
        <Regla si="Un trato no frena los dados:">quien tiene el turno lanza y compra primero, aunque el trato sea suyo.{config.tratosEnTurnoAjeno !== false && ' Si otros dos cierran uno mientras tanto, al terminar el turno la pantalla grande dice «¡Alto!», lo cuenta y recién empieza el siguiente.'}</Regla>
        <Regla si="Un trato se anula solo">si nadie responde en un minuto y medio, si empieza una subasta o una deuda, o si a uno ya no le alcanza para cumplirlo.</Regla>
        <Regla si="Con casas no se cambia.">Si el grupo tiene casas u hotel, primero hay que venderlos.</Regla>
        <Regla si="Si recibes algo hipotecado,">pagas al banco el {economia.interesHipoteca * 100} % en ese momento y sigue hipotecado.</Regla>
      </Reglas>
    </>
  )
}

// ───────────────────────────── 8. Hipotecar

export function Hipoteca(_: Props) {
  const p = propiedad(17)
  const [si, setSi] = useState(false)
  return (
    <>
      <p class="guia-entrada">El banco te presta dinero por un terreno. Sigue siendo tuyo, pero no cobra alquiler hasta que lo levantes.</p>
      <Prueba titulo="Voltea la carta">
        <div class="guia-alquiler">
          <div class="guia-carta"><span class="voltea" data-reves={si}><span><Titulo id={p.id} /><TituloReves id={p.id} /></span></span></div>
          <div class="guia-cobro">
            <small>{si ? 'Recibiste' : 'Te darían'}</small><strong>{soles(p.hipoteca)}</strong>
            <small>Levantarla cuesta</small><strong>{soles(costoLevantar(p))}</strong>
          </div>
        </div>
        <button type="button" class="boton dinero" onClick={() => { sonar('moneda'); setSi(!si) }}>{si ? 'Levantar' : 'Hipotecar'} <em>{si ? '−' : '+'} {soles(si ? costoLevantar(p) : p.hipoteca)}</em></button>
      </Prueba>
      <Reglas>
        <Regla si="Te dan la mitad del precio.">El monto está al pie de cada carta.</Regla>
        <Regla si="Primero vende las casas.">No se hipoteca nada de un grupo que tenga casas u hotel.</Regla>
        <Regla si="Para recuperarla">pagas lo que recibiste más el {economia.interesHipoteca * 100} %. En {p.nombre} son {soles(interes(p))} de más. Se levanta en tu turno.</Regla>
        <Regla si="El resto del grupo sigue cobrando">y conserva el doble por grupo completo. Lo que no se puede es construir.</Regla>
      </Reglas>
    </>
  )
}

// ───────────────────────────── 9. La Comisaría

const SALIDAS = [['dobles', 'Dobles'], ['fianza', 'Fianza'], ['carta', 'Carta']] as const
export function Comisaria({ config }: Props) {
  const [como, setComo] = useState<(typeof SALIDAS)[number][0]>('dobles')
  return (
    <>
      <h2>Cómo se entra</h2>
      <Reglas>
        <Regla si="Caes en el Control Policial.">Está en la esquina opuesta a la Comisaría.</Regla>
        <Regla si="Sacas dobles tres veces seguidas.">La tercera vez ya no avanzas.</Regla>
        <Regla si="Te sale una carta">que te manda directo.</Regla>
      </Reglas>
      <p>En los tres casos vas sin cobrar la vuelta y tu turno ya no sigue avanzando. Si solo llegas con los dados, estás de visita.</p>
      <Prueba titulo="Elige cómo salir">
        <Elegir nombre="Forma de salir" de={SALIDAS} valor={como} alElegir={setComo} />
        <div class="guia-salida" key={como}>
          {como === 'dobles' && <><div class="guia-dados"><Dado n={4} /><Dado n={4} /></div><p>Lanza en tu turno. Si salen dobles, sales y avanzas esa suma, pero no lanzas otra vez. Tienes {MAX_INTENTOS_COMISARIA} intentos, uno por turno. Si fallas el último, pagas la fianza y avanzas igual.</p></>}
          {como === 'fianza' && <><div class="guia-billete-solo"><Billete valor={economia.fianza} /></div><p>Paga {soles(economia.fianza)} antes de lanzar. Sales y juegas tu turno normal. {config.pozoMirador ? 'La fianza va al pozo del Mirador.' : 'La fianza es para el banco.'}</p></>}
          {como === 'carta' && <><div class="guia-carta-echada"><CartaMazo id="fe10" /></div><p>Usa una carta de salir libre antes de lanzar. Vuelve al mazo y juegas tu turno normal. Si no tienes, puedes conseguirla en un trato.</p></>}
        </div>
      </Prueba>
      <h2>Mientras estás dentro</h2>
      <p>Sigues cobrando alquileres, ofertas en subastas, construyes y negocias. Al inicio conviene salir rápido para comprar. Cuando el tablero está lleno de hoteles ajenos, quedarse puede salir más barato.</p>
    </>
  )
}

// ───────────────────────────── 10. Deudas y quiebra

export function Quiebra({ config }: Props) {
  const [alcanza, setAlcanza] = useState(true)
  const [mesa, setMesa] = useState(() => mesaDeuda(true))
  const [paso, setPaso] = useState<Evento[]>([])
  const f = cima(mesa)
  const debe = f.tipo === 'deuda' ? totalDeuda(f) : 0
  const yo = jugadorDe(mesa, YO)
  const junta = liquidable(mesa, YO)
  const opciones = accionesPermitidas(mesa, YO)
  const empezar = (si: boolean) => { setAlcanza(si); setMesa(mesaDeuda(si)); setPaso([]) }
  const hacer = (a: Accion) => {
    const r = jugarPractica(mesa, YO, a)
    if (r.error) return
    sonar(a.tipo === 'declararBancarrota' ? 'alerta' : a.tipo === 'pagarDeuda' ? 'exito' : 'moneda')
    setPaso(r.eventos)
    setMesa(r.estado)
  }
  const mias = propiedades.filter(p => titulo(mesa, p.id).dueno === YO)
  const quebro = !yo.activo
  const herencia = paso.flatMap(e => (e.tipo === 'dinero' && e.motivo === 'bancarrota' ? [e.monto] : []))[0] ?? 0
  const pasan = paso.filter(e => e.tipo === 'propiedad').length
  return (
    <>
      <p class="guia-entrada">Si te toca pagar y no te alcanza, el juego espera. Tienes que juntar el dinero con lo que tengas.</p>
      <Prueba titulo="Sal de esta deuda" clase="deuda">
        <Elegir nombre="Caso" de={[['si', 'Te alcanza'], ['no', 'No te alcanza']]} valor={alcanza ? 'si' : 'no'} alElegir={v => empezar(v === 'si')} />
        <div class="guia-debes"><Persona id={ROSA} /><p>Paraste en {propiedad(CAIDA).nombre}, de Rosa, {alcanza ? 'con tres casas' : 'con hotel'}.<strong class={debe || quebro ? '' : 'bien'}>{debe ? `Debes ${soles(debe)}` : quebro ? 'Quebraste' : 'Deuda pagada'}</strong></p></div>
        {!quebro && <div class="guia-barra" role="img" aria-label={`Tienes ${soles(yo.efectivo)}`} style={{ '--lleva': Math.min(1, debe ? yo.efectivo / debe : 1) }}><i /><span>En la mano<b>{soles(yo.efectivo)}</b></span></div>}
        {debe > 0 && <ul class="guia-vende">{mias.map(p => {
          const t = titulo(mesa, p.id)
          const vender = opciones.find(o => o.tipo === 'venderConstruccion' && o.casilla === p.id), hipotecar = opciones.find(o => o.tipo === 'hipotecar' && o.casilla === p.id)
          return (
            <li key={p.id}><img src={fotoDe(p.id, true)} alt="" /><span><b>{p.nombre}</b>{t.nivel > 0 && <Obras nivel={t.nivel} alto={16} />}</span>
              {vender ? <button type="button" onClick={() => hacer({ tipo: 'venderConstruccion', casilla: p.id })}>Vender casa<em>+ {soles(p.tipo === 'predio' ? precioVenta(p.grupo) : 0)}</em></button>
                : hipotecar ? <button type="button" onClick={() => hacer({ tipo: 'hipotecar', casilla: p.id })}>Hipotecar<em>+ {soles(p.hipoteca)}</em></button>
                : <small>{t.hipotecada ? 'Hipotecada' : t.nivel ? 'Vende parejo' : 'Vende antes las casas'}</small>}
            </li>
          )
        })}</ul>}
        {debe > 0
          ? opciones.some(o => o.tipo === 'pagarDeuda') ? <button type="button" class="boton dinero" onClick={() => hacer({ tipo: 'pagarDeuda' })}>Pagar <em>{soles(debe)}</em></button>
            : opciones.some(o => o.tipo === 'declararBancarrota') ? <><p class="guia-no">Vendiendo e hipotecando todo juntas {soles(junta)}. No llegas a {soles(debe)}.</p><button type="button" class="boton contorno" onClick={() => hacer({ tipo: 'declararBancarrota' })}>Declararme en quiebra</button></>
            : <p class="guia-respuesta">Te faltan {soles(debe - yo.efectivo)}. Vendiendo e hipotecando todo juntarías {soles(junta)}.</p>
          : <><p class="guia-respuesta" role="status">{quebro
              ? <>Tus casas se vendieron al banco a mitad de precio. Rosa se queda con {soles(herencia)} y tus {pasan} propiedades. Tú sales de la partida.</>
              : <>Pagaste y sigues en juego con {soles(yo.efectivo)}. Cuando te recuperes, levanta las hipotecas.</>}</p>
            <button type="button" class="boton" onClick={() => empezar(alcanza)}><Icono nombre="girar" />Otra vez</button></>}
      </Prueba>
      <h2>Para juntar dinero</h2>
      <Reglas>
        <Regla si="Vende casas u hoteles">al banco, a mitad de precio y parejo.</Regla>
        <Regla si="Hipoteca">lo que no tenga casas en su grupo.</Regla>
        <Regla si="Ofrece un trato.">Con una deuda encima no puedes ceder algo por menos de lo que te daría el banco.</Regla>
      </Reglas>
      <h2>Cuando hay quiebra</h2>
      <p>Solo puedes declararla si ni vendiendo ni hipotecando todo llegas a pagar. Primero se venden tus casas al banco. Después, todo depende de a quién le debías:</p>
      <Reglas>
        <Regla si="A una persona:">recibe tu dinero, tus propiedades y tus cartas de salir libre. Por cada propiedad hipotecada paga el {economia.interesHipoteca * 100} %.</Regla>
        <Regla si="Al banco:">tu dinero va {config.pozoMirador ? 'al pozo del Mirador si era una multa' : 'al banco'} y tus propiedades quedan sin hipoteca. {config.subastas ? 'Se subastan una por una.' : 'Quedan libres para comprar.'}</Regla>
        <Regla si="A varias personas a la vez:">se reparten tu dinero en partes iguales. {config.subastas ? 'Tus propiedades se subastan.' : 'Tus propiedades quedan libres.'}</Regla>
      </Reglas>
      <p>Quien quiebra ya no juega, pero puede seguir mirando la partida desde su celular.</p>
    </>
  )
}

// ───────────────────────────── 11. Quién gana

const ricos = mesaPatrimonio()
export function Ganar({ config }: Props) {
  const lista = [YO, ROSA, BRUNO].map(id => {
    const total = patrimonio(ricos, id), efectivo = jugador(ricos, id).efectivo
    const casas = propiedades.reduce((s, p) => s + (p.tipo === 'predio' && titulo(ricos, p.id).dueno === id ? titulo(ricos, p.id).nivel * grupos[p.grupo].casa : 0), 0)
    return { id, total, efectivo, casas, terrenos: total - efectivo - casas }
  }).sort((a, b) => b.total - a.total)
  const tope = lista[0]!.total
  return (
    <>
      <p class="guia-entrada">{config.limiteMinutos === null ? 'La partida termina cuando solo queda una persona sin quebrar. Esa persona gana.' : `Esta mesa juega ${config.limiteMinutos} minutos. Al cumplirse se termina la ronda y gana el mayor patrimonio. Si antes queda una sola persona, gana ella.`} También pueden parar cuando quieran desde el menú de la pantalla grande: gana el mayor patrimonio de ese momento.</p>
      <h2>Qué es el patrimonio</h2>
      <p>Tu dinero, más el precio de tus propiedades, más lo que costaron tus casas y hoteles. Una propiedad hipotecada vale su precio menos la hipoteca.</p>
      <figure class="guia-riqueza">
        <ul>{lista.map((x, i) => (
          <li key={x.id}><Persona id={x.id} /><div><span><b>{i + 1}.º {ELENCO[x.id]!.nombre}</b><strong>{soles(x.total)}</strong></span>
            <div class="guia-pila" role="img" aria-label={`Dinero ${soles(x.efectivo)}, propiedades ${soles(x.terrenos)}, casas ${soles(x.casas)}`} style={{ width: `${(x.total / tope) * 100}%` }}>
              <i class="d" style={{ flexGrow: x.efectivo }} /><i class="t" style={{ flexGrow: x.terrenos }} />{x.casas > 0 && <i class="c" style={{ flexGrow: x.casas }} />}
            </div></div></li>
        ))}</ul>
        <figcaption><span class="d">Dinero</span><span class="t">Propiedades</span><span class="c">Casas y hoteles</span></figcaption>
      </figure>
      <p>Tener más billetes no es ir ganando: en este ejemplo Bruno tiene más dinero que nadie y va último. Si hay empate, decide quien tenga más efectivo.</p>
      <h2>Las reglas de esta mesa</h2>
      <p>Se eligen en la pantalla grande antes de empezar.</p>
      <dl class="guia-mesa">
        {([
          ['Dinero para empezar', soles(config.inicial)], ['Paga por vuelta', soles(config.vuelta)],
          ['Duración', config.limiteMinutos === null ? 'Hasta el final' : `${config.limiteMinutos} minutos`],
          ['Tiempo para decidir', config.segundosPorDecision === null ? 'Sin apuro' : `${config.segundosPorDecision} segundos`],
          ['Cambios mientras juega otro', config.tratosEnTurnoAjeno === false ? 'No' : 'Sí'],
          ['Subastas', config.subastas ? 'Sí' : 'No'], ['Pozo del Mirador', config.pozoMirador ? 'Sí' : 'No'],
        ] as const).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
      </dl>
      <h2>Para jugar mejor</h2>
      <Reglas>
        <Regla si="Compra temprano.">Al inicio casi todo está libre, y un terreno que no cobra mucho sirve para negociar.</Regla>
        <Regla si="Tres casas es el gran salto.">En {propiedad(17).nombre} pasas de {soles(prediosDe('centro').at(-1)!.alquiler[2]!)} con dos casas a {soles(prediosDe('centro').at(-1)!.alquiler[3]!)} con tres.</Regla>
        <Regla si="El siete es lo que más sale.">Dos dados suman siete más que cualquier otro número. Fíjate quién está a siete pasos de lo tuyo.</Regla>
        <Regla si="Guarda algo de efectivo.">Si gastas todo en casas y caes en un hotel ajeno, tendrás que venderlas a mitad de precio.</Regla>
      </Reglas>
    </>
  )
}

// ───────────────────────────── 12. Dudas

export function Dudas({ config }: Props) {
  const lista: [string, string][] = [
    ['¿Tengo que reclamar el alquiler?', 'No. Se cobra solo en cuanto la ficha se detiene.'],
    ['¿Cobro el doble si completo el grupo?', 'Sí, en los terrenos del grupo que no tengan casas. Cuando pones casas, vale la fila de casas de la carta.'],
    ['¿Puedo poner el hotel de frente?', 'No. Todos los terrenos del grupo necesitan cuatro casas antes del primer hotel.'],
    ['¿Tengo que estar en mi terreno para construir?', 'No. Basta con que sea tu turno y tengas el grupo completo sin hipotecas.'],
    ['¿Puedo tener dos hoteles en un terreno?', 'No. Uno por terreno es el máximo.'],
    ['¿Cobro si caigo justo en la Plaza de Armas?', `Sí, ${soles(config.vuelta)}, lo mismo que al pasar. No se cobra doble.`],
    ['¿Cobro la vuelta si me mandan a la Comisaría?', 'No. Vas directo, sin pasar por la Plaza de Armas.'],
    ['¿Cobro alquiler desde la Comisaría?', 'Sí. También ofertas, construyes y negocias.'],
    ['¿Puedo prestarle dinero a alguien?', 'No. Pueden hacer un trato, pero los dos tienen que dar algo.'],
    ['¿Qué pasa si no quiero comprar?', config.subastas ? 'El terreno sale a subasta y tú también puedes ofertar.' : 'Queda libre para quien pare después.'],
    ['¿Y si las casas del banco se acaban?', `Hay ${economia.casasBanco}. Hasta que alguien venda o ponga un hotel, nadie más construye casas.`],
    ['¿Una propiedad hipotecada se puede cambiar?', `Sí. Quien la recibe paga el ${economia.interesHipoteca * 100} % en el momento. Si la levanta antes de terminar su turno, no lo paga otra vez.`],
    ['¿Puedo rendirme cuando quiera?', 'La quiebra solo se declara si no puedes pagar. Si alguien tiene que irse, en la pantalla grande se le puede retirar desde el menú.'],
    ['Se me apagó el celular, ¿perdí?', 'No. Vuelve a abrir el juego en ese celular y entras directo a tu lugar. Desde otro celular, usa tu código de regreso, o el QR de la pantalla grande y tu PIN.'],
    ['¿Qué pasa si alguien se desconecta?', 'La partida espera cuando le toca. En la pantalla grande pueden jugar por esa persona solo esa vez, o retirarla.'],
  ]
  return <div class="guia-dudas">{lista.map(([q, r]) => <details key={q} name="duda"><summary>{q}<Icono nombre="mas" tam={20} /></summary><p>{r}</p></details>)}</div>
}
