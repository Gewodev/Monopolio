import { createPortal } from 'preact'
import { useState } from 'preact/hooks'
import type { Config } from '@soles/motor'
import { diferido } from '../comun/diferido.tsx'
import { Icono } from '../comun/Icono.tsx'

/** La guía se baja al abrirla: quien ya sabe jugar no la paga. */
const Guia = diferido(() => import('./Guia.tsx').then(m => m.Guia), <span class="solo-lectores" role="status">Abriendo la guía</span>)

/**
 * Abre «Cómo se juega» encima de cualquier pantalla. `config` son las reglas de esta mesa, para que la guía cuente las que valen.
 * `toca` avisa dentro de la guía que la partida espera a quien lee.
 */
export function BotonGuia({ config, toca = false, alJugar, clase = 'boton oscuro', texto = 'Cómo se juega' }: { config?: Config | undefined; toca?: boolean; /** Al cerrarla cuando ya toca jugar: quita también la pantalla desde la que se abrió. */ alJugar?: () => void; clase?: string; texto?: string }) {
  const [abierta, setAbierta] = useState(false)
  return (
    <>
      <button type="button" class={clase} onClick={() => setAbierta(true)}>{clase.includes('boton') && <Icono nombre="ayuda" />}{texto}</button>
      {abierta && createPortal(<Guia config={config} toca={toca} alCerrar={() => { setAbierta(false); if (toca) alJugar?.() }} />, document.body)}
    </>
  )
}
