import { useState } from 'preact/hooks'
import type { Acabado, InfoSala, MesaCelular } from '../comun/contrato.ts'
import { ACABADOS, COLORES, FICHAS, colorDe, fichaDe } from '../comun/catalogo.ts'
import { Retrato } from './retrato.tsx'
import { diferido } from '../comun/diferido.tsx'
import { Icono } from './iconos.tsx'

const FichaVisor = diferido(() => import('./FichaVisor.tsx').then(m => m.FichaVisor), <div class="ficha-visor" />)

/** Entrada en una sola pantalla: la ficha en su nicho, la tira de fichas, acabado, color y nombre. */
export function Entrada({ mesa, info }: { mesa: MesaCelular; info: InfoSala }) {
  const [modo, setModo] = useState<'nuevo' | 'retomar'>('nuevo')
  const [nombre, setNombre] = useState('')
  const [ficha, setFicha] = useState(FICHAS[0]!.id)
  const [acabado, setAcabado] = useState<Acabado>('pintado')
  const [color, setColor] = useState(COLORES[0]!.id)
  const [error, setError] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const [asiento, setAsiento] = useState<string | null>(null)
  const [pin, setPin] = useState('')

  const dueno = (campo: 'ficha' | 'color', valor: string) => info.asientos.find(a => a[campo] === valor)
  const tomadaFicha = dueno('ficha', ficha)
  const tomadoColor = dueno('color', color)
  const listo = nombre.trim().length > 0 && !tomadaFicha && !tomadoColor && !ocupado

  async function entrar(): Promise<void> {
    setError(null)
    setOcupado(true)
    const r = await mesa.entrar({ nombre: nombre.trim(), ficha, color, acabado })
    setOcupado(false)
    if (!r.ok) setError(r.motivo)
  }

  async function retomar(): Promise<void> {
    if (!asiento) return
    setError(null)
    setOcupado(true)
    const r = await mesa.retomar(asiento, pin)
    setOcupado(false)
    if (!r.ok) setError(r.motivo)
  }

  if (modo === 'retomar') {
    return (
      <section class="pantalla entrada">
        <header class="cabezal">
          <button class="volver" type="button" onClick={() => setModo('nuevo')}>Volver</button>
          <h1>Volver a mi asiento</h1>
        </header>
        <p class="ayuda">Elige tu nombre en la mesa y escribe el PIN que ves en tus ajustes.</p>
        <ul class="lista-asientos">
          {info.asientos.map(a => (
            <li key={a.id}>
              <button type="button" class={`asiento ${asiento === a.id ? 'elegido' : ''}`} aria-pressed={asiento === a.id} onClick={() => setAsiento(a.id)}>
                <Retrato ficha={a.ficha} acabado={a.acabado} color={a.color} tam={48} />
                <span>{a.nombre}</span>
              </button>
            </li>
          ))}
        </ul>
        <label class="campo">
          <span>PIN</span>
          <input inputMode="numeric" autoComplete="one-time-code" maxLength={4} value={pin} onInput={e => setPin((e.target as HTMLInputElement).value.replace(/\D/g, ''))} />
        </label>
        {error && <p class="error" role="alert">{error}</p>}
        <button class="boton sol grande" type="button" disabled={!asiento || pin.length !== 4 || ocupado} onClick={() => void retomar()}>Volver a entrar</button>
      </section>
    )
  }

  const colorHex = colorDe(color).hex
  return (
    <section class="pantalla entrada entrada-unica">
      <header class="cabezal-entrada"><h1>Elige tu ficha</h1><span>Mesa <b>{info.sala}</b></span></header>

      <div class="nicho-ficha" style={{ '--c': colorHex }}>
        <FichaVisor ficha={ficha} color={color} acabado={acabado} />
        <p class="lema"><b>{fichaDe(ficha).nombre}</b>{fichaDe(ficha).lema}</p>
      </div>

      <div class="carrusel" role="radiogroup" aria-label="Fichas">
        {FICHAS.map(x => {
          const d = dueno('ficha', x.id)
          return (
            <button
              key={x.id}
              type="button"
              role="radio"
              aria-checked={ficha === x.id}
              aria-label={d ? `${x.nombre}, la tiene ${d.nombre}` : x.nombre}
              disabled={!!d}
              class={`ficha-opcion ${ficha === x.id ? 'elegida' : ''}`}
              onClick={() => setFicha(x.id)}
            >
              <Retrato ficha={x.id} acabado="pintado" color={color} tam={60} />
              <span class="nombre-ficha">{d ? d.nombre : x.nombre}</span>
            </button>
          )
        })}
      </div>

      <div class="fila-metal" role="radiogroup" aria-label="Acabado">
        {ACABADOS.map(a => (
          <button key={a.id} type="button" role="radio" aria-checked={acabado === a.id} class={`metal ${a.id} ${acabado === a.id ? 'elegido' : ''}`} onClick={() => setAcabado(a.id)}>
            <span class="muestra-metal" aria-hidden="true" />
            <span>{a.nombre}</span>
          </button>
        ))}
      </div>

      <div class="muestras" role="radiogroup" aria-label="Color del aro">
        {COLORES.map(c => {
          const d = dueno('color', c.id)
          return (
            <button
              key={c.id}
              type="button"
              role="radio"
              aria-checked={color === c.id}
              class={`muestra ${color === c.id ? 'elegida' : ''}`}
              style={{ '--c': c.hex }}
              aria-label={d ? `${c.nombre}, lo usa ${d.nombre}` : c.nombre}
              disabled={!!d}
              onClick={() => setColor(c.id)}
            />
          )
        })}
      </div>

      <label class="tu-nombre">
        <span>Tu nombre</span>
        <input value={nombre} maxLength={14} autoComplete="off" autoCapitalize="words" placeholder="Ej. Rosa" onInput={e => setNombre((e.target as HTMLInputElement).value)} />
      </label>

      {(tomadaFicha || tomadoColor) && (
        <p class="error" role="status">
          {tomadaFicha ? `Esa ficha la tiene ${tomadaFicha.nombre}.` : `Ese color lo usa ${tomadoColor?.nombre}.`}
        </p>
      )}
      {error && <p class="error" role="alert">{error}</p>}
      <button class="boton verde grande entrar-btn" type="button" disabled={!listo} onClick={() => void entrar()}>
        <Icono nombre="flecha" tam={26} />
        <span>Entrar a la mesa</span>
      </button>
      {info.etapa === 'jugando' && <button class="enlace" type="button" onClick={() => setModo('retomar')}>Ya tengo asiento: volver con PIN</button>}
    </section>
  )
}
