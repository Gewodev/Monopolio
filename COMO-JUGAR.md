# Cómo jugar TUNANTE

1. En la laptop, doble clic en **JUGAR**. La primera vez tarda un poco porque se prepara solo.
2. En la tablet, abre en el navegador la dirección que aparece en esa ventana, por ejemplo `http://192.168.1.5:8080`, y toca **Abrir el tablero**.
3. Cada jugador escanea el QR con la cámara de su celular, elige su ficha, su acabado (a color, dorado o plateado) y su color, y entra.
4. Cuando estén todos, toca **Empezar partida** en la tablet.
5. En tu turno, desliza los dados hacia arriba en tu celular: caen en el tablero.
6. Toca cualquier casilla del tablero para verla de cerca; arrastra para girar la mesa.

Todos los aparatos deben estar en el mismo Wi-Fi o en el hotspot de un celular. No hace falta internet.

## Si algo falla
- **El celular no abre la página.** Revisa que esté en la misma red. Si Windows preguntó por el firewall, hay que permitir el acceso a Node. En la sala, toca «Probar otra dirección» si aparece.
- **Alguien se quedó sin batería.** Entra desde otro aparato con el QR del menú de la tablet y su PIN, que también está en ese menú.
- **Se cerró el tablero.** Vuelve a abrirlo: ofrece continuar la partida tal como estaba.
- **Alguien tuvo que irse.** Menú del tablero, **Retirar**. Lo suyo sale a subasta.
- **La tablet se siente lenta.** Menú, **Ajustes**, **Gráficos: Ligeros**.

## Para practicar sin gente
Con una mesa abierta, esto sienta jugadores automáticos (cambia `ABCD` por tu código):

```
cd web
node pruebas/mesa-llena.ts ABCD 3
```
