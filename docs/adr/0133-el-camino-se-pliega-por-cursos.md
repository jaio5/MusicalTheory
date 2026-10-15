# ADR 0133 — El camino se pliega por cursos

Fecha: 2026-10-15 · Estado: aceptada

## Contexto

`/aprender` pintaba el camino entero: cada curso con su cartel y todas sus unidades
a la vista. Con 41 nodos era largo; con 82, quien va por el sexto curso baja por
sesenta nodos ya hechos para llegar a su sitio, y quien empieza ve setenta
candados. El tabulador tenía **una sola parada para todo el camino**
que con cursos plegados caería casi siempre en uno cerrado.

## Decisión

- **Cada curso es un `ui/Disclosure`** con su cartel (título, de qué va, cuántas
  llevas por tipo) y sus unidades debajo. Empuja y no flota: el camino es la propia
  columna que se desplaza, así que abrir un curso la alarga sin tapar nada.
- **Abierto, solo el curso por el que vas**: el de la unidad activa o, si no la
  hay, el de «aquí»; si el temario está hecho, ninguno.
- **Una parada de tabulador por curso**, no una en todo el camino: el tabulador va
  de cartel en cartel y, dentro de un curso abierto, a su último nodo enfocado, al
  activo, al de «aquí» o al primero. Las flechas, Inicio y Fin recorren solo los
  nodos de los cursos abiertos, porque el navegador no enfoca lo que no se ve.
- **El camino baja solo al curso abierto, una vez, al entrar, y solo en
  escritorio.** Se espera a que llegue el avance leído del navegador; en el móvil
  no se desplaza nunca.
- Cada nodo lleva el icono de su tipo (teoría, oído, tocar), con la leyenda
  delante del primero (`features/learn/TipoDeUnidad.tsx`).

## Consecuencias

- Hay que abrir un curso para ver sus unidades; el cartel resume cuántas hay y
  cuántas se han hecho de cada tipo.
- Lo cubren `LearnPath.test.tsx` y `TipoDeUnidad.test.tsx`.

## Alternativas descartadas

- **Dejar el camino entero a la vista.** Es lo que había; con el doble de unidades
  es una columna que se recorre para encontrarse.
- **Una sola parada de tabulador para todo el camino.** Cae en un curso cerrado y
  quien abre otro con el teclado no tiene cómo entrar en sus unidades.
- **Bajar también en el móvil.** Mover el camino bajo quien ya lo mira es una
  sacudida, y en una pantalla estrecha el curso abierto ya va con su cartel a la vista.
- **Un acordeón en el que abrir uno cierre los demás.** Quien compara dos cursos o
  mira los hechos tiene que reabrir; los cursos abiertos son decisión de quien lee.
