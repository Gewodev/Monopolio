import { useState } from 'preact/hooks'
import type { Config } from '@soles/motor'
import { Anfitrion } from '../comun/Anfitrion.tsx'
import { colorDe, FICHAS, fichaDe, retrato, soles } from '../comun/catalogo.ts'
import { Logo } from '../comun/Logo.tsx'
import { LEMA } from '../comun/marca.ts'
import { Retrato } from '../comun/Retrato.tsx'
import type { MesaTablero } from '../comun/contrato.ts'
import { Qr } from './Qr.tsx'
import './sala.css'

const FILA: readonly { campo: 'inicial' | 'vuelta' | 'limiteMinutos' | 'segundosPorDecision'; nombre: string; ayuda: string; valores: readonly (number | null)[]; ver: (n: number | null) => string }[] = [
  { campo: 'inicial', nombre: 'Dinero para empezar', ayuda: 'Con menos, la partida es más corta y dura.', valores: [1000, 1300, 1600, 2000, 2500], ver: n => soles(Number(n)) },
  { campo: 'vuelta', nombre: 'Al pasar por la Salida', ayuda: 'Lo que paga el banco por cada vuelta.', valores: [100, 150, 200, 300], ver: n => soles(Number(n)) },
  { campo: 'limiteMinutos', nombre: 'Duración', ayuda: 'Al cumplirse, se termina la ronda y gana el mayor patrimonio.', valores: [null, 45, 60, 90, 120], ver: n => (n ? `${n} min` : 'Hasta el final') },
  { campo: 'segundosPorDecision', nombre: 'Tiempo por decisión', ayuda: 'Si se acaba, el tablero elige lo más prudente.', valores: [null, 30, 45, 60, 90], ver: n => (n ? `${n} s` : 'Sin apuro') },
]

export function Sala({ mesa, alEmpezar }: { mesa: MesaTablero; alEmpezar: () => void }) {
  const { asientos, sala, config } = mesa.info.value
  const enlaces = mesa.enlaces.value
  const [cual, setCual] = useState(0)
  const [reglas, setReglas] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const enlace = enlaces[Math.min(cual, enlaces.length - 1)]
  const faltan = Math.max(0, 2 - asientos.length)

  const cambiar = (campo: (typeof FILA)[number]['campo'], paso: number) => {
    const fila = FILA.find(f => f.campo === campo)!
    const i = fila.valores.indexOf(config[campo])
    const nuevo = fila.valores[Math.min(fila.valores.length - 1, Math.max(0, (i < 0 ? 0 : i) + paso))]
    if (nuevo !== undefined) mesa.configurar({ [campo]: nuevo } as Partial<Config>)
  }
  const empezar = () => {
    const motivo = mesa.empezar()
    setError(motivo)
    if (!motivo) alEmpezar()
  }

  const libres = FICHAS.filter(f => !asientos.some(a => a.ficha === f.id))
  return (
    <main class="sala">
      <header class="sala-marca">
        <Anfitrion pose={faltan ? 'saluda' : 'baile'} clase="sala-chuto" />
        <div><h1><Logo /></h1><p>{LEMA}</p></div>
      </header>

      <section class="invitacion" aria-label="Entrar a la partida">
        <h2>Entra con tu celular</h2>
        <div class="invitacion-qr">
          {enlace ? <Qr texto={enlace} titulo={`Código QR para entrar a la mesa ${sala}`} /> : <p class="espera">{mesa.conexion.value === 'caida' ? 'No encuentro el servidor del juego. Revisa que siga abierto.' : 'Preparando la mesa…'}</p>}
        </div>
        <div class="invitacion-codigo" aria-label={`Código ${sala}`}><span>Código</span><b>{sala || '····'}</b></div>
        <p>Escanea con la cámara. Todos en el mismo <span class="junto">Wi-Fi</span>.</p>
        {enlaces.length > 1 && <button class="enlace" onClick={() => setCual((cual + 1) % enlaces.length)}>¿No abre? Probar otra dirección ({cual + 1} de {enlaces.length})</button>}
      </section>

      <section class="reparto" aria-label="Jugadores">
        <header class="reparto-titulo">
          <h2>{faltan === 2 ? 'Esperando jugadores' : faltan === 1 ? 'Falta una persona más' : `${asientos.length} jugadores en la mesa`}</h2>
          <button class="boton noche" onClick={() => setReglas(!reglas)} aria-expanded={reglas}>{reglas ? 'Ver jugadores' : 'Reglas'}</button>
        </header>
        {reglas ? (
          <div class="reglas">
            {FILA.map(f => {
              const i = f.valores.indexOf(config[f.campo])
              return (
                <div class="regla" key={f.campo}>
                  <div><b>{f.nombre}</b><span>{f.ayuda}</span></div>
                  <div class="perilla" role="group" aria-label={f.nombre}>
                    <button onClick={() => cambiar(f.campo, -1)} disabled={i <= 0} aria-label="Menos">−</button>
                    <output>{f.ver(config[f.campo])}</output>
                    <button onClick={() => cambiar(f.campo, 1)} disabled={i === f.valores.length - 1} aria-label="Más">+</button>
                  </div>
                </div>
              )
            })}
            {([['subastas', 'Subastas', 'Lo que nadie compra se remata entre todos.'], ['pozoMirador', 'Pozo del Mirador', 'Las multas se juntan y se las lleva quien cae ahí.']] as const).map(([campo, nombre, ayuda]) => (
              <label class="regla" key={campo}>
                <div><b>{nombre}</b><span>{ayuda}</span></div>
                <input type="checkbox" role="switch" class="llave" checked={config[campo]} onChange={e => mesa.configurar({ [campo]: e.currentTarget.checked })} />
              </label>
            ))}
          </div>
        ) : (
          <ol class="asientos">
            {Array.from({ length: 8 }, (_, i) => {
              const a = asientos[i]
              if (!a) return <li key={`v${i}`} class={`asiento vacio${i === asientos.length ? ' sigue' : ''}`}><img class="asiento-silueta" src={retrato((libres[i - asientos.length] ?? FICHAS[i]!).id, 'pintado')} alt="" /><div class="asiento-nombre"><b>{i === asientos.length ? 'Tu lugar' : 'Libre'}</b></div></li>
              const c = colorDe(a.color)
              return (
                <li key={a.id} class={`asiento${a.conectado ? '' : ' lejos'}`} style={{ '--c': c.hex, '--t': c.tinta }}>
                  <Retrato ficha={a.ficha} acabado={a.acabado} color={a.color} nombre={a.nombre} />
                  <div class="asiento-nombre"><b>{a.nombre}</b><small>{a.conectado ? fichaDe(a.ficha).nombre : 'Se desconectó'}</small></div>
                  <button class="asiento-sacar" onClick={() => mesa.sacarDeSala(a.id)} aria-label={`Sacar a ${a.nombre}`}><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" /></svg></button>
                </li>
              )
            })}
          </ol>
        )}
        <footer class="reparto-pie">
          <p role="status">{error ?? (faltan ? 'Se juega de 2 a 8 personas.' : 'El orden de turno sale de una tirada.')}</p>
          <button class="boton sol grande" disabled={faltan > 0} onClick={empezar}>Empezar partida</button>
        </footer>
      </section>
    </main>
  )
}
