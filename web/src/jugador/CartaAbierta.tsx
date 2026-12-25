import { useEffect, useRef, useState } from 'preact/hooks'
import { costoLevantarDe, grupos, precioVenta, propiedad, titulo, type Accion, type Opcion, type Vista } from '@soles/motor'
import type { Asiento } from '../comun/contrato.ts'
import { soles } from '../comun/catalogo.ts'
import { sonar, vibrar } from '../comun/sonido.ts'
import { costoDe } from './cuentas.ts'
import { Boton, Disco, Escena, fotoViva, TituloVolteable } from './piezas.tsx'
import { cobraHoy, filaAlquiler, opcionEn } from './util.ts'

interface Props {
  id: number
  /** Cartas entre las que se pasa deslizando. */
  entre: number[]
  vista: Vista
  opciones: Opcion[]
  yo: string
  asientos: Asiento[]
  ocupado: boolean
  jugar: (a: Accion) => void
  cambiar: (id: number) => void
  alCerrar: () => void
}

/** Una carta en la mano: sigue el dedo, se voltea al tocarla y deslizar pasa a la siguiente. */
export function CartaAbierta({ id, entre, vista, opciones, yo, asientos, ocupado, jugar, cambiar, alCerrar }: Props) {
  const p = propiedad(id), t = titulo(vista, id)
  const efectivo = vista.jugadores.find(j => j.id === yo)?.efectivo ?? 0
  const i = entre.indexOf(id)
  const mano = useRef<HTMLDivElement>(null)
  const dedo = useRef<{ x: number; id: number; dx: number } | null>(null)
  const [seguro, setSeguro] = useState(false)
  useEffect(() => setSeguro(false), [id])

  const inclinar = (dx: number) => { mano.current?.style.setProperty('--dx', `${dx}px`); mano.current?.style.setProperty('--ladeo', `${Math.max(-12, Math.min(12, dx / 9))}deg`) }
  const pasar = (d: number) => {
    const sig = entre[i + d]
    if (sig === undefined) return
    sonar('carta')
    vibrar(8)
    mano.current?.style.setProperty('--desde', `${d * 60}%`)
    cambiar(sig)
  }
  const soltar = (e: PointerEvent) => {
    const d = dedo.current
    if (!d || d.id !== e.pointerId) return
    dedo.current = null
    mano.current?.classList.remove('sigue')
    inclinar(0)
    if (Math.abs(d.dx) > 64) pasar(d.dx < 0 ? 1 : -1)
  }

  const construir = opcionEn(opciones, 'construir', id), vender = opcionEn(opciones, 'venderConstruccion', id)
  const hipotecar = opcionEn(opciones, 'hipotecar', id), levantar = opcionEn(opciones, 'levantarHipoteca', id)
  const casa = p.tipo === 'predio' ? grupos[p.grupo].casa : 0
  const dueno = asientos.find(a => a.id === t.dueno)

  return (
    <Escena
      titulo={p.nombre}
      clase="carta-abierta"
      alVolver={alCerrar}
      saldo={soles(efectivo)}
      pie={t.dueno === yo ? <>
        {levantar && <Boton clase="dinero" texto="Levantar hipoteca" monto={soles(costoLevantarDe(vista, id))} ocupado={ocupado} alTocar={() => jugar(levantar)} />}
        {(vender || construir) && <div class="par">
          {vender && p.tipo === 'predio' && <Boton clase="oscuro" texto={t.nivel === 5 ? 'Vender hotel' : 'Vender casa'} monto={`+${soles(precioVenta(p.grupo))}`} ocupado={ocupado} alTocar={() => jugar(vender)} />}
          {construir && <Boton clase="accion" texto={t.nivel === 4 ? 'Poner hotel' : 'Poner casa'} monto={soles(casa)} ocupado={ocupado} alTocar={() => jugar(construir)} />}
        </div>}
        {hipotecar && (seguro
          ? <Boton clase="dinero" icono="banco" texto="Confirmar hipoteca" monto={`+${soles(p.hipoteca)}`} ocupado={ocupado} alTocar={() => jugar(hipotecar)} />
          : <Boton clase="contorno" icono="banco" texto="Hipotecar" monto={`+${soles(p.hipoteca)}`} alTocar={() => setSeguro(true)} />)}
        {!construir && !vender && !hipotecar && !levantar && <p class="nota">Podrás construir, vender o hipotecar cuando sea tu turno.</p>}
      </> : undefined}
    >
      <img class="mano-foto" {...fotoViva(id)} alt="" />
      <div
        ref={mano} class="mano" data-desliza
        onPointerDown={e => { dedo.current = { x: e.clientX, id: e.pointerId, dx: 0 } }}
        onPointerMove={e => {
          const d = dedo.current
          if (!d || d.id !== e.pointerId) return
          d.dx = e.clientX - d.x
          if (Math.abs(d.dx) < 8) return
          if (!mano.current?.classList.contains('sigue')) { mano.current?.classList.add('sigue'); mano.current?.setPointerCapture(e.pointerId) }
          inclinar(d.dx)
        }}
        onPointerUp={soltar} onPointerCancel={soltar}
      >
        <div class="mano-carta" key={id}><TituloVolteable id={id} reves={t.hipotecada} {...(t.dueno && !t.hipotecada ? { resalta: filaAlquiler(vista, id) } : {})} /></div>
      </div>
      <div class="mano-pie">
        <p>{dueno ? <><Disco a={dueno} tam={34} /><span>{t.dueno === yo ? 'Es tuya' : `Es de ${dueno.nombre}`}{costoDe(vista, id) && <small>{costoDe(vista, id)}</small>}</span></> : 'Está libre'}</p>
        <p>{t.dueno ? 'Cobra hoy' : 'Precio'}<b>{t.dueno ? cobraHoy(vista, id) : soles(p.precio)}</b></p>
      </div>
      {entre.length > 1 && <div class="mano-pasos">
        <button type="button" class="redondo" aria-label="Carta anterior" disabled={i <= 0} onClick={() => pasar(-1)}>‹</button>
        <span>{i + 1} de {entre.length}</span>
        <button type="button" class="redondo" aria-label="Carta siguiente" disabled={i >= entre.length - 1} onClick={() => pasar(1)}>›</button>
      </div>}
    </Escena>
  )
}
