# ADR 0232 — Una toma no se parte sola entre rasgueo y punteo

Fecha: 2026-12-20 · Estado: aceptada · Amplía:
[ADR 0228](./0228-la-toma-se-lee-sola.md)

## Contexto

La toma se lee sola: al parar sale si era rasgueo o punteo de cuánto de lo que
suena lleva nota en el motor de tono (adr/0228). Se decide **una vez para la toma
entera**, así que una toma que rasguea ocho compases y luego puntea otros ocho se
escribe toda como una de las dos cosas, y la otra mitad se pierde.

Lo natural era partirla: mirar la toma por ventanas, y donde la lectura cambia y
se mantiene, cortar y escribir cada tramo como lo que es.

## Lo medido

Con las 240 tomas de ajuste de GuitarSet (micro de condensador; las de los
guitarristas 04 y 05 no se tocaron), y con 120 **mezclas hechas pegando** dieciséis
segundos de un acompañamiento y dieciséis de un punteo, en los dos órdenes. Se
probó una ventana deslizante de 6 a 10 segundos, un tramo mínimo de 6 u 8 y una
franja de duda de hasta una décima alrededor del corte de 0,68:

| Ventana | Tramo mínimo | Duda | Tomas puras que siguen enteras y bien | Mezclas partidas bien (corte a ±3 s) |
| ------- | ------------ | ---- | ------------------------------------- | ------------------------------------ |
| 6 s     | 6 s          | 0    | 199 de 240                            | 89 de 120                            |
| 8 s     | 8 s          | 0,05 | 210 de 240                            | 86 de 120                            |
| 6 s     | 8 s          | 0,08 | 213 de 240                            | 90 de 120                            |
| 8 s     | 8 s          | 0,10 | 219 de 240                            | 69 de 120                            |

Decidiendo una vez por toma, esas mismas 240 salen bien 231.

## Decisión

**La toma se sigue leyendo entera, y no se parte sola.** Partirla rompe entre
doce y treinta y dos tomas puras de cada 240 que hoy salen bien —un rasgueo con
un par de compases arpegiados pasa a ser tres partes— para acertar tres de cada
cuatro mezclas, y las tomas de una sola cosa son las de casi siempre.

Quien mezcla tiene hoy dos caminos que ya existen: grabar cada cosa en su toma, o
leer la toma «como lo otro» con un toque y quedarse con la mitad que le importa.

## Alternativas descartadas

- **Partir siempre**, con cualquiera de los ajustes de la tabla: lo dicho arriba.
- **Partir solo si la toma entera cae en la franja de duda.** No medido; con
  mezclas a partes iguales la fracción entera cae cerca del corte, pero también
  caen ahí las tomas puras que hoy fallan, y no hay tomas mezcladas de verdad con
  las que separarlas.
- **Preguntar al parar si la toma mezcla las dos cosas.** Es volver a pedir lo que
  el adr/0228 quitó.

## Consecuencias

- Las mezclas son **pegadas, no tocadas**: no hay tomas reales que cambien de
  rasgueo a punteo, y una de verdad no corta en seco. Las cifras dicen lo que
  costaría, no lo que se ganaría con guitarristas.
- La cuenta se hizo sobre el conjunto de ajuste y no se repitió a ciegas, porque
  la decisión es no cambiar nada.
- Si se reabre, hace falta primero un puñado de tomas mezcladas de verdad.
