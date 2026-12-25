import { useEffect, useState } from 'preact/hooks'
import type { MesaTablero } from '../comun/contrato.ts'
import { Qr } from '../sala/Qr.tsx'

/** Un celular que se bloquea o cambia de red vuelve solo en segundos: antes de esto no se llama a nadie. */
const PACIENCIA = 8000

/**
 * Cómo volver a la mesa. En una esquina queda solo el código, chico; el QR sale cuando alguien lleva un rato sin conexión
 * o al tocar la etiqueta. Lleva solo la dirección de la sala: el celular de cada quien
 * recuerda su asiento, y quien cambia de celular necesita su propio código. Aquí nunca van claves ni PIN.
 */
export function Entrada({ mesa }: { mesa: MesaTablero }) {
  const [grande, setGrande] = useState(false)
  const { sala, asientos } = mesa.info.value
  const enlace = mesa.enlaces.value[0]
  const jugando = mesa.estado.value?.jugadores.filter(j => j.activo).map(j => j.id) ?? []
  const lejos = asientos.filter(a => !a.conectado && jugando.includes(a.id))
  const faltan = lejos.map(a => a.id).join()
  const [llama, setLlama] = useState(false)
  useEffect(() => {
    setLlama(false)
    if (!faltan) return
    const t = setTimeout(() => setLlama(true), PACIENCIA)
    return () => clearTimeout(t)
  }, [faltan])
  if (!sala || !enlace) return null
  const falta = llama && lejos.length > 0
  const aviso = !falta ? 'Volver a entrar' : lejos.length === 1 ? `${lejos[0]!.nombre}, escanea` : `Faltan ${lejos.length}: escaneen`
  return (
    <>
      <button class={`entrada${falta ? ' falta' : ''}`} onClick={() => setGrande(true)} aria-label={`${aviso}. Código ${sala}. Agrandar`}>
        {falta && <Qr texto={enlace} titulo={`Código QR de la mesa ${sala}`} sencillo />}
        <span><small>{falta ? aviso : 'Código'}</small><b>{sala}</b></span>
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
