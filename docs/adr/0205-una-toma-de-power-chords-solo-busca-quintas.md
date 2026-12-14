# ADR 0205 — Una toma de power chords solo busca quintas

Fecha: 2026-12-14 · Estado: aceptada · Completa:
[ADR 0048](./0048-una-toma-dice-lo-que-es.md) (una toma dice lo que es) y
[ADR 0107](./0107-los-armonicos-se-miden-en-su-serie.md) (el descuento de armónicos)

## Contexto

Quien usa la aplicación toca power chords por línea y la toma los escribe como
acordes abiertos. Se reprodujo con cuerdas de verdad: las notas sueltas por línea
de Guitar-TECHS (`P1_singlenotes`), sumadas de dos en dos y de tres en tres, que
es lo que da una línea en limpio, y pasadas por el motor en vivo.

Había **dos fallos, uno detrás del otro**:

- **El croma rellena la tercera.** Un power chord son dos notas, y sus armónicos
  ponen encima la tercera mayor (el quinto de la fundamental), la novena (el
  tercero de la quinta) y las séptimas. El descuento por la serie
  ([ADR 0107](./0107-los-armonicos-se-miden-en-su-serie.md)) se los come cuando la
  nota se sostiene en limpio, pero con golpes cortos y apagados, o con algo de
  saturación, no llega: un `E5 G5 A5 C5` sale `E7 G A7 C7` o `E G Asus2 C5`.
- **Y la quinta bien leída no se escribía.** `captureProgression` saca el grado de
  la tríada, y una quinta no tiene: el `C5` acertado se caía como ilegible. De un
  riff de quintas solo entraban en la canción los acordes mal leídos.

Lo medido, contando los riffs que se escriben enteros y bien, con dos y tres
cuerdas, en limpio y saturados, sostenidos y en corcheas apagadas, de dos segundos
a medio segundo por acorde: **4 de 216**.

## Decisión

**«Power chords» es un papel de la toma, junto a rítmica, punteo y solo grabar, y
en esa toma el motor solo busca quintas.**

- `PapelDeLaToma` gana `power-chords`, y `especiesDeLaToma` dice qué busca cada
  papel: `['5']` en ese y todo en los demás. Es la opción `suffixes` de
  `matchChords`, que ya existía.
- El motor en vivo (`ChordEngine.buscarSolo`) se acota al elegir el papel, con el
  micro abierto o cerrado (`buscarSoloEstasEspecies` en `state/use-listening.ts`),
  y se suelta al salir de la pantalla.
- Con una sola especie el suelo del parecido baja a 0,6
  (`PARECIDO_MINIMO_DE_UNA_ESPECIE`): no hay otro acorde al que ganarle, y lo que
  queda por decidir es la fundamental. La confianza al apuntar se sigue midiendo
  contra `PARECIDO_MINIMO`, así que la quinta que entra justa entra con «?».
- Al apuntar, cada acorde entra **por su fundamental y como quinta**
  (`CaptureOptions.quintas`, `comoPowerChord`): el bloque lleva la especie
  `quinta`, que ya sabía guardar
  ([ADR 0035](./0035-un-bloque-sabe-que-no-lleva-tercera.md)). Vale también para
  «Traer power chords» sobre lo ya oído con todas las especies.

Con eso, los mismos riffs: **212 de 216**. La rítmica no cambia: busca lo mismo
que antes y sigue sin escribir una quinta, que ahí es casi siempre una nota sola.

## Consecuencias

- Hay que decirlo antes de tocar. Es un toque, en «Opciones de la toma», y es
  justo lo que [ADR 0048](./0048-una-toma-dice-lo-que-es.md) quiere dejar de pedir
  algún día; lo pidió quien usa la aplicación, sabiéndolo.
- En esa toma **todo se escribe como quinta**: un acorde abierto tocado en medio
  de un riff entra como la quinta de su fundamental.
- La fundamental que no es un grado de la tonalidad no entra, como en la rítmica:
  se dice con su cifrado (`F#5`) entre lo que no cabe.
- Al corregir un bloque de esa toma se ofrecen grados; el bloque conserva la
  especie.
- En un teléfono de 320 px los rótulos «Power chords» y «Solo grabar» del
  selector van en dos líneas.
- **No está medido con una toma de verdad de quien lo pidió**, ni con distorsión
  de ampli o de pedal: la saturación medida es un `tanh` sobre la suma de las
  cuerdas. La medida vive fuera del repositorio, en
  `~/tomas-de-guitarra/banco/power-chords/`, con su `LEEME.md`.
- El análisis en diferido (`chordsOfRecording`, el de subir un audio) no tiene
  este papel: sigue buscando sus nueve especies.

## Alternativas descartadas

- **Exigirle a la tercera un mínimo frente a la fundamental y la quinta.** Medido
  ventana a ventana con siete umbrales: con el que menos daña, las quintas
  apagadas suben de 48 a 51 % en vivo y las cejillas mayores y menores bajan de
  97 a 94 %. En una quinta apagada la tercera de armónicos pesa lo mismo que la
  tercera de verdad de una cejilla floja (percentil 95 de 0,35 a 0,48 contra
  percentil 5 de 0,2): no hay umbral que las separe.
- **Contar solo los picos hasta dos octavas por encima del bajo.** Es donde caben
  las cuerdas de una postura, y más arriba solo hay armónicos. Sube las quintas
  apagadas en vivo de 62 a 88 %, pero baja las cejillas de 97 a 83 % y en
  diferido apenas mueve nada. Cambia el motor para todo lo demás, que está medido
  con GuitarSet y Guitar-TECHS, a cambio de la mitad del arreglo.
- **Que la toma lo deduzca sola al parar**, leyéndola de las dos maneras. No hay
  tomas reales de power chords con las que medir cuántas canciones normales
  convertiría en quintas por error. Se preguntó, y se eligió decirlo.
- **Escribir las quintas también en la rítmica.** Una nota sola se lee como su
  quinta ([`AUDIO-PITCH.md`](../AUDIO-PITCH.md)): cada bajo suelto entre dos
  acordes entraría como un bloque.
