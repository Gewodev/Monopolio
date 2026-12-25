import { useState } from 'preact/hooks'
import { BANCO, POZO, liquidable, totalDeuda, type Fase } from '@soles/motor'
import { Anfitrion } from '../comun/Anfitrion.tsx'
import { soles } from '../comun/catalogo.ts'
import { entregaDe, formasDeJuntar, porQueDebe } from './cuentas.ts'
import type { PropsEscena } from './Escenas.tsx'
import { Formas } from './Formas.tsx'
import { Icono } from './iconos.tsx'
import { Boton, Disco, Escena, tono } from './piezas.tsx'
import { nombreDe, opcion, unir } from './util.ts'

/** No alcanza para pagar: cuánto debo, cuánto tengo, cuánto falta y con qué juntarlo. */
export function Deuda(p: PropsEscena & { fase: Extract<Fase, { tipo: 'deuda' }> }) {
  const { mesa, vista, opciones, yo, asientos, jugar, alVolver, alTratar, fase } = p
  const [rendirse, setRendirse] = useState(false)
  const efectivo = vista.jugadores.find(j => j.id === yo)?.efectivo ?? 0, total = totalDeuda(fase)
  const faltan = Math.max(0, total - efectivo)
  const enviando = mesa.enviando.value
  const formas = formasDeJuntar(vista, opciones, faltan)
  const pagar = opcion(opciones, 'pagarDeuda'), quiebra = opcion(opciones, 'declararBancarrota'), tratar = opcion(opciones, 'proponerTrato')
  if (rendirse && quiebra) return <Quiebra {...p} seguir={() => setRendirse(false)} />
  const aQuien = unir(fase.partes.map(x => (x.a === BANCO ? 'el banco' : x.a === POZO ? 'el pozo' : nombreDe(vista, x.a, yo))))
  const acreedor = asientos.find(a => a.id === fase.partes[0]?.a)
  return (
    <Escena titulo={faltan ? 'No te alcanza' : 'Ya puedes pagar'} clase="deuda" alVolver={alVolver} mesa={mesa} saldo={soles(efectivo)} pie={<>
      <Boton clase="dinero principal" texto="Pagar" monto={pagar ? soles(total) : `Te faltan ${soles(faltan)}`} desactivado={!pagar} ocupado={enviando} alTocar={() => jugar({ tipo: 'pagarDeuda' })} />
      {!pagar && (tratar || quiebra) && <div class="par">
        {tratar && <button class="boton oscuro" type="button" onClick={alTratar}>Proponer trato</button>}
        {quiebra && <button class="boton contorno peligro" type="button" onClick={() => setRendirse(true)}>Quebrar</button>}
      </div>}
    </>}
      alLado={<section class={`cuenta${faltan ? '' : ' lista'}`}>
        <div class="cuenta-quien">{acreedor ? <Disco a={acreedor} tam={48} /> : <span class="cuenta-banco"><Icono nombre="banco" /></span>}<p><b>{porQueDebe(fase)}</b><span>para {aQuien}</span></p><Anfitrion pose={faltan ? 'pobre' : 'gana'} quien="ella" /></div>
        <dl>
          <div><dt>Debes</dt><dd>{soles(total)}</dd></div>
          <div><dt>Tienes</dt><dd>{soles(efectivo)}</dd></div>
          <div class="cuenta-falta"><dt>{faltan ? 'Te faltan' : 'Te quedan'}</dt><dd key={faltan}>{soles(faltan || efectivo - total)}</dd></div>
        </dl>
        <div class="cuenta-barra" role="progressbar" aria-label="Cuánto cubres" aria-valuemin={0} aria-valuemax={total} aria-valuenow={Math.min(total, efectivo)}><span style={{ transform: `scaleX(${Math.min(1, efectivo / total)})` }} /></div>
      </section>}>
      {quiebra && <p class="cuenta-aviso">{formas.length ? `Aunque vendas e hipoteques todo, llegas a ${soles(liquidable(vista, yo))}.` : 'No te queda nada por vender ni hipotecar.'} Te queda proponer un trato o quebrar.</p>}
      {formas.length > 0 && <Formas titulo={faltan ? 'Junta lo que falta' : 'También puedes'} formas={formas} faltan={faltan} vista={vista} ocupado={enviando} jugar={jugar} />}
    </Escena>
  )
}

/** Antes de quebrar: qué se entrega, a quién y en qué puesto se termina. */
function Quiebra({ mesa, vista, yo, asientos, jugar, fase, seguir }: PropsEscena & { fase: Extract<Fase, { tipo: 'deuda' }>; seguir: () => void }) {
  const e = entregaDe(vista, fase)
  const cobran = unir(e.cobran.map(id => nombreDe(vista, id, yo)))
  const cartas = e.hereda ? `Pasan a ${cobran}` : vista.config.subastas ? 'Vuelven al banco y se subastan' : 'Vuelven al banco'
  return (
    <Escena titulo="¿Te declaras en quiebra?" clase="quiebra" alVolver={seguir} mesa={mesa} estilo={tono(asientos.find(a => a.id === yo))} pie={<>
      <button class="boton accion principal" type="button" onClick={seguir}>Seguir jugando</button>
      <button class="boton contorno peligro" type="button" disabled={mesa.enviando.value} onClick={() => jugar({ tipo: 'declararBancarrota' })}>Sí, quebrar y salir</button>
    </>}
      alLado={<div class="quiebra-figura"><Anfitrion pose="pobre" quien="pareja" /><p>Sales de la partida en el puesto <b>{e.puesto}</b> de {vista.jugadores.length}. No se puede deshacer.</p></div>}>
      <section class="entrega"><h2>Esto es lo que entregas</h2>
        <ul>
          <li><Icono nombre="dinero" /><span><b>Tu dinero</b><small>{cobran ? `Para ${cobran}` : 'Para el banco'}{e.dinero > (vista.jugadores.find(j => j.id === yo)?.efectivo ?? 0) ? ', con lo que da vender tus casas' : ''}</small></span><strong>{soles(e.dinero)}</strong></li>
          <li><Icono nombre="cartas" /><span><b>Tus cartas</b><small>{e.cartas.length ? cartas : 'No tienes'}</small></span><strong>{e.cartas.length}</strong></li>
          {e.salvos > 0 && <li><Icono nombre="llave" /><span><b>Salir libre</b><small>{e.hereda ? `Para ${cobran}` : 'Vuelve a su mazo'}</small></span><strong>{e.salvos}</strong></li>}
        </ul>
      </section>
    </Escena>
  )
}
