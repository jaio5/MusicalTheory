# ADR 0163 — Las notas se nombran como elija cada uno: Do-Re-Mi o C-D-E

Fecha: 2026-10-30 · Estado: aceptada

## Contexto

La aplicación escribe las notas en cifrado anglosajón, C-D-E, y lo avisa en la
primera lección. En España el conservatorio estudia en Do-Re-Mi, y quien toca con
hojas de acordes lee C-D-E. Quien usa la aplicación pidió **un ajuste que elige
cada uno**, para toda la aplicación: aprender, el profesor, el mástil, componer e
ideas.

El dominio escribe las notas con su letra en cientos de sitios —las 48 lecciones,
el glosario, el oído, los cifrados— y cientos de pruebas comprueban grafías por
letra (E# en Fa# mayor, F## en Sol# menor).

## Decisión

- **El dominio sigue escribiendo con letras, y la conversión se hace al pintar**
  (`core/music/notacion.ts`):
  - `nombreDeNota(nota, notacion)` para una nota suelta (`F#` o `Fa#`, `Bb` o `Sib`),
    con las alteraciones como están;
  - `enNotacion(texto, notacion)` para un texto ya escrito: cambia cada nota,
    también dentro de un cifrado (`Am7` es `Lam7`, `C/E` es `Do/Mi`), no toca las
    palabras que empiezan como una nota («Cada», «Bien», «Abajo») ni los grados
    (`bVII`), deja la «A» preposición («A la dominante…») y quita lo repetido («Do
    (C)» es «Do»).
- **La de partida es C-D-E**, la que la aplicación ha escrito siempre: nadie ve
  cambiar su pantalla sin pedirlo.
- **La preferencia vive en el navegador**, en `localStorage`, como el tema
  (`state/notacion.ts`, `useNotacion`), y se avisa a las otras pestañas con el
  evento `storage`. No viaja a la cuenta: es de este aparato, no del avance.

## Consecuencias

- Cada pantalla que pinta texto de notas tiene que pasarlo por `enNotacion` (o
  pintar con `nombreDeNota`). Es trabajo de los lotes de pantalla, y hasta que lo
  hagan la elección no se ve en esa pantalla.
- Las pruebas que comprueban grafías por letra no cambian.
- `enNotacion` es una heurística sobre texto en español: lo que falle se ve como
  una letra sin cambiar, nunca como una nota mal escrita. Sus casos difíciles están
  en `notacion.test.ts`.
- La primera lección dice que la aplicación escribe en cifrado anglosajón; en
  Do-Re-Mi esa frase queda rara. Cuando la pantalla de la lección pase por aquí,
  conviene que esa frase dependa de la notación.

## Alternativas descartadas

- **Pasar la notación a cada lección** como parámetro, igual que la tonalidad.
  Tocaba las 48 lecciones, el glosario y el oído, y todas sus pruebas, por un cambio
  que es de pintura; y un cifrado en Do-Re-Mi ya no se puede leer con las
  expresiones que lo transportan y lo comparan.
- **Do-Re-Mi en Lenguaje Musical y C-D-E en Armonía y Guitarra**, que era la
  recomendación del diseño. Quien usa la aplicación prefirió un ajuste global.
- **Guardarla en la cuenta.** Sube un dato al servidor por una preferencia de
  pintura, y obliga a validarlo (adr/0116).
- **Do-Re-Mi de partida.** Cambiaría la pantalla de todo el mundo antes de que las
  pantallas la sepan pintar entera, con frases a medio convertir.
