import { useState } from 'preact/hooks'
import { BotonGuia } from '../guia/BotonGuia.tsx'
import { Anfitrion } from '../comun/Anfitrion.tsx'
import { Creditos } from '../comun/Creditos.tsx'
import { FICHAS, retrato } from '../comun/catalogo.ts'
import { Logo } from '../comun/Logo.tsx'
import { ultimaMesa } from '../comun/memoria.ts'
import { irAMesa, leerRegreso } from '../comun/regreso.ts'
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
  const [anterior] = useState(ultimaMesa)
  // En un celular casi siempre se viene a jugar, no a poner el tablero.
  const [celular] = useState(() => matchMedia('(pointer: coarse) and (max-width: 560px), (pointer: coarse) and (max-height: 480px)').matches)
  const ir = (c: string) => { if (c.length === 4) location.assign(`/jugar?s=${c}`) }
  const poner = (v: string) => { const pegado = v.length > 4 ? leerRegreso(v) : null; if (pegado) { irAMesa(pegado); return } const c = v.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4); setCodigo(c); ir(c) }
  const entrar = (e: Event) => { e.preventDefault(); ir(codigo) }
  return (
    <main class="inicio">
      <section class="portada">
        <h1><Logo /></h1>
        <p class="lema">{LEMA}. De 2 a 8 personas, una tablet de tablero y tu celular de billetera.</p>
        <div class="acciones">
          {anterior && <a class="boton sol grande" href={`/jugar?s=${anterior}`}>Volver a la mesa {anterior}</a>}
          {celular ? <button class={`boton${anterior ? '' : ' sol grande'}`} onClick={() => setAbierto('unirse')}>Entrar con un código</button> : <>
            <a class={`boton${anterior ? '' : ' sol grande'}`} href="/tablero">Abrir el tablero</a>
            <button class="boton" onClick={() => setAbierto('unirse')}>Tengo un código</button>
          </>}
          <BotonGuia clase="boton" />
          <div class="acciones-enlaces">
            {celular && <a class="enlace" href="/tablero">Ser el tablero</a>}
            <button class="enlace" onClick={() => setAbierto('como')}>Cómo conectarse</button>
            <button class="enlace" onClick={() => setAbierto('creditos')}>Créditos</button>
          </div>
        </div>
      </section>
      <Anfitrion pose="baile" clase="portada-chuto" />
      <ul class="portada-fichas" aria-hidden="true">{ORDEN.map((id, i) => <li key={id} style={{ '--i': i }}><img src={retrato(id, (['oro', 'pintado', 'plata'] as const)[i % 3]!)} alt="" /></li>)}</ul>
      {abierto && (
        <div class="velo" onClick={e => e.target === e.currentTarget && setAbierto(null)}>
          <section class="papel" role="dialog" aria-modal="true" aria-label={abierto === 'unirse' ? 'Entrar con código' : abierto === 'como' ? 'Cómo conectarse' : 'Créditos'}>
            {abierto === 'unirse' ? (
              <form onSubmit={entrar}>
                <h2>Código de la mesa</h2>
                <p>Son las cuatro letras o números que se ven en el tablero, debajo del QR.</p>
                <input class="codigo-entrada" value={codigo} autofocus maxLength={300} autocomplete="off" autocapitalize="characters" spellcheck={false} aria-label="Código de cuatro letras"
                  onInput={e => poner(e.currentTarget.value)} />
                <button class="boton rojo" disabled={codigo.length !== 4}>Entrar</button>
              </form>
            ) : abierto === 'creditos' ? <Creditos /> : (
              <>
                <h2>Cómo conectarse</h2>
                <ol class="pasos">{PASOS.map(([t, x]) => <li key={t}><b>{t}</b><span>{x}</span></li>)}</ol>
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
