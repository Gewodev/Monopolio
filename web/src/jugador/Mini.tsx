import { casillas, grupos, titulo, type Lote, type Vista } from '@soles/motor'
import { soles } from '../comun/catalogo.ts'
import { foto, Obras } from './piezas.tsx'

/** Propiedad en miniatura. Con `alTocar` sirve para elegirla. */
export function Mini({ casilla, vista, elegida, alTocar }: { casilla: number; vista: Vista; elegida?: boolean; alTocar?: () => void }) {
  const c = casillas[casilla]
  if (!c) return null
  const t = titulo(vista, casilla)
  const cuerpo = (
    <>
      <img src={foto(casilla)} alt="" />
      <b>{c.nombre}</b>
      {t.hipotecada ? <small>Hipotecada</small> : t.nivel > 0 && <Obras nivel={t.nivel} />}
    </>
  )
  const estilo = { '--g': c.tipo === 'predio' ? grupos[c.grupo].color : '#5b6478' }
  return alTocar
    ? <button type="button" class={`mini${elegida ? ' elegida' : ''}${t.hipotecada ? ' apagada' : ''}`} style={estilo} aria-pressed={elegida} onClick={alTocar}>{cuerpo}</button>
    : <span class={`mini${t.hipotecada ? ' apagada' : ''}`} style={estilo}>{cuerpo}</span>
}

/** Contenido de un lado del trato: propiedades, dinero y salvoconductos. */
export function LoteVisto({ lote, vista }: { lote: Lote; vista: Vista }) {
  return (
    <div class="lote">
      {lote.dinero > 0 && <span class="lote-dinero">{soles(lote.dinero)}</span>}
      {lote.salvoconductos > 0 && <span class="lote-salvo">{lote.salvoconductos > 1 ? `${lote.salvoconductos} salvoconductos` : 'Salvoconducto'}</span>}
      {lote.casillas.map(c => <Mini key={c} casilla={c} vista={vista} />)}
      {!lote.dinero && !lote.salvoconductos && !lote.casillas.length && <span class="ayuda">Nada</span>}
    </div>
  )
}
