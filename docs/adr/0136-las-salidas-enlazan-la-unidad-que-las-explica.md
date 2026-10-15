# ADR 0136 — Las salidas enlazan la unidad que las explica

Fecha: 2026-10-15 · Estado: aceptada

## Contexto

Una salida de la IA que declara un préstamo modal enseñaba el nombre y nada más;
la unidad que lo explica estaba a dos pantallas y había que buscarla. Era el punto
de ROADMAP §5 «Las lecciones no explican lo que propone la IA».

## Decisión

- **`core/music/la-unidad-que-lo-explica.ts`** (`unidadDelMovimiento`,
  `unidadesQueLaExplican`) elige la unidad por el **movimiento (`MoveId`)** y, cuando
  hace falta, por el **modo y el grado**:

  | Movimiento                     | Unidad              |
  | ------------------------------ | ------------------- |
  | relativo, funcion, tritono     | `p4-sustituciones`  |
  | prestamo, intercambio en mayor | `p3-prestados`      |
  | intercambio en menor, frigio   | `p1-menor-andaluza` |
  | interrumpida, V–I (sin «/»)    | `p6-cadencias`      |
  | dominante hacia un grado con / | `p4-secundarias`    |
  | modal                          | `p1-plagal-rock`    |
  | predominante                   | `p1-funciones`      |
  | ii-v                           | `p6-jazz`           |

- **Sin enlace**: `cambio-rapido`, `vaiven` y los caminos, porque ninguna lección
  los explica.
- **`features/salidas/Salida.tsx` añade «Lo explica la unidad X, en otra pestaña.»**
  con un enlace que abre en pestaña nueva.
- **No mira el plan.** Las salidas exigen el plan Medio, que incluye las unidades, y
  `UnitScreen` ya explica el candado del temario.
- Un test comprueba la frase en el texto real de cada lección: si una lección deja
  de hablar de lo que dice la tabla, rompe.

## Consecuencias

- Una lección nueva que explique `cambio-rapido` o `vaiven` pide una fila en la
  tabla; no hay otra cosa que cambiar.
- Se cierra el punto de ROADMAP §5 sobre las lecciones y la IA.

## Alternativas descartadas

- **Una tabla fija de movimiento a unidad.** Llevaba un V–I a «secundarias»: el
  mismo movimiento, `dominante`, se explica en una unidad u otra según hacia qué
  grado vaya.
- **Enlazar por camino o por color.** Son agrupaciones de presentación y no dicen
  qué se hizo con los acordes.
- **Abrir la unidad en la misma pestaña.** Se pierden las salidas, que gastaron
  cupo.
- **Guardar las salidas en un store** para recuperarlas al volver: estado nuevo
  para un enlace.
- **La lección dentro del panel.** Un feature (`salidas`) importaría de otro
  (`learn`).
