# ADR 0304 — La banda se enciende y cambia de estilo mientras suena

Fecha: 2026-12-23 · Estado: aceptada · Ajusta:
[ADR 0227](./0227-las-pistas-de-la-banda-se-mezclan-mientras-suena.md)

## Contexto

Apagar o encender una pista de la banda se oye al momento desde el adr/0227,
porque se programan las tres y el interruptor mueve su volumen. Encender la
banda entera o cambiar de estilo no: lo programado es otra cosa —con banda, el
acompañamiento sustituye a los acordes de la canción, y cada estilo tiene su
patrón—, y había que parar y volver a escuchar desde el principio. El adr/0227
descartó volver a programar desde el compás que suena porque pide saber por
dónde va con la precisión del audio y corta notas a medias. El 23 de diciembre
de 2026 se decidió reabrirlo.

## Decisión

**Si la banda se enciende, se apaga o cambia de estilo mientras suena, la
canción se vuelve a programar desde donde va** (`use-arrangement-player.ts`).

- **Dónde va se saca del reloj de la página**: cuándo arrancó el reproductor
  (`arranque().empezoEn`) y cuánto ha pasado. No es la precisión del audio:
  puede irse unos milisegundos, que con capas grabadas encima es menos que la
  latencia que ya se estima.
- **Lo que suena se corta y entra lo nuevo desde ese instante** (`pasosDesde`):
  lo que venía después conserva su sitio; un acorde que seguía sonando se ataca
  otra vez con lo que le queda; la cola de un golpe —menos de 150 ms— no, que se
  oiría como un golpe de más.
- **El bloque encendido y la raya de la hoja no se mueven**: cada paso conserva
  su número, y un sonido que ya venía no devuelve la raya a donde empezó.
- **Las capas entran corridas** lo que ya ha sonado.
- **Grabando encima no se hace**: movería el arranque con el que se coloca la
  capa. Ahí sigue lo del adr/0227: las pistas se callan o suenan con su volumen.
- Con la banda apagada, cambiar de estilo no programa nada: no hay patrón que
  cambiar.

## Consecuencias

- El mando dice que todo se oye al momento.
- **Se oye el corte**: lo que sonaba se para y los acordes vuelven a atacar. Es
  el hueco que temía el adr/0227, en el instante del cambio.
- Comprobado con el reproductor de mentira de los tests y, en Chromium, que la
  canción sigue sonando, acaba cuando le toca y no hay errores en la consola.
  **Sin oír con altavoces.**
- Cambiar el tempo o el compás mientras suena sigue sin oírse hasta volver a
  escuchar.

## Alternativas descartadas

- **Programar siempre las dos cosas**, la canción sola y la banda, cada una por
  su salida, y fundir de una a otra. No corta nada al encender, pero no sirve
  para cambiar de estilo, dobla lo programado aunque la banda no se use y pide
  una salida más y dos listas de dueños para el cabezal.
- **Empezar lo nuevo en la barra siguiente**, parando lo viejo ahí. Suena más
  limpio, pero pide que el reproductor sepa parar a una hora y programar contra
  un arranque que no es ahora, y hasta la barra no se oye nada del cambio.
- **Volver al principio del compás que suena.** Repite hasta un compás, y con
  capas grabadas encima se oye dos veces lo mismo.
- **Dejarlo como estaba** (adr/0227): parar y volver a escuchar.
