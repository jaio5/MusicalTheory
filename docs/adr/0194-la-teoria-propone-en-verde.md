# ADR 0194 — La teoría propone cambios en verde, y se aceptan o se dejan

Fecha: 2026-12-11 · Estado: aceptada · Sigue a:
[ADR 0191](./0191-lo-que-no-se-pilla-se-corrige-donde-se-ve.md) (lo que no se pilla
se corrige donde se ve) y [ADR 0193](./0193-la-hoja-de-la-cancion-en-tablatura.md)
(la hoja en tablatura) · Se apoya en:
[ADR 0127](./0127-el-profesor-elige-y-la-aplicacion-escribe.md) y
[ADR 0155](./0155-ideas-elige-con-el-dominio-y-la-ia-solo-entiende-lo-que-escribes.md)
(el dominio escribe; la IA no)

## Contexto

Quien usa la aplicación pidió el 11 de diciembre de 2026 que, mientras se compone,
la aplicación **proponga correcciones en función de la teoría, en otro color**. Al
preguntarle, eligió que las proponga el dominio y no la IA.

«No lo oí claro» (ADR 0048, ADR 0191) ya pregunta por lo que el motor oyó con
dudas. Lo que no miraba nadie es **lo que el motor oyó claro pero choca con la
teoría**: una nota larga a medio traste del acorde, o un acorde fuera de la
tonalidad que el motor casi leyó como uno de dentro.

## Decisión

### Dos reglas, cerradas, sobre lo oído

`propuestasDeTeoria` (`core/music/propuestas-de-teoria.ts`) devuelve, en el orden
de la canción, lo que propone cambiar:

1. **Una nota oída que no es de la tonalidad ni del acorde que suena, que dura un
   pulso o más y está a un semitono de una nota del acorde.** Se propone esa nota
   del acorde; si las dos vecinas lo son, la de arriba. No se mira sobre un acorde
   de fuera de la tonalidad, donde la tonalidad no dice qué es roce, ni si la nota
   siguiente entra justo al acabar y es la del acorde: es una apoyatura resuelta.
   La nota se escribe por a dónde va (la que sube lleva sostenido; la que baja,
   bemol), no por la armadura.
2. **Un acorde oído, no dudoso, que no es de la tonalidad, cuando el motor dudó
   con uno que sí lo es.** Se propone ese. No si el acorde de al lado lo explica:
   una dominante secundaria antes de su destino, el napolitano antes del V, el iv
   del mayor junto al IV o al I.

«De la tonalidad» se decide por las notas del acorde, con su especie: la escala
mayor, o la menor natural con su sensible. **Solo sobre lo oído**: lo escrito a mano
se escribió queriendo.

### Lo que dice, y que sea verdad

La frase no afirma que la nota «no sea de la tonalidad», que en menor sería falso
(el Fa# de La menor es de la melódica): dice que roza a la del acorde y que puede
buscarse a propósito, **una nota de blues o una apoyatura**. Las notas de blues se
marcan igual: el Mib por Mi sobre Do es el traste equivocado más común, y la frase
deja la puerta abierta.

La del acorde dice qué es lo que se oyó, si quizá se buscaba: **la dominante de**
su destino, **el acorde napolitano**, **un acorde prestado** del menor (solo bIII,
iv, bVI y bVII en mayor) o, si no es ninguno, que los acordes de fuera de la
tonalidad también se usan. Con la misma fundamental que la tónica dice «El acorde
A es de fuera de A menor», para que no se lea como un absurdo.

Las reglas y las frases las revisó el agente teórico: la primera versión llamaba
«prestado» a cualquier acorde de fuera y escribía la b6 como G#.

### En verde, con su porqué, y «Dejarlo» vale lo mismo

Lo propuesto se pinta en verde (`tube-bright`, el papel de «lo que va bien») en la
partitura, en la tab y en la vista Tab: la cabeza, el número y el cifrado. Lo
elegido sigue en latón y manda sobre el verde. La etiqueta añade «la teoría propone
cambiarlo».

La tarjeta «La teoría propone», en la columna del lienzo bajo «No lo oí claro», dice
qué y dónde («El acorde Bb en Estrofa, compás 3, en verde: ¿G?»), el porqué, y dos
botones: **«Cambiar a G»** y **«Dejarlo»**. Habla de lo elegido si tiene propuesta y,
si no, de la primera, y dice cuántas quedan, como la cola de dudas.

- Cambiar un acorde es `fixBlock`; cambiar una nota es moverla de altura sin
  moverla de sitio.
- Dejar un acorde es `confirmBlock`. Dejar una nota es `confirmNote`, nueva: le
  quita la claridad con la que se oyó y pasa a contar como escrita. Lo dejado no se
  vuelve a proponer.

Cada fila calcula sus propuestas con su parte, para pintarlas sin repintar las
demás; la tarjeta las calcula con la canción entera, porque es una.

## Lo medido

Con una canción guardada a mano en el navegador (C, F, un Bb oído con dudas de G y
C; un F# oído de dos pulsos sobre C), en el portátil y en el teléfono: la tarjeta
propuso cambiar el Bb por G y, después, el F# por G. Bb y el F# salieron en verde en
la partitura, la tab y la vista Tab, y el La sobre F, que es del acorde, no. Ningún error en la consola.

**No está medido con personas** si se entiende ni si se acepta más de lo que se
deja.

## Alternativas descartadas

- **Que proponga la IA.** Lo descartó quien usa la aplicación, y además diría cosas
  sin comprobar, gastaría cupo y no funcionaría sin cuenta (ADR 0155).
- **Marcar toda nota fuera de la tonalidad.** El cromatismo es música: una nota de
  paso, una blue note. La regla se queda en lo que suena a dedo equivocado: largo y
  a un semitono del acorde.
- **No marcar nunca las notas de blues.** Se perdería el error de traste más común;
  se marcan y la frase dice que pueden buscarse.
- **Cambiarlo solo.** Lo que choca puede ser lo que se buscaba; corregir sin
  preguntar borraría justo lo personal.
- **Ponerlo en «No lo oí claro».** Allí se pregunta por lo que el motor no oyó bien;
  esto lo oyó bien y la duda es musical. Mezclarlas haría que «Estaba bien» y
  «Dejarlo» dijeran lo mismo y no lo dicen.
- **Un color nuevo.** Hay dieciséis y ninguno más (ADR 0070): el verde ya es «lo que
  encaja».

## Consecuencias

- Lo oído que choca con la teoría se ve sin buscarlo, y se arregla con un toque.
- Dejar una nota le quita la marca de dudosa: pasa a valer como escrita.
- Solo dos reglas. Otras —una cadencia que no cierra, un acorde que no lleva a
  ningún sitio— son consejos y no correcciones, y no van aquí.
