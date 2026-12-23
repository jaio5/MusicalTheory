# ADR 0197 — La partitura sale en MusicXML, y el punteo va a su canal MIDI

Fecha: 2026-12-11 · Estado: aceptada · Sigue a:
[ADR 0041](./0041-la-cancion-sale-en-midi.md) (la canción sale en MIDI),
[ADR 0170](./0170-una-banda-toca-debajo-de-la-cancion.md) (los canales de la
banda) y [ADR 0193](./0193-la-hoja-de-la-cancion-en-tablatura.md) (la hoja en
tablatura)

## Contexto

Quien usa la aplicación pidió el 11 de diciembre de 2026 que **lo tocado se
convierta en MIDI** y se pueda ver en tab o en partitura, como en las aplicaciones
de tablaturas, y que para un mejor resultado se recomiende tocar con una interfaz
de audio.

Dos de esas tres cosas ya estaban. La toma escribe lo tocado en la canción, la
descarga MIDI lo lleva (ADR 0041), y la toma recomienda la interfaz: «Con el micro
vale para probar; con la guitarra por cable acierta más» (ADR 0191). Lo que
faltaba:

- **El punteo iba en el mismo canal que los acordes.** En el secuenciador salía
  mezclado: no se podía poner a otro instrumento ni editar aparte lo que se tocó
  nota a nota.
- **Lo que se ve en la hoja no salía de la aplicación.** La partitura y la tab de
  la hoja (ADR 0193) solo se podían mirar. La «Tab en texto» lleva el punteo,
  pero no los cifrados, las figuras ni la partitura.

## Decisión

### El punteo, en el tercer canal y con sonido de guitarra

`core/music/midi.ts` manda el punteo al canal 3 y, si lo hay, le pone delante el
programa de guitarra acústica de acero (25 del general MIDI), igual que ya hacía
con el bajo. El fichero sigue siendo de formato 0. Los acordes siguen en el 1, el
bajo en el 2 y la batería en el 10.

### La partitura y la tab, en MusicXML

`core/instrument/musicxml.ts` (`partituraEnMusicXml`) escribe la canción en
MusicXML 4.0, que es el formato que abren MuseScore, Guitar Pro, Sibelius, Dorico
y Finale. El botón «MusicXML» de la barra del lienzo, junto a «MIDI», la descarga
con el nombre de la canción (`descargarLaPartitura`).

Qué lleva:

- **Una pista de guitarra, en clave de sol octava baja**, con la armadura, el
  compás y el tempo.
- **Los cifrados como `harmony`**: la fundamental, la especie y el texto del
  cifrado, para que el «7» o el «maj7» se lean igual que en la aplicación. La
  especie sale de la del bloque (un V7 es `dominant`, un `C5` es `power`), y la
  séptima mayor con quinta aumentada, que MusicXML no tiene, es `major-seventh`
  con la quinta subida en un `degree`.
- **El punteo con sus figuras**, sus silencios y sus ligaduras al cruzar la barra.
- **En cada nota, su cuerda y su traste** (`technical`), los mismos que se ven en
  la tab de la hoja (`tabDelPunteo`). Así el programa que lo abre puede sacar la
  tab sin adivinarla.
- **El nombre de cada parte encima de su primer compás**, y el capo al principio.

Decisiones dentro del formato:

- **Las vueltas se escriben enteras**, como suena la canción. Con barras de
  repetición cada parte quedaría en su sitio solo si sus vueltas fueran seguidas.
- **La rejilla es la semicorchea.** El punteo de la aplicación ya va por
  semicorcheas (`GRID` de `melody.ts`), así que hoy no se mueve nada al escribirlo.
  La corchea de tresillo va en sus tercios, con doce divisiones por negra
  ([adr/0292](./0292-el-tresillo-sale-escrito-en-el-musicxml.md)).
- **El punteo es una sola voz**: si dos notas se pisan, la primera se corta donde
  empieza la segunda, como en una cuerda.
- **El traste se cuenta desde el capo**, como en la tab de la aplicación y en la
  de texto, y el capo se declara con `<staff-details><capo>` además del texto
  encima del primer compás. Cómo cuenta el traste cada programa con capo, sin
  comprobar.
- **Las notas se deletrean como en la hoja de la aplicación**: con las alteraciones
  de la armadura (`noteName`). La altura es la buena, pero la sensible de una menor
  con bemoles sale enarmonizada (en Re menor, el Do# se escribe Reb). Deletrear por
  la función de cada nota es trabajo de la hoja y del fichero a la vez.

## Lo comprobado y lo que no

- Los tests comprueban que cada compás suma lo que mide su compás, las ligaduras,
  los cifrados, la armadura en sostenidos y en bemoles, las vueltas, el capo y lo
  que no cabe en la guitarra, que va sin cuerda ni traste.
- Un fichero de ejemplo se leyó con un analizador XML: está bien formado y sus
  cinco compases suman lo que miden.
- **No se ha validado contra el esquema de MusicXML ni se ha abierto en
  MuseScore o Guitar Pro.** Es lo primero que hay que hacer con un fichero real.

## Alternativas descartadas

- **Recibir lo que toca un instrumento MIDI (Web MIDI).** No es lo que se pidió: se
  pidió sacar lo tocado como MIDI. Además, Safari no tiene Web MIDI. Sigue como
  idea en el ROADMAP.
- **MusicXML comprimido (`.mxl`).** Pide escribir un ZIP. Los programas abren igual
  el `.musicxml`, y para una canción el tamaño no importa.
- **Guitar Pro (`.gp`).** Es un formato de una sola casa. MusicXML lo abren todos,
  Guitar Pro incluido.
- **Dos pistas, partitura y tab.** La tab sale de la cuerda y el traste de cada
  nota en cualquier programa que la sepa pintar. Con dos pistas habría que
  mantenerlas iguales a mano.
- **El punteo en el canal 1, como antes.** Era lo más sencillo, y justo lo que no
  dejaba separar lo tocado de los acordes.

## Consecuencias

- La barra del lienzo tiene un botón más: «MusicXML», siempre que haya canción.
- Quien abra el MIDI de antes y el de ahora verá el punteo en otro canal y con
  sonido de guitarra en vez de piano.
