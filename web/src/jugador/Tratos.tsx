import { useEffect, useState } from 'preact/hooks'
import {
  interes, propiedadesDe, revisarTrato, titulo, type Lote, type Opcion, type Trato, type Vista, propiedad,
} from '@soles/motor'
import type { MesaCelular } from '../comun/contrato.ts'
import { colorDe, soles } from '../comun/catalogo.ts'

import { Anfitrion } from '../comun/Anfitrion.tsx'
import { LoteVisto, Mini } from './Mini.tsx'
import { Retrato } from './retrato.tsx'
import { nombreDe, opcion } from './util.ts'

const VACIO: Lote = { dinero: 0, casillas: [], salvoconductos: 0 }

/** Los dos lados del trato, vistos desde quien mira: primero lo que recibe. */
export function TratoResumen({ trato, vista, yo }: { trato: Trato; vista: Vista; yo: string }) {
  const nombre = (id: string) => nombreDe(vista, id, yo)
  const soyPara = trato.para === yo
  const lados = soyPara
    ? [[`${nombre(trato.de)} te da`, trato.doy], ['Tú das', trato.recibo]] as const
    : [[`${nombre(trato.para)} ${trato.de === yo ? 'te da' : 'da'}`, trato.recibo], [`${nombre(trato.de)}${trato.de === yo ? ' das' : ' da'}`, trato.doy]] as const
  const cargo = (l: Lote) => l.casillas.reduce((t, c) => t + (titulo(vista, c).hipotecada ? interes(propiedad(c)) : 0), 0)
  const recibo = cargo(lados[0][1])
  return (
    <div class="trato-lados">
      {lados.map(([t, l], i) => <section key={t} class={i ? 'da' : 'recibe'}><h3>{t}</h3><LoteVisto lote={l} vista={vista} /></section>)}
      {recibo > 0 && <p class="trato-nota">Incluye propiedades hipotecadas: al recibirlas se paga {soles(recibo)} al banco.</p>}
    </div>
  )
}

/** Pestaña de tratos: responder al que llegó o armar uno nuevo. */
export function Tratos({ mesa, vista, opciones, yo, contra, setContra }: { mesa: MesaCelular; vista: Vista; opciones: Opcion[]; yo: string; contra: number | null; setContra: (id: number | null) => void }) {
  const [con, setCon] = useState<string | null>(null)
  const [doy, setDoy] = useState<Lote>(VACIO)
  const [recibo, setRecibo] = useState<Lote>(VACIO)
  const contraDe = contra
  const setContraDe = setContra
  useEffect(() => {
    if (contraDe !== null && trato) setCon(trato.de)
  }, [contraDe])
  const yoJ = vista.jugadores.find(j => j.id === yo)
  const nombre = (id: string) => nombreDe(vista, id, yo)
  const destinos = opcion(opciones, 'proponerTrato')?.con ?? []
  const pendiente = vista.fases.at(-1)
  const trato = pendiente?.tipo === 'trato' ? pendiente : null

  const enviarPara = contraDe !== null ? trato?.de ?? null : con
  const error = enviarPara ? revisarTrato(vista, yo, enviarPara, doy, recibo) : null
  const listo = !!enviarPara && error === null && (doy.dinero + recibo.dinero + doy.casillas.length + recibo.casillas.length + doy.salvoconductos + recibo.salvoconductos) > 0

  function enviar(): void {
    if (!listo || !enviarPara) return
    if (contraDe !== null) void mesa.jugar({ tipo: 'contraofertar', trato: contraDe, doy, recibo })
    else void mesa.jugar({ tipo: 'proponerTrato', para: enviarPara, doy, recibo })
    setDoy(VACIO)
    setRecibo(VACIO)
    setContraDe(null)
  }

  const contraofertar = opcion(opciones, 'contraofertar')
  const mios = propiedadesDe(vista, yo)
  const suyas = con ? propiedadesDe(vista, con) : []
  const otro = vista.jugadores.find(j => j.id === con)
  const empezado = doy.dinero + recibo.dinero + doy.casillas.length + recibo.casillas.length + doy.salvoconductos + recibo.salvoconductos > 0

  return (
    <div class="pestana tratos">
      {trato && (
        <section class="momento">
          <header><h2>Trato pendiente</h2></header>
          <TratoResumen trato={trato} vista={vista} yo={yo} />
          <div class="acciones-en-linea">
            {opcion(opciones, 'aceptarTrato') && <button class="boton verde" type="button" onClick={() => void mesa.jugar({ tipo: 'aceptarTrato', trato: trato.id })}>Aceptar</button>}
            {opcion(opciones, 'rechazarTrato') && <button class="boton" type="button" onClick={() => void mesa.jugar({ tipo: 'rechazarTrato', trato: trato.id })}>Rechazar</button>}
            {contraofertar && <button class="boton azul" type="button" onClick={() => setContraDe(trato.id)}>Contraofertar</button>}
            {opcion(opciones, 'retirarTrato') && <button class="boton" type="button" onClick={() => void mesa.jugar({ tipo: 'retirarTrato', trato: trato.id })}>Retirar mi oferta</button>}
          </div>
        </section>
      )}

      {(destinos.length > 0 || contraDe !== null) && (
        <section class="armar">
          <h2 class="subtitulo">{contraDe !== null ? `Contraoferta a ${nombre(trato?.de ?? '')}` : 'Nuevo trato'}</h2>
          {contraDe === null && (con ? (
            <div class="chips" role="radiogroup" aria-label="Con quién">
              {destinos.map(id => (
                <button key={id} type="button" role="radio" aria-checked={con === id} class={`chip ${con === id ? 'elegido' : ''}`} onClick={() => { setCon(id); setRecibo(VACIO) }}>
                  {nombre(id)}
                </button>
              ))}
            </div>
          ) : (
            <>
              <p class="ayuda">¿Con quién quieres negociar?</p>
              <ul class="con-quien">
                {destinos.map(id => {
                  const a = mesa.info.value?.asientos.find(x => x.id === id)
                  const n = propiedadesDe(vista, id).length
                  return (
                    <li key={id}><button type="button" style={{ '--c': colorDe(a?.color ?? '').hex }} onClick={() => { setCon(id); setRecibo(VACIO) }}>
                      {a && <Retrato ficha={a.ficha} acabado={a.acabado} color={a.color} nombre={a.nombre} tam={104} />}
                      <b>{nombre(id)}</b>
                      <span>{soles(vista.jugadores.find(j => j.id === id)?.efectivo ?? 0)}</span>
                      <small>{n === 1 ? '1 terreno' : `${n} terrenos`}</small>
                    </button></li>
                  )
                })}
              </ul>
            </>
          ))}
          {con && (
            <>
              <Bandeja titulo="Yo doy" lote={doy} setLote={setDoy} propiedades={mios} salvos={yoJ?.salvoconductos.length ?? 0} efectivo={yoJ?.efectivo ?? 0} vista={vista} />
              <Bandeja titulo={`${nombre(con)} da`} lote={recibo} setLote={setRecibo} propiedades={suyas} salvos={otro?.salvoconductos.length ?? 0} efectivo={otro?.efectivo ?? 0} vista={vista} />
              {error && empezado && <p class="error" role="alert">{error}</p>}
              <button class="boton verde grande" type="button" disabled={!listo || mesa.enviando.value} onClick={enviar}>
                {contraDe !== null ? 'Enviar contraoferta' : 'Enviar propuesta'}
              </button>
              {contraDe !== null && <button class="enlace" type="button" onClick={() => { setContraDe(null); setCon(null) }}>Cancelar contraoferta</button>}
            </>
          )}
        </section>
      )}

      {!trato && destinos.length === 0 && <div class="vacio"><Anfitrion pose="piensa" /><h2>Ahora no se puede</h2><p>Podrás proponer tratos cuando termine lo que está pasando en la mesa.</p></div>}
    </div>
  )
}

function Bandeja({ titulo: rotulo, lote, setLote, propiedades, salvos, efectivo, vista }: {
  titulo: string; lote: Lote; setLote: (l: Lote) => void; propiedades: { id: number; nombre: string }[]; salvos: number; efectivo: number; vista: Vista
}) {
  const alternar = (c: number) =>
    setLote({ ...lote, casillas: lote.casillas.includes(c) ? lote.casillas.filter(x => x !== c) : [...lote.casillas, c] })
  const dinero = (n: number) => setLote({ ...lote, dinero: Math.max(0, Math.min(efectivo, n)) })
  return (
    <fieldset class="bandeja">
      <legend>{rotulo}</legend>
      <div class="bandeja-dinero">
        <input inputMode="numeric" aria-label={`Dinero que da, hasta ${soles(efectivo)}`} value={lote.dinero || ''} placeholder="S/ 0" onInput={e => dinero(Number(e.currentTarget.value.replace(/\D/g, '')) || 0)} />
        {[10, 50, 100].map(n => <button key={n} type="button" class="suma" disabled={lote.dinero + n > efectivo} onClick={() => dinero(lote.dinero + n)}>+{n}</button>)}
      </div>
      {propiedades.length > 0
        ? <div class="bandeja-cartas">{propiedades.map(p => <Mini key={p.id} casilla={p.id} vista={vista} elegida={lote.casillas.includes(p.id)} alTocar={() => alternar(p.id)} />)}</div>
        : <p class="ayuda">Sin propiedades.</p>}
      {salvos > 0 && (
        <button type="button" class={`chip${lote.salvoconductos ? ' elegido' : ''}`} aria-pressed={lote.salvoconductos > 0} onClick={() => setLote({ ...lote, salvoconductos: (lote.salvoconductos + 1) % (salvos + 1) })}>
          Salvoconducto{salvos > 1 ? ` (${lote.salvoconductos} de ${salvos})` : ''}
        </button>
      )}
    </fieldset>
  )
}
