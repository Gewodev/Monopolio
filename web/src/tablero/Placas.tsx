import { useEffect, useRef, useState } from 'preact/hooks'
import { casillas, cima, faseDe, esperandoA, MAX_INTENTOS_COMISARIA, patrimonio, propiedadesDe, tratoAparte, type Estado, type Jugador } from '@soles/motor'
import { colorDe, soles } from '../comun/catalogo.ts'
import type { Asiento, MesaTablero } from '../comun/contrato.ts'
import { Casa, Hotel } from '../comun/Obra.tsx'
import { Retrato } from '../comun/Retrato.tsx'
import { SERIES } from '../jugador/util.ts'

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

/** La ficha de un jugador en su disco de color. */
export function Disco({ asiento }: { asiento: Asiento }) {
  const c = colorDe(asiento.color)
  return <span class="disco" style={{ '--c': c.hex, '--t': c.tinta }}><Retrato ficha={asiento.ficha} acabado={asiento.acabado} color={asiento.color} nombre={asiento.nombre} /></span>
}

/** Lo que ganó o perdió, junto a su saldo, durante un par de segundos. */
function Cambio({ valor }: { valor: number }) {
  const antes = useRef(valor)
  const [d, setD] = useState<{ n: number; id: number } | null>(null)
  useEffect(() => {
    const n = valor - antes.current
    antes.current = valor
    if (!n) return
    setD(x => ({ n, id: (x?.id ?? 0) + 1 }))
    const t = setTimeout(() => setD(null), 1900)
    return () => clearTimeout(t)
  }, [valor])
  return d && <span class={`placa-cambio${d.n > 0 ? ' mas' : ''}`} key={d.id} aria-hidden="true">{d.n > 0 ? '+' : '−'}{soles(d.n)}</span>
}

/** Qué está haciendo cada quien, en pocas palabras. */
function fraseDe(e: Estado, j: Jugador, asiento: Asiento | undefined, turno: boolean, animando: boolean): { texto: string; alerta?: boolean } {
  if (!j.activo) return { texto: 'Fuera de la partida' }
  if (asiento?.conectado === false) return { texto: 'Sin conexión', alerta: true }
  const f = faseDe(e, j.id)
  if (turno && e.jugadores[e.turno]?.id !== j.id) return { texto: 'Lanza los dados' } // acaba de recibir el turno
  if (f.tipo === 'subasta') return { texto: f.lider === j.id ? 'Va ganando' : f.enPie.includes(j.id) ? 'En la subasta' : 'Se retiró' }
  if (f.tipo === 'deuda' && f.deudor === j.id) return { texto: `Debe ${soles(f.partes.reduce((s, p) => s + p.monto, 0))}`, alerta: true }
  if (f.tipo === 'trato' && (f.de === j.id || f.para === j.id)) return { texto: f.para === j.id ? 'Responde el trato' : 'Propuso un trato' }
  if (j.comisaria !== null) return { texto: turno ? `Comisaría, intento ${Math.min(MAX_INTENTOS_COMISARIA, j.comisaria + 1)} de ${MAX_INTENTOS_COMISARIA}` : 'En la Comisaría' }
  if (turno) return { texto: f.tipo === 'tirar' && !animando ? (e.dobles ? 'Lanza otra vez' : 'Lanza los dados') : f.tipo === 'decidirCompra' ? 'Decide si compra' : 'Está jugando' }
  return { texto: `En ${casillas[j.casilla]!.nombre}` }
}

export function Placas({ mesa, estado }: { mesa: MesaTablero; estado: Estado }) {
  const { asientos } = mesa.info.value
  // Mientras el tablero anima, las placas no se adelantan al resultado.
  const visto = mesa.mostrado.value
  const alDia = visto?.partida === estado.partida
  const e = mesa.animando.value && alDia ? visto : estado
  // Quien responde un trato aparte no lleva el marco de espera: a quien se espera es al del turno
  const espera = tratoAparte(e) ? [] : esperandoA(e)
  const mitad = Math.ceil(e.jugadores.length / 2)
  const niveles = (id: string) => Object.values(e.titulos).reduce((n, t) => (t.dueno === id ? { casas: n.casas + (t.nivel < 5 ? t.nivel : 0), hoteles: n.hoteles + (t.nivel === 5 ? 1 : 0) } : n), { casas: 0, hoteles: 0 })
  // El orden se está sorteando: las placas entran cuando ya se sabe quién va primero.
  if (cima(e).tipo === 'sorteo') return null
  return (
    <>
      {[e.jugadores.slice(0, mitad), e.jugadores.slice(mitad)].map((lado, k) => (
        <ul key={k} class={`placas ${k ? 'der' : 'izq'} n${lado.length}`} style={{ '--n': lado.length }} aria-label={k ? undefined : 'Jugadores'}>
          {lado.map(j => {
            const a = asientos.find(x => x.id === j.id)
            const c = colorDe(a?.color ?? '')
            const suyas = propiedadesDe(e, j.id).length
            const obras = niveles(j.id)
            const turno = (mesa.turno.value ?? e.jugadores[e.turno]?.id) === j.id
            const frase = fraseDe(e, j, a, turno, mesa.animando.value)
            return (
              <li key={j.id} class={`placa${turno ? ' turno' : ''}${espera.includes(j.id) ? ' espera' : ''}${j.activo ? '' : ' fuera'}${j.comisaria !== null ? ' preso' : ''}${a?.conectado === false ? ' lejos' : ''}${frase.alerta ? ' alerta' : ''}${!turno && (!j.activo || e.jugadores.length > 6) ? ' breve' : ''}`} style={{ '--c': c.hex, '--t': c.tinta }}>
                <span class="placa-ficha"><Retrato ficha={j.ficha} acabado={a?.acabado ?? 'pintado'} color={a?.color ?? ''} nombre={a?.nombre ?? j.nombre} /></span>
                <div class="placa-datos">
                  <span class="placa-nombre">{a?.nombre ?? j.nombre}</span>
                  <span class="placa-saldo">{j.activo ? <><Monto valor={j.efectivo} /><Cambio valor={j.efectivo} /></> : 'Fuera'}</span>
                  <span class="placa-frase">{frase.texto}</span>
                </div>
                <div class="placa-bienes" aria-label={`${suyas} propiedades, ${obras.casas} casas y ${obras.hoteles} hoteles; patrimonio ${soles(patrimonio(e, j.id))}`}>
                  {/* Solo los grupos donde tiene algo: una carta por propiedad suya y un hueco por cada una que le falta */}
                  <span class="placa-series">
                    {suyas ? SERIES.filter(s => s.ids.some(id => e.titulos[id]?.dueno === j.id)).map(s => (
                      <i key={s.clave} style={{ '--g': s.color }}>{s.ids.map(id => <b key={id} class={e.titulos[id]?.dueno === j.id ? 'suya' : ''} />)}</i>
                    )) : null}
                  </span>
                  <span><Casa alto={15} />{obras.casas}</span>
                  <span><Hotel alto={15} />{obras.hoteles}</span>
                </div>
              </li>
            )
          })}
        </ul>
      ))}
    </>
  )
}
