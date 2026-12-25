import { useMemo, useState } from 'preact/hooks'
import { casillas, mazoDe, tarjetas, type NombreMazo } from '@soles/motor'
import { cartaHtml, dorsoHtml, dorsoTituloHtml, postalHtml, reversoHtml, tituloHtml } from '../arte/cartas.ts'
import '../arte/logo.css'
import '../arte/cartas.css'

/** Foto de un lugar ya encuadrada, 5:4. `chica` es la de 400 px, para listas y miniaturas. */
export const fotoDe = (id: number, chica = false): string => `/cartas/foto-${id}${chica ? '-mini' : ''}.webp`

/** Todas ocupan el ancho de su contenedor y se escalan enteras. Un título se lee bien desde 260 px de ancho. */
const Carta = ({ clase, html, alt }: { clase: string; html: string; alt: string }) =>
  <span class={`carta ${clase}`} role="img" aria-label={alt}><span class="carta-cara" aria-hidden="true" dangerouslySetInnerHTML={{ __html: html }} /></span>

/** Título de propiedad, 50 × 80. `resalta` marca la fila que se cobra: 0 alquiler, 1 a 4 casas, 5 hotel, 6 grupo completo; en terminales y servicios, cuántos tiene el dueño. */
export function Titulo({ id, resalta }: { id: number; resalta?: number }) {
  const html = useMemo(() => tituloHtml(id, fotoDe(id), resalta), [id, resalta])
  return <Carta clase={`titulo ${casillas[id]?.tipo === 'predio' ? '' : 'con-foto'}`} html={html} alt={`Título de ${casillas[id]?.nombre}`} />
}
export function TituloReves({ id }: { id: number }) {
  const html = useMemo(() => reversoHtml(id), [id])
  return <Carta clase="reverso" html={html} alt={`${casillas[id]?.nombre}, hipotecada`} />
}
/** Título que se voltea al tocarlo. `reves` dice con qué lado empieza. */
export function TituloVolteable({ id, resalta, reves = false }: { id: number; resalta?: number; reves?: boolean }) {
  const [vuelta, setVuelta] = useState(reves)
  return (
    <button type="button" class="voltea" data-reves={vuelta} onClick={() => setVuelta(v => !v)} aria-label={`Título de ${casillas[id]?.nombre}. Toca para voltearlo.`}>
      <span><Titulo id={id} {...(resalta === undefined ? {} : { resalta })} /><TituloReves id={id} /></span>
    </button>
  )
}
/** Postal del lugar, 100 × 80: va pegada a la izquierda del título, con la misma altura. */
export const Postal = ({ id }: { id: number }) => <Carta clase="postal" html={postalHtml(id, fotoDe(id))} alt={`Foto de ${casillas[id]?.nombre}`} />
/** Carta de Chasqui o Feria por su id, 80 × 50. */
export function CartaMazo({ id }: { id: string }) {
  const html = useMemo(() => cartaHtml(id), [id])
  return <Carta clase={`mazo ${mazoDe.get(id)}`} html={html} alt={tarjetas.get(id)?.texto ?? ''} />
}
export const DorsoMazo = ({ mazo }: { mazo: NombreMazo }) => <Carta clase={`mazo dorso ${mazo}`} html={dorsoHtml(mazo)} alt={`Mazo ${mazo}`} />
export const DorsoTitulo = () => <Carta clase="dorso propio" html={dorsoTituloHtml()} alt="Dorso de un título" />

/** Billete de 100 × 50. `chico` baja la versión de 400 px, para abanicos y vuelos. */
export const Billete = ({ valor, chico = false }: { valor: number; chico?: boolean }) => <img class="billete-img" src={`/cartas/billete-${valor}${chico ? '-mini' : ''}.webp`} alt="" draggable={false} />
export const Moneda = ({ valor }: { valor: number }) => <img class="moneda-img" src={`/cartas/moneda-${valor}.webp`} alt="" draggable={false} />
