import { casillas, esPropiedad, titulo, type Opcion, type Vista } from '@soles/motor'
import type { Asiento } from '../comun/contrato.ts'
import { soles } from '../comun/catalogo.ts'
import { Disco, foto, Lomo, tono } from './piezas.tsx'
import { cobraHoy, lugar, misSeries, opcion, opcionEn, unir } from './util.ts'

interface Props {
  vista: Vista
  opciones: Opcion[]
  yo: string
  asientos: Asiento[]
  /** Cartas que acaban de llegar: caen en su sitio. */
  nuevas: number[]
  abrir: (id: number, entre: number[]) => void
  construir: (clave: string) => void
  /** Lleva al intercambio con esa persona, pidiéndole esa carta. */
  pedir: (a: string, casilla: number) => void
}

/** Mis cartas archivadas por color: primero lo completo, luego lo que está por completarse. */
export function Archivador({ vista, opciones, yo, asientos, nuevas, abrir, construir, pedir }: Props) {
  const series = misSeries(vista, yo)
  const todas = series.flatMap(s => s.mias)
  const destinos = opcion(opciones, 'proponerTrato')?.con ?? []
  return (
    <div class="archivador">
      {series.map(s => {
        const faltan = s.ids.filter(id => !s.mias.includes(id))
        const completa = faltan.length === 0
        const obra = s.ids.some(id => opcionEn(opciones, 'construir', id) || opcionEn(opciones, 'venderConstruccion', id)) || opciones.some(o => o.tipo === 'bajarGrupo' && o.grupo === s.clave)
        const deOtro = faltan.find(id => { const d = titulo(vista, id).dueno; return d && destinos.includes(d) })
        const dueno = deOtro === undefined ? null : titulo(vista, deOtro).dueno
        const libres = faltan.filter(id => !titulo(vista, id).dueno)
        return (
          <section key={s.clave} class={`serie${completa ? ' completa' : ''}${completa && s.mias.some(id => nuevas.includes(id)) ? ' recien' : ''}`} style={{ '--g': s.color }}>
            <header>
              <h2>{s.nombre}<span>{completa ? 'grupo completo' : `${s.mias.length} de ${s.ids.length}`}</span></h2>
              {obra ? <button type="button" onClick={() => construir(s.clave)}>Construir</button>
                : dueno ? <button type="button" onClick={() => pedir(dueno, deOtro!)}>Buscar {lugar(deOtro!)}</button>
                : libres.length > 0 && libres.length < 3 ? <small>{libres.length === 1 ? 'Falta' : 'Faltan'} {unir(libres.map(lugar))}</small> : null}
            </header>
            <div class="lomos">
              {s.mias.map(id => <Lomo key={id} id={id} vista={vista} clase={nuevas.includes(id) ? 'llega' : ''} alTocar={() => abrir(id, todas)} />)}
            </div>
          </section>
        )
      })}
      <LoQueViene vista={vista} yo={yo} asientos={asientos} abrir={abrir} />
    </div>
  )
}

/** Los siguientes casilleros desde donde estoy, con lo que valen o lo que cuestan. */
function LoQueViene({ vista, yo, asientos, abrir }: Pick<Props, 'vista' | 'yo' | 'asientos' | 'abrir'>) {
  const estoy = vista.jugadores.find(j => j.id === yo)?.casilla ?? 0
  const lista = Array.from({ length: 12 }, (_, i) => casillas[(estoy + i + 1) % casillas.length]!)
  const compra = lista.filter(esPropiedad)
  return (
    <section class="viene">
      <header><h2>¿Dónde caerás?<span>desde {lugar(estoy)}</span></h2></header>
      <ul>
        {compra.slice(0, 6).map(p => {
          const t = titulo(vista, p.id)
          const pasos = (p.id - estoy + casillas.length) % casillas.length
          const a = asientos.find(x => x.id === t.dueno)
          return (
            <li key={p.id}>
              <button type="button" onClick={() => abrir(p.id, compra.map(x => x.id))}>
                <img src={foto(p.id, true)} alt="" />
                <span><b>{p.nombre}</b><small>{pasos === 1 ? 'En la siguiente' : `A ${pasos} casillas`}</small></span>
                {a ? <span class="viene-dueno" style={tono(a)}><Disco a={a} tam={30} /><span><b>{t.dueno === yo ? 'Es tuya' : `De ${a.nombre}`}</b>{t.dueno !== yo && <small>{t.hipotecada ? 'No cobra' : `Pagas ${cobraHoy(vista, p.id)}`}</small>}</span></span> : <strong>{soles(p.precio)}</strong>}
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
