import { signal } from '@preact/signals'

/** Pantalla completa y echada, donde el navegador deja (Android). En iPhone la persona gira el celular. */
type Pantalla = ScreenOrientation & { lock?: (o: string) => Promise<void> }
export const puedeLlenar = typeof document !== 'undefined' && !!document.fullscreenEnabled
export const enPantallaLlena = signal(false)
if (typeof document !== 'undefined') document.addEventListener('fullscreenchange', () => { enPantallaLlena.value = !!document.fullscreenElement })

/** Hay que llamarla desde un toque. Nunca falla: si no se puede, el juego sigue igual. */
export async function aPantallaLlena(si = true): Promise<void> {
  try {
    if (!si) return void (document.fullscreenElement && await document.exitFullscreen())
    if (!puedeLlenar) return
    if (!document.fullscreenElement) await document.documentElement.requestFullscreen({ navigationUI: 'hide' })
    await (screen.orientation as Pantalla).lock?.('landscape')
  } catch { /* el navegador no quiso */ }
}
/** En un celular se propone solo; en una tablet o una laptop ya se ve bien. */
export const esCelular = (): boolean => matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 600
