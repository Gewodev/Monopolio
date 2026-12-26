import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks'
import { Anfitrion } from '../comun/Anfitrion.tsx'
import { ajustes, cambiarAjustes } from '../comun/ajustes.ts'
import type { Asiento, MesaCelular } from '../comun/contrato.ts'
import { Icono } from '../comun/Icono.tsx'
import { SALUDOS } from '../comun/saludos.ts'
import { sonar } from '../comun/sonido.ts'
import { Interruptor } from '../jugador/Ajustes.tsx'
import { tono } from '../jugador/piezas.tsx'

const DURA = 3_200, DESCANSO = 1_300

interface Globo { id: number; de: string; i: number; x: number; y: number; lado: 'der' | 'izq' }

/** Lo que dicen los demás sale junto a su ficha, esté donde esté: `data-quien` marca dónde. */
export function Globos({ mesa, asientos }: { mesa: MesaCelular; asientos: Asiento[] }) {
  const [globos, setGlobos] = useState<Globo[]>([])
  const relojes = useRef(new Set<ReturnType<typeof setTimeout>>())
  useEffect(() => mesa.alSaludar((de, i) => {
    if (!SALUDOS[i] || (!ajustes.value.frases && de !== mesa.yo.value)) return
    const r = document.querySelector(`[data-quien="${CSS.escape(de)}"]`)?.getBoundingClientRect()
    if (!r || document.hidden) return
    const id = Date.now() + Math.random(), lado = r.left + r.width / 2 > innerWidth * 0.62 ? 'izq' : 'der'
    setGlobos(g => [...g.filter(x => x.de !== de), { id, de, i, lado, x: lado === 'der' ? Math.min(r.right - 6, innerWidth - 190) : r.left + 6, y: Math.min(innerHeight - 40, Math.max(34, r.top + r.height / 2)) }])
    if (de !== mesa.yo.value) sonar('toque')
    const t = setTimeout(() => { relojes.current.delete(t); setGlobos(g => g.filter(x => x.id !== id)) }, DURA)
    relojes.current.add(t)
  }), [mesa])
  useEffect(() => () => relojes.current.forEach(clearTimeout), [])
  return <div class="globos" role="log" aria-label="Lo que dicen los demás">{globos.map(g => {
    const a = asientos.find(x => x.id === g.de), s = SALUDOS[g.i]!
    return <p key={g.id} class={`globo ${g.lado}`} style={{ ...tono(a), left: `${g.x}px`, top: `${g.y}px` }}><Anfitrion pose={s.pose} quien={s.quien} /><span><small>{a?.id === mesa.yo.value ? 'Tú' : a?.nombre}</small>{s.texto}</span></p>
  })}</div>
}

/** El botón para decir algo y sus frases. */
export function Decir({ mesa }: { mesa: MesaCelular }) {
  const [abierto, setAbierto] = useState(false), [espera, setEspera] = useState(false)
  const hoja = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => { if (abierto) hoja.current?.focus({ preventScroll: true }) }, [abierto])
  useEffect(() => { if (!espera) return; const t = setTimeout(() => setEspera(false), DESCANSO); return () => clearTimeout(t) }, [espera])
  return <>
    <button type="button" class="decir" aria-label="Decir algo a todos" aria-expanded={abierto} onClick={() => setAbierto(!abierto)}><Icono nombre="frase" tam={22} /></button>
    {abierto && <div class="velo velo-linea" onClick={e => { if (e.target === e.currentTarget) setAbierto(false) }}>
      <div ref={hoja} tabIndex={-1} class="hoja-frases" role="dialog" aria-label="Decir algo a todos" onKeyDown={e => { if (e.key === 'Escape') setAbierto(false) }}>
        <header><h2>Dilo a todos</h2><button type="button" class="redondo" aria-label="Cerrar" onClick={() => setAbierto(false)}><Icono nombre="cerrar" tam={22} /></button></header>
        <ul>{SALUDOS.map((s, i) => <li key={s.texto}><button type="button" disabled={espera} onClick={() => { mesa.saludar(i); setEspera(true); setAbierto(false) }}><Anfitrion pose={s.pose} quien={s.quien} /><b>{s.texto}</b></button></li>)}</ul>
        <Interruptor etiqueta="Ver las frases de los demás" activo={ajustes.value.frases} onCambio={v => cambiarAjustes({ frases: v })} />
      </div></div>}
  </>
}
