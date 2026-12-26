import { memo } from 'preact/compat'
import type { ComponentChildren } from 'preact'
import { useEffect, useRef } from 'preact/hooks'
import { casillas, esPropiedad, titulo, type Casilla, type Vista } from '@soles/motor'
import type { Asiento } from '../comun/contrato.ts'
import { colorDe } from '../comun/catalogo.ts'
import { Icono, type NombreIcono } from '../comun/Icono.tsx'
import { Retrato } from '../comun/Retrato.tsx'
import { sitio } from '../jugador/Mapa.tsx'
import { foto, Obras } from '../jugador/piezas.tsx'
import { nombreDe, serieDe } from '../jugador/util.ts'
import { ajustes } from '../comun/ajustes.ts'
import { sonar } from '../comun/sonido.ts'
import type { Vivo } from './cola.ts'
import { SALTO } from './ritmo.ts'

const LADO = casillas.length / 4
/** En una casilla chica cabe una palabra: el nombre entero está en su carta. */
const CORTO: Record<number, string> = { 4: 'Peaje', 5: 'Callao', 12: 'Luz', 14: 'Tren', 23: 'Terminal', 27: 'Control', 31: 'Agua', 34: 'Arbitrios' }
const DIBUJO: Record<string, NombreIcono> = { salida: 'bandera', comisaria: 'comisaria', control: 'alerta', tarjeta: 'cartas', pago: 'monedas', descanso: 'camara' }

export interface Talla { ancho: number; alto: number }
/** Cuánto ocupan las casillas de los costados y las de arriba y abajo, en píxeles. */
export function marco({ ancho, alto }: Talla): { lado: number; fondo: number; paso: number; piso: number; vertical: boolean } {
  const vertical = ancho < 440
  const lado = Math.round(Math.min(96, ancho * (vertical ? 0.158 : 0.142))), fondo = Math.round(Math.min(92, alto * (vertical ? 0.15 : 0.158)))
  return { lado, fondo, paso: (ancho - 2 * lado) / (LADO - 1), piso: (alto - 2 * fondo) / (LADO - 1), vertical }
}
/** El centro de una casilla. */
export function centroDe(id: number, t: Talla): { x: number; y: number } {
  const m = marco(t), { gridColumn: c, gridRow: f } = sitio(id)
  const eje = (n: number, total: number, borde: number, paso: number) => (n === 1 ? borde / 2 : n === LADO + 1 ? total - borde / 2 : borde + (n - 1.5) * paso)
  return { x: eje(c, t.ancho, m.lado, m.paso), y: eje(f, t.alto, m.fondo, m.piso) }
}

interface PropsCasilla {
  c: Casilla; talla: Talla; color: string | null; tinta: string | null; mia: boolean; nivel: number; hipotecada: boolean
  luz: boolean; aqui: boolean; dicho: string; alTocar: (id: number) => void
}
const UnaCasilla = memo(function UnaCasilla({ c, talla, color, tinta, mia, nivel, hipotecada, luz, aqui, dicho, alTocar }: PropsCasilla) {
  const m = marco(talla), lado = Math.floor(c.id / LADO), esquina = c.id % LADO === 0
  const propia = esPropiedad(c), nombre = CORTO[c.id] ?? c.nombre
  // Las de arriba y abajo son angostas: en vertical su nombre va de costado
  const costado = m.vertical && !esquina && (lado === 0 || lado === 2)
  const cabe = costado ? m.fondo - 14 : (esquina || lado % 2 ? m.lado : m.paso) - (lado % 2 && !esquina ? 13 : 3)
  const larga = Math.max(...nombre.split(' ').map(p => p.length))
  const letra = Math.max(6, Math.min(talla.alto > 560 ? 13 : 10, cabe / (larga * 0.5)))
  const conFoto = propia || c.tipo === 'descanso'
  return (
    <button type="button" class={`tc l${lado}${esquina ? ' esquina' : ''}${costado ? ' costado' : ''}${color ? ' con-dueno' : ''}${mia ? ' mia' : ''}${hipotecada ? ' hipotecada' : ''}${luz ? ' luz' : ''}${aqui ? ' aqui' : ''} es-${c.tipo}${c.tipo === 'tarjeta' ? ` mazo-${c.mazo}` : ''}`}
      style={{ ...sitio(c.id), '--letra': `${letra.toFixed(1)}px`, ...(propia ? { '--g': serieDe(c.id).color } : {}), ...(color ? { '--c': color, '--t': tinta! } : {}) }} aria-label={dicho} onClick={() => alTocar(c.id)}>
      <span class="tc-foto">{conFoto ? <img src={foto(c.id, true)} alt="" decoding="async" draggable={false} /> : <Icono nombre={DIBUJO[c.tipo]!} tam={esquina ? 30 : 20} />}</span>
      {propia && <span class="tc-banda">{nivel > 0 && <Obras nivel={nivel} />}</span>}
      <b>{nombre}</b>
    </button>
  )
})

/** Una ficha de pie sobre el tablero: salta de casilla en casilla. */
function Ficha({ a, x, y, tam, yo, turno, casilla, lejos }: { a: Asiento; x: number; y: number; tam: number; yo: boolean; turno: boolean; casilla: number; lejos: boolean }) {
  const pie = useRef<HTMLSpanElement>(null), antes = useRef(casilla)
  useEffect(() => {
    const d = Math.abs(casilla - antes.current)
    antes.current = casilla
    if (!d || ajustes.value.movimiento) return
    const largo = d > 1 && d < casillas.length - 1
    pie.current?.animate([{ transform: 'none' }, { transform: `translateY(${largo ? -150 : -42}%) scale(${largo ? 1.3 : 1.12})`, offset: 0.45 }, { transform: 'none' }], { duration: largo ? SALTO - 60 : 165, easing: 'ease-in-out' })
    sonar('toque', { volumen: 0.5, tono: 0.9 + Math.random() * 0.25 })
  }, [casilla])
  return (
    <span class={`tf${yo ? ' yo' : ''}${turno ? ' turno' : ''}${lejos ? ' lejos' : ''}`} style={{ '--f': `${tam}px`, '--c': colorDe(a.color).hex, transform: `translate(${x}px, ${y}px)`, zIndex: Math.round(y) + (yo ? 3 : 0) }} aria-hidden="true">
      <i /><span ref={pie}><Retrato ficha={a.ficha} acabado={a.acabado} color={a.color} nombre={a.nombre} /></span>
    </span>
  )
}

/** Cómo se acomodan varias fichas en la misma casilla, en partes de su ancho y alto. */
function acomodar(n: number): { sitios: [number, number][]; escala: number } {
  if (n <= 1) return { sitios: [[0, 0]], escala: 1 }
  if (n === 2) return { sitios: [[-0.22, 0], [0.22, 0]], escala: 0.84 }
  const cols = n > 4 ? 3 : 2, filas = Math.ceil(n / cols)
  return { sitios: Array.from({ length: n }, (_, i) => [((i % cols) - (cols - 1) / 2) * (cols === 3 ? 0.31 : 0.4), (Math.floor(i / cols) - (filas - 1) / 2) * 0.34]), escala: cols === 3 ? 0.58 : 0.68 }
}

/** El tablero visto desde arriba: las 36 casillas se tocan y el centro es el escenario de lo que pasa. */
export function TableroVivo({ vista, vivo, yo, asientos, talla, luz, alTocar, children }: {
  vista: Vista; vivo: Vivo; yo: string; asientos: Asiento[]; talla: Talla; /** Casilla de la que se está hablando. */ luz: number | null; alTocar: (id: number) => void; children: ComponentChildren
}) {
  const m = marco(talla), de = new Map(asientos.map(a => [a.id, a]))
  const activos = vista.jugadores.filter(j => j.activo && de.has(j.id))
  const chica = Math.min(m.paso, m.fondo, m.lado) * (m.vertical ? 1.05 : 0.98)
  return (
    <div class={`tv${m.vertical ? ' vertical' : ''}`} style={{ width: talla.ancho, height: talla.alto, gridTemplate: `${m.fondo}px repeat(${LADO - 1}, minmax(0, 1fr)) ${m.fondo}px / ${m.lado}px repeat(${LADO - 1}, minmax(0, 1fr)) ${m.lado}px` }}>
      {casillas.map(c => {
        const dueno = vivo.dueno[c.id] ?? null, a = dueno ? de.get(dueno) : undefined, tono = a ? colorDe(a.color) : null
        const hipotecada = esPropiedad(c) && titulo(vista, c.id).hipotecada
        return <UnaCasilla key={c.id} c={c} talla={talla} color={tono?.hex ?? null} tinta={tono?.tinta ?? null} mia={dueno === yo} nivel={vivo.nivel[c.id] ?? 0} hipotecada={hipotecada} luz={luz === c.id} aqui={vivo.casilla[yo] === c.id}
          dicho={`${c.nombre}${esPropiedad(c) ? (dueno ? `, de ${nombreDe(vista, dueno, yo)}` : ', libre') : ''}`} alTocar={alTocar} />
      })}
      <div class="tv-centro">{children}</div>
      {activos.map(j => {
        const casilla = vivo.casilla[j.id] ?? j.casilla, juntos = activos.filter(x => (vivo.casilla[x.id] ?? x.casilla) === casilla)
        const { sitios, escala } = acomodar(juntos.length), [dx, dy] = sitios[juntos.indexOf(j)]!, { x, y } = centroDe(casilla, talla)
        const { gridColumn: c, gridRow: f } = sitio(casilla), w = c === 1 || c === LADO + 1 ? m.lado : m.paso, h = f === 1 || f === LADO + 1 ? m.fondo : m.piso
        return <Ficha key={j.id} a={de.get(j.id)!} x={x + dx * Math.max(w, chica)} y={y + dy * Math.max(h, chica)} tam={chica * escala} yo={j.id === yo} turno={vivo.turno === j.id} casilla={casilla} lejos={!de.get(j.id)!.conectado} />
      })}
    </div>
  )
}

/** El tablero en miniatura, mientras algo más grande ocupa la pantalla: se ve quién juega y por dónde va. */
export function TableroChico({ vista, vivo, yo, asientos, texto, urge, alTocar }: { vista: Vista; vivo: Vivo; yo: string; asientos: Asiento[]; texto: string; urge: boolean; alTocar: () => void }) {
  return (
    <button type="button" class={`tchico${urge ? ' urge' : ''}`} onClick={alTocar} aria-label={`${texto}. Volver al tablero`}>
      <span class="tchico-mapa">{casillas.map(c => {
        const d = asientos.find(a => a.id === vivo.dueno[c.id]), aca = vista.jugadores.filter(j => j.activo && vivo.casilla[j.id] === c.id)
        const quien = aca.find(j => j.id === vivo.turno) ?? aca.find(j => j.id === yo) ?? aca[0], f = asientos.find(a => a.id === quien?.id)
        return <i key={c.id} style={{ ...sitio(c.id), background: d ? colorDe(d.color).hex : 'var(--papel-3)' }}>{f && <u class={f.id === vivo.turno ? 'turno' : ''} style={{ background: colorDe(f.color).hex }} />}</i>
      })}</span>
      <b role="status">{texto}</b>
    </button>
  )
}
