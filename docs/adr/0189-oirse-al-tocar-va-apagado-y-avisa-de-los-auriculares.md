# ADR 0189 — Oírse al tocar va apagado y avisa de los auriculares

Fecha: 2026-11-24 · Estado: aceptada · Amplía:
[ADR 0187](./0187-el-canal-de-la-tarjeta-y-su-nivel.md) (el canal elegido es lo que
se oye, y `outputLatency` se lee para decir la ida y vuelta) · Se apoya en:
[ADR 0188](./0188-la-entrada-del-estudio-es-la-guitarra-por-cable.md) (saber si suena
por la entrada del propio ordenador),
[ADR 0079](./0079-el-marco-se-monta-una-vez-y-el-micro-sobrevive-a-navegar.md) (el
micro es uno) y
[ADR 0157](./0157-el-escritorio-captura-el-sonido-y-la-web-sigue-siendo-la-misma.md)
(la entrada de escritorio)

## Contexto

La entrada que se recomienda es la guitarra por cable a una tarjeta de sonido (ADR
0188). Con una eléctrica enchufada así **no se oye nada**: la pastilla no suena
sola, y la aplicación no devolvía lo que entraba. La cadena de análisis no se
conecta a los altavoces a propósito (`cadena-de-analisis.ts`): con unos altavoces
abiertos, el micro se oye a sí mismo y se acopla.

Hacen falta dos cosas que tiran en sentidos contrarios: **oírse**, para tocar por
cable, y **no acoplarse**, que con el micro del portátil y los altavoces es un
pitido a todo volumen en cuanto se enciende.

Muchas tarjetas ya resuelven lo primero por su cuenta: llevan **monitorización
directa**, un botón o una rueda que devuelve la entrada a los auriculares sin pasar
por el ordenador y sin retraso. Con ella, oírse también desde la aplicación es
oírse dos veces, la segunda unas decenas de milisegundos más tarde.

## Decisión

**Un interruptor «Oírme» junto al medidor de nivel, en la lista del mando del
micro, apagado de fábrica.**

- **Al encenderlo dice que hace falta llevar auriculares**: «Con auriculares: por
  los altavoces, lo que suena vuelve a entrar por el micro y se acopla.» Lo dice
  mientras está encendido, no un instante.
- **Con la entrada del propio ordenador no se enciende sin confirmarlo**: pide un
  «Llevo auriculares» o «Ahora no». Y **se apaga solo** si con él encendido la
  entrada pasa a serlo —se desenchufa la tarjeta y se cae al micro del portátil—,
  y lo dice. Se sabe con lo mismo que usa la entrada del estudio
  (`pareceLaDelPropioEquipo`, ADR 0188) sobre el nombre de la pista abierta, que es
  el aparato que dio el navegador de verdad, y si no lo trae, el de la elegida. Lo
  confirmado vale para esa entrada: con otra del propio ordenador se vuelve a pedir.
- **Un volumen propio**, de 0 a 1, que nunca sube por encima de lo que entra.
- **Una línea** dice que con una tarjeta con monitorización directa es mejor
  dejarlo apagado para no oírse dos veces.
- **Se guarda el volumen y no el interruptor**: al recargar empieza siempre
  apagado (`volumenDeOirme` en las preferencias, `state/oirme.ts`). Durante la
  sesión sí se recuerda, también con el micro cerrado: al abrirlo vuelve a sonar.
- **Junto al interruptor, la ida y vuelta que dice el navegador**, en ms, si la
  dice: la latencia de entrada del ADR 0187 (la pista y `baseLatency`) más
  `outputLatency`. Aquí sí se suma la salida, porque es lo que se oye; para la toma
  sigue sin sumarse. Se vuelve a leer cada segundo, porque `outputLatency` cambia
  mientras suena.

### Por dónde va

**Del puente del canal (ADR 0187) a `destination`, por un `GainNode` propio**, sin
tocar nada de la cadena (`audio/monitor.ts`, `montarRamaDelMonitor`):

- **Antes de los pasos bajos del análisis**: oírse la guitarra recortada a 3 kHz
  sería oírla apagada. El puente reparte la misma señal a la cadena y a esta rama.
- **Lo que se oye es el canal elegido**, porque cuelga del puente: con «Canal 2»
  se oye la 2. **En mono** (`channelCount: 1`, explícito): con «Mezcla» y la
  guitarra en la entrada 1 de una tarjeta de dos, sonaría solo por un oído.
- **Apagado es ganancia cero, no desenchufado**, y los cambios son una rampa de
  15 ms (`setTargetAtTime`): un salto seco de cero a uno es un chasquido en los
  auriculares.
- **No se cuela en lo que se graba.** La toma graba la pista de `getUserMedia`
  (`GrabadoraDelFlujo`, `stream-source.ts`), que no pasa por el grafo; lo que sale
  por `destination` no vuelve a él. Lo prueba `web-audio-input.test.ts`.
- **Sin código en el hilo del audio**: un `GainNode` y nada de worklet.

**Con la banda y el metrónomo no comparte contexto.** Cada uno tiene el suyo
(`metronome.ts`, `progression-player.ts`) y el navegador los mezcla en la salida.
Medido: sin cortes (abajo).

### En el escritorio no se ofrece

La entrada de escritorio (ADR 0157) mete lo que manda el programa en una cola de
50 ms dentro del worklet, para aguantar las ráfagas de WebView2 y la deriva de los
relojes. Oírse desde ahí sería esos 50 ms más la captura y la salida, y **oírse tan
tarde estorba más que no oírse**. No se ofrece, y la lista lo explica: «En el
programa de escritorio no se puede: el sonido llega con al menos 50 ms de retraso,
y oírse tan tarde estorba al tocar. Si tu tarjeta deja oírse por ella, usa eso.»
`NativeAudioInput` no implementa `ConMonitor`.

## Lo medido

En Chromium 1255 sin ventana, con el micro falso, en WSL2, encendiendo «Oírme» en
`/afinar` y leyendo el contexto de la entrada dieciséis veces, cada medio segundo:

| Lo que dice el navegador                   | Valor                              |
| ------------------------------------------ | ---------------------------------- |
| Pista, `getSettings().latency`             | 10 ms                              |
| Contexto, `baseLatency` (`interactive`)    | 11,6 ms                            |
| Contexto, `outputLatency`                  | de 81 a 271 ms, subiendo y bajando |
| **Ida y vuelta que enseña**                | **de 83 a 272 ms**                 |
| Ganancia de la rama al encender, y canales | 0,7 (el volumen de fábrica), 1     |

**Esa salida no es la de un equipo con altavoces**: en WSL2 sin ventana el sonido
va a un servidor de audio emulado. Lo que sí dice es que la cifra que se enseña es
la que da el navegador y se pone al día. **Con una tarjeta y unos auriculares de
verdad no se ha medido**, ni se ha comprobado con un bucle que sea lo que tarda:
queda en `docs/PARA-PUBLICAR.md`.

**Con otro contexto sonando a la vez** (un oscilador en un `AudioContext` aparte,
como el metrónomo y la banda), el reloj del de la entrada avanza igual: el peor
desfase entre su `currentTime` y el reloj de la página en tramos de 100 ms es de
16 ms solo y de 16 ms con el otro (es el bloque de 512 muestras en que avanza ese
reloj), y en cuatro segundos se separan 0,3 ms solo y 12 ms con el otro, que es un
bloque. El contexto sigue
`running`, el afinador sigue leyendo y la consola queda sin errores. Al apagar, la
ganancia vuelve a 0.

## Alternativas descartadas

- **Encendido de fábrica con una tarjeta.** Es lo que parecería cómodo: quien
  enchufa la guitarra quiere oírla. Pero el navegador no dice si una entrada es una
  tarjeta (ADR 0188): solo se reconoce el micro del propio ordenador, y no siempre.
  Una cámara web o unos cascos con micro se llaman cualquier cosa, y equivocarse
  hacia «encendido» es un acople al abrir la página. Además, quien tiene una
  tarjeta con monitorización directa se oiría dos veces sin haberlo pedido.
- **Con efectos desde el principio** (ecualizador, reverberación, un simulador de
  amplificador). Es lo siguiente que se pide al oírse por cable, pero cada efecto
  es un procesado más en el hilo del audio y una cola más; un simulador de
  amplificador es un proyecto en sí. Primero, oírse limpio y medir cuánto tarda.
- **Colgarlo de la salida de la cadena**, después de los pasos bajos. Era una línea
  menos, y se oiría la guitarra sin nada por encima de 3 kHz.
- **Encender y apagar conectando y desconectando** la rama. Cada cambio sería un
  chasquido, y conectar a mitad de un bloque no se puede suavizar.
- **Un contexto para todo** (la entrada, el metrónomo y la banda en el mismo). Daría
  un reloj único y una sola `outputLatency`, pero es mover tres piezas que hoy
  abren y cierran el suyo cuando quieren, y medido no hacía falta para que no se
  corte.
- **Ofrecerlo también en el escritorio.** Ver arriba: la cola de 50 ms está para
  que la captura no se corte, y acortarla para oírse lo rompería.
- **Recordar el interruptor al recargar**, como el resto de preferencias. Se
  recuerda todo menos esto, porque es lo único que puede pitar al abrir la página.

## Consecuencias

- La lista del mando del micro tiene un bloque más, debajo del nivel.
- `WorkspacePreferences` gana `volumenDeOirme`, que solo acepta un número de 0 a 1.
- `pistaDe` dice también el nombre del aparato abierto.
- El registro del navegador cuenta cada encendido y apagado con la ida y vuelta:
  `monitor-oirse: encendido; ida y vuelta 82.6 ms`.
- Si un día se quiere oírse en el escritorio, hace falta una ruta propia para el
  monitor en el programa (de `cpal` a la salida, sin pasar por la página).
