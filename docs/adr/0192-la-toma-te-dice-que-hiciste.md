# ADR 0192 — La toma te dice qué hiciste, y por qué suena así

Fecha: 2026-12-11 · Estado: aceptada · Sigue a:
[ADR 0190](./0190-componer-se-entra-tocando-y-la-tonalidad-se-deduce.md) y
[ADR 0191](./0191-lo-que-no-se-pilla-se-corrige-donde-se-ve.md) · Se apoya en:
[ADR 0155](./0155-ideas-elige-con-el-dominio-y-la-ia-solo-entiende-lo-que-escribes.md)
(el dominio escribe; la IA no) y
[ADR 0136](./0136-las-salidas-enlazan-la-unidad-que-las-explica.md) (la unidad, en otra pestaña)

## Contexto

Quien usa la aplicación pidió el 11 de diciembre de 2026 que, a quien no sabe
música, le diga **qué hizo y por qué suena bien en su canción**, solo de tocar, y
como un juego. Con los ADR 0190 y 0191 se toca, se escribe solo y se corrige; pero
lo que se veía al acabar eran cinco nombres de acordes, sin nada que los explicara.

Y tocar no daba nada en el avance. La medalla «De oído» dice «Mete en una canción un
acorde que te oyó el micro», que es justo lo que hace la toma, pero solo la daba el
acorde suelto de «A dónde ir».

## Decisión

### Lo dice el dominio, con una lista cerrada

`loQueHiciste` (`core/music/lo-que-hiciste.ts`) mira los grados de la canción y
devuelve de cero a tres frases, de lo que más se oye a lo que menos:

| Observación       | Cuándo                                     | Ejemplo en C mayor                                                    |
| ----------------- | ------------------------------------------ | --------------------------------------------------------------------- |
| `acaba-en-casa`   | Acaba en I o i                             | «Empiezas y acabas en C, la casa de C mayor: por eso suena terminado» |
| `queda-abierto`   | Acaba en V o vii°, con sensible            | «Acabas en G, que pide volver a C: queda abierto, como una pregunta»  |
| `en-el-aire`      | Acaba en una dominante sin sensible        | «Acabas en Bb: no suena terminado, pero tampoco empuja hacia C…»      |
| `casi-en-casa`    | Acaba en un sustituto de la tónica         | «Acabas en Am, que se parece a la casa (C) pero no lo es…»            |
| `sigue-fuera`     | Acaba en otro sitio                        | «Acabas en F, fuera de casa (C): suena a que la canción sigue»        |
| `resuelve`        | V o vii° seguido de la casa                | «De G a C: la tensión vuelve a casa, y es el paso que más cierra»     |
| `tres-papeles`    | Hay reposo (I, vi), se aleja y V o vii°    | «Tienes reposo (C), algo que se aleja (F) y tensión (G)…»             |
| `vaiven`          | Dos acordes que van y vienen               | «Vas y vienes entre C y F: con dos acordes ya hay canción»            |
| `de-la-tonalidad` | Todos de la tonalidad (en menor, con el V) | «Todos tus acordes son de C mayor: por eso encajan entre sí»          |

Con los nombres de sus acordes, y con las palabras de `HARMONIC_ROLES`. **Sin modelo
y sin cupo**, como las salidas (ADR 0155). Lo comprueba un test que recorre todas
las canciones de dos y tres acordes con todos los grados de cada modo y las de
cuatro con los de la tonalidad, y mira cada frase contra los grados con una regla
escrita aparte.

**Lo revisó el agente teórico** y cambió cuatro cosas de la primera versión, que
salían falsas en casos concretos:

- «Pide volver» solo se dice con sensible. Del v y el VII de la menor natural y
  del bVII se dice que quedan en el aire.
- Acabar en vi no es «fuera de casa»: la misma tarjeta lo llamaba reposo.
- El reposo de los tres papeles es I o vi, no iii, y la tensión es V o vii°.
- «El paso que más cierra» solo se dice del V–I.

### Con la unidad que lo explica

Cada frase enlaza a su unidad: las cadencias, las funciones, los esquemas del pop o
los grados, y la del rock para el bVII. Va **una vez cada unidad y en otra
pestaña**, porque en esta se perdería la toma (ADR 0136). Los títulos se escriben en
la tabla y no se buscan en el temario, que viajaría entonces con la toma en el
paquete de entrada (ADR 0058); un test comprueba que cada uno es el de su unidad.

### Se enseña en la toma, y se recalcula al corregir

`LoQueHasHecho` va debajo de «Lo que ya llevas», y se calcula al pintar: corregir
un acorde cambia lo que dice, que es justo lo que se aprende corrigiendo.

### Y tocar cuenta: «De oído»

`apuntarLoTocado` apunta el hecho `oido` cuando una toma de rítmica mete acordes en
la canción: 5 XP y la medalla «De oído». No hace falta un hecho nuevo, porque la
medalla ya dice exactamente eso. El punteo no la da, porque la medalla habla de
acordes.

## Lo medido

Con el WAV de C, G, Am y F como micro y sin tonalidad elegida, en el portátil y en
el teléfono, la toma escribió Am F C G Am. La tarjeta dijo:

- «Empiezas y acabas en Am, la casa de A menor: por eso suena terminado».
- «Todos tus acordes son de A menor: por eso encajan entre sí».

Enlazó Las cadencias y Los grados y su cifrado. Salió el aviso «Metido lo que oyó
el micro, +5 XP, medalla nueva: De oído». Ningún error en la consola.

**No está medido con personas** si se entiende ni si dan ganas de seguir.

## Alternativas descartadas

- **Que lo escriba la IA.** Diría más cosas y algunas falsas, gastaría cupo y no
  funcionaría sin cuenta: lo descartó el ADR 0155 para las ideas, y aquí pesa más,
  porque es lo primero que lee quien empieza.
- **Un análisis completo** (cifrado, cadencias por compás, forma). Es lo que hace
  Escribir; aquí se dice poco y de lo que se oye.
- **Un hecho nuevo, `toma`, con su medalla.** «De oído» ya dice lo mismo, y un
  hecho nuevo cambia lo que se guarda del avance.
- **Buscar el título en el temario.** El temario entero viajaría a `/componer`.

## Consecuencias

- La tarjeta habla de la canción entera, la misma que enseña «Lo que ya llevas»:
  después de varias tomas, de cómo acaba la última parte.
- Una frase nueva entra en la lista cerrada con su regla en el test, o no entra.
- El aviso de lo ganado flota y tapa unos segundos los botones de debajo de la toma
  en el teléfono, como ya hacía en los demás espacios.
