# ADR 0177 — La octava se escribe como elija quien toca

Fecha: 2026-11-17 · Estado: aceptada · Hermana de: [ADR 0163](./0163-las-notas-se-nombran-como-elija-cada-uno.md)

## Contexto

Hay dos maneras de numerar las octavas y se llevan una entre sí:

- **La de conservatorio**: el Do central es Do3 y el La de 440 Hz, La3. Es la de los
  conservatorios españoles y la de Ableton, Logic, Cubase y Pro Tools.
- **La científica**: el Do central es Do4 y el La de 440 Hz, La4. Es la de los libros
  en inglés y la de MuseScore.

La aplicación escribía siempre la científica: en el afinador, en la pastilla del
micro, en la partitura de componer, en lo elegido del lienzo, en las respuestas del
dictado y en dos lecciones de Lenguaje («el Do central (C4)»). Quien estudia en un
conservatorio español leía «A4» donde ha aprendido «La3» y concluía que la
aplicación se equivocaba de octava. Quien usa la aplicación pidió que **se pregunte
al empezar**.

## Decisión

- **Una pieza en `core/` escribe la octava** (`core/music/numeracion.ts`):
  `conOctava(nombre, octavaCientifica, numeracion)` para una nota suelta y
  `octavaEn` para el número a secas. **Por dentro todo sigue en MIDI y en la
  científica** —`describePitch`, `NotaEscrita.octave`, las semillas de las
  preguntas, lo que se guarda—, y la numeración se aplica al pintar, igual que la
  notación (adr/0163).
- **Un texto del dominio marca la octava en subíndice**: `C₄`, con la científica, y
  `octavasEn` la escribe en la elegida al pintar (`comoSeLee` en
  `features/learn/pasos/respuesta.ts`, que aplica las dos: octavas y notación). Un
  número normal no vale de marca: `C5` es un acorde de quinta y `D6` uno de sexta.
- **La de partida es la de conservatorio.** Saltarse la pregunta la deja.
- **Se pregunta al empezar, en la bienvenida del recorrido**: un segundo paso,
  «¿Cómo numeras las octavas?», con un ejemplo de cada una (el La de 440 Hz es La3 /
  La4) y para quién es. Viene marcada la de conservatorio, elegir se guarda al
  momento, y no bloquea nada (`features/tour/PreguntaDeLaNumeracion.tsx`). Es la
  bienvenida porque sale en la primera pantalla de trabajo, sea cual sea; aprender
  sigue sin pedir tonalidad y componer sigue entrando por Escribir (adr/0109).
- **Se cambia en Aprender**, en la hoja del día, al lado de «Las notas» (Do-Re-Mi o
  C-D-E). Es donde ya están los ajustes que valen para toda la aplicación, y el paso
  de la pregunta señala el enlace a Aprender y lo dice.
- **La preferencia vive en el navegador** (`state/numeracion.ts`, `useNumeracion`),
  como la notación y el tema. No viaja a la cuenta: las preferencias de pintura no
  suben, y esta tampoco.

## Por qué la de conservatorio de partida

La aplicación está en español, sigue el temario de los conservatorios españoles
(adr/0160), y Ableton, Logic, Cubase y Pro Tools numeran así. La científica es
la de los libros en inglés, y quien la prefiere sabe que la prefiere: le basta un
clic. Con la científica de partida, quien no sabe que hay dos —el principiante—
aprendería la que no usará en su conservatorio.

## Consecuencias

- **Quien ya usaba la aplicación ve una octava menos** sin haberlo pedido, porque su
  recorrido ya está visto y no le sale la pregunta. Se cambia en Aprender.
- El recorrido pasa de seis pasos a siete.
- Una lección nueva que nombre una octava tiene que escribirla en subíndice; escrita
  con número normal, sale siempre en la científica (`docs/TRAMPAS.md`).
- El candado del repaso saca sus huellas con las octavas ya pasadas a la
  científica (`octavasEn`), así que escribir `C4` como `C₄` no mueve ninguna
  pregunta y la referencia de [adr/0173](./0173-el-repaso-guarda-el-sitio-de-la-pregunta-y-un-candado-impide-moverlo.md)
  sigue valiendo sin rehacerla; cambiar la octava de una pregunta, sí la mueve.
- Los comentarios del código y los nombres internos siguen en la científica (el Re6
  de `techo-del-punteo.ts`, el La4 de `A4_FREQUENCY`).

## Alternativas descartadas

- **Solo la de conservatorio.** Quien aprendió en inglés o escribe en MuseScore leería
  cada octava una por debajo de la suya, y la aplicación se lo impondría.
- **Solo la científica**, que era lo que había. Es la queja que lo empezó: en un
  conservatorio español el La de 440 Hz es La3.
- **Pasar la numeración a cada lección como parámetro**, como la tonalidad. Tocaba la
  firma de todas las lecciones por un cambio de pintura, el mismo argumento de
  adr/0163.
- **Convertir en los textos cualquier letra seguida de número.** Confundiría acordes
  con notas: «C5» es un acorde de quinta.
- **Guardarla en la cuenta.** Sube un dato al servidor por una preferencia de pintura
  y obliga a validarlo (adr/0116); la notación tampoco sube.
- **Preguntarla en el afinador**, que es donde más se ve. Quien entra por Aprender o
  por Componer vería octavas antes de que se le preguntase.
