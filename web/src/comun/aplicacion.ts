import { signal } from '@preact/signals'
import { useEffect, useRef } from 'preact/hooks'

/**
 * PERUPOLY como aplicación. En Android, Chrome la instala de verdad: queda en el cajón de aplicaciones, con su ícono,
 * y abre en su propia ventana y sin botones del sistema. En iPhone solo se puede desde Compartir, así que se explica.
 */
interface PedidoInstalar extends Event { prompt(): Promise<{ outcome: 'accepted' | 'dismissed' }> }
let pedido: PedidoInstalar | null = null

const modo = (m: string): boolean => matchMedia(`(display-mode: ${m})`).matches
/** Ya está abierta como aplicación, no como página. */
export const esAplicacion: boolean = typeof window !== 'undefined' && (modo('fullscreen') || modo('standalone') || (navigator as { standalone?: boolean }).standalone === true)

/** `lista`: un toque la instala. `a-mano`: el navegador no lo ofrece y hay que explicar cómo. `hecha`: recién instalada. */
export const descarga = signal<'a-mano' | 'lista' | 'bajando' | 'hecha'>('a-mano')
export const aparato: 'iphone' | 'android' | 'otro' = typeof navigator === 'undefined' ? 'otro'
  : /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) ? 'iphone' : /Android/.test(navigator.userAgent) ? 'android' : 'otro'

/** Se llama al cargar la página: el navegador avisa una sola vez que se puede instalar. */
export function prepararAplicacion(): void {
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); pedido = e as PedidoInstalar; descarga.value = 'lista' })
  addEventListener('appinstalled', () => { pedido = null; descarga.value = 'hecha' })
  // Solo guarda el aviso de «sin internet»; con http en una red de casa el navegador no lo permite y no pasa nada
  if (import.meta.env.PROD && 'serviceWorker' in navigator) addEventListener('load', () => { void navigator.serviceWorker.register('/sw.js').catch(() => undefined) })
}

/** Devuelve `false` si hay que explicar cómo hacerlo a mano. */
export async function descargar(): Promise<boolean> {
  if (!pedido) return descarga.value === 'hecha'
  const p = pedido
  pedido = null // cada aviso del navegador sirve una vez
  descarga.value = 'bajando'
  const { outcome } = await p.prompt()
  if (outcome === 'dismissed') descarga.value = 'a-mano'
  return true
}

/** El gesto o botón de volver del celular hace lo que diga el juego en vez de cerrar la partida. */
export function useAtras(alVolver: () => void): void {
  const hacer = useRef(alVolver)
  hacer.current = alVolver
  useEffect(() => {
    const marcar = () => history.pushState({ partida: true }, '')
    const atras = () => { marcar(); hacer.current() }
    // Al recargar, la marca sigue ahí: no se apilan más
    if (!(history.state as { partida?: boolean } | null)?.partida) marcar()
    addEventListener('popstate', atras)
    return () => removeEventListener('popstate', atras)
  }, [])
}
