import { titulo, type Opcion, type Vista } from '@soles/motor'
import type { Asiento } from '../comun/contrato.ts'
import { Anfitrion } from '../comun/Anfitrion.tsx'
import { Casa } from '../comun/Obra.tsx'
import { Camino } from './Camino.tsx'
import { Lomo } from './piezas.tsx'
import { lugar, misSeries, opcion, opcionEn, unir } from './util.ts'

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
  const estoy = vista.jugadores.find(j => j.id === yo)?.casilla
  // En mi turno mandan mis cartas; mientras espero, lo que viene.
  const camino = estoy !== undefined && <Camino vista={vista} desde={estoy} asientos={asientos} yo={yo} abrir={abrir} />
  const miTurno = vista.jugadores[vista.turno]?.id === yo
  return (
    <div class="archivador">
      {!miTurno && camino}
      {todas.length === 0 && <div class="sin-cartas"><Anfitrion pose="senala" quien="ella" /><p><b>Aquí guardarás tus cartas</b>Compra el lugar libre donde caigas. Con un color completo podrás construir.</p></div>}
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
              {obra ? <button type="button" class="obrar" onClick={() => construir(s.clave)}><Casa alto={18} />Construir</button>
                : dueno ? <button type="button" onClick={() => pedir(dueno, deOtro!)}>Buscar {lugar(deOtro!)}</button>
                : libres.length > 0 && libres.length < 3 ? <small>{libres.length === 1 ? 'Falta' : 'Faltan'} {unir(libres.map(lugar))}</small> : null}
            </header>
            <div class="lomos">
              {s.mias.map(id => <Lomo key={id} id={id} vista={vista} clase={nuevas.includes(id) ? 'llega' : ''} alTocar={() => abrir(id, todas)} />)}
            </div>
          </section>
        )
      })}
      {miTurno && camino}
    </div>
  )
}
