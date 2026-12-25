# PERUPOLY · especificación de diseño, versión 2

Léela antes de tocar interfaz, tablero, cartas o imágenes. **Casillas, precios, alquileres y cartas salen de `datos/tablero.json` y `datos/tarjetas.json` del repositorio**; aquí nunca se repiten como otra fuente.

| Archivo | Para qué |
|---|---|
| `ESPECIFICACION.md` | Aspecto, medidas, pantallas, escenas |
| `REGLAS.md` | Resumen de reglas y qué debe mostrar cada una. Manda el motor |
| `tokens.css` | Colores, letra, espacios y tiempos. Es la única fuente de esos valores |
| `lamina.png` / `lamina.html` | Cómo se ve todo junto. Ante la duda, manda la lámina |
| `fuentes/` | Archivo y Figtree, licencia libre OFL |

**Cambios de la versión 2:** datos y lugares del juego; mazos Chasqui y Feria; cartas con marco interior y papel; foto en terminales y servicios; escenas a sangre en los mazos; billetes con lugar grabado y monedas; celular sin vacíos; marcador de jugador nuevo; tabla de pantallas; guion de cámara.

**Pedidos de Gus que mandan:** nombre PERUPOLY; cartas con tamaño y estructura de la vida real; nivel de juego de consola, un poco más minimalista y muy dinámico; tipografía nueva; casas verdes y hoteles rojos; sin flores, sin bloques artificiales, sin vacíos en el celular; personaje huanca 2D, amigable y divertido.

## 1. Idea
Una mesa de noche. El fondo es oscuro y quieto; el color vive en los objetos: cartas de papel, billetes, dados, casas y el color de cada jugador. La interfaz casi desaparece y los objetos se mueven con peso.

**Rasgo propio:** el rombo de las fajas tejidas del centro del país. Aparece en la faja del logo, el borde de los billetes, el lomo de las cartas de mazo y las transiciones. En ningún otro sitio: repetirlo en todo lo vuelve adorno.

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
| Tablero | 495–508 mm de lado | 500 mm, con 15 mm de borde. 36 casillas, 8 por lado más 4 esquinas |
| Casilla | 38 × 64 mm | 42.75 × 64 (8 × 42.75 + 2 × 64 = 470) |
| Esquina | 64 × 64 mm | 64 × 64 |
| Banda de color de la casilla | ~18 % del fondo, medido en la imagen de Gus | 12 mm |
| Título de propiedad | 51 × 79 mm | 50 × 80 vertical |
| Cartas de mazo | 51 × 79 mm; las de 2013–14, 57 × 87 | 80 × 50 horizontal |
| Billete | 102 × 51 mm | 100 × 50 |
| Moneda | no hay en el clásico | 24, 22 y 20 mm para 5, 2 y 1 |
| Casa | 13 × 13 × 10 mm | 9 × 9 × 8 |
| Hotel | 19 × 13 × 16 mm | 18 × 12 × 15 |
| Ficha | 10–22 mm de alto | 22–26 mm: debe leerse a 3 m |
| Dado | sin fuente | 16 mm; en el lanzamiento se dibuja a 24 |

Fuentes: [Monopoly Land](https://www.monopolyland.com/monopoly-board-dimensions/) y un [anuncio de cartas 2013–14](https://www.ebay.de/itm/386297970512). [Otra página](https://bouldinepc.com/wp-content/cache/pages/monopoly_board_layout.html) da cartas de 64 × 89 y billetes de 165 × 70: varía por edición; se eligió el juego clásico actual. Las casas van más chicas que las reales para que entren cuatro en fila en la casilla: 4 × 9 más 3 espacios de 1.2 = 39.6 de 42.75, con 1.6 libres a cada lado. Van centradas en la banda de 12, con 1.5 arriba y abajo; el hotel, centrado.

## 4. Cartas, lo más importante
Deben parecer cartas impresas, no tarjetas de una web.

**Acabado común:** papel `#FBF6E9` con grano muy leve (opacidad ≤ 4 %), canto visible de 0.4 mm más oscuro abajo, radio de esquina 2.5 mm, sombra de contacto corta y otra larga. En 3D: grosor 0.3 mm, papel mate (rugosidad 0.75), tinta algo más lisa (0.55), dorso y frente en la misma malla. Nada de degradados, brillos ni bordes de neón. Todo dentro se mide en mm con `calc(N*var(--mm))`: la carta se escala entera, **nunca se reordena ni cambia el tamaño de una letra suelta**.

**Ancho mínimo legible:** título de propiedad, 260 px en el celular. Más chica es solo miniatura y no se lee.

### Título de propiedad, 50 × 80 vertical
1. **Marco interior** de tinta, 0.3 mm, a 1.7 mm del borde. Contenido a 3.4 mm del borde.
2. **Banda del grupo**: alto 15, contorno de tinta de 0.3, radio 1. "Título de propiedad" 2.3 y nombre 4.3 en Archivo. Color y texto en `tokens.css`. Nombre largo: dos líneas, nunca bajo 3.8.
3. **Tabla de tres columnas**: concepto, casitas dibujadas, monto a la derecha en negrita con cifras tabulares. Alquiler base en 3.3; las demás filas en 2.75, separadas por una línea fina de papel oscuro. "Con el grupo completo" ocupa dos columnas y **mide lo mismo que las otras filas**.
4. **Línea** de tinta de 0.3 y **pie**: cada casa, hotel más 4 casas, hipoteca, en 2.75.

**Dorso = hipotecada:** papel más oscuro, marco rojo, cuánto recibió y cuánto cuesta levantarla.

**Díptico:** la carta real no lleva foto. Para tener carta fiel *y* lugar, la pantalla grande muestra una **postal de 100 × 80 pegada al título**: conjunto horizontal de 150 × 80, como prefiere Gus. La postal tiene margen de papel de 3.4 y la foto a sangre dentro.

### Terminal y servicio, 50 × 80
Mismo marco interior. **Foto real de 44 × 30** con contorno de tinta donde iría la banda, nombre 4.3 centrado, tabla y pie. Terminal: cuatro filas, S/ 25, 60, 120 y 220. Servicio: dos bloques, **4×** y **10×** grandes a la izquierda y su explicación a la derecha, repartidos en todo el alto. Sin rayos ni gotas sueltos, sin huecos.

### Mazos Chasqui y Feria, 80 × 50 horizontal
- **Frente:** papel a la izquierda (45 mm) y escena a sangre a la derecha (35 mm), con corte diagonal. Texto con margen de 4.4: mazo 2.7 en su color, título 5.6 en Archivo, cuento 3.1, y **la orden en negrita 3.6, siempre al final**. Filete de 2 mm del color del mazo abajo. Textos en `datos/tarjetas.json` (`titulo`, `cuento` y `orden`).
- **Escena:** los huancas en plena acción, recortados por el borde, primer plano grande y fondo de un solo tono con rayos o toldo. Una escena propia por carta; mientras falte alguna, reutilizar la del gesto más cercano (cobra, paga, viaja, comisaría), nunca un ícono suelto.
- **Dorso:** color pleno con rombos tejidos tono sobre tono, marco de papel de 3, emblema sobre disco de papel y nombre a 9. Chasqui: turquesa `#14998D` y quipu. Feria: magenta `#D81464` y puesto con toldo.
- En el tablero, dos pilas con grosor real (12 × 0.3 mm) en diagonal; bajan cuando alguien guarda una.

## 5. Billetes y monedas
**Billetes, 100 × 50 mm:** margen de papel 2.4, color plano y una sola tinta oscura. Faja tejida en el canto izquierdo; valor grande sobre una roseta de líneas; retrato de un huanca al centro y **la foto de un lugar del juego grabada a líneas** a la derecha, con su nombre. Valor chico en la esquina, "Banco Perupoly" y el monto en letras "soles de juego". Sin degradados, sellos, firmas ni números de serie, para que nunca parezcan dinero real. Se dibujan en `arte/impresion/billetes.mjs`.

| 200 | 100 | 50 | 20 | 10 |
|---|---|---|---|---|
| amarillo | azul | naranja | verde | rosado |

Los tonos exactos están en `lamina.html`. **Monedas de 5, 2 y 1:** 24, 22 y 20 mm, borde y centro de distinto metal en las de 5 y 2. No imitan dinero real del Perú: sin retratos, escudos, firmas ni series.
El efectivo es un número; los billetes son su imagen, en el menor número de piezas. Un pago muestra como máximo 6 piezas y **siempre suman el monto exacto**; si no caben, van las mayores y el número dice el total. Formato `S/ 1,500`.

## 6. Tablero e imágenes
**Casilla:** banda 12 hacia el centro, nombre 3.4 en máximo dos líneas, foto a sangre y precio en una etiqueta oscura abajo. Terminales, servicios y pagos no llevan banda: la foto sube. Mazos: color pleno y emblema sobre disco. A 3 m importan color, foto y dueño. Dueño: borde exterior de 3 mm del color del jugador **con su ficha en miniatura**, nunca solo color.

**Fotos:** las 29 del juego (`arte/fotos/elegidas`, encuadre en `arte/fotos/encuadre.json`), en dos recortes de la misma foto, ya listos en `imagenes/`. Propongo cambiar tres por versiones más claras: 08 Huanchaco (caballitos al atardecer), 13 Oxapampa (iglesia de madera) y 26 Chivay (cóndor). La de Chivay mide solo 800 px de ancho: sirve para carta y casilla, no para pantalla completa.
- Encuadre: un protagonista en el tercio central, horizonte recto, sin cabezas ni torres cortadas, sin texto ni marcas de agua. Revisar **cada recorte**, no solo la foto entera.
- Mismo tratamiento: contraste y saturación parejos. Nada de velos de color encima.
- Cada foto conserva autor, licencia y enlace en `web/public/impreso/creditos.json` y en la pantalla de créditos. CC BY-SA obliga a compartir la versión recortada con la misma licencia.
- WebP: postal ≤ 160 KB, casilla ≤ 40 KB. En 3D, un atlas por lado.

**Casas y hoteles:** verde `--casa`, rojo `--hotel`; techo a dos aguas con alero, puerta y ventana hundidas, bisel de 0.4 mm, plástico satinado. Hotel más largo, con cornisa. Instancias, no mallas sueltas. En la interfaz, el dibujo mide lo mismo que la letra que acompaña, con 3 px entre casas y 12 px hasta el monto. Sobre una banda verde o roja llevan contorno de papel de 1 px.
**Mesa y luz:** madera oscura, lámpara cálida arriba a la izquierda, relleno frío tenue, una sola sombra dinámica.

## 7. Personaje huanca
Una pareja de anfitriones del valle del Mantaro. Ilustración 2D: aparece en la portada, la sala, las cartas de mazo, la comisaría y la victoria, y reacciona a lo que pasa. **Nunca es la ficha ni el retrato de un jugador, ni un modelo 3D.** Son personas, no máscara ni caricatura: el humor sale de la situación y el gesto, no de su piel, habla o ropa.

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

**Fichas de jugador:** las ocho del juego (alpaca, caballo de paso, cajón, gallito de las rocas, mototaxi, sombrero, torito de Pucará, totora). El retrato es su render 3D de `web/public/avatares/`, sobre un disco o bloque del color del jugador.

## 8. Letra
- **Archivo** ancho 112 %, peso 800: títulos, montos, nombres. Logo: ancho 125 %, peso 900.
- **Figtree** 500, 700, 800: todo lo demás, con `tabular-nums`.
- Celular: nada bajo 13 px; lectura 17; monto principal 44. Pantalla grande a 1080p: nada bajo 28 px, como en el [Monopoly de Ubisoft](https://news.ubisoft.com/en-us/article/6KBIQNPgqtAQWeyvX7UTPI/monopoly-accessibility-spotlight).
- Mayúsculas solo en el logo. Frases cortas con verbo: "Comprar por S/ 140", no "Confirmar".

## 9. Componentes
**Botón:** alto 56 (principal 60; 52 en 360 × 640), radio 16, texto 17/800, plano, con canto inferior de 3 px del mismo tono más oscuro que desaparece al presionar. Ícono a la izquierda, verbo, y **el monto en su propia etiqueta oscura a la derecha**. Espacio entre botones 12. Si hay dos, comparten el ancho; el que mueve más dinero va a la derecha.

| Tipo | Uso |
|---|---|
| Magenta | Acción principal, una por pantalla |
| Amarillo | Mueve dinero: comprar, cobrar, pagar. Lleva el monto |
| Contorno | Alternativa: subastar, rechazar |
| Relleno oscuro | Secundario |
| Desactivado | Dice qué falta: "Te faltan S/ 40" |

Presionado: escala .97 en 140 ms y color bajo. Enviando: el texto se mantiene y aparece un avance; no cambia de tamaño. Foco: anillo amarillo de 3 px a 3 px. Zona táctil mínima 48 × 48; el mínimo de [WCAG 2.2](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html) es 24. Acciones que no se deshacen (quiebra, abandonar): mantener pulsado o segundo paso.

**Íconos:** Phosphor relleno (`@phosphor-icons/core` en npm), licencia MIT, 24 px (28 en botón). `cards` cartas, `arrows-left-right` cambiar, `gavel` subasta, `bank` banco, `hammer` construir, `key` salir libre, `map-trifold` tablero, `user-circle` jugadores, `sliders-horizontal` ajustes, `dice-five` lanzar, `train-simple` terminal, `drop` agua. Casa y hotel usan dibujo propio. Siempre con palabra al lado, salvo atrás y ajustes, que llevan `aria-label`. Sin emojis.

**Color de jugador:** siempre con texto `--tinta` encima, y con ficha y nombre.

## 10. Pantalla grande
Referencias: el tablero vivo y el salto de animaciones de [Monopoly 2024](https://www.thexboxhub.com/monopoly-review/); un mismo componente de jugador en todas las pantallas, según la [guía de Asmodee Digital](https://doc.asmodee.net/art-and-ui).

**Marcador de jugador** (394 × 152 a 1760 de ancho): a la izquierda, bloque del color del jugador, a todo el alto y 26 % del ancho, con su ficha 3D entera y centrada, sin recortarla; al medio, nombre, efectivo y estado con margen de 16; abajo, franja con terrenos, casas y hoteles alineados en tres columnas iguales. Separación entre marcadores 20, margen a la pantalla 32 a 48, **mínimo 24 hasta el tablero**. Hasta 4 a cada lado. El activo pasa a papel claro, crece a 1.04 y lleva anillo amarillo de 4 px separado 4; los demás quedan oscuros. En la comisaría, el bloque se vuelve gris con barrotes detrás de la ficha. Con 7 u 8 jugadores, los inactivos se compactan a ficha, nombre y efectivo. En quiebra: gris, solo nombre y "Fuera".

**Centro:** los dos mazos y una zona libre para dados. Abajo, una sola línea de relato: "Killa pagó S/ 150 a Gus". Sin historial permanente.

**Sala:** logo, QR de al menos 320 px, código de 4 letras a 120 px sin caracteres confundibles (O/0, I/1), y las sillas alrededor de la mesa. Al entrar alguien, su ficha cae en la mesa con un golpe seco y aparece su nombre. El primero en entrar inicia.

## 11. Celular
Base 390 × 844. `100dvh`, áreas seguras. Entrar solo con código, una tarea a la vez, información privada en la mano.

**Mis cartas** (reposo):
1. Cabecera del color del jugador: ficha, nombre, estado, **dinero a 44 px** y billetes asomando.
2. Cuatro contadores iguales: terrenos, casas, hoteles, salir libre.
3. **Archivador:** lomos de 52 px del color del grupo, solapados 6, con **miniatura de la foto**, nombre, casas y alquiler *actual*. Encabezado "Centro, 2 de 3" y la acción útil a la derecha ("Construir", "Buscar Ayacucho"). Orden: completos, casi completos, resto, terminales y servicios. Tocar un lomo saca la carta.
4. Zona fija: botón principal y cuatro pestañas (Mis cartas, Cambiar, Tablero, Jugadores).

**Sin vacíos:** el archivador ocupa todo el alto entre contadores y botón. Si sobran más de 72 px, los lomos crecen hasta 72; si aún sobra, debajo aparece "¿Dónde caerás?" con las próximas casillas, su precio y su dueño. Con 0 cartas, esa sección lo llena todo. En turno ajeno, el botón se vuelve línea de estado: "Juega Killa. Vas después".

**Carta abierta:** foto del lugar arriba a todo el ancho, título completo encima, lo que cobra ahora y sus acciones. Tocar voltea; deslizar pasa a la siguiente.
**Lanzar:** arriba, las casillas donde puede caer con 2 a 12, con foto y suma; abajo, la bandeja con los dados.
**Cobrar:** foto, ficha de quien cayó, motivo, monto enorme, billetes exactos y el dinero antes y después.
**Comprar:** foto, título, "Te quedan S/ 802 después". Comprar / Subastar.
**Subasta:** monto actual, quién va ganando, aumentos de +5, +20, +50 y +100, retirarse. El botón dice la oferta total.
**Cambiar:** dos bandejas, *Das* y *Recibes*; se toca una carta para pasarla; abajo, efectivo final de ambos.
**Deuda:** "Te faltan S/ 90", barra de avance y lista ordenada de lo que puede vender o hipotecar.
**Comisaría:** tres opciones con su costo e intento actual.
**Entrar:** código ya puesto si vino por QR; nombre y ficha en una sola pantalla.

### Pantallas
| Pantalla | Cómo se reparte |
|---|---|
| Celular 360 × 640 | Cabecera en una línea, dinero a 30 px, sin billetes; lomos de 48; el archivador se desplaza con borde difuminado |
| Celular 390 × 844 | Como la lámina |
| Celular 430 × 932 | Igual; carta abierta a 340 px y lomos de 56 |
| Celular echado, alto < 480 | Dos zonas: a la izquierda (36 %) cabecera, contadores, botón y pestañas; a la derecha, archivador en dos columnas. Áreas seguras a ambos lados |
| Tablet como celular, ≥ 700 de ancho | Archivador a la izquierda y carta abierta fija a la derecha |
| Tablero 1024 × 768 | Tablero al centro, marcadores compactos: 4 arriba y 4 abajo |
| Tablero 1280 × 800 y 1366 × 768 | Marcadores a los lados, 260 de ancho; con más de 6, los inactivos compactos |
| Tablero 1920 × 1080 o más | Marcadores de 394; todo crece con la altura, no con el ancho |
| Tablero vertical | Tablero a todo el ancho, marcadores en dos filas abajo |

Decidir por el espacio disponible (`@container` o alto y ancho), nunca por el modelo. Ningún texto por debajo de 13 px, ninguna zona táctil menor de 48, nada con desplazamiento horizontal. Texto del sistema al 130 %: crece el alto, no se corta.

## 12. Escenas
Principio: **el celular es la mano, la pantalla grande es la mesa**. Un objeto sale de una y llega a la otra. El motor, que vive en la página del tablero, decide; ambas pantallas animan el mismo evento.

### Lenguaje de cámara
Como en una consola: la cámara cuenta quién juega, qué pasó y a quién le importa. Lente de 35 mm en plano general y 65 mm en primeros planos, siempre con profundidad de campo suave. Cada corte se justifica por un cambio de sujeto; dentro del mismo sujeto, la cámara se mueve sin cortar.

| Momento | Plano | Tiempo | Luz y sonido |
|---|---|---|---|
| Empieza la partida | Rasante sobre la mesa, sube y descubre el tablero mientras cae cada ficha | 4 s, se puede saltar | La lámpara se enciende; un golpe por ficha |
| Cambio de turno | Arco corto de 25° hasta el lado del jugador | 700 ms | Su color tiñe el borde de la mesa |
| Dados en el aire | Baja a 15° sobre la mesa y los sigue | 1300 ms | Foco cálido en la zona; madera y rodar |
| Dados quietos | Sube a cenital y se acerca un 12 % | 350 ms | Silencio breve y golpe del número |
| Ficha avanza | Detrás a ¾; se adelanta hacia el destino en los 3 últimos saltos | 170 ms por casilla | Un paso por salto, cada vez más agudo |
| Llega a un lugar | Gira media vuelta a la ficha; la postal se levanta del tablero | 620 ms | Lo demás baja al 45 % de luz; ambiente del lugar |
| Alquiler desde S/ 500 | Acercamiento lento a la fila cobrada, corte a los billetes en vuelo | 2.2 s | Sin música; vuelve con el último billete |
| Construye hotel | Contrapicado desde la casilla, polvo al caer | 1.4 s | Cuatro toques y un golpe grave |
| Comisaría | Plano fijo; la reja baja entre cámara y ficha | 1.2 s | Luz azul y roja, dos pasadas lentas |
| Quiebra | Se aleja mientras se apaga la luz de su lado | 2 s | Todo baja; sin burla |
| Victoria | Órbita completa, fichas alrededor del ganador | 6 s | Banda, papel picado de rombos y los huancas en 2D |

Curva de cámara: `cubic-bezier(.65,0,.2,1)`, sin rebote. Nunca temblor continuo; un solo golpe de 4 px en doble, hotel y comisaría. Una escena repetida tres veces en cinco minutos usa su versión corta.

### Lanzar los dados desde el celular
1. **Cargar:** aparece la bandeja; los dados siguen el dedo con inercia y chocan con vibración corta.
2. **Soltar hacia arriba:** se mide velocidad y ángulo en los últimos 80 ms. Mínimo 0.35 px/ms; si no llega, los dados vuelven a la mano. Se envía `lanzar {fuerza 0–1, angulo −40..40}`.
3. **Cruce, 0–180 ms:** los dados salen por arriba del celular y entran a la pantalla grande desde el lado de ese jugador, con igual ángulo y fuerza.
4. **Mesa, 180–1500 ms:** rebotan 2 o 3 veces, con sombra y sonido por choque; la cámara baja y se acerca.
5. **Resultado, +350 ms:** se detienen, la cámara los mira desde arriba, la suma aparece grande. Doble: ambos dados se iluminan y dice "Doble, lanzas otra vez".

La fuerza **solo cambia la trayectoria, nunca el resultado**: lo sortea el motor. Técnica: simular la física sin mostrarla, ver qué cara queda arriba y rotar la malla del dado para que esa cara sea la sorteada. Si la red tarda más de 180 ms, los dados giran en el aire hasta tener respuesta.
Siempre hay botón "Lanzar con un toque". Agitar el teléfono es opcional: en iPhone pide permiso.

### Mover la ficha
Salto por casilla de 170 ms con arco de 14 mm y leve aplastado; más de 7 casillas, 110 ms. Cámara a ¾ detrás. Al pasar la Plaza de Armas vuelan S/ 200 sin detener la ficha. Llegada: golpe de 260 ms y la casilla se eleva 3 mm.

### Llegar a un lugar
La cámara baja a la casilla; la postal se levanta del tablero y se abre como díptico (620 ms), se queda 1.4 s o hasta decidir. En el celular aparece a la vez con sus acciones. Cada tipo tiene su gesto: el tren cruza la postal, Luz del Mantaro enciende la mesa, la comisaría baja la reja.

### Voltear y manejar cartas
- **Mazo:** la carta sale de la pila, sube 60 mm, gira 180° en 520 ms con curvatura ligera y queda de frente. Se lee en el tablero *y* en el celular del jugador; espera un toque, máximo 6 s.
- **En la mano:** sigue el dedo con giro de hasta 12°. Tocar voltea en 380 ms; el contenido cambia a los 90°. Soltarla hacia arriba la muestra a todos en la pantalla grande.
- **Comprar:** el título gira y vuela hacia el celular; allí cae en su sitio del archivador, que se abre para recibirla. Si completa grupo, los lomos se alinean y el rombo tejido los recorre una vez.
- **Hipotecar:** voltear es la acción. La carta queda girada en el archivador.

### Cobrar y pagar alquiler
1. **Tablero:** la casilla se enciende con el color del dueño; su título se alza y se resalta **la fila exacta** que se cobra.
2. **Celular del dueño:** pantalla entera con el color de quien cayó, su ficha, el lugar, el motivo y el monto enorme. Vibra dos veces. Botón **Cobrar S/ 285**.
3. **Celular de quien paga:** "Paraste en Yanahuara, de Gus", la fila aplicada y cuánto le queda.
4. **Pago:** los billetes salen del celular de uno, cruzan la mesa en arco (700 ms, 60 ms entre cada uno) y entran en el del otro. El contador baja en uno y sube en el otro con el mismo ritmo.
5. **Gesto:** la ficha del dueño salta y el huanca reacciona en una esquina. Hasta S/ 50, versión corta de 900 ms; desde S/ 500, la cámara se acerca y el sonido crece.

Si el dueño no toca en 4 s, sigue solo. Si no alcanza, pasa a Deuda.

### Otras
Construir: la casa cae de 40 mm y se asienta; el hotel recoge las cuatro casas. Subasta: martillo. Quiebra: sus cartas viajan al acreedor. Victoria: tabla final.

**Reglas de movimiento:** ninguna escena normal dura más de 2.5 s, salvo inicio y victoria; tocar la pantalla o el celular la acelera. Solo `transform` y `opacity` en la interfaz. Con `prefers-reduced-motion`, fundidos de 140 ms y dados sin cámara.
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
- Nada se corta ni se sale en ninguna pantalla de la tabla de la sección 11, con el nombre más largo y S/ 12,500.
- Una persona nueva entra por QR y lanza en menos de 30 s sin ayuda.
- Las 24 cartas y los 29 lugares se revisaron uno por uno: foto bien encuadrada, texto dentro del marco, montos iguales a los datos.
- Pasan las pruebas del motor.
- Ningún color, tamaño ni texto de carta escrito fuera de `tokens.css`, `datos/tarjetas.json` (`titulo`, `cuento` y `orden`) y la carpeta `datos/`.
