import { useState } from 'preact/hooks'
import type { MesaTablero } from '../comun/contrato.ts'
import { Qr } from '../sala/Qr.tsx'

/**
 * Cómo volver a la mesa, siempre a la vista en una esquina. Lleva solo la dirección de la sala: el celular de cada quien
 * recuerda su asiento, y quien cambia de celular necesita su propio código. Aquí nunca van claves ni PIN.
 */
export function Entrada({ mesa }: { mesa: MesaTablero }) {
  const [grande, setGrande] = useState(false)
  const { sala, asientos } = mesa.info.value
  const enlace = mesa.enlaces.value[0]
  if (!sala || !enlace) return null
  const jugando = mesa.estado.value?.jugadores.filter(j => j.activo).map(j => j.id) ?? []
  const lejos = asientos.filter(a => !a.conectado && jugando.includes(a.id))
  const aviso = lejos.length === 0 ? 'Volver a entrar' : lejos.length === 1 ? `${lejos[0]!.nombre}, escanea` : `Faltan ${lejos.length}: escaneen`
  return (
    <>
      <button class={`entrada${lejos.length ? ' falta' : ''}`} onClick={() => setGrande(true)} aria-label={`${aviso}. Código ${sala}. Agrandar`}>
        <Qr texto={enlace} titulo={`Código QR de la mesa ${sala}`} sencillo />
        <span><small>{aviso}</small><b>{sala}</b></span>
      </button>
      {grande && (
        <div class="velo" onClick={() => setGrande(false)}>
          <section class="papel volver" role="dialog" aria-modal="true" aria-label="Volver a entrar a la mesa">
            <h2>Volver a entrar</h2>
            <Qr texto={enlace} titulo={`Código QR de la mesa ${sala}`} />
            <b>{sala}</b>
            <p>Escanea con tu celular y sigues en tu mismo asiento.</p>
            <button class="boton sol grande" onClick={() => setGrande(false)}>Cerrar</button>
          </section>
        </div>
      )}
    </>
  )
}
