import { createPortal } from 'preact/compat'
import { useAtras } from '../comun/aplicacion.ts'
import type { MesaCelular } from '../comun/contrato.ts'
import { Icono } from './iconos.tsx'

/** Escucha el gesto o botón de volver del celular mientras está en pantalla. */
export function Atras({ hacer }: { hacer: () => void }) { useAtras(hacer); return null }

/** Volver a la portada desde una pantalla previa a la partida: como aplicación no hay barra del navegador. */
export const AlInicio = () => <a class="al-inicio" href="/" aria-label="Ir al inicio"><Icono nombre="atras" tam={24} /></a>

/** Antes de dejar la mesa se pregunta: un gesto sin querer no saca a nadie de su partida. */
export function Salir({ mesa, jugando, alQuedarse }: { mesa: MesaCelular; jugando: boolean; alQuedarse: () => void }) {
  return createPortal(
    <div class="velo-cel" onClick={e => { if (e.target === e.currentTarget) alQuedarse() }}>
      <section class="hoja-salir" role="alertdialog" aria-modal="true" aria-label="Salir de la mesa">
        <h2>{jugando ? '¿Sales de la partida?' : '¿Sales de la mesa?'}</h2>
        <p>{jugando ? <>Tu lugar, tu dinero y tus cartas quedan guardados. Vuelves desde el inicio, o desde otro celular con tu código <b>{mesa.pin.value}</b>.</> : 'La partida no ha empezado: tu asiento queda libre.'}</p>
        <button type="button" class="boton accion principal" onClick={alQuedarse}>{jugando ? 'Seguir jugando' : 'Quedarme'}</button>
        <button type="button" class="boton contorno peligro" onClick={() => { mesa.salir(); location.assign('/') }}><Icono nombre="salir" tam={22} />Salir al inicio</button>
      </section>
    </div>, document.body)
}
