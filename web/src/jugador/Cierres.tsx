import { useEffect } from 'preact/hooks'
import { cima, propiedad, type Evento, type Vista } from '@soles/motor'
import type { Asiento } from '../comun/contrato.ts'
import { soles } from '../comun/catalogo.ts'
import { Icono } from './iconos.tsx'
import { Disco, foto, tono } from './piezas.tsx'
import { lugar, nombreDe } from './util.ts'

/** El final de una subasta, un trato o la quiebra de alguien: un cartel breve que no tapa ni detiene nada. */
export interface Cierre { id: number; tipo: 'subasta' | 'trato' | 'quiebra'; sello: string; texto: string; monto?: number; foto?: number; quienes: string[] }

let secuencia = 0
export function cierreDe(ev: Evento, v: Vista, yo: string): Cierre | null {
  const id = ++secuencia
  const nombre = (x: string) => nombreDe(v, x, yo)
  if (ev.tipo === 'subastaCierra') {
    const { objeto: o } = ev
    const que = o.clase === 'propiedad' ? lugar(o.casilla) : o.clase === 'hotel' ? 'el último hotel' : 'la última casa'
    if (!ev.ganador) return { id, tipo: 'subasta', sello: 'Sin ofertas', texto: `Nadie se llevó ${que}`, foto: o.casilla, quienes: [] }
    return { id, tipo: 'subasta', sello: ev.ganador === yo ? '¡Es tuyo!' : '¡Vendido!', texto: ev.ganador === yo ? `Te llevas ${que}` : `${nombre(ev.ganador)} se lleva ${que}`, monto: ev.monto, foto: propiedad(o.casilla).id, quienes: [ev.ganador] }
  }
  if (ev.tipo === 'tratoCerrado') {
    const { de, para } = ev.trato
    if (ev.como === 'aceptado') return { id, tipo: 'trato', sello: '¡Trato hecho!', texto: de === yo || para === yo ? `Cambiaste con ${nombre(de === yo ? para : de)}` : `${nombre(de)} y ${nombre(para)} cambiaron`, quienes: [de, para] }
    if (ev.como === 'rechazado' && de === yo) return { id, tipo: 'trato', sello: 'No aceptó', texto: `${nombre(para)} rechazó tu oferta`, quienes: [para] }
    if (ev.como === 'retirado' && para === yo) return { id, tipo: 'trato', sello: 'Se retiró', texto: `${nombre(de)} retiró su oferta`, quienes: [de] }
    return null
  }
  if (ev.tipo === 'eliminado' && ev.jugador !== yo) {
    return { id, tipo: 'quiebra', sello: 'En quiebra', texto: `${nombre(ev.jugador)} sale. ${ev.acreedor ? (ev.acreedor === yo ? 'Recibes sus cartas' : `Sus cartas pasan a ${nombre(ev.acreedor)}`) : cima(v).tipo === 'subasta' ? 'El banco subasta sus cartas' : 'Sus cartas vuelven al banco'}`, quienes: [ev.jugador] }
  }
  return null
}

export function VerCierre({ cierre, asientos, alTerminar }: { cierre: Cierre; asientos: Asiento[]; alTerminar: () => void }) {
  useEffect(() => {
    const t = setTimeout(alTerminar, 2600)
    return () => clearTimeout(t)
  }, [])
  const suyos = cierre.quienes.map(id => asientos.find(a => a.id === id))
  return (
    <div class={`cierre de-${cierre.tipo}`} role="status" style={tono(suyos[0])}>
      {cierre.foto !== undefined && <img src={foto(cierre.foto, true)} alt="" />}
      {suyos.length > 0 && <span class="cierre-quien">{suyos.map((a, i) => <>{i > 0 && <Icono nombre="tratos" tam={20} />}<Disco a={a} tam={44} /></>)}</span>}
      <p><b>{cierre.sello}</b><span>{cierre.texto}</span></p>
      {cierre.monto !== undefined && <strong>{soles(cierre.monto)}</strong>}
    </div>
  )
}
