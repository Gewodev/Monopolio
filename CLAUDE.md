# PERUPOLY (antes TUNANTE y «Soles y Solares»)

Juego de mesa digital de compra y alquiler de propiedades, ambientado en el Perú. Una tablet o celular es el tablero 3D; el celular de cada jugador es su billetera. Se juega en una misma mesa. Habla con el usuario en español.

**Antes de trabajar lee `docs/DISENO.md`**: tiene las decisiones, reglas, arquitectura e hitos. Para interfaz, tablero, cartas o imágenes, lee además `docs/especificacion/ESPECIFICACION.md`; es más reciente y manda en lo visual.

## Decidido por el usuario
- El tablero es una tablet o un celular. No hay PC en la mesa.
- Las jugadas se hacen desde cada celular; las animaciones se ven en el tablero.
- Estilo visual: juego de caja clásico y original, sin flores ni retablo. Fotos reales, casas verdes, hoteles rojos. Títulos verticales de 50 × 80 mm con su postal al lado; cartas de mazo horizontales.
- El personaje es una pareja huanca de la sierra, en 2D, amigable y animada (`web/src/arte/huancas.ts`, `<Anfitrion/>`): va en el tablero, las cartas, los billetes y las pantallas; nunca es una ficha ni un modelo 3D.
- Reglas clásicas completas: subasta, construcción pareja, hipoteca, comisaría, tratos, bancarrota. Configurables antes de empezar.
- Las fichas, casas y hoteles se modelan en Blender.
- Quiere nivel de juego de consola, algo más minimalista y muy dinámico: tipografía y botones nuevos, celular sin espacios vacíos ni textos cortados, jugadores alrededor del tablero sin bloques simples.
- Cada partida empieza con un sorteo: cada quien lanza y el número más alto va primero; quien empata vuelve a lanzar. Ese empate es solo del sorteo: la partida jamás termina empatada (`compararFinal`).
- Los intercambios están siempre abiertos, también en el turno de otro: no es una opción.
- Los dados se lanzan deslizando en el celular y caen en el tablero, con física realista y sin paredes invisibles; la cámara sigue la ficha casilla por casilla.
- Cartas y billetes con tamaño y proporción de la vida real, pero con diseño propio.
- Trabaja por versiones: entrega algo jugable, recibe comentarios, propone mejoras y las valida con el usuario antes de hacerlas.
- Quiere calidad alta de diseño y experiencia de uso. Usa las skills que apliquen si están instaladas: `blender`, `threejs`, `3dviz-pro-max`, `frontend-design`, `impeccable`, `animacion-ui`, `test-driven-development`.

## Pendiente de confirmar
- Si la tablet es Android o iPad. Cambia el hito 7 (ver "Conexión" en el diseño).

## Reglas del proyecto
- Es un juego original, aunque el usuario pida una copia idéntica. No usar el nombre, logo, mascota, tablero, precios, textos de tarjetas, tipografía ni fichas de Monopoly/Monopolio. Solo se comparte la mecánica.
- `datos/tablero.json` y `datos/tarjetas.json` son la única fuente de casillas, precios y tarjetas. Tras editarlos: `node datos/verificar.mjs`.
- El motor de reglas es TypeScript puro: sin DOM, red, reloj ni `Math.random` directo (el azar se inyecta).
- Todo movimiento de dinero pasa por una sola función del motor.
- El celular nunca decide el resultado de una jugada: pide, y el tablero responde.
- Los archivos `.blend` y los scripts de Blender se guardan en `arte/`; los `.glb` exportados, en la carpeta pública de la web.
- Textos de interfaz en español peruano.

## Preparar una máquina en la nube
- `sh herramientas/preparar-nube.sh` instala todo; con `--arte` añade Blender 5.3.1 como paquete de Python (430 MB).
- Comandos: `pnpm install --frozen-lockfile`, `pnpm test`, `pnpm typecheck`, `pnpm build`, `pnpm start` (puerto 8080, sirve `web/dist`).
- Node 22 o superior y pnpm 12. Nada del juego depende de Windows; solo `JUGAR.cmd` y `herramientas/*.ps1`, que son atajos para la laptop.
- `sh herramientas/blender.sh` usa el Blender instalado o, si no hay, el paquete. Sin tarjeta NVIDIA calcula con el procesador: funciona, pero más lento.
- La imprenta usa Edge o Chrome; con `NAVEGADOR=/ruta` se elige otro.
- Buscar fotos nuevas necesita acceso de red a `commons.wikimedia.org` y `upload.wikimedia.org`. Publicar necesita la cuenta de Cloudflare del usuario.
- Cada PR corre pruebas, tipos y compilación (`.github/workflows/pruebas.yml`).

## Cómo se trabaja
- `JUGAR.cmd` compila lo necesario y enciende el servidor en el puerto 8080. Desarrollo: `pnpm --filter @soles/relevo start` y `pnpm --filter @soles/web dev` (5173).
- Pruebas: `pnpm test`. Tipos: `pnpm typecheck`. Economía: `pnpm simular`.
- Pantallas del celular sin red: `/jugar?demo=sorteo|compra|subasta|deuda|trato|comisaria|colocar|rica|sala|fin|partida|cobro|pago|carta|espera|cambio|ideas|propio|peaje|debes|corto|puja|sinefectivo|truque|quiebra|cierres|propuesto` (solo en desarrollo; `sorteo&n=8` llena la mesa). Tablero sin red: `/tablero?demo=sala|sorteo|turno|compra|pobre|subasta|trato|tratolleno|aparte|suceso|deuda|colocar|fin&n=0..8`, y `mesa.jugada(eventos, cambiar)` en la consola anima lo que haga falta. Escena 3D: `/escena-demo.html`. Mesa llena de verdad: `web/pruebas/mesa-llena.ts`.
- La guía «Cómo se juega» está en `web/src/guia/`: montos y prácticas salen del motor, pero sus frases no. Si cambias una regla en `motor/`, revisa `Capitulos.tsx`.
- `web/src/comun/contrato.ts` es el contrato entre tablero, celular y escena: cambiarlo afecta a los tres.
- Isologo: `node arte/logo/logo.mjs` (letras y llama en `arte/logo/trazos.mjs`) escribe logo, iconos y la palabra de las cartas; luego hay que reimprimir `tablero.mjs centro` y `cartas.mjs dorso-titulo`. Lleva tilde solo en el dibujo; en los textos es PERUPOLY.
- Fichas: `sh arte/ver.sh <ficha> [--hornear | --cara]`. Tablero, casas, dados y mesa: `sh herramientas/blender.sh -b --factory-startup -P arte/hacer_tablero.py -- [tablero] [piezas] [mesa]`.
- Cartas: el HTML está en `web/src/arte/cartas.ts` y las medidas (en mm de la carta real) en `cartas.css`; lo usan la interfaz (`web/src/comun/Cartas.tsx`) y la imprenta. Todas a la vista: `/cartas-demo.html?ancho=300`.
- Impreso: `node arte/impresion/tablero.mjs`, `node arte/impresion/cartas.mjs [lámina]` y luego `uv run --no-project --with pillow python arte/impresion/cortar.py`. El tablero va a `web/public/impreso`; las cartas, a `web/public/cartas`, con `filas.json` (dónde está cada fila de alquiler). Tras cambiar `datos/`, `cartas.ts` o `cartas.css` hay que reimprimir.
- Final: `escena/final.ts` (última ronda, última jugada, «¡Se acabó!» y podio), `escena/podio.ts` y `Final.tsx`; en el celular, `jugador/Fin.tsx`. Los planos se miden con `m.encuadre(alto, ancho)` y se cortan con `corte: true`. Demos: `/tablero?demo=fin|ultima`, `window.mesa.ultimaRonda()`, `window.mesa.terminar('tiempo'|'bancarrota'|'acuerdo')`; `/jugar?demo=fin|segundo|acabo|ultima`. El celular no recibe quién ganó hasta que el podio lo muestra.
- Fotos: `arte/fotos/elegidas.json` dice cuál va en cada casilla y `encuadre.json`, el recorte; `elegir.py` las baja con su crédito y saca los dos tamaños. Solo licencias libres.
- Una clase de `cartas.css` no puede llamarse igual que otra del celular o del tablero: las cartas viven dentro de esas pantallas.
- Sonidos: todos originales, calculados en `arte/sonido/`. Tras editarlos: `uv run --no-project --with numpy --with scipy python arte/sonido/hacer_sonidos.py`. Los botones suenan solos (`web/src/comun/sonido.ts`); en el celular suena solo lo de su dueño (`web/src/jugador/sonidos.ts`), lo de todos suena en el tablero. La música del trato (`negocia`) se repite con `musica()` y dura lo que la escena.
- Nube: `pnpm --filter @soles/nube dev` prueba en local. En línea: https://perupoly.maxcerronbarrial.workers.dev, publicado desde `perupoly-noche` con `pnpm --filter @soles/nube publicar`. No se publica solo: hace falta `npx wrangler login --device` en `nube/`, que aprueba el usuario. Las partidas abiertas sobreviven a una publicación.
- En línea (`web/src/enlinea/`): la portada ofrece «en local» (todo lo de siempre) y «en línea» (`/linea?s=482915`, seis números). Ahí no hay pantalla grande: `servidor.ts` corre el mismo anfitrión que el tablero dentro del relevo (Node o Cloudflare), y el anfitrión de la sala es solo un rol que se traspasa. Cada celular anima por su cuenta con `cola.ts`; las duraciones están en `ritmo.ts`, que también usa el servidor para no correr relojes mientras se anima. `TableroVivo.tsx` es el tablero, `Centro.tsx` lo que pasa en medio; propiedades, tratos, subasta y deuda son las piezas de `jugador/`: cambiarlas afecta a los dos modos, y hay que mirarlas también en `/linea`.
- Jugadores automáticos (solo en línea): deciden con `motor/src/rival.ts`, que también usan `pnpm simular` y las pruebas; tras tocarlo, `pnpm simular` debe seguir terminando casi todas las partidas. Los mueve `servidor.ts` y su asiento lleva `auto`. Las frases rápidas están en `web/src/comun/saludos.ts`: por la red viaja solo su número.
- Al hornear, una malla orientada al revés sale negra y no se nota en la vista previa: revisa siempre `arte/salida/<nombre>.png` después de `--hornear`.
- La lana y otros detalles que sobresalen necesitan más `EXTRUSION` en su archivo; los ojos van en una pieza llamada `Ojos` que no se hornea.

## Estado
Hitos 1 a 6 hechos, con el rediseño de diciembre de 2026: tablero con mapa y 29 fotos reales, cartas y billetes impresos, dados con física, cámara que sigue la ficha y celular nuevo (vertical y echado).
- Palabras iguales en las dos pantallas: «Subasta», «Salir libre», «Plaza de Armas». Nada de remate, salvoconducto ni Salida en lo que lee el jugador.
- Una imagen o pieza que no carga se reemplaza sola (`primeraQueCargue`); solo `tablero.glb` es indispensable y, si falta, el tablero lo dice.
- El dueño de cada terreno se pinta en `escena/duenos.ts` (color y ficha en la banda de solares). `mira(casilla)` dice desde dónde se lee cada casilla: la fila del fondo va derecha; no usar `ubicar().theta` para orientar textos, cartas ni cámara.
- Destino de los dados: `destinoDe` (`escena/anuncios.ts`) dice si la casilla favorece (verde), está libre (amarillo) o cuesta (rojo); `escena/faro.ts` la ilumina. El QR de la esquina (`Entrada.tsx`) lleva solo la dirección de la sala, nunca PIN ni claves.
- Todo pago pone sus billetes sobre el mapa (`ponerEnLaMesa` en `escena/animaciones.ts`), grandes y de cara; al comprar se abren delante del título (`pagarCompra`). No volver a billetes chicos que solo vuelan: no se ven.
- Las franjas de jugadores leen `mesa.mostrado` (hasta donde llegó la animación), no `mesa.estado`.
- En el celular, lo que cubre toda la pantalla usa `.velo-cel` y `createPortal`: `.contenido` recorta lo que tiene dentro.
Falta: el hito 7 (app Android sin laptop) y probar con aparatos reales: iPhone sin internet, rendimiento en la tablet y sonido.
