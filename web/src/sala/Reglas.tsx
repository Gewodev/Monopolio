import type { Config } from '@soles/motor'
import { soles } from '../comun/catalogo.ts'
import { BotonGuia } from '../guia/BotonGuia.tsx'

const FILA: readonly { campo: 'inicial' | 'vuelta' | 'segundosPorDecision' | 'segundosSubasta'; nombre: string; ayuda: string; valores: readonly (number | null)[]; ver: (n: number | null) => string }[] = [
  { campo: 'inicial', nombre: 'Dinero para empezar', ayuda: 'Con menos, la partida es más corta y dura.', valores: [1000, 1300, 1600, 2000, 2500], ver: n => soles(Number(n)) },
  { campo: 'vuelta', nombre: 'Paga por vuelta', ayuda: 'Lo que da el banco al pasar por la Plaza de Armas.', valores: [100, 150, 200, 300], ver: n => soles(Number(n)) },
  { campo: 'segundosPorDecision', nombre: 'Tiempo por decisión', ayuda: 'Si se acaba, el tablero elige lo más prudente.', valores: [null, 30, 45, 60, 90], ver: n => (n ? `${n} s` : 'Sin apuro') },
  { campo: 'segundosSubasta', nombre: 'Reloj de la subasta', ayuda: 'Vuelve a empezar con cada oferta.', valores: [null, 15, 20, 30, 45], ver: n => (n ? `${n} s` : 'Sin reloj') },
]

const DURACIONES = [null, 30, 45, 60, 90, 120] as const

/** Las opciones de la partida antes de empezar. Las usan la pantalla grande y la sala en línea. */
export function Reglas({ config, configurar }: { config: Config; configurar: (cambios: Partial<Config>) => void }) {
  const cambiar = (campo: (typeof FILA)[number]['campo'], paso: number) => {
    const fila = FILA.find(f => f.campo === campo)!
    const i = fila.valores.indexOf(config[campo])
    const nuevo = fila.valores[Math.min(fila.valores.length - 1, Math.max(0, (i < 0 ? 0 : i) + paso))]
    if (nuevo !== undefined) configurar({ [campo]: nuevo } as Partial<Config>)
  }
  return (
    <section class="reglas" aria-label="Reglas de la partida">
      <div class="regla"><div><b>¿Alguien juega por primera vez?</b><span>La guía cuenta las reglas con ejemplos para tocar.</span></div><BotonGuia config={config} clase="boton accion" /></div>
      <div class="regla duracion"><div><b>Duración</b><span>Al cumplirse, se termina la ronda y gana el mayor patrimonio.</span></div>
        <div class="duraciones" role="group" aria-label="Duración">{DURACIONES.map(n => <button key={n} type="button" aria-pressed={config.limiteMinutos === n} onClick={() => configurar({ limiteMinutos: n })}>{n ? `${n} min` : 'Hasta el final'}</button>)}</div>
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
      {([['tratosEnTurnoAjeno', 'Cambios mientras juega otro', 'Permite tratos a espaldas de quien juega; el tablero los cuenta al terminar el turno.'], ['subastas', 'Subastas', 'Lo que nadie compra se subasta entre todos.'], ['pozoMirador', 'Pozo del Mirador', 'Las multas se juntan y se las lleva quien cae ahí.']] as const).map(([campo, nombre, ayuda]) => (
        <label class="regla" key={campo}>
          <div><b>{nombre}</b><span>{ayuda}</span></div>
          <input type="checkbox" role="switch" class="llave" checked={config[campo]} onChange={e => configurar({ [campo]: e.currentTarget.checked })} />
        </label>
      ))}
    </section>
  )
}
