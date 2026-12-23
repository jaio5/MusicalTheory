# ADR 0238 — Un bloque puede llevar sexta o novena añadida, y la bossa descansa en la sexta

Fecha: 2026-12-21 · Estado: aceptada · Amplía:
[ADR 0042](./0042-la-especie-dice-lo-que-el-grado-no-sabe.md) · Ajusta:
[ADR 0151](./0151-ideas-pide-con-rumbo-e-inspiracion-y-el-dominio-contesta-solo.md)

## Contexto

Un bloque de la canción guardaba un grado y, encima, una de trece especies: las
siete séptimas y las seis simples (quinta, suspendidas, disminuida, aumentada y
menor). El buscador de acordes ya ofrecía `C6`, `Cm6` y `Cadd9`, pero al
ponerlos entraban **como su tríada**: se escribía `C6` y quedaba `C`.

Sin esas especies, la `bossa` de Ideas no se distinguía de un jazz: se construía
con su estilo, su `cumple` pedía la tónica con séptima y un dos-cinco, y su
`queEs` lo decía —«como un jazz suave»—. Y sobre una canción de tríadas no se
cumplía nunca: la tónica nueva hereda la especie de la tuya, que era ninguna.

## Decisión

- **Tres especies nuevas, una familia aparte**: `sexta` (0, 4, 7, 9; `C6`),
  `sextaMenor` (0, 3, 7, 9; `Cm6`) y `add9` (0, 2, 4, 7; `Cadd9`). Son
  `EspecieAnadida`, y `EspecieDeBloque` pasa a ser séptima, simple o añadida.
  Como las simples, **la especie dice entera lo que es** sobre la fundamental
  del grado: `sexta` trae su tríada mayor y `sextaMenor` la menor.
- **Las notas y el cifrado de cualquier especie salen de un sitio**:
  `notasDeEspecie` y `simboloDeEspecie` (`chords.ts`). Los usan `blockChord`, el
  juez y el idioma, que antes preguntaban cada uno «¿simple o séptima?».
- **Se eligen donde la séptima**: `comoBloque` mira la séptima y, si no la hay,
  la nota añadida. Un `C6` sobre Do es `sexta`; un `Am7`, sus mismas notas
  contadas desde La, sigue siendo `minor7`. Lo que no tiene grado por su tríada
  —un `Cm6` en Do mayor— entra por la fundamental, como el `Cm`.
- **La sexta habla en cuatríadas y la novena añadida no** (`esCuatriada`): una
  canción en `C6 Dm7 G7` es de séptimas para lo nuevo, y en el juez de estilo la
  sexta pesa como una cuatríada. La novena añadida pesa como «nota añadida», que
  es lo que ya decía `STYLES`.
- **La bossa escribe la tónica con sexta.** La inspiración lleva
  `sextaEnLaTonica`, y `especieNueva` pone `sexta` en la tónica que entra, con
  tres límites: solo en mayor, solo si tu tónica no suena ya con otra especie
  —un `Imaj7` tuyo se queda— y solo la tónica. Lo demás sale como en un jazz.
- **Su `cumple` acepta la tónica con sexta o con séptima** —mayor o menor— y
  sigue pidiendo el dos-cinco. Su `queEs` dice eso y ya no nombra el jazz.
- **Pedir bossa es pedir la sensible** (`conSensible`, como el country): el
  dos-cinco es el V de verdad, así que lo nuevo no guarda la llegada sin sensible
  de lo tuyo ni cobra el V como otra música. Sin eso, sobre un riff mixolidio
  (`I bVII IV I`) o un eólico (`i VII VI VII`) no se construía ningún dos-cinco y
  ninguna idea cumplía; ahora, al continuar, cumplen cuatro de las seis primeras
  en el mixolidio y una en el eólico. Añadido el 21 de diciembre de 2026.
- **Los tres arranques de bossa llevan la sexta**: `Dmaj7 D6 Em7 A7`,
  `Am7 Bm7b5 E7 Am6` y `G6 E7 Am7 D7`.
- **En MusicXML**, `major-sixth` y `minor-sixth`; la novena añadida es `major`
  con un `degree` de tipo `add`.
- **En grados se dice `Iadd6`**, no «I6», que en el cifrado del conservatorio es
  la primera inversión (`docs/DOMAIN-MUSIC.md`). En pantalla se ve `C6`.

## Lo comprobado

- `chords.test.ts`: las tres dicen las mismas notas y el mismo sufijo que
  `CHORD_SHAPES`; un `C6` contado desde La no es una sexta.
- `tablatura.test.ts`: cada grado de las veinticuatro tonalidades, con cada una
  de las tres, tiene una forma de cuatro dedos con la fundamental abajo y todas
  sus notas. `D6` sale `xx0202`.
- `arrangement.test.ts`, `musicxml.test.ts`, `song.test.ts`: se cifran, suenan,
  se exportan, se guardan y vuelven. Una canción guardada antes no lleva
  ninguna y se abre igual.
- `ArrangeCanvas.test.tsx`: escribir `C6`, `Cadd9` o `Dm6` deja ese bloque.
- `inspiracion.test.ts`: sobre `I vi ii V` en tríadas, pedir bossa escribe la
  tónica nueva con sexta y alguna idea cumple —antes, ninguna—; con tu `Imaj7`
  se queda la séptima; en menor el motor no pone ninguna sexta; pedir jazz no
  pone ninguna. Y pedirla sobre `I bVII IV I` o `i VII VI VII` trae el dos-cinco
  con su V.
- `pnpm examen:salidas` sin `--api`, antes y después: la misma salida, línea a
  línea. Ningún corpus cambia de resultado.

## Alternativas descartadas

- **Meterlas entre las simples.** Mecánicamente valía, pero las simples son
  «lo que no se localiza por su tríada», y un `C6` sí se localiza: es el I. Se
  habría perdido lo que explica por qué `comoBloque` las trata distinto.
- **Una sola `sexta` que siguiera a la tríada del grado.** El `ii` con sexta
  sería `Dm6` y el `I`, `C6`, sin segunda especie; pero un `Cm6` en Do mayor no
  cabría, y lo que suena dependería del modo y no de lo escrito.
- **Que el motor ponga `im6` en una bossa en menor.** Es la tónica menor de
  manual en jazz, pero su sexta es la mayor: no es de la escala menor natural y
  choca con el iv y el VI que la canción ya toca. Se puede escribir a mano y un
  arranque acaba en ella; el motor, por su cuenta, no la mete.
- **Que la novena añadida cuente como tónica de bossa.** Lo que suena a bossa es
  la novena **sobre** la sexta o la séptima (`6/9`, `maj9`), que un bloque no
  guarda; sola sobre la tríada es el color de una balada de pop.
- **Una especie `6/9`.** Cinco notas, y en la guitarra se toca casi siempre sin
  quinta: pide decidir qué nota se cae. Quedó fuera hasta el
  [adr/0294](./0294-la-novena-sobre-la-sexta-o-la-septima.md).
- **Sexta en toda tónica de bossa, también sobre tu `Imaj7`.** Cambiaría lo
  tuyo sin que lo pidas, y `Imaj7` ya es bossa.
- **Pesar la sexta como «nota añadida» en el juez.** En jazz esa familia pesa
  0,4 y la cuatríada 1: la tónica que pide la bossa restaría en su propio
  estilo.

## Consecuencias

- Escribir `G6` en el buscador ya no se junta con `G` en un solo botón: son dos
  bloques distintos. Lo mismo al poner en la canción un acorde oído o sugerido
  que traiga sexta o novena añadida.
- A la IA, con la canción entera, un bloque así viaja como `I(sexta)`,
  `ii(sextaMenor)` o `IV(add9)`.
- El validador de la prosa del modelo (`ACORDE_ESCRITO`, en
  `features/salidas/contract.ts`) lee `C6`, `Cm6` y `Cadd9` como acordes, y
  también `Bm7b5` y `Bdim7`: si el modelo nombra uno que no suena, la frase se
  descarta, y vale donde suena su tríada, como la séptima. No lee `mMaj7`: ese
  pasa sin mirar.
- Leer una grabación no cambia: ni el modelo ni las plantillas del diferido
  buscan la sexta (`ESPECIES_DEL_DIFERIDO`, adr/0156).
- No está escuchado: que las formas suenen bien y que la bossa con sexta guste
  más que con séptima no lo mide ninguna prueba.
