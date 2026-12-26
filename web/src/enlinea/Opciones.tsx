import { useState } from 'preact/hooks'
import type { Vista } from '@soles/motor'
import { ajustes, cambiarAjustes, puedeVibrar } from '../comun/ajustes.ts'
import type { InfoSala, MesaCelular } from '../comun/contrato.ts'
import { codigoLegible } from '../comun/linea.ts'
import { BotonGuia } from '../guia/BotonGuia.tsx'
import { Interruptor } from '../jugador/Ajustes.tsx'
import { Disco, tono } from '../jugador/piezas.tsx'
import { aPantallaLlena, enPantallaLlena, puedeLlenar } from './pantalla.ts'

type Pregunta = { texto: string; boton: string; hacer: () => void }

/** Lo mío en la partida y, si soy el anfitrión, lo que decide por todos. */
export function Opciones({ mesa, info, yo, vista, alCerrar }: { mesa: MesaCelular; info: InfoSala; yo: string; vista: Vista; alCerrar: () => void }) {
  const a = ajustes.value, manda = info.anfitrion === yo, activo = vista.jugadores.find(j => j.id === yo)?.activo
  const [pregunta, setPregunta] = useState<Pregunta | null>(null)
  const otros = info.asientos.filter(x => x.id !== yo && !x.auto && vista.jugadores.some(j => j.id === x.id && j.activo))
  const anfitrion = info.asientos.find(x => x.id === info.anfitrion)
  if (pregunta) return (
    <div class="confirmar" role="alertdialog" aria-label="Confirmar"><p>{pregunta.texto}</p>
      <div class="par"><button type="button" class="boton oscuro" onClick={() => setPregunta(null)}>Volver</button><button type="button" class="boton contorno peligro" onClick={() => { pregunta.hacer(); setPregunta(null) }}>{pregunta.boton}</button></div></div>
  )
  return (
    <div class="opciones-linea">
      <p class="opciones-sala"><span>Sala <b>{codigoLegible(info.sala)}</b></span><span>Tu código para volver <b>{mesa.pin.value}</b></span></p>
      <div class="interruptores">
        <Interruptor etiqueta="Sonido" activo={a.sonido} onCambio={v => cambiarAjustes({ sonido: v })} />
        {puedeVibrar && <Interruptor etiqueta="Vibración" activo={a.vibracion} onCambio={v => cambiarAjustes({ vibracion: v })} />}
        <Interruptor etiqueta="Frases de los demás" activo={a.frases} onCambio={v => cambiarAjustes({ frases: v })} />
        <Interruptor etiqueta="Menos movimiento" activo={a.movimiento} onCambio={v => cambiarAjustes({ movimiento: v })} />
        {puedeLlenar && <Interruptor etiqueta="Pantalla completa" activo={enPantallaLlena.value} onCambio={v => void aPantallaLlena(v)} />}
      </div>
      <BotonGuia config={info.config} toca={mesa.esperando.value.includes(yo)} alJugar={alCerrar} clase="boton oscuro" />
      {manda ? <section class="de-anfitrion"><h3>Eres el anfitrión</h3>
        <button type="button" class="boton oscuro" onClick={() => { mesa.mandar({ que: 'pausar', si: true }); alCerrar() }}>Pausar la partida</button>
        {otros.map(x => <div key={x.id} class={`mando${x.conectado ? '' : ' lejos'}`} style={tono(x)}><Disco a={x} tam={38} /><b>{x.nombre}<small>{x.conectado ? 'En línea' : 'Sin conexión'}</small></b>
          {x.conectado ? <button type="button" class="boton oscuro" onClick={() => setPregunta({ texto: `${x.nombre} pasará a ser quien manda en la sala.`, boton: 'Pasarle el mando', hacer: () => mesa.mandar({ que: 'ceder', asiento: x.id }) })}>Ceder mando</button>
            : <button type="button" class="boton contorno peligro" onClick={() => setPregunta({ texto: `${x.nombre} sale de la partida y pierde su dinero y sus cartas. No se puede deshacer.`, boton: 'Retirar', hacer: () => mesa.mandar({ que: 'retirar', asiento: x.id }) })}>Retirar</button>}</div>)}
        <button type="button" class="boton contorno" onClick={() => setPregunta({ texto: 'La partida termina ahora y gana quien tenga el mayor patrimonio.', boton: 'Terminar y contar', hacer: () => { mesa.mandar({ que: 'acabar' }); alCerrar() } })}>Terminar la partida</button>
      </section> : <p class="nota">Manda en la sala {anfitrion?.nombre ?? 'nadie por ahora'}. Si se va, el mando pasa solo a otra persona.</p>}
      <div class="par">
        <button type="button" class="boton contorno" onClick={() => setPregunta({ texto: 'Tu lugar queda guardado: puedes volver con el mismo enlace. Si te toca y no estás, el juego decide por ti con prudencia.', boton: 'Salir un rato', hacer: () => mesa.salir() })}>Salir un rato</button>
        {activo && <button type="button" class="boton contorno peligro" onClick={() => setPregunta({ texto: 'Dejas la partida: pierdes tu dinero y tus cartas, y ya no puedes volver a esta partida.', boton: 'Abandonar', hacer: () => mesa.mandar({ que: 'abandonar' }) })}>Abandonar</button>}
      </div>
    </div>
  )
}
