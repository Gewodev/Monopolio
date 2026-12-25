// PROVISIONAL: el hilo de cartas entrega el de verdad.
import type { NombreMazo } from '@soles/motor'
import { casillas, grupos, propiedad } from '@soles/motor'
import { Casa, Hotel } from './Obra.tsx'
const caja = { display: 'block', width: '100%', aspectRatio: '5/8', background: '#FBF6E9', color: '#161320', borderRadius: '5%', containerType: 'inline-size', position: 'relative', fontSize: 0 } as const
export function Titulo({ id }: { id: number; resalta?: number }) {
  const p = propiedad(id)
  return <span style={caja}><span style={{ position: 'absolute', inset: '4%', display: 'grid', gridTemplateRows: '24cqw 1fr', border: '1px solid', padding: '3%' }}>
    <b style={{ background: p.tipo === 'predio' ? grupos[p.grupo].color : '#999', display: 'grid', placeItems: 'center', fontSize: '8.6cqw' }}>{casillas[id]!.nombre}</b>
    <span style={{ fontSize: '5.5cqw', display: 'grid', padding: '3% 0' }}>{(p.tipo === 'predio' ? p.alquiler : [25, 60, 120, 220]).map((n, i) => <span style={{ display: 'flex', justifyContent: 'space-between' }}>{i === 5 ? <Hotel alto={12} /> : i ? <Casa alto={12} /> : 'Alquiler'} <b>S/ {n}</b></span>)}</span></span></span>
}
export const TituloReves = ({ id }: { id: number }) => <span style={{ ...caja, background: '#EDE4CE' }}><span style={{ position: 'absolute', inset: '5%', border: '2px solid #D42B2B', display: 'grid', placeItems: 'center', fontSize: '8cqw' }}>Hipotecada<br />{casillas[id]!.nombre}</span></span>
export const CartaMazo = ({ id }: { id: string }) => <img src={`/impreso/${id}.webp`} alt="" style={{ width: '100%', aspectRatio: '8/5', objectFit: 'cover', borderRadius: 14 }} />
export const DorsoMazo = ({ mazo }: { mazo: NombreMazo }) => <img src={`/impreso/dorso-${mazo}.webp`} alt="" style={{ width: '100%', aspectRatio: '8/5', objectFit: 'cover', borderRadius: 14 }} />
export const Billete = ({ valor }: { valor: number }) => <img src={`/impreso/billete-${valor}.webp`} alt="" style={{ width: '100%', aspectRatio: '2/1', borderRadius: 4 }} />
export const Moneda = ({ valor }: { valor: number }) => <img src={`/impreso/moneda-${valor}.webp`} alt="" style={{ width: '100%' }} />
