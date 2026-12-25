import { useState } from 'preact/hooks'
import type { Acabado, Asiento, MesaCelular } from '../comun/contrato.ts'
import { ACABADOS, COLORES } from '../comun/catalogo.ts'
import { ajustes, cambiarAjustes, puedeVibrar } from '../comun/ajustes.ts'
import { Retrato } from './retrato.tsx'
import { Icono } from './iconos.tsx'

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
    <div class="velo-cel" onClick={e => { if (e.target === e.currentTarget) onCerrar() }}>
      <section class="hoja-ajustes" role="dialog" aria-label="Ajustes y perfil">
        <header class="hoja-cabezal">
          <h2>Ajustes</h2>
          <button class="cerrar" type="button" aria-label="Cerrar" onClick={onCerrar}><Icono nombre="cerrar" /></button>
        </header>

        <div class="perfil">
          {asiento && <Retrato ficha={asiento.ficha} acabado={asiento.acabado} color={asiento.color} tam={72} />}
          <div class="pin">
            <span>PIN para volver a entrar</span>
            <b>{pin ?? '----'}</b>
          </div>
        </div>

        <form class="bloque" onSubmit={e => { e.preventDefault(); if (nombre.trim()) void guardar({ nombre: nombre.trim() }) }}>
          <label class="campo">
            <span>Nombre</span>
            <input value={nombre} maxLength={16} autoComplete="off" onInput={e => setNombre((e.target as HTMLInputElement).value)} />
          </label>
          <button class="boton" type="submit" disabled={!nombre.trim() || nombre.trim() === asiento?.nombre}>Guardar nombre</button>
        </form>

        <fieldset class="bloque">
          <legend>Color del aro</legend>
          <div class="muestras">
            {COLORES.map(c => {
              const otro = asientos.find(x => x.color === c.id && x.id !== asiento?.id)
              return (
                <button key={c.id} type="button" class={`muestra ${asiento?.color === c.id ? 'elegida' : ''}`} style={{ '--c': c.hex }}
                  aria-pressed={asiento?.color === c.id} aria-label={otro ? `${c.nombre}, lo usa ${otro.nombre}` : c.nombre} disabled={!!otro}
                  onClick={() => void guardar({ color: c.id })} />
              )
            })}
          </div>
        </fieldset>

        <fieldset class="bloque">
          <legend>Acabado</legend>
          <div class="chips">
            {ACABADOS.map(x => (
              <button key={x.id} type="button" class={`chip ${asiento?.acabado === x.id ? 'elegido' : ''}`} aria-pressed={asiento?.acabado === x.id} onClick={() => void guardar({ acabado: x.id })}>
                {x.nombre}
              </button>
            ))}
          </div>
        </fieldset>

        <div class="bloque interruptores">
          <Interruptor etiqueta="Sonido" activo={a.sonido} onCambio={v => cambiarAjustes({ sonido: v })} />
          {puedeVibrar && <Interruptor etiqueta="Vibración" activo={a.vibracion} onCambio={v => cambiarAjustes({ vibracion: v })} />}
          <Interruptor etiqueta="Movimiento reducido" activo={a.movimiento} onCambio={v => cambiarAjustes({ movimiento: v })} />
          <Interruptor etiqueta="Texto grande" activo={a.textoGrande} onCambio={v => cambiarAjustes({ textoGrande: v })} />
        </div>

        {error && <p class="error" role="alert">{error}</p>}

        {!salir ? (
          <button class="enlace peligro" type="button" onClick={() => setSalir(true)}>Salir de la partida</button>
        ) : (
          <div class="confirmar" role="alertdialog" aria-label="Confirmar salida">
            <p>Saldrás de la mesa. Para volver necesitas tu PIN.</p>
            <div class="acciones-en-linea">
              <button class="boton" type="button" onClick={() => setSalir(false)}>Seguir jugando</button>
              <button class="boton rojo" type="button" onClick={() => mesa.salir()}>Sí, salir</button>
            </div>
          </div>
        )}
      </section>
    </div>
  )
}

function Interruptor({ etiqueta, activo, onCambio }: { etiqueta: string; activo: boolean; onCambio: (v: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={activo} class={`interruptor ${activo ? 'on' : ''}`} onClick={() => onCambio(!activo)}>
      <span>{etiqueta}</span>
      <i aria-hidden="true" />
    </button>
  )
}
