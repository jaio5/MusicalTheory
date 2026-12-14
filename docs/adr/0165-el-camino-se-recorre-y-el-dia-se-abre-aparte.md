# ADR 0165 — El camino se recorre, y el día se abre aparte

> **La columna de la izquierda la sustituye [ADR 0203](./0203-aprender-es-el-camino-y-el-dia-va-en-una-esquina.md):** el día es una píldora en la cabecera en todos los anchos, y los ajustes van aparte.

Fecha: 2026-10-30 · Estado: aceptada · Aplica a `/aprender` · Matiza:
[ADR 0149](./0149-el-camino-pliega-lo-que-se-mira-de-pasada.md) (el botón de seguir
y la columna de la meta) · Usa: [ADR 0160](./0160-cada-unidad-dice-su-asignatura-y-el-profesional-sigue-al-decreto.md),
[ADR 0161](./0161-la-unidad-se-parte-en-tres-lecciones-de-pasos.md),
[ADR 0162](./0162-el-repaso-se-espacia-de-verdad-y-la-practica-del-dia-es-gratis.md) y
[ADR 0163](./0163-las-notas-se-nombran-como-elija-cada-uno.md)

## Contexto

A 390×844, encima del primer nodo del camino iban la meta con su anillo, el aviso
de repaso, el botón de seguir, «Empiezo por», el grado y el resumen del curso: el
primer nodo quedaba por debajo del borde, y quien iba por la quinta unidad de un
curso tenía que bajar a buscarse. Todos los nodos eran el mismo círculo de 48 px,
lo cerrado era un muro de candados grises, el zigzag apenas se torcía y el icono de
la racha caía solo en su renglón. El dominio ya sabía cosas que la pantalla no
decía: la asignatura de cada unidad, sus tres lecciones, la meta a elegir, la racha
que no castiga, la semana, la notación y el interruptor de los sonidos.

## Decisión

**El camino es para recorrerlo; lo del día, en una hoja aparte.**

- **La barra del día** (`features/learn/BarraDelDia`): una fila de 56 px arriba del
  camino en un teléfono, con la válvula de la racha y sus días, el anillo de la meta
  con «20/40 XP» y, si el plan repasa, lo que espera repaso. Antes de leer el reloj
  enseña guiones. Tocarla abre la hoja.
- **La hoja del día** (`HojaDelDia`): la racha como válvula que se calienta y su
  frase —«4 días seguidos. Tu récord, 6 días.», «Has vuelto.» tras un hueco—, la
  semana con sus pilotos (`semanaDeLaRacha`, sacada del último día y la racha
  guardados, sin guardar nada nuevo), la meta con Suave, Normal o Intensa, el
  repaso y la práctica del día si hay con qué, «Empiezo por», la notación (Do-Re-Mi
  o C-D-E), los sonidos de la lección, las medallas dibujadas con `ui/Insignia` y el
  recorrido. **En un teléfono es un `popover` que sube desde abajo; desde `lg` la
  misma pieza es la columna de la izquierda**, siempre abierta (`lg:static lg:block`).
- **El botón de seguir vive en el nodo de «aquí»**: «Empezar» o «Seguir · lección 2
  de 3». Si la de «aquí» la cierra el plan, va en la activa. **Al entrar, el camino
  baja solo hasta ese nodo** y lo deja en el tercio de arriba, una vez y solo si no
  se ve con su botón. En un teléfono solo se desplaza el camino: la barra no se va.
- **La forma del nodo dice la asignatura** (`FormaDelNodo`): círculo para Lenguaje
  Musical, anillo para Armonía, hexágono para Análisis y rombo para Guitarra, sin
  colores nuevos —el color sigue diciendo el estado—. **Tres muescas alrededor**,
  una por lección, en latón a medias y en verde hecha. **Lo cerrado por temario es
  su contorno con el icono de lo que viene**; la llave queda para lo que abre el
  plan. El de «aquí» mide 88 px y respira (`.latido`, de 1 a 1,04 cada 2 s, solo
  con movimiento aceptado); los demás, 64.
- **El zigzag se abre** de 0-14-26 % a 0-18-36 %, y el tramo es un cable de tres
  píxeles con su sombra donde está encendido. El título va en dos renglones como
  mucho, y la asignatura y el tipo se oyen en la descripción del nodo.
- **Cada curso abierto lleva su viñeta** (`ui/Vineta`) encima del título; plegado no
  se pinta ni se descarga.
- **Al final de cada curso, el repaso del curso**: un hito cuadrado con su cofre
  que lleva a `/aprender/practica?curso=…`. Se abre con la primera unidad hecha del
  curso, no examina, no suspende y no cierra nada.
- **«Por asignatura»**, un `ui/Segmentado` encima del camino: cada curso partido en
  Lenguaje Musical, Armonía, Análisis y Guitarra, con «Vas por el tema 4 de 8»,
  los temas numerados, la destreza de cada uno en Lenguaje y la que el curso no
  tiene todavía («Sin temas aún de entonación»). Lo cerrado sigue cerrado.
- **El texto del camino pasa por `enNotacion`**: títulos y resúmenes de curso y de
  unidad, y el desplegable de «Empiezo por».
- El paso del recorrido `aprender-hoy` señala el nodo de «aquí» con su botón, y
  sin él la barra del día (`aprender-dia`).

## Consecuencias

- A 390×844 con cuatro unidades hechas, el nodo de «aquí» queda entre los 416 y
  los 560 px al entrar, y a 1440×900 entre los 674 y los 818, sin tocar nada.
- `DailyGoal` se retira: la barra y la hoja lo sustituyen, y con él el icono de la
  racha que caía en su renglón.
- La hoja es el cuarto `popover` permitido en `coherencia.test.ts`. En las pruebas
  de jsdom el `popover` cerrado está oculto, como en un teléfono, y lo de la hoja
  se busca con `hidden: true` o pintando `HojaDelDia` suelta.
- `useProgress` gana `chooseGoal`, que guarda la meta con su instante y la sube.
- El hito del curso usa la ruta de la práctica del día; si un día se cobra, la
  llave del hito sigue la del grado, como sus unidades.

## Alternativas descartadas

- **La hoja como `ui/Disclosure` flotante**, que era lo propuesto en el diseño.
  Su panel se queda en lo que deja la pantalla menos el marco —la mitad de un
  teléfono— para una hoja de más de mil píxeles, y en ancho no se puede dejar
  abierto con una clase: habría que pintar la hoja dos veces, con dos copias de
  cada ajuste.
- **Pintar la hoja dos veces**, una en la barra y otra en la columna, escondiendo
  una con clases como hace componer (adr/0083). Dos metas, dos notaciones y dos
  «Empiezo por» en el mismo documento, y el lector de pantalla los encuentra a los
  dos en ancho.
- **Dejar el botón ancho de seguir arriba y bajar solo el camino.** Era la mitad
  del alto que separaba el primer nodo del borde, y el nodo grande seguía sin hacer
  nada distinto de los demás.
- **Distinguir la asignatura por color.** Son dieciséis colores (adr/0070) y ya
  dicen el estado; un quinto color por asignatura habría hecho falta en los dos
  temas y no se distingue con la deficiencia de color más común.
- **Una vista por asignatura en columnas fuera de los cursos**, todo Lenguaje del
  Elemental seguido. Rompía el orden que hace que una escala se toque después de
  explicarla y mezclaba cursos que el conservatorio separa por años.
- **Contar la semana con un diario de días practicados.** Era un dato más que
  guardar, subir y validar (adr/0116) para algo que el último día y la racha ya
  dicen; lo de antes de un hueco no se enciende, y es la verdad que se puede
  afirmar.
- **Candado gris en todo lo cerrado**, como estaba. Con setenta unidades cerradas
  el camino era un muro, y el icono de lo que viene es justo lo que se mira en lo
  cerrado.
