# ADR 0234 — La toma se relee al parar

Fecha: 2026-12-20 · Estado: aceptada · Amplía:
[ADR 0233](./0233-los-acordes-de-una-grabacion-los-lee-un-modelo-propio.md)

## Contexto

El modelo de acordes lee las grabaciones que se suben (adr/0233). Pero la manera
principal de componer es otra: pulsar «Tocar», tocar y parar. Esa toma se
escribía con lo que el motor **en vivo** fue apuntando mientras sonaba, que
decide con ventanas cortas, mirando solo hacia atrás y acorde a acorde
([AUDIO-PITCH.md](../AUDIO-PITCH.md)). La toma ya guarda su sonido —es lo que se
puede descargar—, así que al parar está entera y se puede leer con calma.

## Decisión

**Al parar, los acordes de la toma se releen de lo grabado** con el mismo análisis
que una grabación subida (`analyzeRecording`: el modelo, o las plantillas si sus
pesos no llegan), y esos son los que se escriben.

- Lo hace `TocarParaEscribir` (`releer`): decodifica lo grabado
  (`leerUnAudio`), lo analiza en el worker y pone cada acorde en el reloj de la
  toma sumándole cuándo empezó a grabarse (`Toma.grabadaDesde`).
- Se cuadran contra la misma rejilla —el compás uno de la cuenta, el tempo con el
  que se contó— y sin descontar el retardo del motor en vivo, porque lo releído
  lleva el instante en que suena.
- La tonalidad, si no está fijada, sale de los acordes releídos.
- Siguen contando como oídos por el micro: dan la medalla «De oído».
- **Si no se puede** —no hay sonido grabado, no se decodifica, el análisis falla
  o no lee ningún acorde—, se escribe lo que se oyó en vivo, como antes. Releer
  mejora la toma; no la condiciona.
- Mientras relee se dice: «Leyendo los acordes de la toma…».
- No se relee la toma de power chords, que solo busca quintas (adr/0205), ni la
  que se dijo que era un punteo.

Lo que se ve **mientras** se toca no cambia: sigue saliendo del motor en vivo.

## Lo comprobado

No hay banco para el motor en vivo, así que esto no es una medida: son tres tomas
de GuitarSet (guitarristas 04 y 05) puestas como micrófono de Chromium, treinta
segundos cada una, escritas con y sin relectura.

| Toma               | Lo anotado (un ciclo)            | En vivo                                | Releída                                 |
| ------------------ | -------------------------------- | -------------------------------------- | --------------------------------------- |
| Rock, en La        | `A D A E D A`                    | `A D E D A E A`, seis de siete con «?» | `A D A E D A E A`, sin «?»              |
| Cantautor, en Fa m | `Bbm Eb7 Abmaj7 Dbmaj7 Gø C7 Fm` | `Eb Ab Db Gdim C Fm F Fm Bbm Eb Ab`    | `Eb Ab Db Gdim C Fm Bbm Eb`             |
| Bossa, en Mi bemol | `Eb6 Ab7 Ebsus2 Bbsus4 Absus2`   | `Bb Bb Bb`, y la tonalidad en Re menor | nueve acordes, tonalidad Mi bemol mayor |

La cifra que respalda el cambio es la del modelo a ciegas (adr/0233).

## Alternativas descartadas

- **Llevar el modelo al motor en vivo.** La red mira ocho ventanas hacia delante:
  en vivo habría que esperar segundo y medio para decir un acorde, o entrenar
  otra que no mire adelante y acierte menos. Lo que se ve tocando es una
  orientación; lo que queda escrito es lo que importa.
- **Analizar las muestras según llegan, sin decodificar lo grabado.** Ahorraría
  la decodificación, pero pide un segundo camino de captura en el worklet. Lo
  grabado ya existe.
- **Releer solo cuando el vivo dude.** El vivo se equivoca también sin dudar, y
  dos lecturas mezcladas en una toma no se pueden explicar.

## Consecuencias

- Parar una toma tarda algo más: decodificar y unos 14 ms por segundo de sonido.
  Una toma de tres minutos, dos o tres segundos.
- El instante en que empieza a grabarse se toma al arrancar el grabador; lo que
  tarde el navegador en empezar de verdad corre la rejilla esos milisegundos. No
  está medido.
- No está probado con un micrófono de verdad ni en Safari, donde el formato de lo
  grabado es otro; si no se decodifica, queda lo de en vivo.
