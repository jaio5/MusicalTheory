# ADR 0278 — Las capas se graban encima de la canción y viven en la pestaña

Fecha: 2026-12-23 · Estado: aceptada · Amplía:
[ADR 0170](./0170-una-banda-toca-debajo-de-la-cancion.md),
[ADR 0227](./0227-las-pistas-de-la-banda-se-mezclan-mientras-suena.md) y
[ADR 0244](./0244-un-volumen-por-pista-de-la-banda.md)

## Contexto

La canción suena con su banda y cada pista de la banda tiene su volumen, pero lo
que toca uno mismo no se podía dejar puesto: no había manera de grabar una
segunda guitarra o una voz sobre lo escrito y oírla con lo demás. Los adr/0170,
0227 y 0244 lo dejaron «para cuando haya capas».

Grabar encima tiene dos relojes que no se conocen —el del micro y el del
reproductor— y dos retrasos que el navegador solo estima: lo que tarda el sonido
en salir por el altavoz y lo que tarda en volver por el micro.

## Decisión

**Desde la hoja de `/componer`, «Capas» graba una toma mientras suena la canción
entera y la deja como una pista más, con su volumen** (`MandoDeLasCapas`,
`use-capa-encima.ts`, `state/capas.ts`).

- **Primero el micro y después la canción, con un compás de entrada.** Abrir el
  micro puede pedir permiso; con la canción ya sonando, la entrada se habría ido.
  Los clics (`conCompasDeEntrada`) no pasan por la salida de la batería: con la
  batería apagada en la banda, la entrada se quedaría muda.
- **La capa se guarda cuando la canción deja de sonar**, la pare el botón de la
  barra o su último compás. No hay un segundo «parar».
- **Se graba con la grabadora de la propia entrada** (`audio/recorder.ts`), la de
  «Grabarla ahora»: da las muestras sin pasar por un códec y no abre un segundo
  micrófono (adr/0079). Corta a los tres minutos.
- **Suena por el mismo reproductor y contra el mismo reloj que los acordes**
  (`ProgressionPlayer.capas`): un `AudioBufferSourceNode` por capa, con su
  ganancia. El volumen y el interruptor se oyen al momento (`mezclarCapas`), como
  las pistas de la banda.
- **Dónde cae el compás uno en la grabación se calcula** (`desfaseDeLaCapa`): el
  instante en que arrancó el reproductor, menos el instante en que empezó a
  grabar el micro, más la entrada, más la latencia de salida del contexto, más la
  de entrada del micro. **Y se puede mover a mano**, de 10 en 10 ms hasta 300 a
  cada lado: las dos latencias son estimaciones.
- **Solo suenan con la canción entera**: se grabaron sobre ella. Y **una capa
  grabada a otro tempo no suena**, y lo dice: una grabación no se estira.
- **Viven en la pestaña**: son muestras en memoria. No se guardan en el
  navegador, no viajan a la cuenta con la canción y no salen del equipo (regla 4).
  Caben cuatro (`MAX_CAPAS`).
- **Se van cuando el lienzo deja de ser de quien las grabó**: al salir de una
  cuenta, al entrar en una que ya tenía su canción y al borrar la cuenta
  (`guardarElLienzoDeQuienMira`). Son su sonido, y en un navegador compartido no
  pueden quedarse para el siguiente (adr/0081).

## Consecuencias

- Mirado en Chromium con el micrófono falso, en 1280 y 390: se graba una capa
  sobre una canción de un acorde, sale «Grabando capa» junto a «Parar» —en el
  teléfono, solo el punto—, la capa aparece en la lista con su duración, se
  mueve, cambia de volumen y suena al volver a escuchar, sin errores en la
  consola. Todo lo que se pulsa mide 44 px de alto.
- **No está oído con altavoces ni con un micro de verdad.** Que la capa caiga en
  su sitio depende de dos latencias que aquí valen cero; lo que se ha comprobado
  es la cuenta, no el resultado al oído. Para eso está el ajuste a mano.
- **Por los altavoces, la canción y los clics se cuelan en la capa**: la
  cancelación de eco va apagada a propósito (`docs/RECORDING.md`). El mando pide
  auriculares.
- Al recargar se pierden, y si se abre otra canción con la misma cuenta las capas
  siguen ahí hasta que se quitan: son de la pestaña, no de la canción.
- Tres minutos de capa a 48 kHz son unos 35 MB de muestras; con cuatro, 140. En
  un teléfono es mucho, y es la razón del tope.
- Las capas no tienen tablatura: sigue en `docs/ROADMAP.md`.

## Alternativas descartadas

- **Guardarlas ya en el navegador, con el lienzo.** Es lo que falta y va
  después: pide decidir en qué formato —crudas son decenas de megas— y qué pasa
  con ellas al cambiar de canción o de cuenta. Primero, que se puedan grabar y
  oír.
- **Grabar con `MediaRecorder`**, como la toma. Da un fichero comprimido, que es
  lo que convendría guardar, pero hay que decodificarlo para sonar en su sitio y
  el arranque del codificador añade un retraso que no se conoce.
- **Reproducirlas con un `<audio>`.** No gasta memoria, pero va con su propio
  reloj: la capa y la banda se irían separando a lo largo de la canción.
- **Un segundo reproductor para las capas.** Dos `AudioContext` son dos relojes,
  lo mismo que ya se descartó con el punteo.
- **Sin compás de entrada.** No hay manera de entrar en el uno.
- **Estirar la capa al cambiar el tempo.** Cambia el timbre o pide un algoritmo
  que no hay; se dice que no suena y a qué tempo se grabó.
- **Solo el cálculo, sin ajuste a mano.** Sin haberlo oído con aparatos de
  verdad, un cálculo que se equivoque en 40 ms dejaría la función sin uso.
