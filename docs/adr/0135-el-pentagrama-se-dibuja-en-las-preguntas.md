# ADR 0135 — El pentagrama se dibuja en las preguntas

Fecha: 2026-10-15 · Estado: aceptada

## Contexto

La teoría de claves se preguntaba con palabras: «¿qué nota es la tercera línea en
clave de sol?». Leer de verdad una nota en un pentagrama dibujado era el paso que
faltaba de la lectura. La partitura de componer ya sabía dibujar (ADR 0029), pero
dentro de `arrange/Staff.tsx` y atada al lienzo.

## Decisión

- **`core/music/pentagrama.ts` es puro**: calcula los sitios, la armadura y un
  `aria-label` que **no dice la nota** (diría la respuesta). **`ui/Pentagrama.tsx`
  es un SVG tonto, por props.**
- **`Exercise` admite `pentagrama?: PentagramaDibujado`** (`lessons.ts`), que pinta
  `features/learn/Question.tsx`; así sale también en el repaso.
- **El modelo de datos es letra, alteración y octava.** La octava se numera por la
  letra (B#2, Cb4).
- **`clef.ts` pasa de `features/arrange/` a `ui/clef.ts`** (con `git mv`), porque
  ahora lo usan dos features, y allí se añade la clave de fa.
- **Preguntas nuevas, al final**: dos en `claves` (la nota en clave de sol con un
  máximo de dos líneas adicionales, y la nota en clave de fa), una en `intervalos`
  (un intervalo dibujado) y una en `circle` (la armadura en clave de fa, para
  preguntar la relativa).
- **El tope de cinco o seis preguntas por lección sigue valiendo para las de
  palabras; las de pentagrama van aparte, con un tope de dos.**

## Consecuencias

- Añadirlas al final no mueve las posiciones de la cola de repaso.
- Lo cubren `pentagrama.test.ts`, `Pentagrama.test.tsx` y `clef.test.ts`. Se
  midieron a ciegas 96 preguntas, sin fallos de sitio.

## Alternativas descartadas

- **Sustituir preguntas de palabras por las dibujadas.** Rompe las posiciones del
  repaso de quien ya falló alguna.
- **Subir el tope a ocho.** La lección deja de ser corta.
- **Dejarlo en `features/learn`** o **reutilizar `arrange/Staff.tsx`.** Un feature
  no importa de otro, y `Staff` está atado al lienzo y a las notas de una canción.
- **Una unión discriminada para el modelo.** Las variantes se diferencian en nada
  que el dibujo necesite.
- **MIDI.** Pierde la letra: Do sostenido y Re bemol son la misma tecla y no se
  dibujan en el mismo sitio.
- **Guardar el SVG ya dibujado.** Mezcla el dibujo con el dominio: la lección dejaría de ser datos que un test
  cuenta por su cuenta.
- **Copiar la clave** a `ui/`: dos copias que se separan. **Llevarla a `core`**:
  es dibujo y `core/` no dibuja. **El carácter Unicode de la clave** (`U+1D11E`):
  se probó y salía un cuadro vacío, porque los símbolos musicales no están en las
  fuentes de sistema (`ui/clef.ts`).
