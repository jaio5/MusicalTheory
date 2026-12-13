# ADR 0187 — El canal de la tarjeta, su nivel y la latencia que dice el navegador

> **Ampliado por [ADR 0189](./0189-oirse-al-tocar-va-apagado-y-avisa-de-los-auriculares.md):** del puente del canal cuelga también «Oírme», y `outputLatency` se lee para enseñar la ida y vuelta junto al interruptor. Para la toma sigue sin sumarse.

Fecha: 2026-11-24 · Estado: aceptada · Amplía:
[ADR 0079](./0079-el-marco-se-monta-una-vez-y-el-micro-sobrevive-a-navegar.md) (la
entrada es una, y ahora se elige también su canal) y
[ADR 0157](./0157-el-escritorio-captura-el-sonido-y-la-web-sigue-siendo-la-misma.md)
(la latencia de la web deja de valer cero) · Se apoya en:
[ADR 0186](./0186-el-tono-se-calcula-en-el-worklet.md) (el pico lo mide el worklet)
y [ADR 0188](./0188-la-entrada-del-estudio-es-la-guitarra-por-cable.md) (la
recomendación de la tarjeta)

## Contexto

La entrada que se recomienda es la guitarra por cable a una tarjeta de sonido (ADR
0188). Con la tarjeta enchufada aparecen tres cosas que con el micro del portátil no
existían:

- **Dos entradas en un aparato.** Una tarjeta de dos canales llega al navegador
  como una entrada estéreo: la guitarra en la 1 y, si hay, un micro en la 2. El
  analizador las mezcla a una, y entonces se analizan las dos a la vez.
- **La ganancia la pone quien toca**, con una rueda en la tarjeta. Si la pone alta,
  la tarjeta recorta, y lo recortado ni se oye bien ni se analiza bien. Sin un
  medidor, no hay manera de saberlo desde la aplicación.
- **La latencia.** La toma con claqueta descontaba la de la entrada de escritorio
  y en la web valía cero (ADR 0157), porque el navegador «no la da de forma
  fiable». Chromium sí da dos cifras: la de la pista y la del contexto.

## Decisión

### El canal

**En la lista del mando del micro se elige el canal: «Mezcla», «Canal 1» o «Canal
2»**, y se guarda con las preferencias como el micro (`canalDeEntrada`).

- **«Mezcla» es lo de siempre**: no se pide nada nuevo a `getUserMedia` y el
  analizador mezcla lo que llegue. Las cifras del ADR 0152 son de esto.
- **Con un canal elegido se piden dos** (`channelCount: { ideal: 2 }`) y un
  `ChannelSplitterNode` deja pasar solo ese a la cadena de análisis. Entre la
  fuente y la cadena hay un `GainNode` a 1 que hace de puente: cambiar de canal es
  reconectar lo que entra en él, **en caliente y sin volver a pedir el aparato**.
- **Salvo si se abrió con la mezcla y llegó en mono** (o sin decir sus canales):
  el navegador ya ha mezclado los dos, y reconectar el puente no los separa
  —«Canal 2» sonaba como el 1 y el mando decía «Esta entrada da un solo canal»
  con una tarjeta de dos—. Entonces se abre otra vez pidiendo dos, como al cambiar
  de micro: primero la nueva y luego se cierra la vieja; si la nueva no abre, se
  reconecta la que hay. Una pista pedida con dos que trae uno no se vuelve a abrir:
  el aparato tiene uno.
- **El segundo canal de un aparato de uno es el primero**: lo dice la pista
  (`getSettings().channelCount`), y el mando avisa.
- **Durante una toma, el cambio espera**, como el del micro: el nivel de dos
  canales no se parece y el salto se transcribiría como un ataque. Al acabar, la
  entrada se vuelve a abrir con el canal nuevo.
- **Lo grabado se vuelve a analizar por el canal que se oía**: la toma graba el
  aparato entero, y al parar se decodifica ese canal y no el primero.
- **En el escritorio no se ofrece**: el programa mezcla a uno al capturar (ADR
  0157), y un mando que no hace nada es peor que no tenerlo.

### El nivel

**Debajo del canal, una barra con el pico de lo que entra y un aviso cuando
satura.** El pico lo mide el worklet del tono sobre la señal cruda del canal que se
escucha, sin los pasos bajos (ADR 0186), y viaja en el mismo mensaje que la nota:
veinte por segundo, sin un mensaje más.

- **La barra va lineal en decibelios, de −60 a 0 dBFS**, como un vúmetro.
- **Avisa desde −1 dBFS** y sostiene el aviso dos segundos: «Satura: baja la
  ganancia de la tarjeta hasta que deje de avisar». Un decibelio por debajo del
  techo para avisar cuando está a punto de recortar, que es cuando todavía se
  salva la toma, y no solo cuando ya ha recortado.
- **Solo escucha con la lista abierta y el micro escuchando**, y la barra se mueve
  escribiendo su ancho, sin pasar por React: veinte renders por segundo de la
  lista entera para mover un ancho no tienen sentido. El aviso sí pasa por React,
  porque cambia una vez cada mucho, y va en un `role="status"`.
- Sin worklet (el respaldo del ADR 0186), no hay pico y la barra no se mueve.
- **Con «Mezcla», el pico es el de la media de los dos canales**, porque el worklet
  mezcla a uno como el analizador: un canal que recorta solo puede quedarse por
  debajo del aviso. Con un canal elegido, el pico es el suyo.

La recomendación de la tarjeta **no se repite aquí**: es la entrada del estudio, y
ya está en la misma lista, debajo (ADR 0188).

### La latencia de la web

**`new AudioContext({ latencyHint: 'interactive' })`**, dicho y no dejado al
navegador, y **la entrada del navegador dice su latencia** como la de escritorio
(`latencia-conocida.ts`): la de la pista (`getSettings().latency`, que Chromium da y
TypeScript todavía no trae) más la del contexto (`baseLatency`). Si el navegador no
da ninguna, nula, y la toma no descuenta nada, como antes.

**`outputLatency` no se suma, y es a propósito.** Es lo que tarda el sonido en salir
por los altavoces, y eso ya lo cuenta el metrónomo al decir cuándo suena cada clic
(`metronome.ts`, que suma `baseLatency` y `outputLatency` de su contexto): el
compás uno de la cuenta atrás está puesto cuando se oye, no cuando se programa.
Sumarlo también a la entrada lo descontaría dos veces.

## Lo medido

En Chromium 1255 sin ventana, con el micro falso, en WSL2:

| Lo que dice el navegador                | Valor                                         |
| --------------------------------------- | --------------------------------------------- |
| Pista, `getSettings().latency`          | 10 ms                                         |
| Contexto, `baseLatency` (`interactive`) | 11,6 ms (512 muestras a 44,1 kHz)             |
| Contexto, `outputLatency`               | entre 71 y 209 ms en ocho medidas (no se usa) |
| **Lo que descuenta la toma**            | **21,6 ms**                                   |
| Canales de la pista                     | 2                                             |

Con el canal 2 elegido y una toma de GuitarSet por el micro falso, el afinador lee
la toma, la barra marca el 65 % y al pasar a «Mezcla» el 66 % (el micro falso pone
la misma señal en los dos canales), sin errores en la consola. **Con una tarjeta de
verdad no se ha probado**, ni el canal ni el aviso de saturación, ni se ha medido si
21,6 ms es lo que tarda de verdad el sonido: queda en `docs/PARA-PUBLICAR.md`.

## Alternativas descartadas

- **Pedir siempre dos canales.** Cambiaría lo que llega con «Mezcla» y dejaría sin
  valor las medidas del ADR 0152 sin que nadie lo hubiera pedido. Se volvió a
  mirar al arreglar el canal de una pista mono, y sigue descartada: con una tarjeta
  estéreo, la toma de «Mezcla» se grabaría con dos canales y al parar se volvería a
  analizar solo el primero (`stopRecording` usa el índice 0 con la mezcla), no la
  mezcla que se oía. Abrir de nuevo solo al pasar a un canal deja «Mezcla» igual.
- **Mezclar a mano los dos canales con otra proporción**, o sumar en vez de
  promediar. La mezcla es la del analizador (la media), que es la de siempre.
- **El canal por aparato**, guardado con cada tarjeta. Quien tiene una tarjeta de
  dos entradas enchufa la guitarra siempre en la misma; uno por aparato sería una
  tabla que mantener para un caso que nadie ha pedido.
- **Más de dos canales.** Las tarjetas de una y dos entradas son las que se
  recomiendan (ADR 0188); una de cuatro está sin probar, y ofrecer canales que no
  se han visto nunca sería escribir a ciegas.
- **El medidor con el nivel eficaz** que ya da el motor. El eficaz dice cuánto
  suena, no si recorta: un golpe que satura dura un bloque y en el eficaz de 50 ms
  apenas se nota. Hace falta el pico, y el pico solo lo ve quien ve cada muestra.
- **Un `<meter>`.** Su valor cambiaría veinte veces por segundo y un lector de
  pantalla lo leería. Lo que importa decir es el aviso.
- **Sumar `outputLatency` a la entrada**, que es lo que parecía pedir el encargo:
  ver arriba, se descontaría dos veces.
- **Medir la latencia con un bucle** (sacar un clic por los altavoces y oírlo por
  el micro). Es la única manera de saberla de verdad, pero pide altavoces y micro
  en la misma sala, y con auriculares o una tarjeta con la guitarra enchufada no
  se oye nada. Queda como lo siguiente si la cifra del navegador no basta.

## Consecuencias

- La lista del micro tiene dos bloques más: el canal (tres botones de 44 px) y el
  nivel.
- `WorkspacePreferences` gana `canalDeEntrada`, que solo acepta los tres valores.
- En la web, la toma con claqueta corre el compás uno lo que diga el navegador; con
  Firefox y Safari, lo que den (`baseLatency`, si lo dan), o nada.
- La entrada de escritorio sigue sin canal: para darlo, el programa tendría que
  mandar los canales sin mezclar.
