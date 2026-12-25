import { useState } from 'preact/hooks'
import { Anfitrion } from '../comun/Anfitrion.tsx'
import { Creditos } from '../comun/Creditos.tsx'
import { FICHAS, retrato } from '../comun/catalogo.ts'
import { Logo } from '../comun/Logo.tsx'
import { LEMA } from '../comun/marca.ts'
import './sala.css'

const ORDEN = ['totora', 'torito', 'caballo', 'alpaca', 'gallito', 'mototaxi', 'cajon', 'sombrero']
const PASOS = [
  ['Pon el tablero', 'Abre esta página en la tablet, o en un celular, y toca Abrir el tablero.'],
  ['Que entren todos', 'Cada quien escanea el QR con su celular. No se instala nada.'],
  ['Elige tu ficha', 'A color, dorada o plateada. Tu nombre y tu color te acompañan en toda la partida.'],
  ['Juega desde tu mano', 'Lanzas los dados deslizando el dedo, compras, pujas y negocias. El tablero lo muestra para todos.'],
] as const

export default function Inicio() {
  const [codigo, setCodigo] = useState('')
  const [abierto, setAbierto] = useState<'unirse' | 'como' | 'creditos' | null>(null)
  const entrar = (e: Event) => {
    e.preventDefault()
    if (codigo.length === 4) location.assign(`/jugar?s=${codigo}`)
  }
  return (
    <main class="inicio">
      <section class="portada">
        <h1><Logo /></h1>
        <p class="lema">{LEMA}. De 2 a 8 personas, una tablet de tablero y tu celular de billetera.</p>
        <div class="acciones">
          <a class="boton sol grande" href="/tablero">Abrir el tablero</a>
          <button class="boton" onClick={() => setAbierto('unirse')}>Tengo un código</button>
          <div class="acciones-enlaces">
            <button class="enlace" onClick={() => setAbierto('como')}>Cómo se juega</button>
            <button class="enlace" onClick={() => setAbierto('creditos')}>Créditos</button>
          </div>
        </div>
      </section>
      <Anfitrion pose="baile" clase="portada-chuto" />
      <ul class="portada-fichas" aria-hidden="true">{ORDEN.map((id, i) => <li key={id} style={{ '--i': i }}><img src={retrato(id, (['oro', 'pintado', 'plata'] as const)[i % 3]!)} alt="" /></li>)}</ul>
      {abierto && (
        <div class="velo" onClick={e => e.target === e.currentTarget && setAbierto(null)}>
          <section class="papel" role="dialog" aria-modal="true" aria-label={abierto === 'unirse' ? 'Entrar con código' : abierto === 'como' ? 'Cómo se juega' : 'Créditos'}>
            {abierto === 'unirse' ? (
              <form onSubmit={entrar}>
                <h2>Código de la mesa</h2>
                <p>Son las cuatro letras o números que se ven en el tablero, debajo del QR.</p>
                <input class="codigo-entrada" value={codigo} autofocus maxLength={4} autocomplete="off" autocapitalize="characters" spellcheck={false} aria-label="Código de cuatro letras"
                  onInput={e => setCodigo(e.currentTarget.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))} />
                <button class="boton rojo" disabled={codigo.length !== 4}>Entrar</button>
              </form>
            ) : abierto === 'creditos' ? <Creditos /> : (
              <>
                <h2>Cómo se juega</h2>
                <ol class="pasos">{PASOS.map(([t, x]) => <li key={t}><b>{t}</b><span>{x}</span></li>)}</ol>
                <p>Gana quien queda en pie cuando los demás quiebran, o quien tenga más patrimonio si ponen límite de tiempo.</p>
              </>
            )}
            <button class="enlace" onClick={() => setAbierto(null)}>Cerrar</button>
          </section>
        </div>
      )}
      <span class="solo-lectores">{FICHAS.length} fichas para elegir</span>
    </main>
  )
}
