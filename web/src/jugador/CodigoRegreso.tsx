import { useEffect, useState } from 'preact/hooks'
import { copiar, enlaceDeRegreso } from '../comun/regreso.ts'
import { Icono } from './iconos.tsx'

/** El código que devuelve a cada quien su asiento, grande y con su botón para guardarlo. */
export function CodigoRegreso({ sala, asiento, pin, alCopiar, alCerrar }: { sala: string; asiento: string | null; pin: string | null; alCopiar?: () => void; alCerrar?: () => void }) {
  const [estado, setEstado] = useState<'listo' | 'copiado' | 'fallo'>('listo')
  useEffect(() => {
    if (estado === 'listo') return
    const t = setTimeout(() => { setEstado('listo'); if (estado === 'copiado') alCopiar?.() }, 1800)
    return () => clearTimeout(t)
  }, [estado])
  if (!pin || !asiento) return null
  // El enlace lleva el asiento: abrirlo devuelve a la partida sin escribir nada.
  const guardar = () => void copiar(`PERUPOLY. Mi código para volver: ${sala} ${pin}\n${enlaceDeRegreso(sala, asiento, pin)}`).then(bien => setEstado(bien ? 'copiado' : 'fallo'))
  return (
    <section class="regreso" aria-label="Tu código para volver">
      <p>{estado === 'fallo' ? <span>No se pudo copiar. Anota: mesa <strong>{sala}</strong> y tu PIN</span> : <span>{alCerrar ? 'Mesa ' : 'Para volver: mesa '}<strong>{sala}</strong> y tu PIN{alCerrar ? ' secreto' : ''}</span>}{alCerrar && <button type="button" aria-label="Cerrar" onClick={alCerrar}><Icono nombre="cerrar" tam={18} /></button>}</p>
      <div>
        <b aria-label={pin.split('').join(' ')}>{pin.split('').map((n, i) => <i key={i} aria-hidden="true">{n}</i>)}</b>
        <button type="button" class="boton oscuro" onClick={guardar}><Icono nombre={estado === 'copiado' ? 'listo' : 'copiar'} tam={20} /><span aria-live="polite">{estado === 'copiado' ? 'Copiado' : 'Copiar'}</span></button>
      </div>
      <small>Es solo tuyo: no lo compartas.</small>
    </section>
  )
}

const VISTO = 'perupoly.codigo-visto'
/** Al empezar la partida se ofrece una vez, hasta que se copia o se cierra. */
export function RecordarCodigo({ sala, asiento, pin }: { sala: string; asiento: string; pin: string | null }) {
  const clave = `${sala}-${pin}`
  const [visto, setVisto] = useState(() => { try { return localStorage.getItem(VISTO) === clave } catch { return false } })
  if (visto || !pin) return null
  const cerrar = () => { setVisto(true); try { localStorage.setItem(VISTO, clave) } catch { /* modo privado: vuelve a salir al recargar */ } }
  return <CodigoRegreso sala={sala} asiento={asiento} pin={pin} alCopiar={cerrar} alCerrar={cerrar} />
}
