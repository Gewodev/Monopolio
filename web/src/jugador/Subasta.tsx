import { useEffect, useRef, useState } from 'preact/hooks'
import { economia, minimoPuja, propiedad, type Fase } from '@soles/motor'
import { Anfitrion } from '../comun/Anfitrion.tsx'
import { Titulo } from '../comun/Cartas.tsx'
import type { MesaCelular } from '../comun/contrato.ts'
import { soles } from '../comun/catalogo.ts'
import { avance, formasDeJuntar, ofertas } from './cuentas.ts'
import type { PropsEscena } from './Escenas.tsx'
import { Formas } from './Formas.tsx'
import { Icono } from './iconos.tsx'
import { Disco, Escena, fotoViva, tono } from './piezas.tsx'
import { cobraHoy, opcion } from './util.ts'

/** Mientras otro sube la oferta, los montos cambian bajo el dedo: un instante sin tocar evita ofrecer de más. */
const RESPIRO = 500

/** Subasta en vivo. Cada botón dice la oferta completa y, debajo, cuánto sube. */
export function Subasta({ mesa, vista, opciones, yo, asientos, jugar, alVolver, abrir, fase }: PropsEscena & { fase: Extract<Fase, { tipo: 'subasta' }> }) {
  const [juntando, setJuntando] = useState(false)
  const [quieto, setQuieto] = useState(false)
  const pujar = opcion(opciones, 'pujar'), retirar = opcion(opciones, 'retirarse')
  const { objeto: obj, puja } = fase
  const p = propiedad(obj.casilla)
  const lider = asientos.find(a => a.id === fase.lider)
  const gano = fase.lider === yo
  const enviando = mesa.enviando.value
  const efectivo = vista.jugadores.find(j => j.id === yo)?.efectivo ?? 0
  const minimo = minimoPuja(fase)
  const formas = formasDeJuntar(vista, opciones, Math.max(0, minimo - efectivo))
  const corto = !gano && !pujar
  const verFormas = (juntando || corto) && formas.length > 0 && !gano
  const visto = useRef(puja)
  useEffect(() => {
    if (visto.current === puja) return
    visto.current = puja
    if (gano) return
    setQuieto(true)
    const t = setTimeout(() => setQuieto(false), RESPIRO)
    return () => { clearTimeout(t); setQuieto(false) }
  }, [puja])

  const terreno = obj.clase === 'propiedad'
  const { serie, tiene, completa } = avance(vista, p.id, [], yo)
  return (
    <Escena titulo="Subasta" clase="subasta" alVolver={alVolver} mesa={mesa} saldo={soles(efectivo)} estilo={{ ...tono(lider), '--g': serie.color }} pie={<>
      {pujar
        ? <div class="ofertas" role="group" aria-label="Tu oferta">{ofertas(puja, pujar.minimo, pujar.maximo).map((m, i) => (
          <button key={i} class={`boton ${i ? 'oscuro' : 'dinero'}`} type="button" disabled={enviando || quieto} onClick={() => jugar({ tipo: 'pujar', monto: m })}>
            <b>{soles(m)}</b><small>{puja ? `sube ${m - puja}` : i ? 'para abrir' : 'lo mínimo'}</small>
          </button>
        ))}</div>
        : <p class="nota">{gano ? 'Vas ganando. Ahora deciden los demás.' : formas.length ? `Te faltan ${soles(minimo - efectivo)} para superar la oferta. Junta dinero o retírate.` : 'No te alcanza para superar la oferta.'}</p>}
      {!gano && <div class="par">
        {pujar && formas.length > 0 && <button class="boton oscuro" type="button" aria-pressed={juntando} onClick={() => setJuntando(x => !x)}>{juntando ? 'Ver la subasta' : 'Juntar dinero'}</button>}
        {retirar && <button class="boton contorno" type="button" disabled={enviando} onClick={() => jugar(retirar)}>Retirarme</button>}
      </div>}
    </>}
      alLado={<button type="button" class="lote" aria-label={`Ver la carta de ${p.nombre}`} onClick={() => abrir(p.id, [p.id])}>
        <img class="lote-foto" {...fotoViva(p.id)} alt="" />
        {terreno && <span class="lote-carta" aria-hidden="true"><Titulo id={p.id} /></span>}
        <span class="lote-dato">
          <b>{terreno ? p.nombre : obj.clase === 'hotel' ? 'Último hotel' : 'Última casa'}</b>
          {terreno
            ? <><span class="lote-precio">Precio <strong>{soles(p.precio)}</strong></span><span>Cobra {cobraHoy(vista, p.id)}</span><span class={completa ? 'completa' : ''}>{completa ? `Completas ${serie.nombre}` : `Tendrías ${tiene} de ${serie.ids.length} en ${serie.nombre}`}</span></>
            : <span>El banco ya no tiene más. La pidieron para {p.nombre}.</span>}
        </span>
      </button>}>
      {verFormas
        ? <Formas titulo={corto ? `Junta ${soles(minimo - efectivo)}` : 'Junta dinero para ofrecer más'} formas={formas} faltan={Math.max(0, minimo - efectivo)} vista={vista} ocupado={enviando} jugar={jugar} />
        : <div class={`oferta${lider ? ' con-lider' : ''}`} aria-live="polite">
          {lider ? <Disco a={lider} tam={92} /> : <Anfitrion pose="remate" quien="el" />}
          <div>
            <p>{gano ? 'Vas ganando con' : lider ? `${lider.nombre} ofrece` : 'Nadie ofrece todavía. Empieza en'}</p>
            <strong key={puja}>{soles(puja || economia.subastaMinima)}</strong>
            {terreno && puja > 0 && <p class="oferta-ref">{puja === p.precio ? 'Igual que su precio' : puja < p.precio ? `${soles(p.precio - puja)} menos que su precio` : `${soles(puja - p.precio)} más que su precio`}</p>}
          </div>
          <Martillazo mesa={mesa} />
        </div>}
      <ul class="postores" aria-label="En la subasta">
        {vista.jugadores.filter(j => j.activo).map(j => {
          const dentro = fase.enPie.includes(j.id), manda = fase.lider === j.id
          return <li key={j.id} class={manda ? 'manda' : dentro ? '' : 'salio'} style={tono(asientos.find(x => x.id === j.id))}>
            <Disco a={asientos.find(x => x.id === j.id)} tam={40} /><b>{j.id === yo ? 'Tú' : j.nombre}</b><small>{manda ? 'Va ganando' : dentro ? soles(j.efectivo) : 'Se retiró'}</small></li>
        })}
      </ul>
    </Escena>
  )
}

/** Los últimos segundos se cantan: a la una, a las dos y a las tres. */
function Martillazo({ mesa }: { mesa: MesaCelular }) {
  const vence = mesa.vence.value
  const [quedan, setQuedan] = useState(Infinity)
  useEffect(() => {
    if (vence === null) { setQuedan(Infinity); return }
    const medir = () => setQuedan(Math.max(0, vence - Date.now()))
    medir()
    const t = setInterval(medir, 200)
    return () => clearInterval(t)
  }, [vence])
  if (quedan > 6000) return null
  const canto = quedan > 4000 ? '¡A la una!' : quedan > 2000 ? '¡A las dos!' : '¡A las tres!'
  return <b class="canto" key={canto}><Icono nombre="martillo" tam={22} />{canto}</b>
}
