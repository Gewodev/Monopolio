# PERUPOLY · especificación de diseño

> Casillas, precios, alquileres y textos de tarjetas salen de `/datos`, que son propios del juego (36 casillas). Donde este documento o la lámina muestren otros números, son solo ejemplos de composición.

Léela antes de tocar interfaz, tablero, cartas o imágenes.

| Archivo | Para qué |
|---|---|
| `ESPECIFICACION.md` | Aspecto, medidas, pantallas, escenas |
| `REGLAS.md` | Comportamiento del juego y pruebas |
| `tokens.css` | Colores, letra, espacios y tiempos. Es la única fuente de esos valores |
| `lamina.png` / `lamina.html` | Cómo se ve todo junto. Ante la duda, manda la lámina |
| `fuentes/` | Archivo y Figtree, licencia libre OFL, para servirlas desde el juego |

**Pedidos de Gus que mandan:** nombre PERUPOLY; cartas con tamaño y estructura de la vida real; nivel de juego de consola, un poco más minimalista y muy dinámico; tipografía nueva; casas verdes y hoteles rojos; sin flores, sin bloques artificiales, sin vacíos en el celular; personaje huanca 2D, amigable y divertido.

## 1. Idea
Una mesa de noche. El fondo es oscuro y quieto; el color vive en los objetos: cartas de papel, billetes, dados, casas y el color de cada jugador. La interfaz casi desaparece y los objetos se mueven con peso.

**Rasgo propio:** el rombo de las fajas tejidas del centro del país. Aparece en la O del logo, el borde de los billetes, el lomo de las cartas de mazo y las transiciones. En ningún otro sitio: repetirlo en todo lo vuelve adorno.

**Reglas de sobriedad**
- Una acción principal por pantalla.
- Un acento por significado: magenta = lo que toca hacer; amarillo = dinero y turno; turquesa = información.
- Sin degradados en la interfaz, sin brillos permanentes, sin marcos dentro de marcos. Agrupar con espacio y alineación antes que con cajas.
- Solo las cartas, los billetes y las fichas llevan sombra.

## 2. Originalidad
Las mecánicas no tienen derechos de autor, pero el arte, los textos y la presentación sí pueden estar protegidos, y Hasbro tiene registros sobre diseño del tablero, cartas y billetes ([ABA](https://www.americanbar.org/groups/intellectual_property_law/publications/landslide/2014-15/march-april/not-playing-around-board-games-intellectual-property-law/)). El caso [Ghettopoly](https://en.wikipedia.org/wiki/Ghettopoly) terminó con un fallo a favor de Hasbro. Por eso:
- De la vida real se toman **tamaño, proporción, orden de la información y números**. Arte, letra, textos, símbolos y logo son nuestros.
- Nunca: logo blanco sobre rectángulo rojo, señor de sombrero de copa, "M" con doble raya, signo de interrogación y cofre como símbolos de mazos, los nombres "Arca Comunal" o "Fortuna".
- Las fotos del juego comercial que subió Gus son referencia. **No van al repositorio público.**
- El nombre termina en "-poly". Para jugar entre amigos el riesgo práctico es bajo; antes de vender o publicitar el juego conviene consultar a un abogado de marcas.

## 3. Medidas reales
`1 mm = var(--mm)`. Todo dentro de una carta se mide en mm: así conserva su proporción a cualquier tamaño.

| Pieza | Real medido | PERUPOLY |
|---|---|---|
| Tablero | 495–508 mm de lado | 500 mm, con 15 mm de borde |
| Casilla | 38 × 64 mm | 38 × 64 (9 × 38 + 2 × 64 = 470) |
| Esquina | 64 × 64 mm | 64 × 64 |
| Banda de color de la casilla | ~18 % del fondo, medido en la imagen de Gus | 12 mm |
| Título de propiedad | 51 × 79 mm | 50 × 80 vertical |
| Cartas de mazo | 51 × 79 mm; las de 2013–14, 57 × 87 | 80 × 50 horizontal |
| Billete | 102 × 51 mm | 100 × 50 |
| Casa | 13 × 13 × 10 mm | 9 × 9 × 8 |
| Hotel | 19 × 13 × 16 mm | 18 × 12 × 15 |
| Ficha | 10–22 mm de alto | 22–26 mm: debe leerse a 3 m |
| Dado | sin fuente | 16 mm; en el lanzamiento se dibuja a 24 |

Fuentes: [Monopoly Land](https://www.monopolyland.com/monopoly-board-dimensions/) y un [anuncio de cartas 2013–14](https://www.ebay.de/itm/386297970512). [Otra página](https://bouldinepc.com/wp-content/cache/pages/monopoly_board_layout.html) da cartas de 64 × 89 y billetes de 165 × 70: varía por edición; se eligió el juego clásico actual. Las casas van más chicas que las reales para que entren cuatro en fila en los 38 mm de la casilla (4 × 9 = 36).

## 4. Cartas

### Título de propiedad, 50 × 80 mm
Margen 3 en los cuatro lados; radio de esquina 2.5. De arriba abajo:
1. **Banda del grupo**: alto 15, radio 1. "Título de propiedad" 2.3 y nombre 4.3. Color y texto de `grupos` en los datos. Nombres largos: dos líneas, nunca reducir bajo 3.8.
2. **Tabla**: alquiler 3.3 en negrita; grupo completo, 1 a 4 casas y hotel en 2.75. Montos a la derecha, cifras tabulares, casas y hotel dibujados.
3. **Línea** de 0.3, a todo el ancho útil.
4. **Pie**: cada casa, hotel, hipoteca, en 2.75.

**Dorso = hipotecada**: papel más oscuro, marco rojo de 0.5, cuánto recibió y cuánto cuesta levantarla.

**Díptico:** en la carta real de un terreno no hay foto. Para tener carta fiel *y* lugar ilustrado, la pantalla grande muestra una **postal de 100 × 80 pegada al título de 50 × 80**: conjunto horizontal de 150 × 80, como prefiere Gus. En el celular la postal va arriba, a todo el ancho, solo al llegar o comprar.

### Estación y servicio, 50 × 80
Sin banda. Dibujo de 44 × 24 arriba, nombre 4.3 centrado, tabla y pie. Los íconos de la lámina son provisionales.

### Mazos, 80 × 50
- **Frente**: lomo tejido de 5 a la izquierda, margen 4, nombre del mazo 2.3, título 5, texto 3.3, dibujo de 18 × 18 a la derecha. El monto se entiende sin leer el chiste: siempre en la última frase.
- **Dorso**: color pleno con marco de papel de 3 y nombre a 9. Suerte es naranja `#F26A1B`; Minka, turquesa `#19A79B`.
- En el tablero, dos pilas de cartas con grosor real (16 × 0.3 mm) en diagonal; bajan cuando alguien guarda una.

## 5. Billetes, 100 × 50 mm
Margen de papel 2.5, marco 0.5, franja tejida arriba y abajo de 4, valor central 22, valor en dos esquinas 6, "Banco Perupoly" y "soles de juego".

| 500 | 100 | 50 | 20 | 10 | 5 | 1 |
|---|---|---|---|---|---|---|
| `#F2B632` | `#EBDDBE` | `#B79BE0` | `#9FD6A0` | `#8CC8EA` | `#F3A6BC` | `#FBF7EC` |

Siguen la familia de colores de las ediciones recientes ([Wikipedia](https://www.wikiwand.com/en/articles/Monopoly_money)). No imitan billetes reales del Perú: sin retratos, escudos, firmas ni series.
El efectivo es un número; los billetes son su imagen, en el menor número de piezas. Un pago muestra como máximo 6 billetes. Formato `S/ 1,500`.

## 6. Tablero e imágenes
Casilla: banda 12, nombre 3.4 en máximo dos líneas, dibujo, precio 3.6. A 3 m importan color, dibujo y dueño; el detalle se ve en el díptico. Dueño: borde exterior de 3 mm del color del jugador **con su ficha en miniatura**, nunca solo color.

**Cada lugar lleva una foto real con licencia libre**, como prefiere Gus. `imagen` en los datos describe qué debe verse. Dos recortes de la misma foto: postal 5:4 (1600 × 1280) y casilla (512 × 640).
- Buscar en Wikimedia Commons, solo CC0, dominio público, CC BY o CC BY-SA. Guardar autor, licencia y enlace en `CREDITOS.md` y mostrarlos en una pantalla de créditos. Nunca imágenes del juego comercial ni de Google sin licencia.
- Un solo tratamiento para todas: luz cálida desde la izquierda si es posible, mismo contraste y saturación, horizonte recto, un protagonista claro, sin texto, marcas de agua ni gente reconocible en primer plano.
- Prueba: a 3 m y sin leer el nombre, se reconoce el lugar. Si no hay foto buena, dibujo plano como el de Huacachina en la lámina, que es provisional.
- Entregar WebP o AVIF; postal ≤ 160 KB, casilla ≤ 40 KB. En 3D, un atlas por lado del tablero.
- Esta red no abre Wikimedia: hay que permitir `commons.wikimedia.org` y `upload.wikimedia.org` en el entorno, o traer las fotos que ya usa el juego.
- Los lugares de los datos son propuesta propia. **Si el juego ya tiene una lista de lugares, se conserva** y se escribe para cada uno su `imagen` con el mismo criterio.

**Casas y hoteles:** verde `--casa`, rojo `--hotel`; techo a dos aguas con alero, puerta y ventana hundidas, bisel de 0.4 mm, material tipo plástico satinado. Hotel de tres pisos con cornisa. Instancias, no mallas sueltas.
**Mesa y luz:** madera oscura, lámpara cálida arriba a la izquierda, relleno frío tenue, una sola sombra dinámica.

## 7. Personaje huanca
Una pareja de anfitriones del valle del Mantaro. Ilustración 2D: aparece en la portada, la sala, las cartas de mazo, la cárcel y la victoria, y reacciona a lo que pasa. **Nunca es la ficha ni el retrato de un jugador, ni un modelo 3D.** Son personas, no máscara ni caricatura: el humor sale de la situación y el gesto, no de su piel, habla o ropa.

| Ella | Él |
|---|---|
| Sombrero de lana negro, blanco o vicuña | Sombrero de lana negro, blanco o vicuña |
| Cotón negro y maquitos (mangas) | Camisa blanca, pañuelo de color al cuello |
| Pullo o manta con franjas horizontales | Chaleco bordado |
| Faja ancha tejida, fustanes | Faja ancha tejida, pantalón negro con abertura blanca abajo |
| Quipi (atado) a la espalda | Zapatos negros o llanquis; pañuelo en la mano |

Fuentes: [Andina](https://andina.pe/agencia/noticia-como-contribuye-huaylarsh-a-identidad-huanca-caracteriza-a-esta-danza-1017907.aspx) y [tradiciones del huaylarsh](https://perutradicionycostumbres.es.tl/historia-de-huaylash.htm). Es traje de huaylarsh, es decir de fiesta.
- Muchos bordados reales son florales y Gus no quiere flores. Hay alternativa auténtica: los chalecos de Huancán llevaban **puma, toro, león y tigre** ([Correo](https://diariocorreo.pe/edicion/huancayo/huancayo-chalecos-que-marcaron-historia-noticia/)). Usar puma y toro, más rombos.
- No usar: máscara o barba de chuto, chullo cusqueño, poncho genérico, dientes faltantes, ropa rota.
- Proporción 1:3 cabeza-cuerpo, contorno solo en ojos y boca. Poses: saluda, anima a lanzar, festeja, se sorprende, piensa, consuela, señala.
- Los dos dibujos de la lámina son bocetos, no arte final.

**Fichas de jugador:** 8 objetos peruanos originales, reconocibles por silueta: mototaxi, trompo, caballito de totora, llama, olla de barro, cajón, sombrero de lana, tren. Si el juego ya tiene fichas, se conservan y se mejoran. Color base del jugador, material esmaltado, mismo dibujo en 2D y 3D.

## 8. Letra
- **Archivo** ancho 112 %, peso 800: títulos, montos, nombres. Logo: ancho 125 %, peso 900.
- **Figtree** 500, 700, 800: todo lo demás, con `tabular-nums`.
- Celular: nada bajo 13 px; lectura 17; monto principal 44. Pantalla grande a 1080p: nada bajo 28 px, como en el [Monopoly de Ubisoft](https://news.ubisoft.com/en-us/article/6KBIQNPgqtAQWeyvX7UTPI/monopoly-accessibility-spotlight).
- Mayúsculas solo en el logo y SALIDA. Frases cortas con verbo: "Comprar por S/ 140", no "Confirmar".

## 9. Componentes
**Botón:** alto 52 (principal 60), radio 14, texto 17/800, plano.

| Tipo | Uso |
|---|---|
| Magenta | Acción principal, una por pantalla |
| Amarillo | Mueve dinero: comprar, cobrar, pagar. Lleva el monto |
| Contorno | Alternativa: subastar, rechazar |
| Relleno oscuro | Secundario |
| Desactivado | Dice qué falta: "Te faltan S/ 40" |

Presionado: escala .97 en 140 ms y color bajo. Enviando: el texto se mantiene y aparece un avance; no cambia de tamaño. Foco: anillo amarillo de 3 px a 3 px. Zona táctil mínima 48 × 48; el mínimo de [WCAG 2.2](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html) es 24. Acciones que no se deshacen (quiebra, abandonar): mantener pulsado o segundo paso.

**Íconos:** Phosphor relleno (`@phosphor-icons/core` en npm), licencia MIT, 24 px (28 en botón). `cards` cartas, `arrows-left-right` cambiar, `gavel` subasta, `bank` banco, `hammer` construir, `key` salir libre, `map-trifold` tablero, `user-circle` jugadores, `sliders-horizontal` ajustes, `dice-five` lanzar, `train-simple` estación, `lightning` luz, `drop` agua. Casa y hotel usan dibujo propio. Siempre con palabra al lado, salvo atrás y ajustes, que llevan `aria-label`. Sin emojis.

**Color de jugador:** siempre con texto `--tinta` encima, y con ficha y nombre.

## 10. Pantalla grande
Referencias: el tablero vivo y el salto de animaciones de [Monopoly 2024](https://www.thexboxhub.com/monopoly-review/); un mismo componente de jugador en todas las pantallas, según la [guía de Asmodee Digital](https://doc.asmodee.net/art-and-ui).

**Marcador de jugador** (372 × 130 a 1760 de ancho): su ficha en un disco que sobresale, nombre, efectivo, contadores y una frase de estado. Hasta 4 a cada lado, margen seguro de 48 px, sin tapar el tablero. El activo pasa a papel claro, crece a 1.06 y lleva anillo amarillo; los demás quedan oscuros. Con 7 u 8 jugadores, los inactivos se compactan a ficha, nombre y efectivo. En quiebra: gris, solo nombre y "Fuera".

**Centro:** los dos mazos y una zona libre para dados. Abajo, una sola línea de relato: "Killa pagó S/ 150 a Gus". Sin historial permanente.

**Sala:** logo, QR de al menos 320 px, código de 4 letras a 120 px sin caracteres confundibles (O/0, I/1), y las sillas alrededor de la mesa. Al entrar alguien, su ficha cae en la mesa con un golpe seco y aparece su nombre. El primero en entrar inicia.

## 11. Celular, panel de jugador
390 × 844 de base; probar 360 × 640 y 430 × 932. Vertical, `100dvh`, áreas seguras. De [Jackbox](https://www.builtinchicago.org/articles/jackbox-games-design-party-pack): entrar solo con código, una tarea a la vez, información privada en la mano y celulares viejos incluidos.

**Mis cartas** (reposo):
1. Cabecera del color del jugador: ficha, nombre, estado, **dinero a 44 px** y billetes asomando.
2. Contadores: terrenos, casas, hoteles, salir libre.
3. **Archivador**: lomos de 46 px del color del grupo, solapados 4, con nombre, casas y alquiler *actual*. Encabezado "Naranja, 2 de 3" y la acción útil a la derecha. Orden: completos, casi completos, resto.
4. Zona fija: botón principal y cuatro pestañas (Mis cartas, Cambiar, Tablero, Jugadores).

**Sin vacíos:** con 0 a 2 cartas, el archivador muestra los próximos 6 casilleros con su precio y dueño. En turno ajeno, el botón se vuelve línea de estado: "Juega Killa. Vas después".

**Carta abierta:** título completo a 320 px de ancho; tocar lo voltea; deslizar pasa a la siguiente. Abajo, lo que cobra ahora y sus acciones.
**Comprar:** postal, título, "Te quedan S/ 802 después". Comprar / Subastar.
**Subasta:** monto actual y quién va ganando, reloj, cuatro aumentos, retirarse. El botón dice la oferta total.
**Cambiar:** dos bandejas, *Das* y *Recibes*; se toca una carta para pasarla; abajo, efectivo final de ambos. Contraoferta parte de la misma mesa.
**Deuda:** "Te faltan S/ 90", barra de avance y lista ordenada de lo que puede vender o hipotecar.
**Cárcel:** tres opciones con su costo e intento actual.
**Entrar:** código ya puesto si vino por QR; nombre y ficha en una sola pantalla.

## 12. Escenas
Principio: **el celular es la mano, la pantalla grande es la mesa**. Un objeto sale de una y llega a la otra. El servidor decide y ambas pantallas animan el mismo evento con hora de inicio común (servidor + 120 ms).

### Lanzar los dados desde el celular
1. **Cargar:** aparece la bandeja; los dados siguen el dedo con inercia y chocan con vibración corta.
2. **Soltar hacia arriba:** se mide velocidad y ángulo en los últimos 80 ms. Mínimo 0.35 px/ms; si no llega, los dados vuelven a la mano. Se envía `lanzar {fuerza 0–1, angulo −40..40}`.
3. **Cruce, 0–180 ms:** los dados salen por arriba del celular y entran a la pantalla grande desde el lado de ese jugador, con igual ángulo y fuerza.
4. **Mesa, 180–1500 ms:** rebotan 2 o 3 veces, con sombra y sonido por choque; la cámara baja y se acerca.
5. **Resultado, +350 ms:** se detienen, la cámara los mira desde arriba, la suma aparece grande. Doble: ambos dados se iluminan y dice "Doble, lanzas otra vez".

La fuerza **solo cambia la trayectoria, nunca el resultado**: lo sortea el servidor. Técnica: simular la física sin mostrarla, ver qué cara queda arriba y rotar la malla del dado para que esa cara sea la sorteada. Si la red tarda más de 180 ms, los dados giran en el aire hasta tener respuesta.
Siempre hay botón "Lanzar con un toque". Agitar el teléfono es opcional: en iPhone pide permiso.

### Mover la ficha
Salto por casilla de 170 ms con arco de 14 mm y leve aplastado; más de 7 casillas, 110 ms. Cámara a ¾ detrás. Al pasar la SALIDA vuelan S/ 200 sin detener la ficha. Llegada: golpe de 260 ms y la casilla se eleva 3 mm.

### Llegar a un lugar
La cámara baja a la casilla; la postal se levanta del tablero y se abre como díptico (620 ms), se queda 1.4 s o hasta decidir. En el celular aparece a la vez con sus acciones. Cada tipo tiene su gesto: el tren cruza la postal, la luz enciende la mesa, la cárcel baja la reja.

### Voltear y manejar cartas
- **Mazo:** la carta sale de la pila, sube 60 mm, gira 180° en 520 ms con curvatura ligera y queda de frente. Se lee en el tablero *y* en el celular del jugador; espera un toque, máximo 6 s.
- **En la mano:** sigue el dedo con giro de hasta 12°. Tocar voltea en 380 ms; el contenido cambia a los 90°. Soltarla hacia arriba la muestra a todos en la pantalla grande.
- **Comprar:** el título gira y vuela hacia el celular; allí cae en su sitio del archivador, que se abre para recibirla. Si completa grupo, los lomos se alinean y el rombo tejido los recorre una vez.
- **Hipotecar:** voltear es la acción. La carta queda girada en el archivador.

### Cobrar y pagar alquiler
1. **Tablero:** la casilla se enciende con el color del dueño; su título se alza y se resalta **la fila exacta** que se cobra.
2. **Celular del dueño:** pantalla entera con el color de quien cayó, su ficha, el lugar, el motivo y el monto enorme. Vibra dos veces. Botón **Cobrar S/ 150**.
3. **Celular de quien paga:** "Paraste en Paracas, de Gus", la fila aplicada y cuánto le queda.
4. **Pago:** los billetes salen del celular de uno, cruzan la mesa en arco (700 ms, 60 ms entre cada uno) y entran en el del otro. El contador baja en uno y sube en el otro con el mismo ritmo.
5. **Gesto:** la ficha del dueño salta y el huanca reacciona en una esquina. Hasta S/ 50, versión corta de 900 ms; desde S/ 500, la cámara se acerca y el sonido crece.

Si el dueño no toca en 4 s, sigue solo. Si no alcanza, pasa a Deuda.

### Otras
Construir: la casa cae de 40 mm y se asienta; el hotel recoge las cuatro casas. Subasta: martillo. Cárcel: reja y silencio. Quiebra: sus cartas viajan al acreedor, sin burla. Victoria: vuelta de cámara y tabla final.

**Reglas de movimiento:** ninguna escena normal dura más de 2.5 s; tocar la pantalla o el celular la acelera. Solo `transform` y `opacity` en la interfaz. Con `prefers-reduced-motion`, fundidos de 140 ms y dados sin cámara.
**Vibración:** funciona en Android y no en iPhone ([detalle](https://www.mintlify.com/lochie/web-haptics/advanced/browser-support)); siempre acompañarla con imagen. Evitar que se apague la pantalla con Wake Lock, disponible en iOS desde 18.4 ([soporte](https://web-platform-dx.github.io/web-features-explorer/features/screen-wake-lock)).

## 13. Rendimiento, metas a medir
60 fps en laptop común a 1080p; menos de 120 llamadas de dibujo; píxeles ×2 como máximo. Celular: menos de 200 KB de JS comprimido, usable en 3 s con 4G, y **no carga el 3D**. Acción a respuesta visible: menos de 100 ms en el propio celular y 250 ms en la otra pantalla. Mensajes por WebSocket; el gesto del dado se envía una sola vez, al soltar.

## 14. Qué skill usar
| Trabajo | Skills |
|---|---|
| Plan de cada parte | `planificar-proyecto:writing-plans` |
| Lógica y servidor | `test-driven-development`, `seguridad-web:backend-api-security` |
| Escena, cámara, luz | `threejs:threejs-fundamentals`, `threejs-lighting`, `threejs-animation` |
| Casas, dados, fichas | `blender:blender-core`, `blender-export-pipelines`, `threejs:threejs-asset-pipeline` |
| Interfaz web y celular | `frontend-design` con esta especificación; `css-expert` para problemas puntuales |
| Movimiento de cartas | `animacion-ui:animate`, luego `animacion-ui:review-animations` |
| Pulido y revisión | `impeccable`, `web-design-guidelines`, `unslop-anything` |
| Rendimiento 3D | `threejs:threejs-performance` |
| Errores | `systematic-debugging` |
| Rondas nocturnas | `anthropic-skills:sesion-nightly`, `mejora-recursiva` |
| Cierre | `verification-before-completion` |

No mezclar otras skills de estilo (`minimalist-ui`, `high-end-visual-design`, `design-taste-frontend`): traen su propia estética y romperían la unidad.

## 15. Listo cuando
- Junto a `lamina.png`, la pantalla parece del mismo juego.
- Nada se corta ni se sale en 360 × 640, 390 × 844, 430 × 932, 1366 × 768 y 1920 × 1080, con el nombre más largo y S/ 12,500.
- Una persona nueva entra por QR y lanza en menos de 30 s sin ayuda.
- Pasan los casos de `REGLAS.md` y una partida completa de 4 celulares.
- Ningún color, tamaño ni texto de carta escrito fuera de `tokens.css` y la carpeta `datos/`.
