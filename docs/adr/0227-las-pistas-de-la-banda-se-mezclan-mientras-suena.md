# ADR 0227 — Las pistas de la banda se mezclan mientras suena

Fecha: 2026-12-18 · Estado: aceptada · Amplía:
[ADR 0170](./0170-una-banda-toca-debajo-de-la-cancion.md)

## Contexto

La canción se programa entera al pulsar escuchar, contra el reloj del audio. Por
eso apagar el bajo o la batería de la banda no se oía hasta volver a escuchar: la
pista apagada no se programaba, y la encendida ya estaba programada. Para tocar
encima se quiere quitar el acompañamiento sin parar.

## Decisión

**Cada instrumento sale por una salida suya, y el interruptor de una pista mueve
su volumen.**

- El reproductor tiene una ganancia por instrumento —acordes, punteo, bajo y
  batería— entre sus sonidos y el altavoz, y `mezclar` la sube o la baja con una
  rampa de 30 ms. Mueve también lo ya programado.
- Con la banda encendida **se programan sus tres pistas, también las apagadas**,
  y la apagada va con su salida a cero.
- Apagar la banda entera a mitad calla la batería y el bajo; el acompañamiento
  sigue hasta volver a escuchar.
- La descarga en MIDI no cambia: lleva solo las pistas encendidas.

## Alternativas descartadas

- **Volver a programar desde el compás que suena.** Pide saber por dónde va con
  la precisión del audio y cortar notas a medias; se oye un hueco.
- **Programar por tramos cortos**, como el metrónomo. Cambia todo el reproductor
  por una función, y el aviso de paso y el cabezal con él.
- **Programar solo las encendidas y dejar las demás para la vuelta siguiente.**
  Es lo que había.

## Lo que no arregla

- **No hay un volumen por pista a la vista**: la salida vale cero o uno. El mando
  queda para cuando haya capas. (Desde el
  [ADR 0244](./0244-un-volumen-por-pista-de-la-banda.md) cada pista tiene el suyo.)
- **Encender la banda o cambiar de estilo a mitad** pedía volver a escuchar: lo
  programado es otra cosa. Desde el
  [ADR 0304](./0304-la-banda-se-enciende-mientras-suena.md) se vuelve a programar
  desde donde va.
- Con una pista apagada se programan igualmente sus sonidos, que gastan aunque
  no se oigan. Sin medir en un teléfono.
- **Sin oír**: comprobado con el audio falso de las pruebas, no con altavoces.
