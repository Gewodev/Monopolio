import { useEffect, useRef, useState } from 'preact/hooks'
import { esperandoA, grupos, nombresGrupos, patrimonio, prediosDe, propiedadesDe, titulo, type Estado } from '@soles/motor'
import { colorDe, soles } from '../comun/catalogo.ts'
import type { MesaTablero } from '../comun/contrato.ts'
import { Retrato } from '../comun/Retrato.tsx'

/** Número que rueda hasta su nuevo valor. */
export function Monto({ valor }: { valor: number }) {
  const [visto, setVisto] = useState(valor)
  const desde = useRef(valor)
  useEffect(() => {
    const inicio = desde.current
    if (inicio === valor) return
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { desde.current = valor; setVisto(valor); return }
    const t0 = performance.now()
    let id = 0
    const paso = (t: number) => {
      const k = Math.min(1, (t - t0) / 650)
      const v = Math.round(inicio + (valor - inicio) * (1 - (1 - k) ** 3))
      desde.current = v
      setVisto(v)
      if (k < 1) id = requestAnimationFrame(paso)
    }
    id = requestAnimationFrame(paso)
    return () => cancelAnimationFrame(id)
  }, [valor])
  return <><small>S/</small>{soles(visto).slice(3)}</>
}

export function Placas({ mesa, estado }: { mesa: MesaTablero; estado: Estado }) {
  const { asientos } = mesa.info.value
  // Mientras el tablero anima, las placas no se adelantan al resultado.
  const visto = mesa.mostrado.value
  const alDia = visto?.partida === estado.partida
  const e = mesa.animando.value && alDia ? visto : estado
  const espera = esperandoA(e)
  const mitad = Math.ceil(e.jugadores.length / 2)
  const niveles = (id: string) => Object.values(e.titulos).reduce((n, t) => (t.dueno === id ? { casas: n.casas + (t.nivel < 5 ? t.nivel : 0), hoteles: n.hoteles + (t.nivel === 5 ? 1 : 0) } : n), { casas: 0, hoteles: 0 })
  // El orden se está sorteando: las placas entran cuando ya se sabe quién va primero.
  if (mesa.animando.value && !alDia) return null
  return (
    <>
      {[e.jugadores.slice(0, mitad), e.jugadores.slice(mitad)].map((lado, k) => (
        <ul key={k} class={`placas ${k ? 'der' : 'izq'} n${lado.length}`} style={{ '--n': lado.length }} aria-label={k ? undefined : 'Jugadores'}>
          {lado.map(j => {
            const a = asientos.find(x => x.id === j.id)
            const c = colorDe(a?.color ?? '')
            const suyas = propiedadesDe(e, j.id)
            const obras = niveles(j.id)
            const turno = e.jugadores[e.turno]?.id === j.id
            return (
              <li key={j.id} class={`placa${turno ? ' turno' : ''}${espera.includes(j.id) ? ' espera' : ''}${j.activo ? '' : ' fuera'}${a?.conectado === false ? ' lejos' : ''}`} style={{ '--c': c.hex, '--t': c.tinta }}>
                <Retrato ficha={j.ficha} acabado={a?.acabado ?? 'pintado'} color={a?.color ?? ''} nombre={a?.nombre ?? j.nombre} />
                <div class="placa-texto">
                <span class="placa-nombre">{a?.nombre ?? j.nombre}</span>
                <span class="placa-saldo">{j.activo ? <Monto valor={j.efectivo} /> : 'Quebró'}</span>
                {j.activo && (
                  <span class="placa-bienes" aria-label={`${suyas.length} propiedades, ${obras.casas} casas y ${obras.hoteles} hoteles; patrimonio ${soles(patrimonio(e, j.id))}`}>
                    <span class="placa-grupos">
                      {nombresGrupos.map(g => {
                        const lista = prediosDe(g)
                        const mios = lista.filter(p => titulo(e, p.id).dueno === j.id).length
                        return <i key={g} class={mios === lista.length ? 'completo' : ''} style={{ '--g': grupos[g].color, '--n': mios / lista.length }} />
                      })}
                    </span>
                    {obras.casas > 0 && <em class="casas">{obras.casas}</em>}
                    {obras.hoteles > 0 && <em class="hoteles">{obras.hoteles}</em>}
                  </span>
                )}
                </div>
                {j.comisaria !== null && <span class="placa-aviso">En la Comisaría</span>}
                {a?.conectado === false && j.activo && <span class="placa-aviso">Sin conexión</span>}
              </li>
            )
          })}
        </ul>
      ))}
    </>
  )
}
