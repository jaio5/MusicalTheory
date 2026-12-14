# ADR 0206 — Una nota sola no es un acorde, y lo dicen los picos

Fecha: 2026-12-14 · Estado: aceptada · Ajusta:
[ADR 0048](./0048-una-toma-dice-lo-que-es.md) (una toma dice lo que es) y
[ADR 0043](./0043-dos-maneras-de-equivocarse.md)

## Contexto

Tocando por línea, la rítmica no distingue una nota suelta de un acorde: un bajo
entre dos golpes, o una frase de cuatro notas, entra en la canción como acordes
que nadie tocó. Con notas reales por línea (Guitar-TECHS) pasadas por el motor en
vivo, una línea de ocho notas en las graves se escribía `A7 G G5`, y con algo de
saturación, `A7 C7 D Bm G G5`.

Estaba dicho por qué ([ADR 0043](./0043-dos-maneras-de-equivocarse.md),
[`AUDIO-PITCH.md`](../AUDIO-PITCH.md)): el croma olvida la octava y, tras el
descuento de armónicos, una nota sola y su quinta tienen la misma forma. Y estaba
dicho qué haría falta: contar cuántas notas suenan a la vez, que el croma no da.
[ADR 0048](./0048-una-toma-dice-lo-que-es.md) lo resolvió pidiendo a quien toca
que diga si la toma es rítmica o punteo, que no arregla la nota suelta **dentro**
de una rítmica.

## Decisión

**Antes de plegar el espectro en el croma se mide cuánto de lo que suena cabe en
la serie de armónicos de una sola nota, y el motor en vivo no lee acorde cuando
cabe casi todo.**

- `leerEspectro` devuelve `enUnaSerie`, de 0 a 1: con cada pico que pese algo como
  fundamental, la parte del peso de todos los picos que cae en sus múltiplos (a un
  cuarto de semitono), y se queda con la mejor. La fundamental tiene que sonar:
  es lo que separa una nota de un power chord, cuyas dos series caben en la de la
  octava de abajo, donde no hay nada.
- En el motor en vivo, con `enUnaSerie` de 0,9 o más (`UNA_NOTA_SOLA`) no se lee
  acorde, como en un silencio: el que sonaba se apaga y la nota no se apunta.
- **En una toma de power chords no se mira**
  ([ADR 0205](./0205-una-toma-de-power-chords-solo-busca-quintas.md)): con
  saturación fuerte, entre un 16 y un 31 % de las ventanas de una quinta pasan de
  0,9, y ahí quien toca ya ha dicho que son acordes.

Lo medido, ventana a ventana, con el umbral en 0,9:

| Qué suena                                         | Dado por nota sola |
| ------------------------------------------------- | ------------------ |
| Notas sueltas por línea (Guitar-TECHS)            | 96 %               |
| Notas sueltas por ampli con micro (Guitar-TECHS)  | 86 %               |
| Acordes por línea y por ampli (Guitar-TECHS)      | 0 %                |
| Acompañamiento, acústica por micro (GuitarSet)    | 2 %                |
| Acompañamiento, acústica por pastilla (GuitarSet) | 6 %                |
| Punteo, acústica por micro (GuitarSet)            | 22 %               |
| Punteo, acústica por pastilla (GuitarSet)         | 40 %               |

GuitarSet es un tercio de su conjunto de ajuste; el ciego no se ha mirado. Y por
el motor en vivo entero, con secuencias hechas con las notas por línea, en limpio
y con saturación suave: tres líneas de solo notas pasan de escribir entre dos y
seis acordes a no escribir ninguno, dos progresiones de cejillas salen igual que
antes, y dos mezclas de acordes y notas se quedan con sus acordes.

## Consecuencias

- Una nota suelta en una rítmica **no se escribe**: ni como acorde ni como nota.
  El hueco se lo lleva el acorde de antes, como un silencio.
- Con una acústica por micro, un punteo rápido se sigue leyendo como acordes más
  de la mitad del tiempo: la ventana de 170 ms coge dos notas y lo que queda
  sonando de la anterior. Para eso sigue estando el papel «Punteo».
- El acompañamiento de GuitarSet que se da por nota sola (2–6 %) lleva bajos
  sueltos de verdad; no se ha separado cuánto es acierto y cuánto fallo.
- El análisis en diferido no lo usa: `chordsOfRecording` sigue leyendo una nota
  sola como su quinta.
- No está medido con una toma tocada por quien usa la aplicación.

## Alternativas descartadas

- **Usar la claridad del motor de tono**, que es monofónico y ya corre a la vez.
  Dice si hay un periodo claro, y un power chord lo tiene —el de la octava de
  abajo—; además obliga a casar dos motores con ventanas y relojes distintos.
- **Un umbral más bajo.** Con 0,8 el acompañamiento por pastilla dado por nota
  sube del 6 al 15 % y lo ganado en punteo (del 40 al 53 %) no lo compensa: lo que
  se rompe es la rítmica, que es lo que más se toca.
- **Que la misma toma escriba notas y acordes mezclados.** Es lo que
  [ADR 0048](./0048-una-toma-dice-lo-que-es.md) tiene pendiente, y pide cambiar
  cómo se apunta y cómo se pinta una toma. Esto es el paso anterior: saber cuándo
  es una nota.
