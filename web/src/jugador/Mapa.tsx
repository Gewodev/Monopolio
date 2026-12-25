import { useState } from 'preact/hooks'
import { casillas, esPropiedad, titulo, type Vista } from '@soles/motor'
import type { Asiento } from '../comun/contrato.ts'
import { soles } from '../comun/catalogo.ts'
import type { Aviso } from './avisos.ts'
import { Disco, FotoLugar, Obras, tono } from './piezas.tsx'
import { cobraHoy, serieDe } from './util.ts'

const LADO = casillas.length / 4
/** Fila y columna de una casilla en la vuelta, con la salida abajo a la derecha como en el tablero. */
function sitio(id: number): { gridColumn: number; gridRow: number } {
  const n = LADO + 1, k = id % LADO, lado = Math.floor(id / LADO)
  if (lado === 0) return { gridColumn: n - k, gridRow: n }
  if (lado === 1) return { gridColumn: 1, gridRow: n - k }
  if (lado === 2) return { gridColumn: k + 1, gridRow: 1 }
  return { gridColumn: n, gridRow: k + 1 }
}

const QUE: Record<string, string> = {
  salida: 'Cobras cada vez que pasas por aquí', comisaria: 'De visita no pasa nada', descanso: 'Descansas sin pagar', control: 'Vas directo a la Comisaría',
}

/** El tablero en la mano: quién está dónde, de quién es cada lugar y la ficha del que se toca. */
export function Mapa({ vista, yo, asientos, recientes, abrir }: { vista: Vista; yo: string; asientos: Asiento[]; recientes: Aviso[]; abrir: (id: number, entre: number[]) => void }) {
  const [vista_, setVer] = useState<number | null>(null)
  const ver = vista_ ?? vista.jugadores.find(j => j.id === yo)?.casilla ?? 0
  const c = casillas[ver]!
  const t = esPropiedad(c) ? titulo(vista, c.id) : null
  const dueno = asientos.find(a => a.id === t?.dueno)
  return (
    <div class="mapa">
      <div class="mapa-vuelta" style={{ '--n': LADO + 1 }}>
        {casillas.map(x => {
          const d = esPropiedad(x) ? asientos.find(a => a.id === titulo(vista, x.id).dueno) : undefined
          const aqui = vista.jugadores.filter(j => j.activo && j.casilla === x.id)
          return (
            <button key={x.id} type="button" class={`mapa-casilla l${Math.floor(x.id / LADO)}${x.id % LADO === 0 ? ' esquina' : ''}${d ? ' con-dueno' : ''}${x.id === ver ? ' vista' : ''}`} aria-pressed={x.id === ver} aria-label={x.nombre}
              style={{ ...sitio(x.id), '--g': esPropiedad(x) ? serieDe(x.id).color : 'transparent', ...(d ? tono(d) : {}) }} onClick={() => setVer(x.id)}>
              {aqui.length > 0 && <span class={`mapa-gente n${Math.min(4, aqui.length)}`}>{aqui.map(j => <Disco key={j.id} a={asientos.find(a => a.id === j.id)} tam={aqui.length > 4 ? 12 : aqui.length > 1 ? 17 : 28} />)}</span>}
            </button>
          )
        })}
        <div class="mapa-centro" key={ver}>
          <FotoLugar id={ver} />
          <div>
            <h2>{c.nombre}</h2>
            {esPropiedad(c) && t ? <>
              <p>{dueno ? <><Disco a={dueno} tam={26} />{t.dueno === yo ? 'Es tuya' : `De ${dueno.nombre}`}</> : 'Está libre'}<Obras nivel={t.nivel} /></p>
              <p>{t.dueno ? 'Cobra' : 'Vale'} <b>{t.dueno ? cobraHoy(vista, c.id) : soles(c.precio)}</b></p>
              <button type="button" class="boton oscuro" onClick={() => abrir(c.id, serieDe(c.id).ids)}>Ver título</button>
            </> : <p>{c.tipo === 'pago' ? `Pagas ${soles(c.monto)}` : c.tipo === 'tarjeta' ? 'Sacas una carta del mazo' : c.tipo === 'salida' ? `Cobras ${soles(vista.config.vuelta)} al pasar` : c.tipo === 'descanso' && vista.config.pozoMirador ? `Te llevas el pozo: ${soles(vista.pozo)}` : QUE[c.tipo]}</p>}
          </div>
        </div>
      </div>
      {recientes.length > 0 && <section class="lo-ultimo"><h2>Lo último</h2><ul>{recientes.slice(-6).reverse().map(r => <li key={r.id} class={r.tono}>{r.texto}</li>)}</ul></section>}
      <dl class="banco"><div><dt>Ronda</dt><dd>{vista.ronda}</dd></div><div><dt>Casas en el banco</dt><dd>{vista.casasBanco}</dd></div><div><dt>Hoteles en el banco</dt><dd>{vista.hotelesBanco}</dd></div></dl>
    </div>
  )
}
