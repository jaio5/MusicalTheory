# ADR 0176 — El compás compuesto pasa a 2.º y la dórica entra con las menores

Fecha: 2026-11-17 · Estado: aceptada, con dos partes pendientes · Sigue:
[ADR 0169](./0169-cada-curso-de-lenguaje-tiene-sus-cuatro-destrezas.md) (la
dificultad por curso es la de Elda) y
[ADR 0173](./0173-el-repaso-guarda-el-sitio-de-la-pregunta-y-un-candado-impide-moverlo.md)
(el candado del repaso)

## Contexto

El temario de Lenguaje Musical sigue la programación del CPM Ana María Sánchez de
Elda, 2024-25 (programación de centro, no norma; Elemental:
https://portal.edu.gva.es/conservatorioelda/wp-content/uploads/sites/1677/2024/11/LENGUAJE-MUSICAL-EE.pdf).
Contrastada el 17-11-2026, se separaba en tres cosas, y el usuario pidió
alinearlas:

- Elda pone en 2.º de Elemental «Compases: 6/8, 9/8 y 12/8. Compás simple y compás
  compuesto» y el «tresillo de corcheas en un pulso»; la aplicación tenía
  `e3-compuesto` en 1.º.
- Elda pone en 3.º «Escala menor: natural, armónica, melódica, mixta y dórica»; la
  aplicación enseñaba las tres primeras.
- Elda tiene las notas de adorno en 1.º del Profesional; la aplicación, los
  ornamentos (`p2-ornamentos`) en 2.º.

## Decisión

- **`e3-compuesto` pasa a 2.º del Elemental**, con su id (el avance guardado sigue
  valiendo), detrás del dictado melódico y delante del oído de la síncopa y de leer
  la síncopa, el tresillo y el 6/8, que pasan a ser su Úsalo. Nada práctico de 1.º
  pedía el compuesto: `NIVELES_PRACTICOS` de 1.º no tiene celdas compuestas ni
  tresillo, y el dictado rítmico de 1.º (`rhythm`) tampoco.
- **La dórica entra al final de la lección de las menores** (`escalasMenores`), con
  un punto de teoría y una pregunta dibujada que pide reconocerla en el pentagrama.
  Se explica **como modo**: sube solo el VI, no tiene sensible y por eso no hace
  tonalidad; es el dórico sobre esa tónica, que se toca en 1.º del Profesional. Hay
  manuales españoles que la cuentan como cuarta escala menor (Ibáñez y Cursá,
  Barrio); su inclusión en el modo menor la discuten Lasuén, Prados, Alaminos y
  Beato, «La injustificable inclusión de la escala dórica en la explicación del
  modo menor en España», _AV Notas_ 3, 2017
  (https://dialnet.unirioja.es/descarga/articulo/7611377.pdf). La unidad se llama
  «Las escalas menores y la dórica».
- La pregunta va **al final** y el candado del repaso la añade a su referencia: las
  seis de antes siguen en su sitio.

## Lo que queda pendiente, y por qué

- **El 6/8 sigue preguntándose en 1.º**: la quinta pregunta de `e1-ritmo` («En un
  compás de 6/8, ¿cuántas partes hay…?») y uno de sus puntos de teoría. Cambiarla
  es cambiar el texto de una pregunta que el repaso guarda, y el candado (ADR 0173)
  lo prohíbe salvo que se rehaga la referencia a propósito. Lo decide el usuario.
- **Los ornamentos no se mueven a 1.º del Profesional.** `p2-ornamentos` es la
  única unidad de teoría de 2.º del Profesional, y la ADR 0169 exige las cuatro
  destrezas en cada curso de Lenguaje: moverla deja 2.º sin teoría. Lo decide el
  usuario.
- **La menor mixta no se añade.** Elda la nombra y no la define, y no se ha
  encontrado una definición publicada que se pueda citar (sin comprobar qué escala
  es). Escribirla sin fuente sería inventarla.

## Alternativas descartadas

- **Poner la dórica en otra unidad** (o en los modos de 1.º del Profesional). Elda
  la pone con las menores en 3.º, y ahí se entiende por contraste con la melódica:
  el mismo VI subido, sin el VII.
- **Presentarla como cuarto tipo de escala menor.** Es lo que la crítica de 2017
  señala: sin sensible no hay dominante mayor, y el alumno acaba confundiendo el
  modo menor con el dórico.
- **Dejar el compuesto en 1.º.** Era adelantarse a la programación que sigue la
  aplicación; y su oído y su lectura ya estaban en 2.º.
