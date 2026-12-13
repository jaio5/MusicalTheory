# ADR 0146 — La unidad sin chapa, y la tonalidad solo donde escribe

Fecha: 2026-10-27 · Estado: aceptada · Aplica: [ADR 0142](./0142-menos-chapa.md) · Ajusta:
[ADR 0109](./0109-lo-que-se-da-por-hecho-al-empezar.md)

## Contexto

La pantalla de una unidad (`/aprender/[unidad]`) decía su título dos veces —en la
cabecera y como `h2` de la tarjeta de presentación—, rotulaba «En esta unidad»
encima de la única lista que había, explicaba en una frase lo que la fila de
momentos (Presentación, Teoría, Prueba) ya enseñaba, ponía el XP en la cabecera y
envolvía todo en una tarjeta con relieve. Entre 79 y 134 palabras antes de
«Empezar».

Y la barra «Tonalidad: C mayor, de partida» salía en todas, también en el
dictado rítmico o en el de intervalos, donde la tonalidad no cambia nada de lo que
se contesta. A quien todavía no sabe qué es una tonalidad le sugería que tenía
que elegir una, que es justo lo que el 0109 quiso quitar. Debajo de la rueda iba
una explicación de dos frases a 12 px.

## Decisión

**La presentación va sobre el fondo, en ancho de lectura**: el resumen, la lista
de lo que entra y «Empezar». Sin tarjeta, sin `h2` y sin rótulo. «Ir directo a las
preguntas», para la unidad ya hecha, sigue siendo un botón silencioso al lado.

**La frase de qué viene después solo se dice si no se ve venir**: en las de oído
(va a sonar) y en las de tocar (se abre el micrófono). En la de teoría se quita.

**El XP sale de la cabecera.** Se ve al terminar (`UnitDone`) y en el camino.

**La barra de tonalidad, solo si la unidad escribe en ella**:
`escribeEnTonalidad(unit)` en `core/music/la-tonalidad-de-la-unidad.ts`.

- Teoría: todas menos ritmo, síncopa, compás compuesto y expresión. Esas reciben la
  tonalidad solo para variar las preguntas, y su test comprueba que no nombran
  ninguna de las veinticuatro.
- Oído: solo grado, cadencia y melodía, que contestan con notas o acordes de la
  tonalidad. En las demás la tonalidad solo transporta lo que suena. El test lo
  comprueba contra los ejercicios: son las únicas cuyas respuestas cambian de una
  tonalidad a otra.
- Tocar: siempre, porque la escala empieza en la tónica y el arpegio toca sus
  acordes.

Debajo de la rueda queda una línea a 16 px que dice qué cambia al elegir otra. El
«de partida» de la barra ya dice que va en Do mayor.

**Los vacíos y el aviso del Profesional, recortados**, y el marco de esas tres
salidas (no existe, con plan, cerrada) con la cabecera compacta.

**Revisado el 30-10-2026:** en las de oído, la frase de qué viene ya **no
repite qué suena**. Iba la de su clase (`EAR_KINDS.lead`) debajo del resumen, que
ya lo cuenta con las palabras de la unidad: en el dictado rítmico eran dos párrafos
seguidos sobre el pulso y el compás. Queda «Luego suena y lo dices tú. Se puede
escuchar las veces que haga falta.», y `lead` sale de `EAR_KINDS`.

## Consecuencias

- La primera unidad, la de las notas, **sí** lleva la barra: sus preguntas nombran
  las notas de la tonalidad («Subiendo desde Sol…»). Se plegó con Do mayor desde el
  0109 y no pide nada.
- Una lección nueva que no use la tonalidad tiene que entrar en la lista a mano;
  si nombrara la tonalidad, su test lo detectaría. Una clase de oído nueva que
  contestara con acordes, también.
- `GananciaAlComponer` sube sus líneas a 16 px y pierde la frase de la racha.

## Alternativas descartadas

- **Deducirlo comparando la lección en dos tonalidades.** Las de ritmo cambian de
  preguntas con la tónica, porque la usan de semilla, y salían como si escribieran
  en tonalidad.
- **Quitar la barra también en la primera unidad**, como sugería el plan («las
  notas»). Sus preguntas cambian con la tonalidad, y esconder el mando dejaría sin
  explicación por qué alguien que eligió Sol en componer ve «En G mayor la
  armadura pone F#».
- **Que todo el oído llevara la barra**, porque suena en la tonalidad. Transportar
  lo que suena no cambia lo que se aprende de un intervalo o de un ritmo, y la
  barra pedía una decisión que no sirve para nada.
- **Dejar el título como `h2` oculto para el foco.** El foco solo va al título del
  momento nuevo (teoría o prueba), y a la presentación no se vuelve. El `h1` de la
  cabecera ya da nombre a la pantalla.
- **Convertir «Ir directo a las preguntas» en enlace.** No navega, cambia de
  momento: es un botón. Ya era el silencioso.
