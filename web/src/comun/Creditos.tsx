import { useEffect, useState } from 'preact/hooks'

interface Credito { casilla: number; archivo: string; autor: string; licencia: string; enlaceLicencia: string; pagina: string }

/** Autores y licencias de las fotos y del mapa. Lo piden las licencias libres y es lo justo. */
export function Creditos() {
  const [lista, setLista] = useState<Credito[] | null>(null)
  useEffect(() => { void fetch('/impreso/creditos.json').then(r => r.json()).then((x: Credito[]) => setLista(x)).catch(() => setLista([])) }, [])
  return (
    <>
      <h2>Créditos</h2>
      <p>Las fotos son de Wikimedia Commons, recortadas para el juego. Las láminas que usan fotos CC BY-SA se comparten con esa misma licencia.</p>
      <ul class="creditos">
        {lista?.map(c => (
          <li key={c.casilla}>
            <a href={c.pagina} target="_blank" rel="noreferrer">{c.archivo.replace(/\.jpe?g$/i, '')}</a>
            <span>{c.autor}, {c.enlaceLicencia ? <a href={c.enlaceLicencia} target="_blank" rel="noreferrer">{c.licencia}</a> : c.licencia}</span>
          </li>
        ))}
        <li><a href="https://registry.opendata.aws/terrain-tiles/" target="_blank" rel="noreferrer">Relieve del Perú</a><span>Terrain Tiles: SRTM, GMTED2010 y ETOPO1</span></li>
        <li><a href="https://www.naturalearthdata.com/" target="_blank" rel="noreferrer">Límites y ríos</a><span>Natural Earth, dominio público</span></li>
        <li><a href="https://fonts.google.com/specimen/Archivo" target="_blank" rel="noreferrer">Letra Archivo</a><span>Omnibus-Type, SIL Open Font License</span></li>
        <li><a href="https://fonts.google.com/specimen/Figtree" target="_blank" rel="noreferrer">Letra Figtree</a><span>Erik Kennedy, SIL Open Font License</span></li>
        <li><a href="https://phosphoricons.com/" target="_blank" rel="noreferrer">Phosphor Icons</a><span>Phosphor Icons, licencia MIT</span></li>
      </ul>
    </>
  )
}
