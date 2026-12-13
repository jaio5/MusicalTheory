# ADR 0164 — El repaso no pide tonalidad y va por tandas, como una lección

Fecha: 2026-10-30 · Estado: aceptada · Completa:
[ADR 0162](./0162-el-repaso-se-espacia-de-verdad-y-la-practica-del-dia-es-gratis.md) ·
Ajusta: [ADR 0109](./0109-lo-que-se-da-por-hecho-al-empezar.md) y
[ADR 0131](./0131-lo-fallado-de-oido-vuelve-sonando-en-el-repaso.md)

## Contexto

El ADR 0162 decidió las esperas, el tope diario y que la práctica del día es
gratis, pero no cómo se ven. El repaso era otra pantalla: pedía tonalidad con la
rueda o cuatro botones antes de empezar —el 0109 lo dejó así porque «va con plan y
no es de los primeros minutos», y el 0131 lo repetía—, preguntaba con «Pregunta 1
de 6» y un «Siguiente», y terminaba con el final de una unidad. Con la lección de
pasos ([ADR 0161](./0161-la-unidad-se-parte-en-tres-lecciones-de-pasos.md)) eran
dos maneras de contestar lo mismo, y la práctica del día no tenía pantalla.

## Decisión

- **El repaso no pide tonalidad.** Va en la que haya puesta o en Do mayor de
  partida (`selectTonalidadParaAprender`), con la barra plegada arriba antes de
  empezar, como las unidades. La tanda se genera al pulsar «Empezar» y no cambia
  aunque se cambie la tonalidad a mitad.
- **Se hace como una lección** (`features/learn/SesionDePasos.tsx`): la barra de
  la lección, «Comprobar», la hoja de respuesta, lo fallado al final hasta
  acertarlo, los avisos sonoros y el final de lección (`FinDeLaPractica`, con
  `EscenaDeCelebracion momento="leccion"`). La cola se convierte en pasos con
  `pasosDeLaCola`, en el dominio.
- **Tandas de ocho** (`POR_TANDA`) dentro del tope diario de diez: al acabar una,
  «Otra tanda · N más» si queda. Cada tanda cierra como un repaso
  (`practiceReview`): diez XP y la racha.
- **Acertar después de fallar en la misma tanda se apunta como acierto**: la
  pregunta queda con un acierto y vuelve mañana, la primera espera. Sin eso, la
  tanda siguiente del mismo día volvería a preguntar lo que se acaba de acertar.
- **«Al día»** (la medalla `repaso-al-dia`) es todo a la primera, nada saltado y
  ninguna tanda detrás.
- **La práctica del día tiene su página, `/aprender/practica`, gratis**, y con
  `?curso=…` es el repaso de ese curso. Un curso que no está en el temario no es
  un 404: se ofrece la práctica de siempre. Con plan, lo de la cola va delante y
  sus aciertos y fallos se apuntan; sin plan no se apunta nada, como en una
  unidad. El repaso del curso no lleva la cola: es lo hecho de ese curso.
- Sin plan, la pantalla del repaso ofrece la práctica del día.

## Consecuencias

- Se van `CuatroTonalidades` y la rueda de la pantalla del repaso, y su columna de
  al lado pasa a ser solo «Cómo funciona».
- `ComoFuncionaElRepaso` dice las esperas de `REVIEW_INTERVALS` y el tope del día,
  sacados de la constante.
- `SesionDePasos` pinta los cinco tipos que trae la cola y la práctica (elegir,
  leer, escuchar, verdadero o falso y tocar un tramo); los demás se quitan al
  empezar. Cuando la lección exporte la pieza que pinta un paso cualquiera, se
  enchufa en `PasoDeLaSesion` y se borra la copia.
- La ruta nueva está en `KNOWN_ROUTES`, `RUTAS_PUBLICAS`, `scripts/humo.mjs` y la
  medida de peso. No lleva `loading` propio
  ([ADR 0120](./0120-la-primera-visita-no-se-mueve-y-cada-pantalla-trae-lo-suyo.md)).

## Alternativas descartadas

- **Seguir pidiendo tonalidad en el repaso.** El repaso ya no es de pago a secas
  —la práctica del día es gratis y la usa quien empieza—, y la barra plegada ya
  ofrece cambiarla a quien quiera.
- **Una tanda con todo lo de hoy, hasta diez.** Diez pasos son una lección y media
  sin final, y partirlo da un final a los dos minutos y la opción de seguir.
- **Apuntar solo el acierto a la primera.** Lo acertado tras fallar seguiría
  tocando hoy y saldría otra vez en la tanda siguiente.
- **La práctica del día dentro del camino**, sin página. No se podría enlazar
  desde el repaso ni desde el final de un curso, y el camino ya tiene bastante.
