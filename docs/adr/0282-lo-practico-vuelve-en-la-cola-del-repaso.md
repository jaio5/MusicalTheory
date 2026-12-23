# ADR 0282 — Lo práctico vuelve en la cola del repaso, como destreza y no como ejercicio

Fecha: 2026-12-23 · Estado: aceptada · Ajusta:
[ADR 0169](./0169-cada-curso-de-lenguaje-tiene-sus-cuatro-destrezas.md) (sus
pasos no tenían origen) y
[ADR 0173](./0173-el-repaso-guarda-el-sitio-de-la-pregunta-y-un-candado-impide-moverlo.md)

## Contexto

Fallar una pregunta de teoría, un paso de oído o una nota al tocar la apunta en
la cola del repaso, y vuelve espaciada hasta acertarla. Fallar una lectura de
ritmo, una melodía cantada, un dictado o una lectura de notas no apuntaba nada:
los pasos de las unidades prácticas no tenían origen (adr/0169), así que lo que
más cuesta —hacer, y no reconocer— era lo único que no volvía.

No tenían origen porque la cola guarda **un sitio** —la unidad y la posición de
la pregunta— y un ejercicio práctico no es una pregunta escrita: sale de una
semilla, y el generador se retoca a menudo (la sensible, la melódica, la
amalgama, los cambios de compás).

## Decisión

**Una unidad práctica tiene una sola posición en la cola: la destreza a su
nivel** (`POSICION_DE_LA_PRACTICA`, `posicionesDeLaUnidad` devuelve 1).

- Todos los pasos de una unidad práctica llevan ese origen
  (`pasosDeLaPractica`): fallar cualquiera apunta la unidad, una vez.
- Al repasar vuelve **otro ejercicio de la misma unidad**, en el nivel de su
  curso (`pasosDeLaCola`): lo eligen el día en que se vio y los aciertos que
  lleva, así que no es el que se falló ni el mismo dos veces seguidas, y el
  mismo día sale igual.
- Acertarlo cuenta como cualquier acierto de la cola: vuelve a los 1, 3, 7, 16 y
  35 días y sale al quinto.
- El candado guarda de cada unidad práctica una huella, lo que se practica
  (`practica: leer-ritmo`): vigila que siga teniendo una posición y esa.
- El ejercicio práctico de la práctica del día lleva el mismo origen: fallarlo
  también apunta su unidad.

## Alternativas descartadas

- **Una posición por ejercicio** (la lección y su índice). Es lo que hacen la
  teoría y el oído, y repasaría exactamente el ritmo fallado. Pero ata el
  generador al candado: cada retoque de cómo se escribe una melodía movería lo
  que hay en cada sitio, y habría que elegir entre no tocarlo más o romper la
  cola de quien ya falló. Y repetir el mismo ritmo enseña ese ritmo, no a leer.
- **Guardar el ejercicio entero en la cola.** La cola viaja a la cuenta y se
  mezcla entre aparatos por su sitio (`mergeReview`); un ejercicio dentro la
  haría crecer y pediría validarlo al leerlo.
- **Dejarlo como estaba**, con el ejercicio práctico de la práctica del día como
  única vuelta. Ese sale al azar entre lo hecho: no sabe qué se falló.

## Consecuencias

- Una unidad práctica con un fallo pendiente sale agrietada en el camino, como
  las demás.
- El simulacro sigue igual: sus pasos prácticos no apuntan nada y lo fallado
  lleva a la unidad (adr/0167).
- Las colas guardadas antes no cambian: no tenían nada de lo práctico.
- Comprobado con tests. En Chromium, una práctica en la cola cuenta como
  pendiente en `/aprender/repaso`; la sesión, que va con plan, no se ha abierto
  en el navegador. Sin probar con voces ni con dedos ajenos.
