import { casillas, grupos, titulo, type Vista } from '@soles/motor'
import { useState } from 'preact/hooks'

/** Foto de un lugar, la misma del tablero. */
export const foto = (casilla: number): string => `/impreso/foto-${casilla}.webp`

/** Título de propiedad impreso: se toca para voltearlo y ver el otro lado. */
export function Titulo({ id, reves = false, girable = true }: { id: number; reves?: boolean; girable?: boolean }) {
  const [giro, setGiro] = useState(reves ? 1 : 0)
  const nombre = casillas[id]?.nombre ?? ''
  const cuerpo = (
    <span class="titulo-cuerpo" style={{ '--giro': `${giro * 180}deg` }}>
      <img src={`/impreso/titulo-${id}.webp`} alt={`Título de ${nombre}`} draggable={false} />
      <img class="titulo-reves" src={`/impreso/hipoteca-${id}.webp`} alt="" draggable={false} />
    </span>
  )
  return girable
    ? <button type="button" class="titulo-carta" onClick={() => setGiro(g => g + 1)} aria-label={`Título de ${nombre}. Toca para voltearlo.`}>{cuerpo}</button>
    : <span class="titulo-carta">{cuerpo}</span>
}

/** Cuatro solares con sus casitas verdes, o el hotel rojo ocupándolos todos. */
export function Obras({ nivel }: { nivel: number }) {
  return (
    <span class={`obras${nivel >= 5 ? ' con-hotel' : ''}`} role="img" aria-label={nivel >= 5 ? 'Hotel' : nivel === 0 ? 'Sin casas' : `${nivel} ${nivel === 1 ? 'casa' : 'casas'}`}>
      {nivel >= 5
        ? <svg viewBox="0 0 92 30"><path d="M22 28V10h12V4h24v6h12v18z" fill="#e02b3a" stroke="#1c1a2b" stroke-width="2.4" stroke-linejoin="round" /><path d="M28 16h5M38 16h5M49 16h5M59 16h5M28 22h5M59 22h5M41 10h10" stroke="#ffe9c9" stroke-width="3" /><path d="M42 28v-7h8v7" fill="#ffe9c9" /></svg>
        : [0, 1, 2, 3].map(i => <svg key={i} viewBox="0 0 22 22" class={i < nivel ? 'si' : ''}><path d="M2 11L11 3l9 8M5 10v9h12v-9" /></svg>)}
    </span>
  )
}

/** Avance de cada barrio: cuántos terrenos tengo y cuánto hay construido en ellos. */
export function Barrios({ vista, de }: { vista: Vista; de: string }) {
  return (
    <ul class="barrios">
      {Object.entries(grupos).map(([g, d]) => {
        const lista = casillas.filter(c => c.tipo === 'predio' && c.grupo === g)
        const mios = lista.filter(c => titulo(vista, c.id).dueno === de)
        return (
          <li key={g} class={mios.length === lista.length ? 'completo' : mios.length ? 'algo' : ''} style={{ '--g': d.color }}>
            <span>{lista.map(c => { const t = titulo(vista, c.id); return <i key={c.id} class={t.dueno === de ? 'si' : ''}>{t.dueno === de && t.nivel > 0 ? (t.nivel === 5 ? 'H' : t.nivel) : ''}</i> })}</span>
            <b>{d.nombre}</b>
          </li>
        )
      })}
    </ul>
  )
}
