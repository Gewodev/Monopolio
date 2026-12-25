import { useEffect, useState } from 'preact/hooks'
import type { MesaCelular } from '../comun/contrato.ts'
import { Anfitrion } from '../comun/Anfitrion.tsx'
import { CodigoRegreso } from './CodigoRegreso.tsx'
import { Icono } from './iconos.tsx'

/** Un corte corto solo muestra una banda. Si dura, dice de quién es el problema, que el asiento está guardado y qué se puede hacer. */
export function Reconectando({ mesa, sala }: { mesa: MesaCelular; sala: string }) {
  const [largo, setLargo] = useState(false)
  useEffect(() => {
    if (largo) return
    const t = setTimeout(() => setLargo(true), 6000)
    return () => clearTimeout(t)
  }, [largo])
  if (!largo) return <p class="banda-conexion" role="status"><Icono nombre="sinconexion" tam={18} />Volviendo a la mesa</p>
  const yo = mesa.yo.value
  const [rotulo, texto] = !navigator.onLine ? ['Tu celular no tiene internet', 'Revisa el Wi-Fi o los datos.']
    : mesa.espera.value === 'continuar' ? ['Falta un toque', 'Toca «Continuar» en la pantalla grande.']
    : mesa.espera.value === 'terminada' ? ['La partida terminó', 'La pantalla grande está cerrada.']
    : mesa.conexion.value === 'sinTablero' ? ['La pantalla grande está cerrada', 'Ábrela otra vez para seguir.']
    : ['Se fue la conexión', 'La estamos buscando.']
  return (
    <div class="corte" role="alertdialog" aria-label={rotulo}>
      <Anfitrion pose="piensa" quien="ella" />
      <h2>{rotulo}</h2>
      <p>{texto} {yo ? 'Tu asiento, tu dinero y tus cartas están guardados: volverás solo.' : 'Entrarás solo cuando vuelva.'}</p>
      <CodigoRegreso sala={sala} asiento={yo} pin={mesa.pin.value} />
      <div class="par">
        {yo && <button type="button" class="boton contorno" onClick={() => mesa.salir()}>Salir</button>}
        <button type="button" class="boton accion" onClick={() => { setLargo(false); mesa.reintentar() }}>Reintentar</button>
      </div>
    </div>
  )
}
