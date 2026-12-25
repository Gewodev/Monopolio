import type { JSX } from 'preact'

/** Iconos propios, trazo de 2 px sobre cuadrícula de 24. Sin emojis. */
const TRAZOS = {
  turno: <><rect x="3" y="3" width="18" height="18" rx="4" /><circle cx="8.5" cy="8.5" r="1.3" /><circle cx="12" cy="12" r="1.3" /><circle cx="15.5" cy="15.5" r="1.3" /></>,
  dinero: <><rect x="2" y="6" width="20" height="12" rx="2" /><circle cx="12" cy="12" r="2.6" /></>,
  propiedad: <><path d="M3 11l9-7 9 7" /><path d="M5 10v10h14V10" /><path d="M10 20v-5h4v5" /></>,
  tratos: <><path d="M4 8h13l-3-3" /><path d="M20 16H7l3 3" /></>,
  gente: <><circle cx="9" cy="8" r="3.2" /><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6" /><circle cx="17" cy="9" r="2.5" /><path d="M16 14c2.8 0 5 2.2 5 5" /></>,
  ajustes: <><circle cx="12" cy="12" r="3" /><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1" /></>,
  cerrar: <path d="M6 6l12 12M18 6L6 18" />,
  flecha: <path d="M9 6l6 6-6 6" />,
  martillo: <><path d="M14 4l6 6-3 3-6-6z" /><path d="M4 20l7-7" /></>,
  escudo: <path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z" />,
  alerta: <><path d="M12 4l9 16H3z" /><path d="M12 10v4M12 17v.5" /></>,
  reloj: <><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></>,
  bolsa: <><path d="M5 8h14l-1 12H6z" /><path d="M9 8V6a3 3 0 0 1 6 0v2" /><circle cx="12" cy="14" r="2" /></>,
  mano: <><path d="M3 12l4-4 4 2 4-3 6 3" /><path d="M7 14l4 4a2 2 0 0 0 3 0l4-4" /><path d="M3 12l3 3" /></>,
  bandera: <><path d="M5 21V4" /><path d="M5 4h11l-2 4 2 4H5" /></>,
} satisfies Record<string, JSX.Element>

export type NombreIcono = keyof typeof TRAZOS

export function Icono({ nombre, tam = 24 }: { nombre: NombreIcono; tam?: number }) {
  return (
    <svg class="icono" width={tam} height={tam} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      {TRAZOS[nombre]}
    </svg>
  )
}
