# ADR 0162 — El repaso se espacia de verdad, la práctica del día es gratis y la meta se elige

Fecha: 2026-10-30 · Estado: aceptada · Sustituye: la espera de dos pasos de
`core/music/review.ts` · Completa:
[ADR 0161](./0161-la-unidad-se-parte-en-tres-lecciones-de-pasos.md)

## Contexto

La cola de repaso esperaba **[0, 1] días** y daba una pregunta por sabida con dos
aciertos seguidos: hoy y mañana. Se defendía con que «una cola que no se vacía es
una deuda». Pero a la semana no volvía nada, y eso es repasar, no recordar. La
práctica espaciada (Cepeda y otros, 2006, con 317 experimentos) y la _half-life
regression_ de Duolingo (Settles y Meeder, 2016) dicen lo mismo: la espera óptima
crece con lo que se quiere retener.

El repaso, además, es de pago (`core/billing/plans.ts`), y quien no paga no tenía
ninguna forma de volver sobre lo hecho. Y la meta diaria era fija en 40 XP, y la
racha rota se enseñaba como un cero.

## Decisión

- **Esperas de 1, 3, 7, 16 y 35 días** tras cada acierto (`REVIEW_INTERVALS`). Lo
  recién fallado toca el mismo día, como antes; sale de la cola al acertarla tras
  la última espera (`MASTERED_HITS`, seis aciertos).
- **Un tope diario de diez** (`REPASO_DIARIO`, `repasoDeHoy`): la deuda se resuelve
  limitando lo que se repasa cada día, no acortando la espera. Lo ya repasado hoy
  se cuenta en la propia cola —lo acertado hoy que sigue dentro—, sin otro número
  que subir y validar.
- **La cola sube de 60 a 150**: con la espera larga una pregunta vive unos dos
  meses en ella, y con 60 quien falla cinco al día perdía a las dos semanas lo que
  estaba a medio aprender.
- **La práctica del día, gratis con lo hecho** (`practica-del-dia.ts`): unos ocho
  pasos —oído, un tramo de tocar, leer en el pentagrama— de las unidades
  terminadas, con una semilla del día. Con plan, quien llama le pasa además lo que
  toca de la cola, que va delante. `core/music` no sabe de planes: construye con lo
  que le dan. **El repaso del curso** es lo mismo con lo hecho de un curso; no
  examina, no suspende ni bloquea.
- **La meta se elige**: Suave 20, Normal 40 (la de partida) o Intensa 60
  (`Progress.metaDiaria`, `elegirMetaDiaria`). Es una preferencia: al juntar dos
  aparatos gana la última elegida, como el punto de partida. La medalla de la meta
  mide la elegida.
- **La racha no castiga** (`comoVaLaRacha`): al volver tras un hueco se dice que se
  ha vuelto, que la racha empieza hoy y que el récord sigue. Sin protector de racha
  y sin apuestas.

## Consecuencias

- Lo guardado sigue valiendo: un acierto de antes es el primero de ahora y vuelve al
  día siguiente, como esperaba; el `hits` guardado se recorta a `MASTERED_HITS - 1`
  como siempre.
- `ComoFuncionaElRepaso` dice «vuelve hoy, y otra vez mañana» y cuántos aciertos
  sacan una pregunta: lo segundo sale de la constante y se pone al día solo; lo
  primero lo tiene que reescribir la pantalla del repaso.
- `parseProgress` lee `metaDiaria` (lo que no es 20, 40 o 60 vuelve a 40) y
  `metaDiariaAt` (no del futuro, adr/0116).
- El techo de XP del día (`MAX_XP_DEL_DIA`) no cambia: las lecciones reparten el XP
  de la unidad, no lo añaden.

## Alternativas descartadas

- **Half-life regression con un modelo por pregunta.** Mejor predicción, pero pide
  datos de muchas personas y un servidor que aprenda; aquí la cola vive en el
  navegador y la usan pocas.
- **Quedarse con [0, 1] y vaciar la cola rápido.** Es lo que había, y no espacia.
- **Espaciar sin tope diario.** Un día de vuelta tras una semana fuera serían
  cuarenta preguntas: el repaso pesaría más que la lección.
- **La práctica del día solo con plan.** Es lo que hace volver, y lo de pago ya es
  el Profesional, la cola exacta y la IA.
- **Un protector de racha, gratis o ganado con XP.** Añade una moneda y una
  ansiedad; decir «has vuelto» quita la ansiedad sin inventar nada que gestionar.
- **Ligas o clasificaciones.** Chocan con contar sin seguir
  ([ADR 0110](./0110-contar-sin-seguir.md)) y con «aquí no se compite».
