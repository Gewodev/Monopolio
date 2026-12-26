import { useState } from 'preact/hooks'
import { casillas, esPropiedad, titulo, type Vista } from '@soles/motor'
import type { Asiento } from '../comun/contrato.ts'
import { soles } from '../comun/catalogo.ts'
import type { Aviso } from './avisos.ts'
import { Icono, type NombreIcono } from './iconos.tsx'
import { Disco, FotoLugar, Obras, tono } from './piezas.tsx'
import { cobraHoy, contar, nombreDe, serieDe } from './util.ts'

const LADO = casillas.length / 4
/** Fila y columna de una casilla en la vuelta, con la salida abajo a la derecha como en el tablero. */
export function sitio(id: number): { gridColumn: number; gridRow: number } {
  const n = LADO + 1, k = id % LADO, lado = Math.floor(id / LADO)
  if (lado === 0) return { gridColumn: n - k, gridRow: n }
  if (lado === 1) return { gridColumn: 1, gridRow: n - k }
  if (lado === 2) return { gridColumn: k + 1, gridRow: 1 }
  return { gridColumn: n, gridRow: k + 1 }
}

/** Lo que no es un barrio se reconoce por su dibujo. */
const DIBUJO: Record<number, NombreIcono> = { 5: 'barco', 12: 'luz', 14: 'tren', 23: 'bus', 31: 'agua', 32: 'avion' }
const DIBUJO_DE: Record<string, NombreIcono> = { salida: 'bandera', comisaria: 'comisaria', descanso: 'camara', control: 'alerta', tarjeta: 'cartas', pago: 'monedas' }

export const QUE: Record<string, string> = {
  salida: 'Cobras cada vez que pasas por aquí', comisaria: 'De visita no pasa nada', descanso: 'Descansas sin pagar', control: 'Vas directo a la Comisaría',
}

/** El tablero en la mano: quién está dónde, de quién es cada lugar y la ficha del que se toca. */
export function Mapa({ vista, yo, asientos, recientes, abrir }: { vista: Vista; yo: string; asientos: Asiento[]; recientes: Aviso[]; abrir: (id: number, entre: number[]) => void }) {
  const [ver, setVer] = useState<number | null>(null)
  const [solo, setSolo] = useState<string | null>(null)
  const aqui = vista.jugadores.find(j => j.id === yo)?.casilla
  return (
    <div class={`mapa${recientes.length ? ' con-ultimo' : ''}`}>
      <div class={`mapa-vuelta${solo ? ' filtrada' : ''}`} style={{ '--n': LADO - 1 }}>
        {casillas.map(x => {
          const t = esPropiedad(x) ? titulo(vista, x.id) : null
          const d = asientos.find(a => a.id === t?.dueno)
          const gente = vista.jugadores.filter(j => j.activo && j.casilla === x.id)
          const dibujo = DIBUJO[x.id] ?? DIBUJO_DE[x.tipo]
          return (
            <button key={x.id} type="button" aria-pressed={x.id === ver}
              class={`mapa-casilla l${Math.floor(x.id / LADO)}${x.id % LADO === 0 ? ' esquina' : ''}${d ? ' con-dueno' : ''}${solo && t?.dueno === solo ? ' suya' : ''}${t?.hipotecada ? ' sin-cobro' : ''}${x.id === aqui ? ' aqui' : ''}${x.id === ver ? ' vista' : ''}`}
              aria-label={`${x.nombre}${d ? `, de ${nombreDe(vista, d.id, yo)}` : t ? ', libre' : ''}${x.id === aqui ? '. Estás aquí' : ''}`}
              style={{ ...sitio(x.id), ...(t ? { '--g': serieDe(x.id).color } : {}), ...(d ? tono(d) : {}) }} onClick={() => setVer(x.id === ver ? null : x.id)}>
              {x.tipo === 'predio' && <i class="mapa-franja">{t!.nivel >= 5 ? <u class="hotel" /> : Array.from({ length: t!.nivel }, (_, i) => <u key={i} />)}</i>}
              {gente.length > 0 ? <span class={`mapa-gente n${Math.min(5, gente.length)}`}>{gente.map(j => <Disco key={j.id} a={asientos.find(a => a.id === j.id)} />)}</span> : dibujo && <Icono nombre={dibujo} tam={18} />}
            </button>
          )
        })}
        {ver === null
          ? <Duenos vista={vista} yo={yo} asientos={asientos} solo={solo} setSolo={setSolo} />
          : <Lugar key={ver} id={ver} vista={vista} yo={yo} asientos={asientos} abrir={abrir} cerrar={() => setVer(null)} />}
      </div>
      {recientes.length > 0 && <section class="lo-ultimo"><h2>Lo último</h2><ul>{recientes.slice(-6).reverse().map(r => <li key={r.id} class={r.tono}>{r.texto}</li>)}</ul></section>}
    </div>
  )
}

/** Centro del tablero: el color de cada quien y cuánto tiene. Tocar a alguien ilumina solo lo suyo. */
function Duenos({ vista, yo, asientos, solo, setSolo }: { vista: Vista; yo: string; asientos: Asiento[]; solo: string | null; setSolo: (id: string | null) => void }) {
  const activos = vista.jugadores.filter(j => j.activo)
  return (
    <div class={`mapa-centro duenos${activos.length > 5 ? ' muchos' : ''}`}>
      <h2>¿De quién es?</h2>
      <ul>{activos.map(j => {
        const a = asientos.find(x => x.id === j.id), n = contar(vista, j.id).terrenos
        return (
          <li key={j.id}><button type="button" style={tono(a)} aria-pressed={solo === j.id} disabled={n === 0} onClick={() => setSolo(solo === j.id ? null : j.id)}>
            <Disco a={a} tam={30} /><b>{nombreDe(vista, j.id, yo)}</b><span>{n}</span>
          </button></li>
        )
      })}</ul>
      <p>Ronda {vista.ronda}. El banco tiene {vista.casasBanco} casas y {vista.hotelesBanco} hoteles.</p>
    </div>
  )
}

function Lugar({ id, vista, yo, asientos, abrir, cerrar }: { id: number; vista: Vista; yo: string; asientos: Asiento[]; abrir: (id: number, entre: number[]) => void; cerrar: () => void }) {
  const c = casillas[id]!
  const t = esPropiedad(c) ? titulo(vista, c.id) : null
  const dueno = asientos.find(a => a.id === t?.dueno)
  return (
    <div class="mapa-centro lugar" style={dueno ? tono(dueno) : {}}>
      <FotoLugar id={id} />
      <button type="button" class="redondo" aria-label="Volver a los dueños" onClick={cerrar}><Icono nombre="cerrar" tam={20} /></button>
      <div>
        <h2>{c.nombre}</h2>
        {esPropiedad(c) && t ? <>
          <p class={dueno ? 'es-de' : ''}>{dueno ? <><Disco a={dueno} tam={28} /><b>{t.dueno === yo ? 'Es tuya' : `De ${dueno.nombre}`}</b></> : 'Está libre'}<Obras nivel={t.nivel} /></p>
          <p>{t.dueno ? 'Cobra' : 'Vale'} <b>{t.dueno ? cobraHoy(vista, c.id) : soles(c.precio)}</b></p>
          <button type="button" class="boton oscuro" onClick={() => abrir(c.id, serieDe(c.id).ids)}>Ver título</button>
        </> : <p>{c.tipo === 'pago' ? `Pagas ${soles(c.monto)}` : c.tipo === 'tarjeta' ? 'Sacas una carta del mazo' : c.tipo === 'salida' ? `Cobras ${soles(vista.config.vuelta)} al pasar` : c.tipo === 'descanso' && vista.config.pozoMirador ? `Te llevas el pozo: ${soles(vista.pozo)}` : QUE[c.tipo]}</p>}
      </div>
    </div>
  )
}
