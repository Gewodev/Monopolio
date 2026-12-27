# Diseño: PERUPOLY (antes TUNANTE)

> Describe lo que ya está programado. El rediseño aprobado está en `especificacion/`: nombre PERUPOLY, personaje huanca, letra, cartas, celular y escenas nuevas.

## 1. Cómo se juega en la mesa
1. En la tablet se abre el juego y se toca **Empezar partida**. Esa tablet queda como tablero y anfitrión.
2. El tablero muestra un QR enmarcado como una casilla del juego, y al lado los asientos que se van llenando.
3. Cada jugador escanea, escribe su nombre, elige su ficha viéndola girar en 3D y entra. Una ficha elegida se bloquea para los demás.
4. El anfitrión ajusta las reglas y empieza. El orden de turno sale de una tirada.
5. Cada quien juega desde su celular. El tablero anima dados, fichas, tarjetas, compras y construcciones.

De 2 a 8 jugadores.

## 2. Conexión
Una página web no puede recibir conexiones de otros aparatos, así que el tablero necesita algo que haga de servidor.

| Opción | Sin internet | Quién puede ser tablero | Veredicto |
|---|---|---|---|
| **App Android en el tablero**, con servidor web y WebSocket adentro | Sí | Tablet o celular Android | **Elegida.** Los jugadores no instalan nada: escanean y juegan en el navegador, con iPhone o Android |
| App en iPad | Sí | iPad | Posible, pero compilarla exige una Mac |
| Página en internet (Cloudflare) | No | Cualquiera | Plan B si la tablet es un iPad. Usa el mismo juego; solo cambia el relevo |
| Bluetooth desde el navegador | Sí | Ninguno | Descartada: Safari en iPhone no lo soporta |

**Red.** Sirve cualquiera de estas, tenga o no internet:
- Todos en el mismo Wi-Fi. Las redes de invitados suelen aislar a los aparatos entre sí y ahí no funciona.
- El hotspot de cualquier celular o de la tablet.
- Red propia creada por la app (`startLocalOnlyHotspot` de Android). La sala muestra entonces dos QR: "1. Conéctate" (Wi-Fi) y "2. Entra a jugar" (dirección). En Android 13 o superior pide el permiso de dispositivos cercanos.

El QR lleva la IP, no un nombre `.local`, que en Android no siempre resuelve.

**Por probar con aparatos reales:** que un iPhone se mantenga en un Wi-Fi sin internet y no salte a datos móviles.

**Límites de servir por `http://` con una IP local:** el navegador no da bloqueo de apagado de pantalla ni `crypto.randomUUID`. La app mantiene la pantalla encendida de forma nativa. El celular debe tolerar que la pantalla se apague y reconectar solo.

**Por internet (Cloudflare).** Todas las salas viven en un solo Durable Object.
- **Dónde nace.** Cloudflare no tiene Durable Objects en Sudamérica; se pide el este de Norteamérica (`enam`), lo más cercano al Perú. Solo cuenta la primera vez que se crea: después no se mueve.
- **Cuánto aguanta gratis.** El plan gratuito da 100 000 pedidos y 13 000 GB-s al día. Un solo objeto encendido 24 horas gasta unos 10 800 GB-s, y los pulsos de una mesa de seis, cerca de 300 pedidos por hora: unas 300 horas de mesa al día (cálculo, no medición). Repartir las salas en varios objetos gastaría más.
- **Quien se va sin avisar.** Un celular callado 45 s se da por ido y un tablero callado 100 s deja la sala en espera; la sala se guarda 6 horas y el tablero vuelve con su clave.
- **Pantalla apagada o cambio de red.** El celular no insiste con la pantalla apagada; al encenderla o al pasar de Wi-Fi a datos comprueba la conexión y vuelve al instante.
- **Al publicar una versión nueva** se cortan todas las conexiones. El tablero reabre su sala con el mismo código; los celulares con asiento lo esperan y entran solos.
- **Si el celular no encuentra la mesa,** `mesa.espera` dice por qué: código equivocado, pantalla cerrada, falta «Continuar» o partida terminada. Con asiento guardado nunca pide el código otra vez: sigue buscando. `/jugar` sin código abre la última mesa (`?otra` pide uno nuevo). Si el tablero se recargó hace menos de 15 minutos y vuelve un celular de la partida, continúa sin preguntar.
- **Freno al abuso.** 20 salas y 100 conexiones por origen (una casa con IPv6 cuenta como un solo origen); quien pasa el límite de mensajes 3 segundos seguidos queda cortado.

## 3. Arquitectura
```
Tablet (tablero)                               Celulares
┌────────────────────────────────┐
│ Página del tablero             │   WebSocket   ┌─────────────┐
│  motor de reglas (autoridad)   │ ◄──────────► │ Página del  │
│  escena 3D y animaciones       │   por el      │ jugador     │
│ Relevo: sirve archivos y pasa  │   relevo      └─────────────┘
│ mensajes. No conoce las reglas │
└────────────────────────────────┘
```
El motor vive en la página del tablero y el relevo solo pasa mensajes. Así el mismo juego corre con tres relevos: Node (desarrollo), app Android (definitivo) y Cloudflare (plan B).

```
datos/     tablero.json, tarjetas.json
arte/      .blend y scripts de Blender
motor/     reglas, TypeScript puro, con pruebas
web/       Vite + TypeScript + Three.js; rutas /tablero y /jugar
relevo/    servidor Node para jugar en casa y desarrollar
nube/      el mismo relevo para Cloudflare
android/   app Kotlin con WebView y servidor Ktor (pendiente)
```

## 4. Que nada se cruce
- **Una sola autoridad y una sola cola.** El tablero procesa las acciones de una en una, en orden de llegada.
- **Cada acción trae identificador, versión del estado y clave del jugador.** Un doble toque o un reenvío se reconoce por el identificador y no se aplica dos veces. Si la versión es vieja y la acción ya no es válida, se rechaza y el celular se actualiza.
- **El tablero dice qué puede hacer cada jugador.** Cada celular recibe su lista de acciones permitidas y solo dibuja esos botones. El motor igual valida.
- **Fases con pila.** `tirar`, `decidirCompra`, `subasta`, `deuda`, `administrar`, `trato`, `fin`. Subasta, deuda y trato interrumpen, se resuelven y devuelven el turno a donde estaba.
- **Las animaciones no deciden.** El motor calcula la jugada y emite eventos; el tablero los anima en fila. Los celulares muestran el nuevo saldo cuando el tablero avisa que terminó, con un máximo de espera para no bloquearse.
- **Nadie se entera antes.** Mientras el tablero anima unos dados, los celulares (también el que recién vuelve a entrar) ven la jugada anterior; las siguientes les llegan en orden.
- **Sorteo de turnos.** Toda partida empieza en la fase `sorteo`: cada persona lanza sus dados en el orden de los asientos y el número más alto empieza. Quienes empatan vuelven a lanzar solo entre ellos, sin perder su lugar frente a los demás; tras 20 rondas decide el orden de los asientos. El dinero inicial se reparte al terminar. Un ausente o un automático lanza por la acción de siempre (`accionPorDefecto`). `colaSorteo` da la fila del primero al último; el tablero la pinta en `Sorteo.tsx` (nombre en grande y carrera de figuritas), el celular en `jugador/Sorteo.tsx` y en línea son los puestos sobre el mapa. En las dos vistas del celular el orden es una sola línea que se reacomoda, nunca una tabla (pedido de Gus): con más de cinco va sin nombres. Resuelto un desempate se vuelve a ver la primera tirada. `sortearTurnos` lo resuelve de una vez para demos, pruebas y simulación. Los empates son solo de este sorteo: la partida nunca termina empatada. Con el mismo patrimonio gana quien tiene más dinero, luego más terrenos y al final quien jugaba más tarde en la ronda (`compararFinal`).
- **Dados.** `escena/dados.ts` no tiene paredes: ruedan sobre el mapa, bajan a las casillas y, muy fuertes, se caen a la mesa (de unas 80 tiradas a toda fuerza, 23 terminaron con un dado fuera). Chocan con fichas, mazos y casas; la ficha se ladea y vuelve (`tambalear`). Una tirada con un dado recostado o perdido se descarta y se simula otra. Al avanzar, el dado que quedó fuera del mapa vuelve de un salto.
- **Un trato no detiene el turno.** Quien tiene el turno lanza y compra primero, aunque el trato sea suyo (`faseDe`); si se lo propusieron, lo contesta antes de terminar. Puede haber varios a la vez (`tratosPendientes`, al final de la pila): cada quien propone uno, y se contesta cualquiera por su `id`. Siempre se puede proponer, también en el turno de otro (pedido de Gus, 2026-12-26: ya no es una opción). Uno entre otros dos (`tratoDeOtros`) se cierra sin animarse y pasa a `mesa.porContar` al terminar el turno, con sus ofertas anteriores en `previas`; si no se aceptó, no se cuenta. Se narra («¡Alto!») antes de que empiece el turno siguiente: celulares y relojes esperan a `contado`, con tope de 15 s por cambio. Con una subasta o una deuda los tratos esperan en `tratosEnEspera` y vuelven solos; se anulan si lo jugado hace imposible cumplirlos, y se dan por rechazados a los 60 s de que su destinatario pueda contestar. Con los dados en el aire el celular guarda la propuesta y la envía cuando caen. Una contraoferta a medias se cierra si su trato ya no existe.
- **Seguir sin esperar los adornos.** El tablero libera los celulares cuando ya se vio el resultado (`alLlegar`); los billetes y cartas terminan de animarse mientras tanto.
- **Entrar rápido.** El celular recuerda su última mesa por un día y el nombre, la ficha y el color de su dueño (`comun/memoria.ts`). Si la partida ya empezó, muestra directo la vuelta con PIN.
- **Cortes que no avisan.** Tablero y celulares mandan un `pulso` al relevo si pasan 4 s sin mensajes; si no contesta, reconectan en segundos.
- **Freno a intrusos.** El relevo corta tras 5 códigos fallidos, limita fallos y conexiones por aparato, el tamaño de los mensajes del celular (16 KB) y las conexiones sin presentarse. La página lleva una política de contenido que solo permite lo propio.
- **Partidas separadas.** Cada partida tiene código propio; un mensaje de otra partida se descarta.
- **Reconexión.** La clave del jugador se guarda en su celular: si se cierra o se queda sin batería, vuelve a su asiento. Con el QR y su PIN puede retomar desde otro aparato.
- **El tablero guarda la partida tras cada acción** y ofrece continuarla si se reinicia.
- **Jugador ausente.** Si le toca y no está conectado, la partida se pausa y el anfitrión puede esperar, saltar o retirarlo.

Invariantes que las pruebas comprueban después de cada acción: el dinero no aparece ni desaparece fuera del banco, cada propiedad tiene un solo dueño, las casas en juego más las del banco siempre suman lo mismo, y nunca hay dos jugadores con el turno.

## 5. Reglas
Valores en `datos/tablero.json`.

- **Turno.** Se tiran dos dados y se avanza. Con dobles se repite; al tercer doble seguido se va a la Comisaría.
- **Vuelta.** Pasar o caer en la Plaza de Armas da S/ 200.
- **Compra.** Quien cae en una propiedad libre la compra o sale a subasta. En la subasta participan todos, incluido quien la rechazó, desde S/ 10.
- **Alquiler.** Se cobra solo. Grupo completo sin casas: alquiler doble. Propiedad hipotecada: no cobra.
- **Terminales.** S/ 25, 60, 120 o 220 según cuántos tenga el dueño.
- **Servicios.** La tirada por 4, o por 10 si tiene los dos.
- **Construcción.** Con el grupo completo y sin hipotecas en él, de forma pareja. Cuatro casas se cambian por un hotel. El banco tiene 28 casas y 10 hoteles; si varios quieren la última, se subasta. Se venden a mitad de precio, también de forma pareja.
- **Hipoteca.** Da la mitad del precio, sin construcciones en el grupo. Se levanta pagando 10 % más. Quien recibe una hipotecada paga el 10 % en el momento y decide si la levanta.
- **Comisaría.** Se sale con dobles, S/ 50 o salvoconducto. Al tercer intento fallido se paga y se avanza. Desde ahí se cobra alquiler, se negocia y se construye.
- **Mirador.** Descanso, sin efecto. Variante opcional: pozo con multas e impuestos.
- **Tratos.** Dinero, propiedades y salvoconductos entre dos jugadores, en cualquier momento salvo en subasta, deuda ajena o con otro trato pendiente. Quien recibe puede aceptar, rechazar o contraofertar. Antes de aplicarlo se revalida que ambos aún tengan lo ofrecido. Un predio con construcciones en su grupo no se negocia.
- **Deuda.** Si no alcanza, se abre la fase de deuda: vender, hipotecar o negociar hasta cubrirla, o declararse en bancarrota.
- **Bancarrota.** Contra un jugador: recibe todo lo que queda. Contra el banco: las propiedades se subastan. Gana el último en pie.

**Configurable:** dinero inicial, pago por vuelta, subastas, pozo del Mirador, límite de tiempo con victoria por patrimonio, tiempo máximo por decisión y reloj de la subasta.

**Decisiones que completan las reglas** (el motor las cumple y las prueba):
- Se construye, vende e hipoteca en el turno propio. También se vende e hipoteca para cubrir una deuda o para pujar por una propiedad.
- El remate tiene un reloj para todos: 20 s al abrir y al menos 10 s tras cada puja (`segundosSubasta`; `null` lo apaga). Al vencer gana quien va primero. No espera a los ausentes.
- La subasta sube de S/ 5 en S/ 5. Quien no llega al mínimo ni vendiendo todo sale solo.
- Cuando queda una casa u hotel y otro jugador también podría ponerla, se subasta desde lo que pagaría quien la pidió. Si gana otro, elige dónde va.
- Vender un grupo entero siempre se puede, aunque el banco no tenga casas para bajar un hotel.
- `bajarGrupo`: si el banco no tiene cuatro casas para bajar un hotel, el grupo baja parejo hasta donde alcancen.
- Quien recibe una hipotecada y la levanta antes de terminar su siguiente turno no paga el 10 % por segunda vez.
- Lo de quien sale se remata después de lo que esté en curso, para que nadie ofrezca dos veces el mismo dinero.
- Un trato exige que ambos den algo, y solo uno pone dinero. Quien debe no puede ceder algo por menos de lo que le daría el banco. Hay 5 propuestas por persona y turno.
- La bancarrota solo se ofrece cuando de verdad no se puede cubrir la deuda. Si se debía a varios, el efectivo se reparte y lo demás se subasta.
- Con límite de tiempo se completa la ronda, para que todos jueguen los mismos turnos.

**Economía medida** con jugadores automáticos (`pnpm simular`): la mitad de las partidas termina antes de 133 turnos con 2 personas, 147 con 4, 178 con 6 y 194 con 8. Con 2 personas, el 4 % no termina en 1500 turnos: para eso está el límite de tiempo. Los precios no se tocaron: no hubo una mejora clara. Falta contrastarlo con partidas entre personas.

## 6. Dirección visual: juego de caja con el mapa del Perú
Un juego original con aspecto de juego de mesa impreso: cartulina blanca, tintas vivas y fotos reales. Sin flores ni estética de retablo.

- **Nombre y anfitrión.** TUNANTE, por la Tunantada de Jauja. El Chuto es el anfitrión, banquero y rematador: cabezón, barba blanca, cachetes rojos y sombrero de cintas. Es un dibujo propio en vectores (`web/src/arte/chuto.ts`) con 14 poses; en pantalla se mueve con `chuto.css`, y en tablero, cartas y billetes va impreso.
- **Tablero.** 36 casillas alrededor del relieve real del Perú. Cada casilla lleva arriba la franja de color con el nombre, la foto del lugar y el precio. Por fuera, cada propiedad tiene cuatro solares donde se paran las casas.
- **Construcciones.** Casas verdes y hoteles rojos. Cuatro casas suben y cae el hotel.
- **Cartas.** Horizontales. Título: foto y nombre a la izquierda, alquileres a la derecha; el reverso es la hipoteca. Chasqui (turquesa) y Feria (fucsia): el Chuto a la izquierda, lo que pasó en blanco y la orden en amarillo.
- **Dinero.** Billetes de 10, 20, 50, 100 y 200 del «Banco del Tunante», con diseño propio; no imitan billetes reales ni de otros juegos.
- **Color.** Azul noche `#101b33`, blanco y amarillo sol `#ffc42e`. Los colores vivos son de los barrios y de los jugadores.
- **Letra.** Archivo variable: ancha y pesada en los títulos, condensada en las casillas, cifras de ancho fijo.
- **Isologo.** Letras propias: el hueco de P y R es una casa y el pie lleva una faja de rombos. Encima camina una llama con una casa al lomo, que sola es el ícono. Colores planos, sin degradados.
- **Cámara.** General para esperar; se acerca a quien tiene el turno, sigue la ficha casilla por casilla y gira para que cada lado se lea derecho. Al comprar: carta a la izquierda, ficha a la derecha, decisión abajo. En el remate, quien puja embiste a quien va ganando y ocupa la tarima. Tocar una casilla la acerca y muestra su título; arrastrar gira la mesa un momento.
- **Dados.** Se simulan con física (`escena/dados.ts`) y se elige qué cara lleva cada lado para que termine en el valor del motor. En el celular se arrastran y se lanzan hacia arriba.

### Imprenta
Todo lo impreso sale de `arte/impresion/*.mjs` (HTML y SVG que Edge convierte en láminas) y `cortar.py`. La web solo usa las imágenes de `web/public/impreso`. Las fotos son de Wikimedia Commons con licencia libre: autor y licencia quedan en `creditos.json` y se ven en el juego. El relieve viene de Terrain Tiles (AWS Open Data) y los límites, de Natural Earth.

### Fichas
Alpaca, caballo de paso, sombrero de paja, torito de Pucará, mototaxi, caballito de totora, cajón y gallito de las rocas, en Blender, a color, doradas o plateadas, con el aro del color del jugador.

### Presupuesto para la tablet
Cada ficha tiene dos modelos: detallado para el celular y ligero para el tablero. Con ocho fichas, veinte casas y cinco hoteles: 84 llamadas de dibujo y 338 000 triángulos. Falta medir los cuadros por segundo en la tablet; `calidad` baja sola si se caen.

## 7. Billetera del jugador
Vertical, a una mano, con las acciones abajo.

- **Cabecera fija:** ficha en 3D, nombre y saldo. Si debe, el saldo pasa a "Debes S/ X" con acceso a cómo cubrirlo.
- **Botón del momento:** una sola acción principal (Lanzar, Comprar, Pagar, Terminar turno). Fuera de turno dice a quién le toca.
- **Dinero:** billetes y monedas ordenados por valor y color, con diseño propio. Es una vista del saldo; el cambio se arma solo.
- **Propiedades:** tarjetas por grupo con el avance del conjunto. Al tocar una se abre su título impreso y se voltea para ver la hipoteca. Desde ahí se construye, vende o hipoteca, viendo antes cuánto queda.
- **Construcciones:** cada terreno muestra sus cuatro solares con casitas verdes o el hotel rojo.
- **Tratos:** arriba la mesa con el montón de cada uno; abajo, «Tu billetera» y la del otro: los billetes suman al tocarlos y las cartas van y vuelven con un toque. Nunca se dice quién gana o pierde ni se ofrece emparejar: Gus lo pidió porque le quita la gracia al juego.
- **Un cambio en la pantalla grande:** si negocia quien tiene el turno, el montón de cada quien va frente al del otro, con cartas encimadas y el dinero delante (`comun/Monton.tsx`, `EscenaTrato.tsx`), nombres chicos y la frase en el recuadro de los avisos; representa, no detalla; se aparta mientras hay una jugada en marcha. Si son otros dos, solo una etiqueta chica. Lo que esos dos cerraron se cuenta al terminar el turno: «¡Alto! Ocurrió algo mientras jugaban», la historia de las ofertas (`comun/narrar.ts`) y el cruce. Nada de eso frena los dados: si se lanzan, el relato se encoge a una etiqueta.
- **Lo que costó cada terreno:** `Titulo.costo` guarda el precio, la puja o el dinero de una venta simple; en un cambio con más cosas queda en `null`.
- **Subasta:** puja actual, botones de aumento rápido y retirarse.
- **Configuración:** nombre, sonido, vibración, movimiento reducido, tamaño de texto, PIN y salir.

Vibración solo en Android; en iPhone el aviso es visual y sonoro.

## 8. Hitos
Cada uno termina con algo que el usuario puede probar.

1. **Motor** con pruebas y simulación de partidas completas.
2. **Sala:** relevo Node, QR, ingreso, elección de ficha y reconexión.
3. **Arte en Blender:** primero la alpaca y una casa, validarlas con el usuario, y luego el resto.
4. **Tablero 3D** con todas las animaciones.
5. **Billetera** completa.
6. **Partida entera** con varios celulares a la vez, cortes de conexión y dobles toques.
7. **App Android** con servidor y red propia, probada con iPhone y Android sin internet.

Los hitos 1 a 6 se prueban con la laptop haciendo de relevo y la tablet abriendo la página del tablero.

## Fuentes de la evaluación de conexión
- Bluetooth en navegadores: https://caniuse.com/web-bluetooth
- Hotspot local de Android: https://developer.android.com/develop/connectivity/wifi/localonlyhotspot
- Servidor Ktor dentro de una app Android: https://dev.to/superfunicular/embedding-a-ktor-web-server-inside-an-android-app-2ica
- Bloqueo de apagado de pantalla: https://developer.mozilla.org/docs/Web/API/Screen_Wake_Lock_API

## Modo en línea

Para jugar cada quien en su casa. No hay pantalla grande: el tablero está dentro de cada celular, pensado para usarlo echado.

- **Dónde vive la partida.** En el servidor, con el mismo motor y anfitrión que la mesa de casa. Ningún celular es imprescindible: si se va quien creó la sala, la partida sigue.
- **Sala.** Código de seis números, enlace y QR. Quien se sienta primero es el anfitrión (corona): cambia las opciones, empieza, pausa, saca a alguien y cede el mando. Todos pueden cambiar de personaje hasta que empieza.
- **Traspaso.** Si el anfitrión sale o abandona, el mando pasa en el acto. Si solo pierde la conexión, a los 15 s en la sala o el final y a los 30 s jugando.
- **Ausentes.** Si le toca a alguien sin conexión, a los 45 s el juego decide por esa persona con prudencia; si sigue sin volver, a los 8 s. El asiento se conserva y se vuelve con el mismo enlace.
- **Guardado.** La sala duerme al minuto de quedar vacía y se guarda 24 horas desde la última jugada; también sobrevive a un reinicio del servidor.
- **Ritmo.** El resultado llega entero y cada celular lo cuenta en orden (dados, ficha, dinero, carta). Con jugadas en espera se apura; con el celular guardado se salta a lo último. Hasta que termina de contarse no se puede tocar lo siguiente.
- **Automáticos.** El anfitrión completa la sala con jugadores que mueve el servidor, o practica solo. Las personas van primero: si llega alguien con la sala llena, uno le deja su lugar, y cede la ficha o el color que otro quiera. Nunca son anfitriones. Un trato entre dos se les acepta si les conviene; no insisten con un terreno negado hasta cuatro rondas después.
- **Frases.** Ocho frases fijas con la pareja huanca, junto a la ficha de quien habla. No hay texto libre; cada quien puede dejar de verlas.
- **Reloj.** En línea cada decisión tiene 90 s de entrada (en casa, sin apuro): sin nadie en la mesa para avisarle, un distraído detendría a todos. El de otro se ve cuando le quedan 30 s.
- **Marcador.** La sala recuerda cuántas partidas ganó cada quien mientras dure.
- **Botón atrás.** Durante la partida no saca del juego: cierra lo abierto o muestra las opciones.
- **Sin pulso interno.** La mesa del servidor va con `sinPulso`: con el latido de las redes, una sala en silencio se daba por desconectada y perdía mensajes.

El tablero en línea es un plano inclinado con CSS (`proyectar` en `TableroVivo.tsx` dice dónde cae cada punto): las fichas van de pie con su nombre, los jugadores están sobre el mapa (`Puestos`) y la cámara se acerca a la ficha que avanza (`vivo.foco`). El centro no se inclina, porque ahí se lee y se toca.

## Aplicación

`comun/aplicacion.ts`: Chrome en Android la instala de verdad (manifiesto con íconos PNG, pantalla completa, ventana propia); «Descargar aplicación» usa el aviso del navegador y, donde no lo hay (iPhone, navegador dentro de WhatsApp), explica los pasos. Necesita `https`: en la red de casa por `http` no se puede. `public/sw.js` guarda solo la página «Sin internet» y el ícono, nunca el juego. Volver (`useAtras`) cierra lo abierto y, sin nada abierto, pregunta antes de salir; el nombre, la ficha y los ajustes se guardan en el aparato.
