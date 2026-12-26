/**
 * Lo que distingue a las salas en línea de las mesas de casa. En casa el código lleva cuatro letras y lo pone la pantalla
 * grande; en línea son seis números y la partida vive en el servidor.
 */
export const LARGO_SALA = 6
export const esSalaEnLinea = (codigo: string): boolean => /^[1-9]\d{5}$/.test(codigo)
/** `482 915`: se dicta y se lee mejor en dos partes. */
export const codigoLegible = (codigo: string): string => (esSalaEnLinea(codigo) ? `${codigo.slice(0, 3)} ${codigo.slice(3)}` : codigo)
export const rutaDeSala = (codigo: string): string => `/linea?s=${codigo}`
export const enlaceDeSala = (codigo: string): string => `${location.origin}${rutaDeSala(codigo)}`

/** Lo que escribió o pegó alguien: seis números sueltos, con espacio, o el enlace de invitación entero. */
export function leerSala(texto: string): string | null {
  const suelto = texto.replace(/[\s·.-]/g, '')
  if (esSalaEnLinea(suelto)) return suelto
  return /[?&]s=([1-9]\d{5})(?!\d)/.exec(texto)?.[1] ?? null
}

const TOPE = 9_000

/** Pide al servidor una sala nueva y devuelve su código. */
export function crearSala(url = `${location.protocol === 'https:' ? 'wss:' : 'ws:'}//${location.host}/ws`): Promise<string> {
  return new Promise((bien, mal) => {
    const ws = new WebSocket(url)
    const fallar = (motivo: string) => { clearTimeout(tope); ws.close(); mal(new Error(motivo)) }
    const tope = setTimeout(() => fallar('El servidor no respondió. Revisa tu internet e intenta de nuevo.'), TOPE)
    ws.onopen = () => ws.send(JSON.stringify({ t: 'crear' }))
    ws.onerror = () => fallar('No hay conexión con el servidor. Revisa tu internet e intenta de nuevo.')
    ws.onclose = () => fallar('Se cortó la conexión. Intenta de nuevo.')
    ws.onmessage = e => {
      const m = JSON.parse(String(e.data)) as { t?: string; sala?: string }
      if (m.t === 'creada' && m.sala) { clearTimeout(tope); ws.onclose = null; ws.close(); bien(m.sala) }
      else if (m.t === 'lleno') fallar('Hay demasiadas salas abiertas ahora. Intenta en unos minutos.')
    }
  })
}
