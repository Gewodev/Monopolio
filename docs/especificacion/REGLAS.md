# PERUPOLY · reglas y qué debe mostrar cada una

**Manda el motor** (`motor/src` y sus pruebas) y los números de `datos/`. Este resumen se cotejó leyendo ese código el 2026-12-25; si algún día difieren, vale el motor. Sirve para que la interfaz explique bien cada momento.

## Partida
De 2 a 8 jugadores, S/ 1600 al empezar, S/ 200 por vuelta. El banco tiene 28 casas y 10 hoteles. Dos mazos de 12 cartas.

## Turno
Lanzar, avanzar, resolver la casilla, administrar y terminar. Con dobles se lanza otra vez; el tercer doble seguido lleva a la Comisaría sin mover la ficha.
**Mostrar:** qué toca hacer en un solo botón. Tras un doble, "Doble, lanzas otra vez"; tras dos, avisar que el tercero lleva a la Comisaría.

## Las 36 casillas
| Casilla | Qué pasa |
|---|---|
| Lugar, terminal o servicio libre | Comprar o subastar |
| De otro | Paga alquiler |
| Propia o hipotecada | Nada |
| 2 y 30 Feria; 7 y 20 Chasqui | Saca una carta |
| 4 Peaje Panamericana, 34 Arbitrios | Paga S/ 80 y S/ 150 |
| 0 Plaza de Armas | Cobra la vuelta al pasar o caer, una vez |
| 9 Comisaría | De visita, sin efecto |
| 18 Mirador | Descanso. Si la sala activó el pozo, se lo lleva |
| 27 Control Policial | Directo a la Comisaría, sin cobrar la vuelta |

## Alquiler
- **Lugar:** base; el doble con el grupo completo y sin construir en ese lugar; con casas u hotel, su fila.
- **Terminal:** S/ 25, 60, 120 o 220 según cuántas tenga el dueño. Una hipotecada cuenta para la cantidad, pero no cobra.
- **Servicio:** 4 veces los dados con uno, 10 veces con los dos.
- **Carta al terminal más cercano:** el doble.
- El dinero se mueve solo. El botón "Cobrar" dispara la escena, no el pago: nadie pierde un alquiler por distraerse.

**Mostrar:** la fila exacta de la carta que se está cobrando y, en servicios, la cuenta: "9 en los dados × 4 = S/ 36".

## Subasta
Participan todos, también quien no quiso comprar. Empieza en S/ 10 y sube al menos S/ 5. Nadie ofrece más que su efectivo; puede vender o hipotecar antes de ofertar si el botón está disponible. Termina cuando los demás se retiran o cuando vence el reloj: 20 s al abrir, y cada oferta deja al menos 10 s. El reloj se cambia o se apaga en los ajustes de la sala. Sin ofertas, queda en el banco.
**Mostrar:** la cuenta regresiva, quién va ganando, quién sigue en pie y el mínimo siguiente.

## Comisaría
Antes de lanzar puede pagar S/ 50 o usar un salvoconducto. Si no, intenta sacar dobles: si salen, avanza sin lanzar de nuevo. Al tercer intento fallido paga S/ 50 y avanza. Sigue cobrando alquiler.
**Mostrar:** "Intento 2 de 3" y las tres salidas con su costo.

## Casas y hoteles
Con el grupo completo y sin hipotecas en él. Se construye y se vende parejo. El hotel pide 4 casas en todo el grupo y las devuelve al banco. Vender paga la mitad. Si queda una sola pieza y otro también la puede poner, se subasta. Si el banco no tiene 4 casas para bajar un hotel, se baja el grupo parejo hasta donde alcancen las casas, o se vende entero.
**Mostrar:** en qué lugar toca construir ahora y, si no se puede, por qué.

## Hipoteca
Sin construcciones en el grupo. No cobra alquiler. Levantarla cuesta su valor más 10 %. Quien recibe una hipotecada paga el 10 % en el momento; si la levanta antes de terminar su siguiente turno, paga solo el valor.

## Tratos
Lugares, terminales, servicios, salvoconductos y dinero de un solo lado. Los dos deben dar algo. Nada de un grupo con construcciones. Hasta 5 propuestas por turno.
**Mostrar:** das y recibes, efectivo final de ambos y el 10 % de lo hipotecado.

## Deuda y quiebra
Si el efectivo no alcanza, se abre la deuda: vender, hipotecar o hacer tratos. Solo puede declararse en quiebra quien no la cubre ni liquidando todo. Con un solo acreedor, este hereda lo suyo; si no, vuelve al banco y se subasta. Gana quien queda, o el mayor patrimonio si la sala puso límite de tiempo.
**Mostrar:** cuánto falta y qué cubre cada venta.

## Para revisar en la interfaz
Tercer doble; doble al salir de la Comisaría; tercer intento sin dinero; carta que pasa por la Plaza; retroceder tres casillas; terminal hipotecada; última casa pedida por dos; vender hotel sin casas en el banco; trato con hipotecada; quiebra ante jugador y ante banco; oferta tardía; doble toque en Comprar; recargar el celular en cada estado.

## Fuentes de la investigación
[Instrucciones clásicas, edición británica](https://richunclepennybags.co.uk/wp-content/uploads/2022/11/Monopoly-classic-rules-instructions.pdf) · [Winning Moves 2021](https://winningmoves.de/media/4d/66/75/1714141247/MPY_Rules_ESL_2021_Standard_MP02_Komprimiert.pdf) · [Asmodee UK](https://asmodee.co.uk/blogs/news/monopoly-rules) · [Wikibooks](https://en.wikibooks.org/wiki/Monopoly/Official_Rules). El PDF oficial de Hasbro no se pudo leer desde aquí.
