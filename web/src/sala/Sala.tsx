import { useState } from 'preact/hooks'
import { colorDe } from '../comun/catalogo.ts'
import { Icono } from '../comun/Icono.tsx'
import { Logo } from '../comun/Logo.tsx'
import type { MesaTablero } from '../comun/contrato.ts'
import { Disco } from '../tablero/Placas.tsx'
import { Qr } from './Qr.tsx'
import { Reglas } from './Reglas.tsx'
import './sala.css'

export function Sala({ mesa, alEmpezar }: { mesa: MesaTablero; alEmpezar: () => void }) {
  const { asientos, sala, config } = mesa.info.value
  const enlaces = mesa.enlaces.value
  const [cual, setCual] = useState(0)
  const [reglas, setReglas] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const enlace = enlaces[Math.min(cual, enlaces.length - 1)]
  const faltan = Math.max(0, 2 - asientos.length)

  const empezar = () => {
    const motivo = mesa.empezar()
    setError(motivo)
    if (!motivo) alEmpezar()
  }

  return (
    <main class={`sala${reglas ? ' con-reglas' : ''}`}>
      <section class="invitacion" aria-label="Entrar a la partida">
        <h1><Logo forma="lado" /></h1>
        <div class="invitacion-qr">
          {enlace ? <Qr texto={enlace} titulo={`Código QR para entrar a la mesa ${sala}`} /> : <p class="espera">{mesa.conexion.value === 'caida' ? 'No encuentro el servidor del juego. Revisa que siga abierto.' : 'Preparando la mesa…'}</p>}
        </div>
        <p class="invitacion-ayuda">Escanea con tu celular o entra con este código</p>
        <b class="invitacion-codigo" aria-label={`Código ${sala}`}>{sala || '····'}</b>
        {enlaces.length > 1 && <button class="enlace" onClick={() => setCual((cual + 1) % enlaces.length)}>¿No abre? Probar otra dirección ({cual + 1} de {enlaces.length})</button>}
      </section>

      <header class="sala-titulo">
        <h2>{faltan === 2 ? 'Esperando jugadores' : faltan === 1 ? 'Falta una persona más' : `${asientos.length} en la mesa`}</h2>
        <button class="boton oscuro" onClick={() => setReglas(!reglas)} aria-expanded={reglas}><Icono nombre={reglas ? 'cerrar' : 'ajustes'} tam={24} />{reglas ? 'Cerrar' : 'Reglas'}</button>
      </header>

      {reglas && <Reglas config={config} configurar={c => mesa.configurar(c)} />}

      <footer class="sala-pie">
        <ol class={`asientos${asientos.length > 5 ? ' llena' : ''}`} aria-label="Jugadores">
          {Array.from({ length: 8 }, (_, i) => {
            const a = asientos[i]
            if (!a) return <li key={`v${i}`} class={`asiento vacio${i === asientos.length ? ' sigue' : ''}`}><i aria-hidden="true">{i + 1}</i></li>
            const c = colorDe(a.color)
            return (
              <li key={a.id} class={`asiento${a.conectado ? '' : ' lejos'}`} style={{ '--c': c.hex, '--t': c.tinta }}>
                <Disco asiento={a} />
                <b>{a.nombre}</b>
                <button class="asiento-sacar" onClick={() => mesa.sacarDeSala(a.id)} aria-label={`Sacar a ${a.nombre}`}><Icono nombre="cerrar" tam={18} /></button>
              </li>
            )
          })}
        </ol>
        <div class="sala-empezar">
          <button class="boton accion grande" disabled={faltan > 0} onClick={empezar}>Empezar partida</button>
          <p role="status">{error ?? (faltan ? 'De 2 a 8 personas' : 'El turno se sortea con los dados')}</p>
        </div>
      </footer>
    </main>
  )
}
