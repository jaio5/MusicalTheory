# ADR 0203 — Aprender es el camino, y el día va en una esquina

Fecha: 2026-12-14 · Estado: aceptada · Ajusta:
[ADR 0165](./0165-el-camino-se-recorre-y-el-dia-se-abre-aparte.md)
(la hoja del día en ancho)

## Contexto

Es la segunda fase del rediseño que pide quien usa la aplicación: «una cosa por
pantalla y el progreso siempre visible»
([ADR 0202](./0202-componer-es-la-hoja-y-su-transporte.md) fue la primera). En un
teléfono el camino ya era eso: una barra con la racha y la meta, y la hoja del
día al pulsarla. En un portátil no: la hoja iba siempre abierta en una columna a
la izquierda, entre 384 y 512 px de ancho, con la racha, la semana, la meta y sus
tres opciones, «Empiezo por», la notación, las octavas, los sonidos y las
medallas. Siete mandos a la vista para cosas que se eligen una vez, al lado del
único botón que se pulsa a diario.

## Decisión

**En `/aprender` se ve el camino. El día va en una píldora de la cabecera, y los
ajustes en su propio botón.**

- **La píldora es la misma en todos los anchos**: la válvula de la racha con sus
  días, el anillo de la meta con los XP de hoy y, si el plan lo incluye, lo que
  espera repaso. Va en la franja del título, no en una propia.
- **Al pulsarla se abre «Tu día»**: la racha, la semana, la meta y su elección,
  repasar, la práctica del día y las medallas.
- **«Ajustes» abre lo que se elige una vez**: por dónde se empieza, cómo se
  escriben las notas, cómo se numeran las octavas, si la lección suena y volver a
  ver el recorrido. Es una pieza aparte, `AjustesDeAprender`.
- **Las dos hojas son `popover`**: en un teléfono suben desde abajo; desde `lg`
  son un panel a la derecha, a todo el alto.
- **`/aprender#ajustes` abre los ajustes**: es a donde manda la unidad que aún no
  está abierta para cambiar el punto de partida.
- **La unidad, el repaso, la práctica y el simulacro no cambian de reparto**: ya
  piden una cosa por pantalla, con su barra de avance arriba y una sola acción
  abajo.

## Consecuencias

- En 1280×800 el camino pasa de empezar a 432 px del borde izquierdo a ocupar
  todo el ancho, y el nodo de seguir con su botón queda a la vista sin la columna
  al lado.
- La meta, la semana y las medallas dejan de verse sin pulsar en un portátil. Lo
  que sí se ve siempre es la racha, los XP de hoy contra la meta y lo pendiente.
- Cambiar la notación o las octavas está a dos toques. El recorrido de la
  primera visita lo dice: «en Ajustes».
- No está medido con personas ni en Safari o Firefox.

## Alternativas descartadas

- **Dejar la columna y plegar solo los ajustes.** Menos cambio, pero la columna
  seguía llevándose un tercio del portátil para lo que se mira una vez al día, y
  el camino no «ocupaba la pantalla».
- **Una sola hoja con los ajustes plegados dentro.** Un desplegable dentro de una
  hoja que ya se desplaza, y quien busca la notación tiene que abrir «Tu día»
  para encontrarla.
- **Llevar los ajustes a `/cuenta`.** Son del aparato y no de la cuenta, y se
  usan sin tenerla.
- **Un mapa con retos en las unidades.** Es otro encargo, sin diseño, y quien lo
  pidió eligió solo «una cosa por pantalla y progreso visible».
