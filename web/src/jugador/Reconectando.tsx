import { useEffect, useState } from 'preact/hooks'
import type { MesaCelular } from '../comun/contrato.ts'
import { Anfitrion } from '../comun/Anfitrion.tsx'
import { CodigoRegreso } from './CodigoRegreso.tsx'
import { Icono } from './iconos.tsx'

/** Un corte corto solo muestra una banda. Si dura, dice que el asiento está guardado y qué se puede hacer. */
export function Reconectando({ mesa, sala }: { mesa: MesaCelular; sala: string }) {
  const [largo, setLargo] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setLargo(true), 6000)
    return () => clearTimeout(t)
  }, [])
  if (!largo) return <p class="banda-conexion" role="status"><Icono nombre="sinconexion" tam={18} />Volviendo a la mesa</p>
  return (
    <div class="corte" role="alertdialog" aria-label="Se fue la conexión">
      <Anfitrion pose="piensa" quien="ella" />
      <h2>Se fue la conexión</h2>
      <p>{mesa.yo.value ? 'Tu asiento, tu dinero y tus cartas están guardados. Entrarás solo cuando vuelva.' : 'Entrarás solo cuando vuelva.'}</p>
      <CodigoRegreso sala={sala} pin={mesa.pin.value} />
      <div class="par">
        {mesa.yo.value && <button type="button" class="boton contorno" onClick={() => { location.href = '/jugar' }}>Salir</button>}
        <button type="button" class="boton accion" onClick={() => location.reload()}>Reintentar</button>
      </div>
    </div>
  )
}
