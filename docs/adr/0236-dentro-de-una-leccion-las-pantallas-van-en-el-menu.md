# ADR 0236 — Dentro de una lección, las pantallas van en el menú

Fecha: 2026-12-20 · Estado: aceptada · Amplía:
[ADR 0202](./0202-componer-es-la-hoja-y-su-transporte.md)

## Contexto

Una unidad, el repaso, la práctica y el simulacro piden una cosa por pantalla:
una pregunta, sus respuestas y un botón. En un teléfono de 390×844 esa pantalla
llevaba además la barra de arriba, la cabecera de la lección y, debajo del
botón de comprobar, la fila de cinco pantallas: 65 px que no son de la lección
y cinco enlaces al lado del botón que más se pulsa. En el portátil, los cinco
enlaces de arriba competían con la barra de progreso.

Componer ya resolvió lo mismo (adr/0202): las pantallas van en un menú y la
fila de abajo no se pinta.

## Decisión

En las direcciones de una sesión de aprender —`/aprender/<algo>`: una unidad,
`repaso`, `practica` y `simulacro`— la navegación hace lo que en componer: el
botón «Ir a otra pantalla» abre la lista de las cinco, con la de ahora marcada,
y la fila de abajo no existe. El camino, `/aprender`, conserva sus enlaces y su
fila: ahí se elige a dónde ir.

Se sale de la lección con su equis, que ya estaba, o por el menú.

## Lo comprobado

- Con Chromium, en 320×568, 390×844, 700×600, 1024×600 y 1280×800, la sonda de
  medidas no encuentra nada fuera de alcance en una unidad, el repaso, la
  práctica ni el simulacro, y el menú se abre desde la lección.
- `AppShell.test.tsx`: dentro de una unidad hay botón de menú, «Aprender» sigue
  marcada y no hay fila de abajo; en el camino la fila sigue.

No está probado con personas, ni en Safari.

## Alternativas descartadas

- **Quitar también la barra de arriba.** Ahí viven el tema, el micro de los
  pasos que escuchan y la cuenta; sin ella habría que repetirlos en la lección.
- **Esconder la fila solo por CSS en el teléfono.** Dejaría en el portátil los
  cinco enlaces junto a la barra de progreso, y dos maneras distintas de estar
  «dentro» de algo según el ancho.
- **Hacerlo también en el camino.** El camino es donde se decide qué hacer: la
  navegación a la vista es parte de eso.

## Consecuencias

- Ir de una lección a otra pantalla cuesta un toque más.
- `enMenu`, en `app/AppShell.tsx`, decide las dos cosas: el menú y que no haya
  fila de abajo.
