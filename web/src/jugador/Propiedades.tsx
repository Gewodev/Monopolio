import { createPortal } from 'preact/compat'
import { useState } from 'preact/hooks'
import {
  costoLevantar, economia, grupos, nombresGrupos, precioVenta, prediosDe, propiedad, propiedades, titulo,
  type Opcion, type Vista, type Accion,
} from '@soles/motor'
import type { Asiento, MesaCelular } from '../comun/contrato.ts'
import { colorDe, soles } from '../comun/catalogo.ts'
import { Anfitrion } from '../comun/Anfitrion.tsx'
import { foto, Obras, Titulo } from './piezas.tsx'
import { opcionEn } from './util.ts'

interface Props { mesa: MesaCelular; vista: Vista; opciones: Opcion[]; yo: string; asientos: Asiento[] }

/** Mis terrenos por barrio, con sus casitas. «Todos» muestra también los libres y los de los demás. */
export function Propiedades({ mesa, vista, opciones, yo, asientos }: Props) {
  const [abierta, setAbierta] = useState<number | null>(null)
  const dueno = (id: number) => titulo(vista, id).dueno
  const mias = propiedades.filter(p => dueno(p.id) === yo)
  const [todas, setTodas] = useState(mias.length === 0)
  const obras = mias.reduce((n, p) => { const { nivel } = titulo(vista, p.id); return { casas: n.casas + (nivel < 5 ? nivel : 0), hoteles: n.hoteles + (nivel === 5 ? 1 : 0) } }, { casas: 0, hoteles: 0 })
  const ver = (id: number) => todas || dueno(id) === yo
  const barrios = nombresGrupos.map(g => ({ clave: g as string, nombre: grupos[g].nombre, color: grupos[g].color, lista: prediosDe(g).map(p => p.id), casa: grupos[g].casa as number | null }))
  barrios.push({ clave: 'terminal', nombre: 'Terminales', color: '#14213a', lista: propiedades.filter(p => p.tipo === 'terminal').map(p => p.id), casa: null })
  barrios.push({ clave: 'servicio', nombre: 'Servicios', color: '#5b6478', lista: propiedades.filter(p => p.tipo === 'servicio').map(p => p.id), casa: null })

  return (
    <div class="pestana terrenos">
      <header class="terrenos-cabeza">
        <dl><div><dt>Terrenos</dt><dd>{mias.length}</dd></div><div class="casas"><dt>Casas</dt><dd>{obras.casas}</dd></div><div class="hoteles"><dt>Hoteles</dt><dd>{obras.hoteles}</dd></div></dl>
        <div class="selector" role="group" aria-label="Qué terrenos ver">
          <button type="button" aria-pressed={!todas} onClick={() => setTodas(false)}>Míos</button>
          <button type="button" aria-pressed={todas} onClick={() => setTodas(true)}>Todos</button>
        </div>
      </header>
      {!todas && mias.length === 0 && <div class="vacio"><Anfitrion pose="senala" /><h2>Aún no tienes terrenos</h2><p>Cae en una propiedad libre y cómprala, o gánala en un remate.</p></div>}
      {barrios.filter(b => b.lista.some(ver)).map(b => {
        const n = b.lista.filter(id => dueno(id) === yo).length
        return (
          <section key={b.clave} class={`barrio${n === b.lista.length ? ' completo' : ''}`} style={{ '--g': b.color }}>
            <header><h2>{b.nombre}</h2><span>{n} de {b.lista.length}</span></header>
            <ul>{b.lista.filter(ver).map(id => <li key={id}><Terreno id={id} vista={vista} yo={yo} asientos={asientos} alTocar={() => setAbierta(id)} /></li>)}</ul>
          </section>
        )
      })}
      {abierta !== null && <Carta id={abierta} vista={vista} opciones={opciones} yo={yo} alCerrar={() => setAbierta(null)} mesa={mesa} />}
    </div>
  )
}

/** Lo que cobra hoy una propiedad, tal como está. */
function alquilerHoy(vista: Vista, id: number): string {
  const p = propiedad(id), t = titulo(vista, id)
  if (t.hipotecada) return 'No cobra'
  if (p.tipo === 'servicio') return `Dados × ${economia.multiplicadorServicio[propiedades.filter(x => x.tipo === 'servicio' && titulo(vista, x.id).dueno === t.dueno).length > 1 && t.dueno ? 1 : 0]}`
  if (p.tipo === 'terminal') return soles(economia.alquilerTerminal[Math.max(0, t.dueno ? propiedades.filter(x => x.tipo === 'terminal' && titulo(vista, x.id).dueno === t.dueno).length - 1 : 0)] ?? 0)
  const lista = prediosDe(p.grupo)
  const completo = !!t.dueno && lista.every(x => titulo(vista, x.id).dueno === t.dueno)
  return soles((p.alquiler[t.nivel] ?? 0) * (completo && t.nivel === 0 ? 2 : 1))
}

function Terreno({ id, vista, yo, asientos, alTocar }: { id: number; vista: Vista; yo: string; asientos: Asiento[]; alTocar: () => void }) {
  const p = propiedad(id), t = titulo(vista, id)
  const a = asientos.find(x => x.id === t.dueno)
  return (
    <button type="button" class={`terreno${t.dueno === yo ? ' mio' : ''}${t.hipotecada ? ' hipotecado' : ''}${t.dueno ? '' : ' libre'}`} style={a ? { '--c': colorDe(a.color).hex, '--t': colorDe(a.color).tinta } : undefined} onClick={alTocar}>
      <span class="terreno-foto"><img src={foto(id)} alt="" />{t.hipotecada && <em>Hipotecada</em>}{t.dueno !== yo && <i>{a ? a.nombre : 'Libre'}</i>}</span>
      <b>{p.nombre}</b>
      {p.tipo === 'predio' && <Obras nivel={t.nivel} />}
      <span class="terreno-pie">{t.dueno ? <>Cobra <strong>{alquilerHoy(vista, id)}</strong></> : <>Vale <strong>{soles(p.precio)}</strong></>}</span>
    </button>
  )
}

function Carta({ id, vista, opciones, yo, alCerrar, mesa }: {
  id: number; vista: Vista; opciones: Opcion[]; yo: string; alCerrar: () => void; mesa: MesaCelular
}) {
  const p = propiedad(id)
  const t = titulo(vista, id)
  const yoJ = vista.jugadores.find(j => j.id === yo)
  const efectivo = yoJ?.efectivo ?? 0
  const acciones: { clave: string; texto: string; costo: number; accion: Accion; sube: boolean }[] = []
  const construir = opcionEn(opciones, 'construir', id)
  if (construir && p.tipo === 'predio') {
    const costo = grupos[p.grupo].casa
    acciones.push({ clave: 'construir', texto: t.nivel === 4 ? 'Cambiar 4 casas por un hotel' : 'Construir una casa', costo, accion: construir, sube: false })
  }
  const vender = opcionEn(opciones, 'venderConstruccion', id)
  if (vender && p.tipo === 'predio') acciones.push({ clave: 'vender', texto: 'Vender una construcción', costo: precioVenta(p.grupo), accion: vender, sube: true })
  const hipo = opcionEn(opciones, 'hipotecar', id)
  if (hipo) acciones.push({ clave: 'hipotecar', texto: 'Hipotecar', costo: p.hipoteca, accion: hipo, sube: true })
  const levantar = opcionEn(opciones, 'levantarHipoteca', id)
  if (levantar) acciones.push({ clave: 'levantar', texto: 'Levantar hipoteca', costo: costoLevantar(p), accion: levantar, sube: false })

  const dueno = t.dueno ? (t.dueno === yo ? 'Es tuya' : `Es de ${vista.jugadores.find(j => j.id === t.dueno)?.nombre}`) : 'Está libre'
  return createPortal(
    <div class="velo-cel" onClick={e => { if (e.target === e.currentTarget) alCerrar() }}>
      <section class="hoja-cel" role="dialog" aria-modal="true" aria-label={p.nombre}>
        <Titulo key={`${id}${t.hipotecada}`} id={id} reves={t.hipotecada} />
        <p class="hoja-dueno">{dueno}{t.nivel > 0 && <Obras nivel={t.nivel} />}<span>Cobra {alquilerHoy(vista, id)}</span></p>
        {acciones.length > 0 && (
          <ul class="sugerencias">
            {acciones.map(a => (
              <li key={a.clave}>
                <button class="fila-accion" type="button" disabled={mesa.enviando.value} onClick={() => void mesa.jugar(a.accion)}>
                  <span>{a.texto}</span>
                  <span class={`monto-accion ${a.sube ? 'sube' : 'baja'}`}>{a.sube ? '+' : '−'} {soles(a.costo)}<small>te quedan {soles(a.sube ? efectivo + a.costo : efectivo - a.costo)}</small></span>
                </button>
              </li>
            ))}
          </ul>
        )}
        <button class="boton azul" type="button" onClick={alCerrar}>Listo</button>
      </section>
    </div>,
    document.body,
  )
}
