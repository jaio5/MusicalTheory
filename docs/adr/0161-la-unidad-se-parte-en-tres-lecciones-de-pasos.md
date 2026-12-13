# ADR 0161 — La unidad se parte en tres lecciones de pasos

Fecha: 2026-10-30 · Estado: aceptada · Completa:
[ADR 0123](./0123-la-unidad-se-retoma-por-donde-iba.md) y
[ADR 0131](./0131-lo-fallado-de-oido-vuelve-sonando-en-el-repaso.md)

## Contexto

Una unidad era una pantalla de un solo tipo: la teoría entera y luego sus
preguntas, o cinco ejercicios de oído, o la escala entera. Enseñar y preguntar iban
separados, y una unidad de teoría no llevaba nunca lo aprendido al oído ni a la
guitarra, que es la promesa de la aplicación. El diseño nuevo de `/aprender` pide
lecciones cortas, de dos minutos, que mezclen idea y pregunta y formatos.

## Decisión

- **Cada unidad se parte en tres lecciones: Aprende, Practica y Úsalo**
  (`core/music/ejercicios/`). Una lección es una lista de **pasos**; un paso es una
  **tarjeta** (una idea, que se lee) o un **ejercicio** de uno de diez tipos:
  elegir, leer en el pentagrama, verdadero o falso, ordenar, emparejar, escuchar y
  elegir, dictado rítmico construido, marcar en el mástil, tocar y cantar.
- **El contenido no se reescribe: se deriva** (`leccionesDeLaUnidad`).
  - Teoría: Aprende intercala los `points` de la lección, una tarjeta cada vez, con
    la primera mitad de sus preguntas; Practica pregunta la otra mitad y vuelve
    sobre la primera como verdadero o falso, con un emparejar donde la teoría da
    parejas (figuras, grados, modos); Úsalo lleva la unidad de oído o de tocar que
    va justo detrás en el camino —oír los intervalos, tocar las menores—, o, si no
    hay, la otra mitad como verdadero o falso.
  - Oído: la presentación en tarjetas con la primera mitad de los ejercicios;
    Practica, el resto; Úsalo **produce** lo que se reconocía —escribir el dictado
    con fichas, cantar el intervalo— o lo toca con su arpegio.
  - Tocar: ordenar las notas de la escala, marcarlas en el mástil y un primer tramo;
    Practica, la escala o el arpegio a tramos de cuatro notas; Úsalo, entera.
- **Las preguntas conservan su identidad.** Un paso que sale de la pregunta `i` de
  una unidad lleva `origen: { unitId, index: i }`, la misma llave que guarda la cola
  de repaso (`review.ts`), y la conserva aunque se pregunte con otra cara. Por eso
  las posiciones guardadas no se rompen: la lista de preguntas de cada lección no
  cambia de orden ni de tamaño, y el generador solo las **lee**. Lo que sale del
  dominio y no de una pregunta guardada (ordenar, emparejar, marcar, cantar) va con
  `origen: null`: se repite en la lección si se falla, pero no va a la cola, que no
  podría volver a generarlo. En tocar, fallar una nota apunta su posición, que es
  `desde` más su sitio en el tramo, como ya hacía el repaso de lo tocado.
- **Lo fallado vuelve al final de la lección**, con las opciones en otro orden,
  hasta acertarlo una vez (`seguir` en `en-la-leccion.ts`): sin vidas y sin
  bloquear. Va además a la cola del repaso si tiene origen.
- «Ahora sin guitarra» y «Ahora sin sonido» quitan lo que queda de ese tipo
  (`saltarLosQuePiden`); la lección termina pero no cuenta como hecha.
- Una respuesta se comprueba con `comprobar`, y la de opción **por su texto, no por
  su sitio**, porque la otra cara cambia el orden.
- **El avance apunta lecciones**: `Progress.lecciones` guarda las de las unidades a
  medias, se hacen en orden (`completarLeccion`) y cada una suma un tercio del XP
  de la unidad a la meta del día; la tercera cierra la unidad. Lo guardado antes no
  trae el campo y se lee vacío: una unidad de `done` tiene sus tres.

## Consecuencias

- Las pantallas (lote E) pintan un componente por tipo de paso y no generan
  contenido. La práctica del día y el repaso del curso
  ([ADR 0162](./0162-el-repaso-se-espacia-de-verdad-y-la-practica-del-dia-es-gratis.md))
  usan los mismos pasos.
- Cantar se valida por la altura con el detector de tono, con medio semitono de
  tolerancia (`TOLERANCIA_AL_CANTAR`); la sílaba no se puede comprobar.
- Una unidad que no diera para tres lecciones se ve en `generar.test.ts`, no en la
  pantalla.
- El servidor no valida aún `lecciones` de forma distinta a lo demás: lo hace
  `parseProgress`, que solo cree unidades del temario a medias con una o dos.

## Alternativas descartadas

- **Una sola lección de ocho a diez pasos por unidad.** Menos trabajo, pero sin la
  sensación de avance dentro de la unidad, y sin sitio para llevar la teoría al oído
  y a la guitarra.
- **Partir las 86 unidades en unas doscientas.** Rompía los ids y con ellos el
  avance y la cola de repaso de todo el mundo.
- **Escribir las tres lecciones a mano.** Triplicaba el texto del temario, que se
  mide a ciegas en cada cambio, y se desincronizaría de la tonalidad.
- **Guardar cada paso con un id propio en la cola.** Habría que migrar la cola
  entera y un paso derivado no se puede regenerar en otra tonalidad; la posición de
  la pregunta sí.
- **Quitar vidas o bloquear al fallar.** El proyecto no tiene vidas, y la propia
  Duolingo las quitó en 2025 porque los principiantes se quedaban a medias.
