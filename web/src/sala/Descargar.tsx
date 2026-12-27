import { useState } from 'preact/hooks'
import { aparato, descarga, descargar, esAplicacion } from '../comun/aplicacion.ts'
import { Icono } from '../comun/Icono.tsx'

const A_MANO = {
  android: ['Abre esta página en Chrome. Si llegaste desde WhatsApp u otra aplicación, toca ⋮ y elige «Abrir en Chrome».', 'Toca ⋮ arriba a la derecha y elige «Instalar aplicación». Si solo dice «Agregar a la pantalla principal», tócalo y elige «Instalar».', 'Ábrela desde su ícono: queda junto a tus otras aplicaciones.'],
  iphone: ['Abre esta página en Safari.', 'Toca el botón Compartir, el cuadrado con la flecha hacia arriba.', 'Elige «Agregar a inicio» y toca «Agregar».', 'Ábrela desde su ícono: ya no se ve la barra de Safari.'],
  otro: ['Abre esta página en Chrome o en Edge.', 'En la barra de la dirección, toca el ícono de instalar.', 'Ábrela desde su ícono, en su propia ventana.'],
}

/** Deja PERUPOLY instalada como aplicación. Dentro de la aplicación ya no aparece. */
export function Descargar() {
  const [pasos, setPasos] = useState(false), estado = descarga.value
  if (esAplicacion) return null
  return <>
    <button type="button" class="descargar" disabled={estado === 'bajando'} onClick={() => void descargar().then(ok => { if (!ok) setPasos(true) })}>
      <img src="/icono-192.png" width="46" height="46" alt="" />
      <span><b>{estado === 'hecha' ? 'Aplicación instalada' : estado === 'bajando' ? 'Instalando' : 'Descargar aplicación'}</b><small>{estado === 'hecha' ? 'Ábrela desde su ícono' : 'Pantalla completa y sin navegador'}</small></span>
      <Icono nombre={estado === 'hecha' ? 'listo' : 'descarga'} tam={26} />
    </button>
    {pasos && <div class="velo" onClick={e => e.target === e.currentTarget && setPasos(false)}>
      <section class="papel" role="dialog" aria-modal="true" aria-label="Descargar aplicación">
        <h2>Descargar aplicación</h2>
        <ol class="pasos cortos">{A_MANO[aparato].map(t => <li key={t}><span>{t}</span></li>)}</ol>
        <button type="button" class="boton rojo" onClick={() => setPasos(false)}>Entendido</button>
      </section></div>}
  </>
}
