# ADR 0281 — Un bloque guarda su bajo: las inversiones se escriben

Fecha: 2026-12-23 · Estado: aceptada · Ajusta:
[ADR 0035](./0035-un-bloque-sabe-que-no-lleva-tercera.md),
[ADR 0222](./0222-la-forma-de-un-acorde-se-elige-en-la-hoja.md)

## Contexto

Un bloque era un grado y su especie: `C`, `Am7`, `C5`. Un `C/E` —Do con el Mi
abajo— no se podía escribir, así que una línea de bajo que baja por grados
(`C`, `G/B`, `Am`) se quedaba en tres acordes en estado fundamental, y la
tablatura, el sonido y el fichero que se exporta decían otra cosa que la canción
que se tiene en la cabeza.

## Decisión

**El bloque guarda qué nota de su acorde va abajo** —`bajo`: `tercera`, `quinta`
o `septima`— y sin el campo es la fundamental (`core/music/bajo.ts`).

- **Se escribe** tecleando la barra en el buscador de acordes (`C/E`, `G7/F`) o
  con el mando «El bajo» del acorde elegido, que ofrece las notas que ese acorde
  lleva, cada una con su letra (`features/arrange/LoElegido.tsx`,
  `ChordEntry.tsx`).
- **Se cifra y se resuelve en un solo sitio**, `blockChord`: el cifrado sale con
  la barra y la letra que le toca en su acorde (`E/G#`, `Cm/Eb`), y el acorde
  resuelto trae `bass`.
- **Suena**: las voces suben desde el bajo (`voiceForPlayback`) y el bajo de la
  banda toca esa nota donde tocaría la fundamental, y llega a la del acorde que
  viene (`banda.ts`).
- **Se toca**: la tablatura busca formas con esa nota en la cuerda más grave que
  suena (`chordVoicings` con `bajo`), sin cobrarle el barro en el grave ni el
  color doblado, que en una inversión es lo que se pidió: `C/E` es `032010`. La
  partitura sigue a la tablatura. Con capo, el cifrado de la forma baja también
  su bajo.
- **Se guarda**: en el lienzo, en el bloque; en la canción, en `bajos`, en
  paralelo a `degrees` como `especies` y `formas`, y ausente si no hay ninguno.
  En MusicXML, en el elemento `bass` del `harmony`.
- **Corregir un acorde por otro le quita el bajo** (`fixBlock`), y cambiarlo
  por otro escrito también: era de aquel acorde.

Un bajo que el acorde no lleva —la tercera de una quinta sola, la séptima de una
tríada tras cambiar de modo— no se escribe ni suena: el acorde queda en estado
fundamental y el campo se conserva, como la forma fijada que ya no da su acorde
(adr/0222).

## Alternativas descartadas

- **Guardar la altura del bajo** (Mi). Un bloque es un grado para que la canción
  se pueda transportar; con la altura, `C/E` en Re sería `D/E`, otro acorde, y
  habría que transportar el bajo aparte en cada sitio que mueve la tonalidad
  —cambiar de tono, de modo, subir una parte—.
- **Guardar el bajo como grado de la escala** (`I/3`). Acepta bajos que no son
  del acorde, y obliga a decidir qué es el grado 3 de un acorde prestado.
- **Admitir cualquier bajo** (`C/D`, `F/G`). No son inversiones: son otro acorde
  con otro nombre, y piden que las formas, la banda y el deletreo sepan qué hacer
  con una nota de fuera. Se hizo después, guardando su distancia a la fundamental
  ([adr/0299](./0299-un-bajo-que-no-es-del-acorde.md)).
- **Una especie por inversión** (`mayorConTerceraAbajo`). Multiplica las
  especies por tres y cada sitio que las recorre —las salidas, el juez, el
  MusicXML— tendría que conocerlas.

## Consecuencias

- Una canción sin inversiones se guarda byte a byte como antes.
- **La aplicación no las oye.** El croma olvida la octava
  ([adr/0004](./0004-reconocimiento-de-acordes-por-croma.md)): una toma con
  `C/E` sigue escribiéndose `C`, y el bajo se pone a mano.
- **La IA no las lee ni las propone**: a la IA viaja el grado y la especie, sin
  el bajo (`cancion-para-la-ia.ts`), y las salidas de Ideas son acordes en
  estado fundamental. Tampoco las mira el ensayo, que compara el acorde.
- Si ninguna forma cabe con ese bajo abajo —con el capo muy alto—, la tablatura
  escribe el acorde con sus formas de siempre.
- Comprobado con tests y en Chromium (escribir, cambiar con el mando, recargar,
  reproducir, sin errores de consola). No está oído con altavoces.
