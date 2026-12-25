# PERUPOLY · reglas completas

Los números y los textos de cartas están en `/datos`, que manda sobre cualquier cifra o posición escrita aquí. Este archivo define el comportamiento; `docs/DISENO.md` describe el que ya está programado.
Marcas: **[O]** regla oficial, según las fuentes del final. **[D]** decisión nuestra, donde la regla de mesa no alcanza o el juego digital necesita precisión.

## 1. Preparación
- De 2 a 8 jugadores. Cada uno empieza con S/ 1,500: 2×500, 4×100, 1×50, 1×20, 2×10, 1×5, 5×1 [O].
- El banco tiene dinero sin límite, 32 casas y 12 hoteles [O].
- Se barajan los dos mazos de 16 cartas. Todos parten en la SALIDA. Empieza quien saque más; los empatados repiten [O; desempate D].

## 2. Turno
1. **Inicio.** Si está preso, va a la sección 6.
2. **Lanzar** dos dados y avanzar la suma, en orden creciente de `pos`.
3. **Pasar o caer en la SALIDA**: cobra S/ 200 una sola vez por paso [O]. Retroceder o ir a la cárcel nunca paga.
4. **Resolver la casilla** (sección 3), incluidas cartas encadenadas.
5. **Dobles**: tras resolver, lanza otra vez. El tercer doble seguido lleva directo a la cárcel, sin mover la ficha por esos dados [O].
6. **Terminar turno**: solo si no hay deuda, subasta ni decisión pendiente. Ir a la cárcel termina el turno aunque haya salido doble.

## 3. Casillas
| Casilla | Qué pasa |
|---|---|
| Libre (terreno, estación, servicio) | Comprar al precio impreso o subastar. No existe "pasar" [O] |
| Propia, o hipotecada | Nada |
| De otro | Alquiler (sección 4) |
| Suerte / Minka | Saca la carta de arriba, se resuelve y vuelve abajo |
| Impuesto a la renta / de lujo | S/ 200 / S/ 100 al banco. Montos fijos, como en la edición actual |
| Cárcel | De visita, sin efecto |
| Plaza Libre | Nada. No hay pozo [O] |
| ¡A la cárcel! | Directo a `pos` 10, sin cobrar |

## 4. Alquiler
- **Terreno**: base; el doble si el dueño tiene el grupo completo y ese terreno no tiene edificios. Sigue siendo doble aunque *otro* terreno del grupo esté hipotecado [O]. Con edificios se cobra solo la fila correspondiente.
- **Estación**: 25, 50, 100 o 200 según cuántas tenga el dueño. Las hipotecadas cuentan para la cantidad, pero no cobran [O].
- **Servicio**: 4 veces los dados con uno, 10 veces con los dos. Se usan los dados con los que llegó.
- **Por carta**: a estación más cercana, doble del alquiler normal. A servicio más cercano, nuevo lanzamiento por 10, tenga uno o dos.
- El dueño preso cobra igual [O].
- **Cobro** [D]: en la mesa el dueño pierde el alquiler si no lo pide. Aquí no se pierde: el servidor mueve el dinero al llegar y el botón "Cobrar" solo dispara la escena. Si no lo toca en 4 s, la escena sigue sola.

## 5. Subastas
- Cuando alguien no compra, el terreno se subasta. Participan todos los activos, también quien lo rechazó y los presos [O].
- Empieza en S/ 10, con aumentos mínimos de S/ 1 [O, edición actual]. Botones +1, +10, +50, +100.
- Nadie ofrece más que su efectivo disponible. No se vende ni hipoteca durante la subasta [D].
- Reloj de 10 s; cada oferta lo deja en al menos 5 s [D]. Quien se retira no vuelve a entrar.
- El servidor ordena las ofertas por llegada; una oferta que ya no supera a la actual se rechaza con el nuevo monto.
- Sin ofertas, el terreno sigue en el banco. Una sola oferta gana.

## 6. Cárcel
Se entra por la casilla, por carta o por tercer doble.
- **Turnos 1 y 2**: pagar S/ 50 o usar una carta *antes* de lanzar, y luego lanzar y mover normal, con dobles normales. O intentar sacar dobles.
- **Dobles en el intento**: sale gratis, avanza esa suma y **no** lanza de nuevo [O].
- **Tercer intento fallido**: paga S/ 50 y avanza esa suma [O]. Si no le alcanza, se abre una deuda con el banco; al pagarla, avanza.
- En el turno 3 también puede pagar o usar carta antes de lanzar.
- Preso puede cobrar, construir, hipotecar, negociar y ofertar [O].

## 7. Casas y hoteles
- Requiere el grupo completo y ninguna hipoteca en él [O].
- **Parejo**: la diferencia dentro del grupo nunca pasa de 1, al construir y al vender [O]. El hotel cuenta como nivel 5.
- Hotel: exige nivel 4 en todos los terrenos del grupo; cuesta lo mismo que una casa y devuelve 4 casas al banco [O].
- Vender devuelve la mitad del costo de construcción [O].
- **Cuándo** [D]: en su turno, antes de lanzar o después de resolver; en turno ajeno, antes de que el jugador activo lance. Nunca con dados, carta, subasta o deuda ajena en curso.
- **Escasez**: sin piezas en el banco, no se construye [O]. No se puede pasar a hotel "saltando" casas que no existen.
- **Varios quieren las últimas piezas**: cuando quedan menos piezas de las que podrían pedirse, un pedido abre 5 s para que otros se sumen. Si lo pedido supera lo que hay, se subasta pieza por pieza, desde S/ 10; el ganador elige un terreno válido suyo [O la subasta; D el tiempo].
- **Vender un hotel sin 4 casas en el banco** [D]: no puede volver a nivel 4. La app ofrece bajar el grupo entero, parejo, al nivel más alto que las casas disponibles permitan. Paga la mitad de todos los niveles vendidos. Ejemplo: 3 hoteles, casas a S/ 100, 5 casas en el banco. Queda en 2, 2, 1 (5 casas); vende 10 niveles y recibe S/ 500.

## 8. Hipotecas
- Solo sin edificios en todo el grupo. Recibe el valor impreso, no cobra alquiler y no se construye en el grupo [O].
- Levantarla: valor + 10 % [O]. El 10 % se redondea hacia arriba al sol: 75 paga 83 [D].
- **Al recibir una hipotecada** por cambio o quiebra: paga el 10 % en el acto y elige levantarla ya, sumando el valor, o dejarla. Si la deja, luego paga valor + 10 % otra vez [O].

## 9. Cambios entre jugadores
- Efectivo, terrenos, estaciones, servicios y cartas de salir libre, en cualquier mezcla [O].
- No se cambia ningún terreno de un grupo que tenga edificios; primero se venden [O].
- No hay préstamos ni promesas de alquiler futuro [O].
- En cualquier momento sin dados, carta ni subasta en curso. Un deudor puede cambiar para juntar dinero.
- La propuesta muestra **das / recibes**, el efectivo final y el 10 % de cada hipotecada.
- Aceptar es atómico: el servidor revalida todo. Si algo cambió, la propuesta caduca y avisa qué cambió. Máximo una propuesta abierta por pareja; vence a los 60 s [D].

## 10. Deudas y quiebra
Una obligación que supera el efectivo abre el estado **DEUDA** con acreedor, monto y motivo.
1. El deudor puede vender edificios, hipotecar o cambiar. La app muestra cuánto falta y cuánto podría juntar.
2. Al llegar al monto, se paga y el turno sigue donde quedó.
3. Si `efectivo + mitad de edificios + hipotecas posibles < deuda`, aparece "Declararse en quiebra". Puede intentar un cambio antes. Tiempo: 90 s; si vence, liquida automáticamente, y si no alcanza, quiebra [D].

**Quiebra ante un jugador** [O]: los edificios vuelven al banco a mitad de precio y ese efectivo, más el resto del dinero, terrenos y cartas, pasa al acreedor. Este paga el 10 % de cada hipotecada; si no puede, abre su propia deuda con el banco.
**Quiebra ante el banco** [O]: se devuelve todo, se cancelan las hipotecas y se subasta cada propiedad, en orden de `pos` [D]. Las cartas de salir libre van al fondo de su mazo.
**Pagos a varios** [D]: `pagar_a_cada_uno` y `cobrar_a_cada_uno` crean deudas separadas en orden de turno. Quien quiebra a mitad entrega lo que queda al acreedor de esa deuda; las siguientes se anulan.
Gana el último activo. Se muestra la tabla final por patrimonio en su mejor momento.

## 11. Cartas
- "Salir libre" sale del mazo mientras alguien la tenga; al usarla vuelve al fondo.
- Ir a la más cercana es siempre hacia adelante. Desde `pos` 36, estación → 5 y servicio → 12, y se cobra la SALIDA.
- Retroceder 3 desde 36 cae en Minka (33): se saca otra carta. Desde 7 cae en el impuesto; desde 22, en Máncora.
- Reparaciones: casas y hoteles se cuentan aparte. Con 0 edificios se muestra "No pagas nada".

## 12. Desconexión y abandono [D]
- La sesión se guarda en el celular con un código secreto; recargar vuelve al mismo lugar en la partida.
- Jugador caído: los demás siguen. En su turno se esperan 60 s y luego el juego actúa con lo seguro: lanza, no compra, no oferta, no acepta cambios, paga lo debido.
- Tras 5 min, los demás pueden votar que salga. Salir equivale a quiebra ante el banco. Con deuda pendiente a un jugador, primero se resuelve esa.
- Si se cae la pantalla grande, el estado sigue en el servidor y otra pantalla puede abrir la sala.

## 13. Opciones de sala, apagadas por defecto
- Partida corta: termina en 60 o 90 min. Patrimonio = efectivo + precio de propiedades libres + mitad del precio de las hipotecadas + costo de edificios.
- Pozo en Plaza Libre. Avisar que alarga la partida.
- Sin subastas. Avisar que cambia el equilibrio.

## 14. Contrato para el código
- **El servidor manda.** El celular envía intenciones (`lanzar`, `ofertar`, …); nunca resultados. Los dados los sortea el servidor con generador criptográfico.
- Estados: `SALA → INICIO_TURNO → MOVIENDO → RESOLVIENDO → {DECISION_COMPRA | SUBASTA | CARTA | DEUDA} → POST_LANZAMIENTO → INICIO_TURNO …→ FIN`. `DEUDA` y `SUBASTA` guardan a qué estado volver, porque pueden anidarse.
- Cada acción lleva `idAccion` único. Repetida, devuelve el mismo resultado: un doble toque no compra dos veces.
- Cada cambio aumenta `version` y emite un evento. Reconectar pide el estado completo, no los eventos perdidos.
- Las animaciones nunca bloquean el estado: la pantalla las encola, las acelera si se atrasa y siempre termina en el estado del servidor.
- Montos en enteros.

**Invariantes que se prueban tras cada acción:** ningún efectivo negativo; las casas en juego más el banco suman 32 y los hoteles 12; cada propiedad tiene un dueño o es del banco; ningún grupo con diferencia mayor que 1; ninguna hipoteca en un grupo con edificios; cada mazo más las cartas guardadas suma 16; el dinero solo cambia por pagos con origen y destino.

**Casos mínimos de prueba:** tercer doble; doble al salir de la cárcel; tercer intento sin dinero; carta desde 36 que pasa la SALIDA; Suerte→Minka encadenadas; alquiler doble con otro terreno hipotecado; estación hipotecada; última casa pedida por dos; vender hotel sin casas; cambio con hipotecada; cambio que caduca; quiebra ante jugador y ante banco; padrino que quiebra en el segundo pago; oferta tardía; doble toque en Comprar; recarga del celular en cada estado.

## Fuentes
- [Instrucciones clásicas, edición británica](https://richunclepennybags.co.uk/wp-content/uploads/2022/11/Monopoly-classic-rules-instructions.pdf): subasta desde 10, dobles, cárcel, venta de hoteles, hipotecas, quiebra.
- [Reglas Winning Moves 2021](https://winningmoves.de/media/4d/66/75/1714141247/MPY_Rules_ESL_2021_Standard_MP02_Komprimiert.pdf): cambios, escasez, préstamos prohibidos. Ahí la subasta empieza en 1; se eligió 10, que coincide en dos fuentes.
- [Asmodee UK](https://asmodee.co.uk/blogs/news/monopoly-rules): reparto inicial. Dice que tras salir con dobles se lanza de nuevo; las reglas de Wikibooks dicen que no, y se eligió esta última lectura, la habitual.
- [Wikibooks](https://en.wikibooks.org/wiki/Monopoly/Official_Rules): precios, alquileres y turnos en la cárcel. [Costos de casas](https://latestcost.com/monopoly-house-costs-pricing/).
- Efectos de cartas: [Community Chest](https://monopoly.fandom.com/wiki/Community_Chest_(card)) y [Chance](https://monopoly.fandom.com/wiki/Chance?oldid=4511). Nuestros textos son originales.
- El PDF oficial de Hasbro no se pudo leer desde aquí.
