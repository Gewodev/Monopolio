import type { Acabado } from './contrato.ts'

export interface Ficha { id: string; nombre: string; lema: string }
/** Los modelos están en /modelos/<id>.glb (detalle) y /modelos/<id>-mesa.glb (tablero); los retratos, en /avatares/<id>-<acabado>.webp. */
export const FICHAS: readonly Ficha[] = [
  { id: 'alpaca', nombre: 'Alpaca', lema: 'Abrigada y con paso firme' },
  { id: 'caballo', nombre: 'Caballo de paso', lema: 'Elegancia en cada vuelta' },
  { id: 'sombrero', nombre: 'Sombrero de paja', lema: 'El patrón de la chacra' },
  { id: 'torito', nombre: 'Torito de Pucará', lema: 'Protege la casa y la plata' },
  { id: 'mototaxi', nombre: 'Mototaxi', lema: 'Llega primero, siempre' },
  { id: 'totora', nombre: 'Caballito de totora', lema: 'Tres mil años corriendo olas' },
  { id: 'cajon', nombre: 'Cajón', lema: 'El que marca el ritmo' },
  { id: 'gallito', nombre: 'Gallito de las rocas', lema: 'Imposible no mirarlo' },
]
export const COLORES: readonly { id: string; nombre: string; hex: string; tinta: string }[] = [
  { id: 'carmin', nombre: 'Rojo', hex: '#e02b3a', tinta: '#ffffff' },
  { id: 'anil', nombre: 'Azul', hex: '#2b62dc', tinta: '#ffffff' },
  { id: 'maiz', nombre: 'Amarillo', hex: '#ffc42e', tinta: '#1c1a2b' },
  { id: 'hoja', nombre: 'Verde', hex: '#2fa24a', tinta: '#ffffff' },
  { id: 'cantuta', nombre: 'Rosado', hex: '#f0559b', tinta: '#1c1a2b' },
  { id: 'turquesa', nombre: 'Turquesa', hex: '#12a7a6', tinta: '#06201f' },
  { id: 'naranja', nombre: 'Naranja', hex: '#f77b22', tinta: '#1c1a2b' },
  { id: 'morado', nombre: 'Morado', hex: '#7a45d6', tinta: '#ffffff' },
]
export const ACABADOS: readonly { id: Acabado; nombre: string }[] = [
  { id: 'pintado', nombre: 'A color' },
  { id: 'oro', nombre: 'Dorado' },
  { id: 'plata', nombre: 'Plateado' },
]
export const fichaDe = (id: string): Ficha => FICHAS.find(f => f.id === id) ?? FICHAS[0]!
export const colorDe = (id: string) => COLORES.find(c => c.id === id) ?? COLORES[0]!
export const retrato = (ficha: string, acabado: Acabado): string => `/avatares/${ficha}-${acabado}.webp`
/** `S/ 1,500`, con un espacio que no se parte: el monto nunca queda en dos líneas. */
export const soles = (n: number): string => `S/\u00a0${Math.abs(n).toString().replace(/\B(?=(\d{3})+$)/g, ',')}`
