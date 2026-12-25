import { useState } from 'preact/hooks'
import type { Config } from '@soles/motor'
import { colorDe, soles } from '../comun/catalogo.ts'
import { BotonGuia } from '../guia/BotonGuia.tsx'
import { Icono } from '../comun/Icono.tsx'
import { Logo } from '../comun/Logo.tsx'
import type { MesaTablero } from '../comun/contrato.ts'
import { Disco } from '../tablero/Placas.tsx'
import { Qr } from './Qr.tsx'
import './sala.css'

const FILA: readonly { campo: 'inicial' | 'vuelta' | 'segundosPorDecision' | 'segundosSubasta'; nombre: string; ayuda: string; valores: readonly (number | null)[]; ver: (n: number | null) => string }[] = [
  { campo: 'inicial', nombre: 'Dinero para empezar', ayuda: 'Con menos, la partida es más corta y dura.', valores: [1000, 1300, 1600, 2000, 2500], ver: n => soles(Number(n)) },
  { campo: 'vuelta', nombre: 'Paga por vuelta', ayuda: 'Lo que da el banco al pasar por la Plaza de Armas.', valores: [100, 150, 200, 300], ver: n => soles(Number(n)) },
  { campo: 'segundosPorDecision', nombre: 'Tiempo por decisión', ayuda: 'Si se acaba, el tablero elige lo más prudente.', valores: [null, 30, 45, 60, 90], ver: n => (n ? `${n} s` : 'Sin apuro') },
  { campo: 'segundosSubasta', nombre: 'Reloj de la subasta', ayuda: 'Vuelve a empezar con cada oferta.', valores: [null, 15, 20, 30, 45], ver: n => (n ? `${n} s` : 'Sin reloj') },
]

const DURACIONES = [null, 30, 45, 60, 90, 120] as const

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

  return (
    <main class={`sala${reglas ? ' con-reglas' : ''}`}>
      <section class="invitacion" aria-label="Entrar a la partida">
        <h1><Logo forma="lado" /></h1>
        <div class="invitacion-qr">
          {enlace ? <Qr texto={enlace} titulo={`Código QR para entrar a la mesa ${sala}`} /> : <p class="espera">{mesa.conexion.value === 'caida' ? 'No encuentro el servidor del juego. Revisa que siga abierto.' : 'Preparando la mesa…'}</p>}
        </div>
        <p class="invitacion-ayuda">Escanea con tu celular o entra con este código</p>
        <b class="invitacion-codigo" aria-label={`Código ${sala}`}>{sala || '····'}</b>
        {enlaces.length > 1 && <button class="enlace" onClick={() => setCual((cual + 1) % enlaces.length)}>¿No abre? Probar otra dirección ({cual + 1} de {enlaces.length})</button>}
      </section>

      <header class="sala-titulo">
        <h2>{faltan === 2 ? 'Esperando jugadores' : faltan === 1 ? 'Falta una persona más' : `${asientos.length} en la mesa`}</h2>
        <button class="boton oscuro" onClick={() => setReglas(!reglas)} aria-expanded={reglas}><Icono nombre={reglas ? 'cerrar' : 'ajustes'} tam={24} />{reglas ? 'Cerrar' : 'Reglas'}</button>
      </header>

      {reglas && (
        <section class="reglas" aria-label="Reglas de la partida">
          <div class="regla"><div><b>¿Alguien juega por primera vez?</b><span>La guía cuenta las reglas con ejemplos para tocar.</span></div><BotonGuia config={config} clase="boton accion" /></div>
          <div class="regla duracion"><div><b>Duración</b><span>Al cumplirse, se termina la ronda y gana el mayor patrimonio.</span></div>
            <div class="duraciones" role="group" aria-label="Duración">{DURACIONES.map(n => <button key={n} type="button" aria-pressed={config.limiteMinutos === n} onClick={() => mesa.configurar({ limiteMinutos: n })}>{n ? `${n} min` : 'Hasta el final'}</button>)}</div>
          </div>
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
          {([['tratosEnTurnoAjeno', 'Cambios mientras juega otro', 'El tablero los cuenta al terminar el turno. Apagado, cada uno propone solo en su turno.'], ['subastas', 'Subastas', 'Lo que nadie compra se subasta entre todos.'], ['pozoMirador', 'Pozo del Mirador', 'Las multas se juntan y se las lleva quien cae ahí.']] as const).map(([campo, nombre, ayuda]) => (
            <label class="regla" key={campo}>
              <div><b>{nombre}</b><span>{ayuda}</span></div>
              <input type="checkbox" role="switch" class="llave" checked={config[campo]} onChange={e => mesa.configurar({ [campo]: e.currentTarget.checked })} />
            </label>
          ))}
        </section>
      )}

      <footer class="sala-pie">
        <ol class={`asientos${asientos.length > 5 ? ' llena' : ''}`} aria-label="Jugadores">
          {Array.from({ length: 8 }, (_, i) => {
            const a = asientos[i]
            if (!a) return <li key={`v${i}`} class={`asiento vacio${i === asientos.length ? ' sigue' : ''}`}><i aria-hidden="true">{i + 1}</i></li>
            const c = colorDe(a.color)
            return (
              <li key={a.id} class={`asiento${a.conectado ? '' : ' lejos'}`} style={{ '--c': c.hex, '--t': c.tinta }}>
                <Disco asiento={a} />
                <b>{a.nombre}</b>
                <button class="asiento-sacar" onClick={() => mesa.sacarDeSala(a.id)} aria-label={`Sacar a ${a.nombre}`}><Icono nombre="cerrar" tam={18} /></button>
              </li>
            )
          })}
        </ol>
        <div class="sala-empezar">
          <button class="boton accion grande" disabled={faltan > 0} onClick={empezar}>Empezar partida</button>
          <p role="status">{error ?? (faltan ? 'De 2 a 8 personas' : 'El turno se sortea con los dados')}</p>
        </div>
      </footer>
    </main>
  )
}
