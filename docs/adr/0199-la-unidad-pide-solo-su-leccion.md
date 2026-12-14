# ADR 0199 — La unidad pide solo su lección

Fecha: 2026-12-14 · Estado: aceptada · Sigue a:
[ADR 0120](./0120-la-primera-visita-no-se-mueve-y-cada-pantalla-trae-lo-suyo.md)
(cada pantalla trae lo suyo)

## Contexto

Las lecciones de teoría se escriben en la tonalidad de quien estudia: cada una es
un generador, en `core/music/lessons.ts` y en los ficheros de `lecciones/`, y
`lessonNotes` las reúne todas. La pantalla de una unidad montaba sus tres lecciones
con `leccionesDeLaUnidad`, que llamaba a `lessonNotes`, así que **abrir una unidad
descargaba los generadores de todas**: un trozo de 74 kB comprimidos (245 kB sin
comprimir), el más grande de la ruta, para usar uno. También quien llegaba a una
unidad cerrada o sin plan, que no ve ninguna pregunta.

Medido el 14 de diciembre de 2026 con `peso-de-las-rutas.mjs` contra el servidor
de producción, `/aprender/e1-grados` pesaba 425 KB, 333 de JavaScript.

El repaso, la práctica y el simulacro mezclan preguntas de unidades distintas, así
que necesitan el temario entero y no entran aquí.

## Decisión

**La unidad pide el fichero de su lección con un `import()`, y solo si se puede
entrar.**

- `lecciones/a-pedir.ts` tiene una tabla de `LessonId` al `import()` del fichero
  donde vive cada lección (`pedirLaLeccion`), con la ruta escrita literal para que
  el empaquetador parta el trozo. Al ser un `Record` sobre `LessonId`, una lección
  nueva que no esté en la tabla no compila, y su test comprueba que cada una
  escribe lo mismo que `lessonNotes` en mayor y en menor.
- Las diez lecciones que vivían dentro de `lessons.ts` pasan a
  `lecciones/primeras.ts`, para que pedir una no sea pedir el índice entero.
- El reparto de las opciones, que hacía `lessonNotes`, es `leccionRepartida`
  (`baraja.ts`), y lo usan los dos caminos: la misma pregunta sale igual llegue
  por donde llegue, que es lo que la cola de repaso necesita.
- `leccionesDeLaUnidad` recibe quién escribe la lección (`EscribirLeccion`) en vez
  de importarlo: el repaso y los tests pasan `lessonNotes`; la pantalla, la que ha
  pedido. Una unidad de teoría sin ella es un error.
- Mientras llega, la pantalla dice «Abriendo la unidad…», como ya hacía mientras
  leía el avance. Si el `import()` falla, dice «No ha llegado la lección» con
  **Volver a intentarlo**, y no se guarda nada en la caché. Lo ya llegado se
  guarda en memoria y no vuelve a pasar por la espera al cambiar de tonalidad.

De paso, `NOTAS_POR_TRAMO` se muda de `ejercicios/generar.ts` a `derivar.ts`: la
práctica del día lo pedía de allí y con eso el repaso y la práctica se llevaban las
presentaciones de todas las unidades, que el guion de pesos ya marcaba.

## Alternativas descartadas

- **Escribir la lección en el servidor.** La página de la unidad es estática, pero
  la tonalidad vive en el navegador: habría que mandar la unidad en las
  veinticuatro, o pedirla a una ruta en cada cambio, con la red de por medio.
- **Un trozo por lección y no por fichero.** Seis ficheros agrupan seis lecciones
  cada uno y comparten sus ayudantes. Partirlos es mover miles de líneas para
  ahorrar unos pocos kilobytes más en la unidad.
- **Usar `use()` de React con la promesa.** Pide una promesa estable por lección y
  un `Suspense` por encima de la pantalla, y los tests que pintan la unidad tendrían
  que esperar siempre; un efecto con la caché a mano hace lo mismo con menos piezas.

## Consecuencias

- `/aprender/e1-grados` baja de 425 a 353 KB, y de 333 a 262 KB de JavaScript.
- El repaso y la práctica bajan de 471 y 450 KB a 459 y 438, y dejan de traerse
  las presentaciones. El simulacro sube de 439 a 444: el temario le llega ahora en
  varios trozos, que comprimen algo peor que uno.
- Abrir una unidad de teoría por primera vez es una petición más antes de ver la
  primera pregunta. Sin service worker, la aplicación no funciona sin red de todas
  formas; quien la pierda justo al abrir la unidad ve el reintento.
- `peso-de-las-rutas.mjs` vigila que la unidad no se traiga una pregunta de otra
  lección.
