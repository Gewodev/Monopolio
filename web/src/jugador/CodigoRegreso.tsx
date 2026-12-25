import { useEffect, useState } from 'preact/hooks'
import { Icono } from './iconos.tsx'

async function copiar(texto: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(texto)
    return true
  } catch {
    // Sin https (la laptop en la mesa) el navegador no presta el portapapeles: se copia a la antigua.
    const campo = document.createElement('textarea')
    campo.value = texto
    campo.style.cssText = 'position:fixed;opacity:0;font-size:16px'
    document.body.append(campo)
    campo.select()
    try { return document.execCommand('copy') } catch { return false } finally { campo.remove() }
  }
}

/** El código que devuelve a cada quien su asiento, grande y con su botón para guardarlo. */
export function CodigoRegreso({ sala, pin, alCopiar, alCerrar }: { sala: string; pin: string | null; alCopiar?: () => void; alCerrar?: () => void }) {
  const [estado, setEstado] = useState<'listo' | 'copiado' | 'fallo'>('listo')
  useEffect(() => {
    if (estado === 'listo') return
    const t = setTimeout(() => { setEstado('listo'); if (estado === 'copiado') alCopiar?.() }, 1800)
    return () => clearTimeout(t)
  }, [estado])
  if (!pin) return null
  const guardar = () => void copiar(`PERUPOLY, mesa ${sala}. Mi código para volver: ${pin}\n${location.origin}/jugar?s=${sala}`).then(bien => setEstado(bien ? 'copiado' : 'fallo'))
  return (
    <section class="regreso" aria-label="Tu código para volver">
      <p>{estado === 'fallo' ? 'No se pudo copiar. Anótalo:' : 'Tu código para volver'}{alCerrar && <button type="button" aria-label="Cerrar" onClick={alCerrar}><Icono nombre="cerrar" tam={18} /></button>}</p>
      <div>
        <b aria-label={pin.split('').join(' ')}>{pin.split('').map((n, i) => <i key={i} aria-hidden="true">{n}</i>)}</b>
        <button type="button" class="boton oscuro" onClick={guardar}><Icono nombre={estado === 'copiado' ? 'listo' : 'copiar'} tam={20} /><span aria-live="polite">{estado === 'copiado' ? 'Copiado' : 'Copiar'}</span></button>
      </div>
    </section>
  )
}

const VISTO = 'perupoly.codigo-visto'
/** Al empezar la partida se ofrece una vez, hasta que se copia o se cierra. */
export function RecordarCodigo({ sala, pin }: { sala: string; pin: string | null }) {
  const clave = `${sala}-${pin}`
  const [visto, setVisto] = useState(() => { try { return localStorage.getItem(VISTO) === clave } catch { return false } })
  if (visto || !pin) return null
  const cerrar = () => { setVisto(true); try { localStorage.setItem(VISTO, clave) } catch { /* modo privado: vuelve a salir al recargar */ } }
  return <CodigoRegreso sala={sala} pin={pin} alCopiar={cerrar} alCerrar={cerrar} />
}
