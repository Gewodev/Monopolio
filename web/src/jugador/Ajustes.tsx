import { useState } from 'preact/hooks'
import type { Acabado, Asiento, MesaCelular } from '../comun/contrato.ts'
import { ACABADOS, COLORES } from '../comun/catalogo.ts'
import { ajustes, cambiarAjustes, puedeVibrar } from '../comun/ajustes.ts'
import { BotonGuia } from '../guia/BotonGuia.tsx'
import { CodigoRegreso } from './CodigoRegreso.tsx'
import { Escena } from './piezas.tsx'

interface Props {
  mesa: MesaCelular
  asiento: Asiento | undefined
  pin: string | null
  asientos: Asiento[]
  onCerrar: () => void
}

/** Perfil y ajustes del celular. Nombre, color y acabado van al tablero; el resto se guarda aquí. */
export function Ajustes({ mesa, asiento, pin, asientos, onCerrar }: Props) {
  const [nombre, setNombre] = useState(asiento?.nombre ?? '')
  const [error, setError] = useState<string | null>(null)
  const [salir, setSalir] = useState(false)
  const a = ajustes.value

  async function guardar(cambios: { nombre?: string; color?: string; acabado?: Acabado }): Promise<void> {
    setError(null)
    const r = await mesa.perfil(cambios)
    if (!r.ok) setError(r.motivo)
  }

  return (
    <Escena titulo="Ajustes" clase="ajustes" alVolver={onCerrar}>
      <CodigoRegreso sala={mesa.info.value?.sala ?? ''} asiento={asiento?.id ?? null} pin={pin} />
      <BotonGuia config={mesa.info.value?.config} toca={!!asiento && mesa.esperando.value.includes(asiento.id)} alJugar={onCerrar} clase="boton accion" />
      <form class="campo" onSubmit={e => { e.preventDefault(); if (nombre.trim()) void guardar({ nombre: nombre.trim() }) }}>
        <label for="aj-nombre">Tu nombre</label>
        <div><input id="aj-nombre" value={nombre} maxLength={14} autoComplete="off" enterkeyhint="done" onInput={e => setNombre(e.currentTarget.value)} />
          {nombre.trim() && nombre.trim() !== asiento?.nombre && <button class="boton accion" type="submit">Guardar</button>}</div>
      </form>
      <div class="ajustes-grupo"><h2>Tu color</h2>
        <div class="muestras">{COLORES.map(c => {
          const otro = asientos.find(x => x.color === c.id && x.id !== asiento?.id)
          return <button key={c.id} type="button" class="muestra" style={{ '--c': c.hex }} aria-pressed={asiento?.color === c.id} aria-label={otro ? `${c.nombre}, lo usa ${otro.nombre}` : c.nombre} disabled={!!otro} onClick={() => void guardar({ color: c.id })}><i /></button>
        })}</div>
      </div>
      <div class="ajustes-grupo"><h2>Acabado de tu ficha</h2>
        <div class="selector tres">{ACABADOS.map(x => <button key={x.id} type="button" aria-pressed={asiento?.acabado === x.id} onClick={() => void guardar({ acabado: x.id })}>{x.nombre}</button>)}</div>
      </div>
      <div class="interruptores">
        <Interruptor etiqueta="Sonido" activo={a.sonido} onCambio={v => cambiarAjustes({ sonido: v })} />
        {puedeVibrar && <Interruptor etiqueta="Vibración" activo={a.vibracion} onCambio={v => cambiarAjustes({ vibracion: v })} />}
        <Interruptor etiqueta="Menos movimiento" activo={a.movimiento} onCambio={v => cambiarAjustes({ movimiento: v })} />
        <Interruptor etiqueta="Letra más grande" activo={a.textoGrande} onCambio={v => cambiarAjustes({ textoGrande: v })} />
      </div>
      {error && <p class="error" role="alert">{error}</p>}
      {!salir ? <button class="boton contorno peligro" type="button" onClick={() => setSalir(true)}>Salir de la partida</button> : (
        <div class="confirmar" role="alertdialog" aria-label="Confirmar salida">
          <p>Tu lugar te espera: puedes volver cuando quieras desde este celular, o desde otro con tu código <b>{pin}</b>.</p>
          <div class="par"><button class="boton oscuro" type="button" onClick={() => setSalir(false)}>Seguir jugando</button><button class="boton contorno peligro" type="button" onClick={() => mesa.salir()}>Sí, salir</button></div>
        </div>
      )}
    </Escena>
  )
}

export function Interruptor({ etiqueta, activo, onCambio }: { etiqueta: string; activo: boolean; onCambio: (v: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={activo} class={`interruptor ${activo ? 'on' : ''}`} onClick={() => onCambio(!activo)}>
      <span>{etiqueta}</span>
      <i aria-hidden="true" />
    </button>
  )
}
