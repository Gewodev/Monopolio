import { signal } from '@preact/signals'
import { useEffect, useState } from 'preact/hooks'
import { colorDe } from '../comun/catalogo.ts'
import type { MesaTablero } from '../comun/contrato.ts'
import { Retrato } from '../comun/Retrato.tsx'
import { Qr } from '../sala/Qr.tsx'
import { Retirar } from './Avisos.tsx'
import type { Calidad, Escena } from './escena/index.ts'

interface Gusto { volumen: number; vista: 'mesa' | 'inclinada'; velocidad: number; calidad: Calidad }
const CLAVE = 'perupoly.tablero'
const inicial: Gusto = { volumen: 0.7, vista: 'inclinada', velocidad: 1, calidad: 'auto' }
/** Cómo se ve y suena este tablero. Se queda en el aparato. */
export const gusto = signal<Gusto>((() => {
  try { return { ...inicial, ...(JSON.parse(localStorage.getItem(CLAVE) ?? '{}') as Partial<Gusto>) } } catch { return inicial }
})())

export function aplicarGusto(escena: Escena | null): void {
  const g = gusto.value
  escena?.vista(g.vista)
  escena?.velocidad(g.velocidad)
  escena?.calidad(g.calidad)
  escena?.sonido({ volumen: g.volumen, silencio: g.volumen === 0 })
}

const OPCIONES = [
  { campo: 'volumen', nombre: 'Sonido', valores: [[0, 'Apagado'], [0.35, 'Bajo'], [0.7, 'Normal'], [1, 'Fuerte']] },
  { campo: 'vista', nombre: 'Cámara', valores: [['inclinada', 'Inclinada'], ['mesa', 'Desde arriba']] },
  { campo: 'velocidad', nombre: 'Animaciones', valores: [[1, 'Completas'], [1.6, 'Ágiles'], [2.6, 'Rápidas']] },
  { campo: 'calidad', nombre: 'Gráficos', valores: [['auto', 'Automáticos'], ['alta', 'Altos'], ['media', 'Medios'], ['baja', 'Ligeros']] },
] as const

/** El PIN de cada quien solo se ve al pedirlo, y se tapa solo: la pantalla la miran todos. */
function Codigo({ mesa, id, conectado }: { mesa: MesaTablero; id: string; conectado: boolean }) {
  const [paso, setPaso] = useState<'nada' | 'seguro' | 'visto'>('nada')
  useEffect(() => {
    if (paso === 'nada') return
    const t = setTimeout(() => setPaso('nada'), paso === 'visto' ? 12_000 : 4000)
    return () => clearTimeout(t)
  }, [paso])
  if (paso === 'visto') return <button class="boton sol" onClick={() => setPaso('nada')}>PIN {mesa.pines.value[id] ?? '····'}</button>
  if (conectado) return <button class={`boton ${paso === 'seguro' ? 'rojo' : 'noche'}`} onClick={() => { if (paso === 'seguro') { mesa.liberar(id); setPaso('visto') } else setPaso('seguro') }}>{paso === 'seguro' ? 'Sí, liberar' : 'Liberar'}</button>
  return <button class="boton noche" onClick={() => setPaso('visto')}>Ver PIN</button>
}

export function Menu({ mesa, escena, cerrar }: { mesa: MesaTablero; escena: Escena | null; cerrar: () => void }) {
  const [parte, setParte] = useState<'gente' | 'ajustes'>('gente')
  const [salir, setSalir] = useState(false)
  // La pantalla la ve toda la mesa: el PIN sale solo si se pide, y de una persona a la vez
  const { asientos, sala, etapa } = mesa.info.value
  const estado = mesa.estado.value
  const enlace = mesa.enlaces.value[0]
  const poner = (campo: keyof Gusto, valor: string | number) => {
    gusto.value = { ...gusto.value, [campo]: valor }
    try { localStorage.setItem(CLAVE, JSON.stringify(gusto.value)) } catch { /* modo privado */ }
    aplicarGusto(escena)
  }
  return (
    <div class="velo" onClick={e => e.target === e.currentTarget && cerrar()}>
      <section class="papel menu" role="dialog" aria-modal="true" aria-label="Menú de la mesa">
        <nav class="lenguetas">
          <button aria-pressed={parte === 'gente'} onClick={() => setParte('gente')}>La mesa</button>
          <button aria-pressed={parte === 'ajustes'} onClick={() => setParte('ajustes')}>Ajustes</button>
          <button class="menu-cerrar" onClick={cerrar} aria-label="Cerrar el menú"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" /></svg></button>
        </nav>
        {parte === 'gente' ? (
          <div class="menu-gente">
            <figure>{enlace && <Qr texto={enlace} titulo={`Código QR de la mesa ${sala}`} />}<figcaption>Para volver a entrar: <b>{sala}</b></figcaption></figure>
            <ul>
              {asientos.map(a => {
                const activo = estado?.jugadores.find(j => j.id === a.id)?.activo !== false
                return (
                  <li key={a.id} style={{ '--c': colorDe(a.color).hex }}>
                    <Retrato ficha={a.ficha} acabado={a.acabado} color={a.color} nombre={a.nombre} />
                    <span><b>{a.nombre}</b><small>{!activo ? 'Fuera de la partida' : a.conectado ? 'Conectado' : 'Sin conexión'}</small></span>
                    {activo && <Codigo mesa={mesa} id={a.id} conectado={a.conectado} />}
                    {etapa === 'jugando' && activo && <Retirar mesa={mesa} id={a.id} />}
                  </li>
                )
              })}
            </ul>
          </div>
        ) : (
          <div class="menu-ajustes">
            {OPCIONES.map(o => (
              <fieldset key={o.campo}>
                <legend>{o.nombre}</legend>
                {o.valores.map(([v, n]) => <button key={n} aria-pressed={gusto.value[o.campo] === v} onClick={() => poner(o.campo, v)}>{n}</button>)}
              </fieldset>
            ))}
            {document.fullscreenEnabled && <button class="boton azul" onClick={() => void (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen())}>{document.fullscreenElement ? 'Salir de pantalla completa' : 'Pantalla completa'}</button>}
          </div>
        )}
        <footer class="papel-botones fila">
          {etapa === 'jugando' && !salir && <button class="boton sol" onClick={() => { mesa.pausar(true); cerrar() }}>Pausar</button>}
          {salir && etapa === 'jugando' && <button class="boton sol" onClick={() => { mesa.acabar(); cerrar() }}>Terminar y ver quién gana</button>}
          <button class={`boton ${salir ? 'rojo' : 'noche'}`} onClick={() => { if (salir) { mesa.otraPartida(); cerrar() } else setSalir(true) }}>{!salir ? 'Terminar partida' : etapa === 'jugando' ? 'Salir sin contar' : 'Sí, terminar esta partida'}</button>
        </footer>
      </section>
    </div>
  )
}
