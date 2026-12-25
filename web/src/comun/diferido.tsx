import type { ComponentType, JSX } from 'preact'
import { useEffect, useState } from 'preact/hooks'

/** Componente que se descarga la primera vez que se muestra. */
export function diferido<P extends object>(cargar: () => Promise<ComponentType<P>>, respaldo: JSX.Element | ((p: P) => JSX.Element)): (p: P) => JSX.Element {
  let Listo: ComponentType<P> | null = null
  return p => {
    const [, avisar] = useState(Listo !== null)
    useEffect(() => {
      if (Listo) return
      let vivo = true
      void cargar().then(C => { Listo = C; if (vivo) avisar(true) }, () => { /* sin 3D: queda el respaldo */ })
      return () => { vivo = false }
    }, [])
    return Listo ? <Listo {...p} /> : typeof respaldo === 'function' ? respaldo(p) : respaldo
  }
}
