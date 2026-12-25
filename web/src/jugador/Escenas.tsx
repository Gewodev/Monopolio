import { useEffect, useState } from 'preact/hooks'
import {
  bajada, casillas, economia, faseDe, grupos, propiedad, titulo, totalDeuda,
  type Accion, type Fase, type Opcion, type Vista,
} from '@soles/motor'
import { Anfitrion } from '../comun/Anfitrion.tsx'
import type { Asiento, Gesto, MesaCelular } from '../comun/contrato.ts'
import { soles } from '../comun/catalogo.ts'
import { vibrar } from '../comun/sonido.ts'
import { diferido } from '../comun/diferido.tsx'
import { empuje } from './empuje.ts'
import { Icono } from './iconos.tsx'
import { recordarOrigen } from './Archivar.tsx'
import { MiniTablero } from './Llegada.tsx'
import { Boton, Disco, Escena, foto, FotoLugar, Obras, TituloVolteable, tono, useEchado } from './piezas.tsx'
import { cobraHoy, contar, lugar, nombreDe, opcion, opcionEn, serieDe, SERIES, unir } from './util.ts'
import { TratoLlegado } from './Cambiar.tsx'
import { Deuda } from './Deuda.tsx'
import { Subasta } from './Subasta.tsx'

/** El módulo de los dados se carga aparte para que la entrada pese poco. */
const Dados3D = diferido(() => import('./Dados3D.tsx').then(m => m.Dados3D), <div class="dados-mano" />)

export interface PropsEscena {
  mesa: MesaCelular
  vista: Vista
  opciones: Opcion[]
  yo: string
  asientos: Asiento[]
  /** `true` si el tablero la aceptó. */
  jugar: (a: Accion, gesto?: Gesto) => Promise<boolean>
  alVolver: () => void
  abrir: (id: number, entre: number[]) => void
  contraofertar: (id: number) => void
  /** Deja esta pantalla y va a elegir con quién cambiar. */
  alTratar: () => void
}

/** La pantalla que pide la situación actual. */
export function EscenaDe(p: PropsEscena) {
  const f = faseDe(p.vista, p.yo)
  switch (f.tipo) {
    case 'tirar': return <Tirada {...p} />
    case 'decidirCompra': return <Compra {...p} casilla={f.casilla} />
    case 'subasta': return <Subasta {...p} fase={f} />
    case 'deuda': return <Deuda {...p} fase={f} />
    case 'colocar': return <Colocar {...p} fase={f} />
    case 'trato': return <TratoLlegado {...p} trato={f} />
    case 'fin': return <Fin {...p} fase={f} />
    default: return null
  }
}

const miEfectivo = (v: Vista, yo: string) => v.jugadores.find(j => j.id === yo)?.efectivo ?? 0

/** Los dados en la mano. Se arrastran, chocan y salen volando hacia el tablero con la fuerza del dedo. */
function Tirada({ mesa, vista, opciones, yo, asientos, jugar, alVolver }: PropsEscena) {
  const j = vista.jugadores.find(x => x.id === yo)
  const intento = j?.comisaria ?? null
  const preso = intento !== null
  const puede = !!opcion(opciones, 'tirar')
  const salvo = opcion(opciones, 'usarSalvoconducto'), fianza = opcion(opciones, 'pagarFianza')
  const enviando = mesa.enviando.value, volaron = mesa.animando.value !== null
  const ultimos = vista.dobles > 0 ? vista.dados : null
  return (
    <Escena
      titulo={preso ? 'En la Comisaría' : ultimos ? '¡Dobles! Lanzas otra vez' : 'Tu lanzamiento'}
      clase={`tirada${preso ? ' presa' : ''}${volaron ? ' volaron' : ''}`}
      alVolver={alVolver}
      mesa={mesa}
      pie={volaron ? undefined : <>
        <button class="boton contorno" type="button" disabled={!puede || enviando} onClick={() => { if (document.querySelector('.dados-mano.lista canvas')) empuje.value++; else jugar({ tipo: 'tirar' }) }}>
          {preso ? 'Buscar dobles con un toque' : 'Lanzar con un toque'}
        </button>
        {preso && (salvo || fianza) && <div class="par">
          {salvo && <Boton clase="oscuro" icono="llave" texto="Usar tarjeta" ocupado={enviando} alTocar={() => jugar(salvo)} />}
          {fianza && <Boton clase="dinero" texto="Pagar fianza" monto={soles(economia.fianza)} ocupado={enviando} alTocar={() => jugar(fianza)} />}
        </div>}
      </>}
      alLado={preso ? <div class="celda"><Anfitrion pose="preso" quien="el" /><div>
        <p class="intentos" aria-label={`Intento ${intento + 1} de 3`}>{[0, 1, 2].map(i => <i key={i} class={i < intento ? 'fallo' : i === intento ? 'este' : ''} />)}<b>Intento {intento + 1} de 3</b></p>
        <p>Con dobles sales libre y avanzas.{intento === 2 ? ` Si fallas, pagas ${soles(economia.fianza)}.` : ''}</p>
      </div></div> : <DondeCaigo vista={vista} desde={j?.casilla ?? 0} asientos={asientos} yo={yo} />}
    >
      {vista.dobles === 2 && !preso && <p class="aviso-dobles">Un tercer doble te lleva a la Comisaría.</p>}
      <div class="bandeja-dados">
        <Dados3D activo={puede && !enviando && !volaron} alLanzar={g => jugar({ tipo: 'tirar' }, g)} />
        <p class="lanzar-guia" aria-hidden="true"><Icono nombre="arriba" tam={40} />Desliza hacia el tablero</p>
        {volaron && <div class="mira-tablero"><Anfitrion pose="senala" quien="ella" /><b>Mira el tablero</b></div>}
      </div>
    </Escena>
  )
}

/** Las sumas más probables (3 a 10, casi todas las tiradas) y la casilla a la que lleva cada una. */
function DondeCaigo({ vista, desde, asientos, yo }: { vista: Vista; desde: number; asientos: Asiento[]; yo: string }) {
  return (
    <section class="donde"><h2>¿Dónde caerás?<span>desde {lugar(desde)}</span></h2><ol>
      {[3, 4, 5, 6, 7, 8, 9, 10].map(n => {
        const c = casillas[(desde + n) % casillas.length]!
        const dueno = vista.titulos[c.id]?.dueno
        const a = dueno && dueno !== yo ? asientos.find(x => x.id === dueno) : undefined
        return <li key={n} style={a ? tono(a) : undefined} class={a ? 'ajena' : ''}><FotoLugar id={c.id} /><i>{n}</i><b>{c.nombre}</b></li>
      })}
    </ol></section>
  )
}

/** Llegué a un lugar libre: la postal, dónde queda, su título, cómo quedo si lo compro y qué gano con él. */
function Compra({ mesa, vista, opciones, yo, jugar, alVolver, abrir, casilla }: PropsEscena & { casilla: number }) {
  const c = propiedad(casilla), s = serieDe(casilla)
  const efectivo = miEfectivo(vista, yo), queda = efectivo - c.precio
  const tengo = s.ids.filter(id => titulo(vista, id).dueno === yo).length
  const comprar = opcion(opciones, 'comprar'), dejar = opcion(opciones, 'rechazarCompra')
  const enviando = mesa.enviando.value, echado = useEchado()
  // El toque responde al instante, aunque el tablero tarde en confirmar. Si no confirma, el botón vuelve.
  const [comprando, setComprando] = useState(false)
  useEffect(() => {
    if (!comprando || enviando) return
    const t = setTimeout(() => setComprando(false), 500)
    return () => clearTimeout(t)
  }, [comprando, enviando])
  // Sin efectivo suficiente todavía se puede hipotecar: primero la carta que alcanza perdiendo menos.
  const hipotecas = queda < 0 ? opciones.flatMap(o => (o.tipo === 'hipotecar' ? [propiedad(o.casilla)] : [])).sort((a, b) => a.hipoteca - b.hipoteca) : []
  const juntar = hipotecas.find(p => p.hipoteca >= -queda) ?? hipotecas.at(-1)
  const cuentas = (
    <div class="compra-cuentas">
      <dl>
        <div><dt>Precio</dt><dd>{soles(c.precio)}</dd></div>
        <div class={queda < 0 ? 'mal' : ''}><dt>{queda < 0 ? 'Te faltan' : 'Te quedan'}</dt><dd>{soles(queda)}</dd></div>
        <div class="gana"><dt>Otros te pagan</dt><dd>{cobraHoy(vista, casilla)}</dd></div>
      </dl>
      <button type="button" class="compra-grupo" aria-label={`Ver el grupo ${s.nombre}`} onClick={() => abrir(casilla, s.ids)}>
        <span class="tacos grandes"><span style={{ '--g': s.color }}>{s.ids.map((id, i) => <i key={id} class={i < tengo ? 'si' : i === tengo ? 'nuevo' : ''} />)}</span></span>
        <p>{tengo + 1 === s.ids.length ? `Completas ${s.nombre}` : `${tengo + 1} de ${s.ids.length} en ${s.nombre}`}</p>
      </button>
    </div>
  )
  return (
    <Escena titulo={c.nombre} clase={`compra${comprando ? ' comprando' : ''}`} alVolver={alVolver} mesa={mesa} saldo={soles(efectivo)} estilo={{ '--g': s.color }} alLado={echado && cuentas} pie={<>
      {dejar && <Boton clase="contorno" {...(vista.config.subastas ? { icono: 'martillo' as const } : {})} texto={vista.config.subastas ? 'Subastar' : 'No comprar'} ocupado={enviando} alTocar={() => jugar(dejar)} />}
      {!comprar && juntar ? <Boton clase="dinero" icono="banco" texto="Hipotecar" ocupado={enviando} alTocar={() => abrir(juntar.id, hipotecas.map(p => p.id))} />
      : <Boton clase="dinero" texto={comprando ? 'Comprando' : 'Comprar'} monto={queda < 0 ? `Te faltan ${soles(-queda)}` : soles(c.precio)} desactivado={!comprar} ocupado={enviando || comprando} alTocar={() => { setComprando(true); vibrar(20); recordarOrigen(document.querySelector('.compra-titulo')?.getBoundingClientRect()); jugar({ tipo: 'comprar' }) }} />}
    </>}>
      <img class="compra-foto" src={foto(casilla)} alt={`Vista de ${c.nombre}`} />
      <p class="compra-libre"><span class="sello">Está libre</span></p>
      <div class="compra-donde"><MiniTablero casilla={casilla} /></div>
      <div class="compra-dato">
        <div class="compra-titulo"><TituloVolteable id={casilla} /></div>
        {!echado && cuentas}
      </div>
    </Escena>
  )
}

/** Gané la última casa u hotel del banco: dónde va. */
function Colocar({ mesa, vista, opciones, jugar, alVolver, fase }: PropsEscena & { fase: Extract<Fase, { tipo: 'colocar' }> }) {
  const sitios = opciones.filter((o): o is Extract<Opcion, { tipo: 'colocar' }> => o.tipo === 'colocar')
  return (
    <Escena titulo={fase.clase === 'hotel' ? '¿Dónde va el hotel?' : '¿Dónde va la casa?'} clase="construir" alVolver={alVolver} mesa={mesa}
      alLado={<div class="obra-figura"><Anfitrion pose="obra" quien="pareja" /><p>Toca el terreno donde va. Se construye parejo en todo el grupo.</p></div>}>
      <ul class="sitios">{sitios.map(s => {
        const p = propiedad(s.casilla), n = titulo(vista, s.casilla).nivel
        const sube = p.tipo === 'predio' ? p.alquiler[n + 1] : undefined
        return <li key={s.casilla}><button type="button" class="sitio" style={{ '--g': serieDe(s.casilla).color }} disabled={mesa.enviando.value} onClick={() => jugar(s)}>
          <img src={foto(s.casilla)} alt="" />
          <span class="sitio-pie"><b>{lugar(s.casilla)}</b>{n > 0 && <Obras nivel={n} />}<small>Cobra {cobraHoy(vista, s.casilla)}{sube !== undefined && <> <Icono nombre="flecha" tam={14} /> <em>{soles(sube)}</em></>}</small></span>
        </button></li>
      })}</ul>
    </Escena>
  )
}

/** Obras de un grupo completo: cuatro solares por terreno, poner y quitar, y cuánto sube el alquiler. */
export function Construir({ clave, mesa, vista, opciones, yo, jugar, alVolver }: Omit<PropsEscena, 'asientos' | 'abrir' | 'contraofertar' | 'alTratar'> & { clave: string }) {
  const s = SERIES.find(x => x.clave === clave)!
  const efectivo = miEfectivo(vista, yo)
  const enviando = mesa.enviando.value
  const primero = propiedad(s.ids[0]!)
  const bajar = opciones.find(o => o.tipo === 'bajarGrupo' && o.grupo === clave)
  const costo = primero.tipo === 'predio' ? grupos[primero.grupo].casa : 0
  return (
    <Escena titulo={`Construir en ${s.nombre}`} clase="construir" alVolver={alVolver} mesa={mesa} saldo={soles(efectivo)} estilo={{ '--g': s.color, '--gt': s.tinta }}
      pie={<button class="boton accion" type="button" onClick={alVolver}>Listo</button>}>
      <dl class="banco"><div><dt>Cada casa</dt><dd>{soles(costo)}</dd></div><div><dt>Casas en el banco</dt><dd>{vista.casasBanco}</dd></div><div><dt>Hoteles en el banco</dt><dd>{vista.hotelesBanco}</dd></div></dl>
      <ul class="terrenos">{s.ids.map(id => {
        const p = propiedad(id), t = titulo(vista, id)
        const mas = opcionEn(opciones, 'construir', id), menos = opcionEn(opciones, 'venderConstruccion', id)
        const sube = p.tipo === 'predio' && t.nivel < 5 ? p.alquiler[t.nivel + 1] : undefined
        return (
          <li key={id} class="terreno">
            <img src={foto(id, true)} alt="" />
            <div class="terreno-que"><b>{p.nombre}</b><p>Cobra {cobraHoy(vista, id)}{mas && sube !== undefined && <> <Icono nombre="flecha" tam={14} /> <em>{soles(sube)}</em></>}</p></div>
            <div class="terreno-obra">
              <button type="button" class="redondo" aria-label={`Vender en ${p.nombre}`} disabled={!menos || enviando} onClick={() => menos && jugar(menos)}>−</button>
              <span class={`solares${t.nivel === 5 ? ' hotel' : ''}`} key={t.nivel}>{t.nivel === 5 ? <Obras nivel={5} /> : [0, 1, 2, 3].map(i => <i key={i}>{i < t.nivel && <Obras nivel={1} />}</i>)}</span>
              <button type="button" class="redondo mas" aria-label={t.nivel === 4 ? `Poner hotel en ${p.nombre}` : `Poner casa en ${p.nombre}`} disabled={!mas || enviando} onClick={() => mas && jugar(mas)}>+</button>
            </div>
          </li>
        )
      })}</ul>
      {bajar && primero.tipo === 'predio' && <Boton clase="oscuro" texto="Bajar los hoteles del grupo" monto={`+${soles(bajada(vista, primero.grupo)?.pago ?? 0)}`} ocupado={enviando} alTocar={() => jugar(bajar as Accion)} />}
      <p class="nota">Se construye parejo: ningún terreno puede tener dos casas más que otro. Al vender recibes la mitad.</p>
    </Escena>
  )
}

function Fin({ vista, yo, asientos, alVolver, fase }: PropsEscena & { fase: Extract<Fase, { tipo: 'fin' }> }) {
  const gane = fase.ganadores.includes(yo)
  const ganador = asientos.find(a => a.id === fase.ganadores[0])
  const { terrenos } = contar(vista, fase.ganadores[0] ?? yo)
  return (
    <Escena titulo={gane ? '¡Ganaste!' : `Ganó ${unir(fase.ganadores.map(id => nombreDe(vista, id, yo)))}`} clase="fin" pie={<button class="boton oscuro" type="button" onClick={alVolver}>Ver mis cartas</button>}
      alLado={<div class="fin-figura" style={tono(ganador)}><div class="fin-quien"><Disco a={ganador} tam={88} /><p><b>{nombreDe(vista, fase.ganadores[0] ?? yo, yo)}</b><span>{terrenos === 1 ? '1 terreno' : `${terrenos} terrenos`} y {soles(miEfectivo(vista, fase.ganadores[0] ?? yo))}</span></p></div><Anfitrion pose={gane ? 'gana' : 'saluda'} quien="pareja" /></div>}>
      <ol class="clasificacion">{fase.clasificacion.map((id, i) => (
        <li key={id} class={id === yo ? 'yo' : ''}><b>{i + 1}</b><Disco a={asientos.find(a => a.id === id)} tam={40} /><span>{nombreDe(vista, id, yo)}</span><strong>{soles(miEfectivo(vista, id))}</strong></li>
      ))}</ol>
    </Escena>
  )
}

/** Nombre corto de lo que espera una decisión, para el botón que vuelve a abrir su pantalla. */
export function textoEscena(vista: Vista, yo: string): { texto: string; icono: 'dados' | 'cartas' | 'martillo' | 'tratos' | 'banco' } | null {
  const f = faseDe(vista, yo)
  switch (f.tipo) {
    case 'tirar': return { texto: vista.jugadores.find(j => j.id === yo)?.comisaria !== null ? 'Salir de la Comisaría' : 'Lanzar los dados', icono: 'dados' }
    case 'decidirCompra': return { texto: `Decidir sobre ${casillas[f.casilla]?.nombre}`, icono: 'cartas' }
    case 'subasta': return { texto: 'Volver a la subasta', icono: 'martillo' }
    case 'deuda': return { texto: `Pagar ${soles(totalDeuda(f))}`, icono: 'banco' }
    case 'colocar': return { texto: 'Elegir dónde construir', icono: 'martillo' }
    case 'trato': return { texto: 'Ver el trato', icono: 'tratos' }
    case 'fin': return { texto: 'Ver el resultado', icono: 'cartas' }
    default: return null
  }
}
