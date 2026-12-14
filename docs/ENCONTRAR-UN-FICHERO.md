# Encontrar un fichero

Este documento contesta una sola pregunta: **quiero cambiar algo, ¿dónde está?**

No explica por qué las capas son así —eso es
[ARCHITECTURE.md](./ARCHITECTURE.md)— ni qué hace cada pieza. Solo enseña a
navegar.

## La única regla que hace falta entender

No está ordenado por tipo de fichero. **No hay una carpeta `components` y otra
`hooks`**: está ordenado por **quién puede depender de quién**.

```
app/  →  features/  →  state/  →  audio/  ↘
      ↘              →  ui/               core/
       server/       →  media/  ──────────↗
```

Cada capa solo puede importar de las que tiene a su derecha. `core/` no importa de
nadie. Lo vigila un test —[`src/capas.test.ts`](../src/capas.test.ts)— y ESLint, así
que si te equivocas de sitio te lo dicen antes de que funcione.

Eso significa que **la profundidad te dice de qué trata un fichero**: cuanto más a
la derecha, menos sabe de la pantalla y más de la música.

## Las siete carpetas, en el orden en que se buscan

| Carpeta                    | Qué hay                                             | Vas ahí cuando buscas                 |
| -------------------------- | --------------------------------------------------- | ------------------------------------- |
| `src/app/`                 | Las catorce rutas y las nueve pantallas             | una **página**                        |
| `src/features/`            | Las funciones grandes, una carpeta cada una         | **cómo se comporta** algo             |
| `src/state/`               | Lo que se recuerda, y quién abre el micro           | **datos compartidos** entre pantallas |
| `src/ui/`                  | Veintiséis piezas: botones, campos, avisos, paneles | una **pieza reutilizable**            |
| `src/core/`                | Teoría musical, planes, mástil. **TypeScript puro** | una **regla o un cálculo**            |
| `src/audio/`, `src/media/` | Micrófono, análisis, metrónomo, grabar              | algo que **suena o graba**            |
| `src/server/`              | Cuentas, base de datos, llamadas al modelo          | algo del **servidor**                 |

## La cadena: de una dirección a su código

Siempre son los mismos saltos, y siempre en el mismo orden. Con el afinador:

| Salto          | Fichero                       | Qué hay dentro                   |
| -------------- | ----------------------------- | -------------------------------- |
| 1. La ruta     | `app/(marco)/afinar/page.tsx` | qué pantalla va aquí y su título |
| 2. La pantalla | `app/screens/TuneScreen.tsx`  | el marco y qué apartados tiene   |
| 3. La función  | `features/tuner/`             | el comportamiento de verdad      |
| 4. El motor    | `audio/autocorrelation.ts`    | cómo se detecta el tono          |
| 5. El dominio  | `core/instrument/tunings.ts`  | las ocho afinaciones             |

Y se puede leer al revés. Si tocas `core/instrument/tunings.ts`, sabes que lo que
cambias sale en el afinador y en el mástil, porque son los únicos que lo abren.

Las catorce rutas son la portada, `src/app/page.tsx`, y todos los
`src/app/(marco)/*/page.tsx`. El paréntesis no sale en la dirección: es un grupo
de rutas, y su `layout.tsx` monta el marco común —la barra, el micro— **una vez
para todas**, así que cambiar de pantalla no lo desmonta. La portada va fuera
porque pinta su propia sala, sin barra.

```
/            /afinar        /componer     /profesor     /tocar
/aprender    /aprender/[unidad]           /aprender/repaso   /aprender/practica
/aprender/simulacro
/planes      /planes/[plan]  /registro    /cuenta      /olvidada
/privacidad  /aviso-legal   /condiciones
```

Si una pantalla revienta al pintarse, lo que se ve sale de `app/Averia.tsx`, por
una de tres fronteras: `(marco)/error.tsx` deja la barra puesta, `app/error.tsx`
coge lo de fuera del marco y `app/global-error.tsx` lo que rompa el layout raíz.

## Cuatro ejemplos de verdad

**«Quiero cambiar el texto de un botón de componer.»** Es pantalla: `features/arrange/`.
Casi todo lo de `/componer` vive ahí: `ArrangeCanvas.tsx` reparte, y la barra, lo elegido y los gestos tienen su fichero.

**«Quiero cambiar qué acordes propone.»** Es una regla, no una pantalla:
`core/music/suggestions.ts` y `styles.ts`. La pantalla solo pinta lo que estos
deciden, así que cambiando aquí cambia en los dos sitios donde se ofrece.

**«Quiero cambiar cuánto dura la cuenta atrás al grabar.»** Es tiempo musical, así
que está en el dominio: `core/music/tempo.ts`. Quien la hace sonar es
`state/cuenta-atras.ts`, pero el número no vive ahí.

**«Quiero cambiar lo que se le manda al modelo.»** Eso es servidor: los prompts
del profesor en `app/api/teacher/prompt.ts` y `server/prompts.ts`. En las salidas
solo se le pregunta al modelo cómo leer tu texto libre, en
`app/api/salidas/inspiracion.ts`; las ideas las elige el dominio
(`app/api/salidas/salidas.ts`, adr/0155).

## Tres atajos que valen más que todo lo anterior

**La tabla «busco X → está en Y»**, al final de este documento, y su resumen en
[`CLAUDE.md`](../CLAUDE.md). Es más rápida que cualquier búsqueda y es lo primero que
hay que mirar.

**Los tests están pegados al código.** `Staff.tsx` tiene su `Staff.test.tsx` al
lado, en la misma carpeta. Así que si encuentras el fichero ya tienes su test, y
muchas veces **el test se lee mejor que el código**: dice por qué se hizo así y qué
fallo evita.

**Los nombres nuevos van en español.** Sirve para distinguir de un vistazo lo del
proyecto de lo que trae la plataforma: `cuenta-atras.ts` o `CorregirAcorde.tsx` son
nuestros; `useCallback` o `SessionRecorder`, no.

## Dos ficheros que no son código

- [`src/capas.test.ts`](../src/capas.test.ts) es lo que **vigila el diagrama de
  arriba**: si importas `@server/` desde un componente, ese test falla.
- `src/features/direcciones.test.tsx` comprueba que los enlaces entre pantallas
  llevan a alguna parte.

## Si vienes de Angular

El cambio de cabeza es este: allí la plantilla va en un `.html` y su clase en un
`.ts` al lado. **Aquí las dos cosas están en el mismo `.tsx`** —la `x` es por el
marcado que lleva dentro— y por eso no hay carpeta de plantillas: no existen como
ficheros aparte.

Lo demás que se comporta distinto a lo que esperarías —que no hay inyección de
dependencias, que el estado va en Zustand y no en un servicio con
`BehaviorSubject`, y que `useEffect` no es `ngOnInit`— está explicado en
[ARCHITECTURE.md](./ARCHITECTURE.md#notas-para-quien-viene-de-angular).

## La tabla completa: busco X, está en Y

La versión corta, con lo que más se busca, está en [`CLAUDE.md`](../CLAUDE.md).

| Busco...                                                                             | Está en                                                                                                                                                                                              |
| ------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Teoría musical: escalas, acordes, grados, tonalidad                                  | `src/core/music/`                                                                                                                                                                                    |
| Funciones armónicas y sustitución (T/S/D)                                            | `core/music/harmonic-function.ts`                                                                                                                                                                    |
| La teoría que se le da al profesor, y cómo se comprueba                              | `core/music/glossary.ts` (adr/0076)                                                                                                                                                                  |
| Poner a cada grado de una respuesta su acorde                                        | `core/music/cifrar-grados.ts` (`cifrarGrados`, adr/0126)                                                                                                                                             |
| El menú del profesor y el modo en que contesta                                       | `features/learn/teacher-contract.ts` (`piezasDelProfesor`), `server/ai-model.ts` (`modoDelProfesor`, solo el examen; adr/0127)                                                                       |
| El examen del profesor contra el modelo de casa                                      | `scripts/examen-del-profesor.ts`                                                                                                                                                                     |
| Qué acorde proponer y en qué orden                                                   | `core/music/suggestions.ts` + `styles.ts`                                                                                                                                                            |
| Con qué se rearmoniza, y cómo se comprueba                                           | `core/music/salidas/movimientos.ts` (`MOVES`, trece), `partir.ts` (ii–V, por pulsos)                                                                                                                 |
| Las formas que se reconocen y el reposo frigio de la andaluza                        | `core/music/salidas/formas.ts` (adr/0099)                                                                                                                                                            |
| Los doce estilos y cómo se agrupan en el selector                                    | `core/music/styles.ts` (`STYLE_GROUPS`, adr/0098)                                                                                                                                                    |
| Por dónde puede tirar lo que tocas, y qué lo valida                                  | `core/music/salidas/validar.ts`, `core/music/progressions.ts` (`saltosDeSalidas`)                                                                                                                    |
| Lo que tocas, convertido en compases                                                 | `core/music/capture.ts`                                                                                                                                                                              |
| La armadura, y qué nota va en cada línea                                             | `core/music/circle-of-fifths.ts`                                                                                                                                                                     |
| El punteo: alturas, figuras y cómo se escribe cada nota                              | `core/music/melody.ts`                                                                                                                                                                               |
| El temario: cursos y unidades                                                        | `core/music/curriculum.ts` (adr/0096, 0176)                                                                                                                                                          |
| De qué va cada unidad y qué entra, fuera del temario por peso                        | `core/music/presentaciones.ts`, `resumenes.ts`                                                                                                                                                       |
| Las preguntas de teoría, por asignatura                                              | `core/music/lecciones/` (`lenguaje`, `armonia`, `comun`, y las de 0128: `lenguaje-moderno`, `armonia-2`, `composicion`, `armonia-3`, `forma-y-guitarra`); `lessons.ts`                               |
| La lección de una unidad, pedida sola                                                | `core/music/lecciones/a-pedir.ts` (`pedirLaLeccion`), `useLaLeccion` en `app/screens/UnitScreen.tsx`; las diez primeras en `lecciones/primeras.ts` (adr/0199)                                        |
| Escribir cada nota con su letra, y nombrar intervalos                                | `core/music/spelling.ts`                                                                                                                                                                             |
| El dictado de intervalos y las demás clases de oído                                  | `core/music/ear.ts` (`EarKind`, `EarInversion`, adr/0044)                                                                                                                                            |
| El dictado rítmico y las escalas enteras de oído, y su grafía                        | `core/music/ear.ts` (`EarRitmo`, `CELDAS`, `EarEscala`, `escalaEscrita`, adr/0134)                                                                                                                   |
| La octava de una nota con su letra (B#2, Cb4)                                        | `core/music/notes.ts` (`octavaEscrita`)                                                                                                                                                              |
| Los arpegios que se tocan, y la unidad de tocar (`PlayUnit`)                         | `core/music/arpegios.ts`, `curriculum.ts`, `learn/exercise.ts` (`createArpeggioExercise`, adr/0130)                                                                                                  |
| Hacer sonar una pregunta de oído, en la unidad y en el repaso                        | `learn/Escuchar.tsx` (`useEscuchar`, adr/0131)                                                                                                                                                       |
| El camino plegable por cursos y el icono de cada tipo                                | `learn/LearnPath.tsx`, `learn/TipoDeUnidad.tsx` (adr/0133)                                                                                                                                           |
| La lección: un paso cada vez, y su final                                             | `learn/Leccion.tsx`, `learn/pasos/PasoDeLeccion.tsx` (un paso de cualquier tipo), `learn/LeccionHecha.tsx` (adr/0161, adr/0166)                                                                      |
| Qué posiciones de una lección sobreviven en la cola de repaso                        | `core/music/posiciones.ts` (`parseProgress`)                                                                                                                                                         |
| Detección de tono (autocorrelación)                                                  | `src/audio/autocorrelation.ts`                                                                                                                                                                       |
| El tono en el worklet: el procesador, y lo que lo monta                              | `audio/procesador-de-tono.ts`, `tono-en-el-worklet.ts`, `seguidor-de-tono.ts` (adr/0186)                                                                                                             |
| Detección de acordes en vivo (croma + plantillas)                                    | `audio/chroma.ts`, `audio/chord-engine.ts`                                                                                                                                                           |
| Volver a escuchar lo grabado, con calma                                              | `audio/offline-chords.ts`, `audio/fft.ts`                                                                                                                                                            |
| Abrir y cerrar el `AudioContext`, en un solo sitio                                   | `audio/audio-context.ts`                                                                                                                                                                             |
| Mástil, afinaciones, formas de acorde                                                | `src/core/instrument/`                                                                                                                                                                               |
| Estado de sesión y persistencia                                                      | `src/state/` (IndexedDB)                                                                                                                                                                             |
| Lo que se recuerda de una vez para otra                                              | `state/workspace.ts` (tono, estilo, escala)                                                                                                                                                          |
| Quién abre el micro, y por qué es uno solo                                           | `state/use-listening.ts`                                                                                                                                                                             |
| Cómo se presta ese micro a quien graba                                               | `audio/stream-source.ts` (`StreamSource`)                                                                                                                                                            |
| Los filtros y analizadores, los mismos para las dos entradas                         | `audio/cadena-de-analisis.ts` (`montarCadenaDeAnalisis`, `GrabadoraDelFlujo`)                                                                                                                        |
| La ventana de escritorio: el programa, cómo se compila y se prueba                   | `escritorio/` (`LEEME.md`, `src-tauri/src/captura.rs`, `anillo.rs`, `espiga.rs`; adr/0157)                                                                                                           |
| La dirección que abre la ventana, y el instalador                                    | `escritorio/src-tauri/build.rs` (lee CAOS_URL), `escritorio/src-tauri/tauri.conf.json`                                                                                                               |
| El sonido del programa en la página, y si se está en la ventana                      | `audio/native-audio-input.ts` (`leerPaquete`, el worklet), `audio/escritorio.ts` (`enEscritorio`)                                                                                                    |
| Lo que tarda el sonido en llegar, y dónde se descuenta                               | `audio/latencia-conocida.ts`, `state/use-tocar-y-apuntar.ts` (adr/0157, adr/0187)                                                                                                                    |
| La cuenta atrás antes de apuntar, y dónde cae el compás 1                            | `state/cuenta-atras.ts`                                                                                                                                                                              |
| El volumen del clic, y si hay una toma sonando                                       | `state/claqueta.ts`                                                                                                                                                                                  |
| El clic: ruido filtrado, y con qué se filtra                                         | `audio/metronome.ts`, `audio/biquad.ts`                                                                                                                                                              |
| El acorde del bloque que tienes elegido                                              | `state/acorde-elegido.ts`                                                                                                                                                                            |
| Las teclas del banco de componer                                                     | `state/atajos-del-banco.ts` (`ATAJOS`)                                                                                                                                                               |
| Por qué bloque va la reproducción, fila a fila                                       | `arrange/cabezal.ts` (`useBloqueQueSuena`)                                                                                                                                                           |
| Lo elegido: mover, estirar, cambiar por otro                                         | `arrange/LoElegido.tsx` + `ui/Mandos`                                                                                                                                                                |
| La tablatura del punteo: dónde se toca cada nota, el capo                            | `core/instrument/tablatura-del-punteo.ts` (`tabDelPunteo`), `arrange/TabDelPunteo.tsx`, `MandoDelCapo.tsx`, `techo-del-punteo.ts`, `state/nota-elegida.ts` (adr/0171)                                |
| La hoja en tablatura, la vista que se recuerda, la raya que suena, la tab de la toma | `arrange/HojaDeTab.tsx`, `state/vista-de-la-hoja.ts`, `arrange/RayaQueSuena.tsx` y `cabezal.ts` (el reloj), `arrange/TabEnVivo.tsx`, `core/instrument/tablatura.ts` (`digitarLosBloques`) (adr/0193) |
| Lo que la teoría propone cambiar en lo oído, en verde                                | `core/music/propuestas-de-teoria.ts` (`propuestasDeTeoria`), `arrange/PropuestaDeTeoria.tsx`, `core/music/arrangement.ts` (`confirmNote`) (adr/0194)                                                 |
| Los retos de componer y afinar cuerda a cuerda                                       | `core/music/retos.ts` (`retosCumplidos`), `state/retos.ts`, `learn/RetoDeAhora.tsx`, `tuner/TuningPicker.tsx` (`CuerdasDeLaAfinacion`) (adr/0195)                                                    |
| Los consejos de músicos, con su fuente                                               | `core/music/citas.ts` (`CITAS`, `citasDe`), `salidas/ConsejoDeMusico.tsx` (adr/0196)                                                                                                                 |
| La banda: patrones por estilo, bajo, batería, qué suena y qué se baja                | `core/music/banda.ts` (`PATRONES`, `loQueSuena`), `features/arrange/MandoDeLaBanda.tsx`, `state/workspace.ts` (`banda`), `audio/progression-player.ts` (adr/0170)                                    |
| Oír una progresión desde un componente                                               | `state/use-progression-player.ts`                                                                                                                                                                    |
| Un estado que se mira y al que uno se apunta                                         | `core/estado-observable.ts` (`Emisor`)                                                                                                                                                               |
| Grabar el sonido y descargarlo                                                       | `src/media/` + `arrange/TocarParaEscribir` («Solo grabar»)                                                                                                                                           |
| Llevarte la canción a un secuenciador, o a MuseScore y Guitar Pro                    | `state/descargar-la-cancion.ts` (un solo camino), `core/music/midi.ts`, `core/instrument/musicxml.ts` (`partituraEnMusicXml`, adr/0197)                                                              |
| Medir el ancho de una caja sin repintar por su alto                                  | `ui/use-medida.ts` (`useAncho`, `useMedida`)                                                                                                                                                         |
| Una función de identidad fija que llama a la última versión                          | `ui/use-funcion-estable.ts` (`useFuncionEstable`)                                                                                                                                                    |
| Rutas de servidor de la IA                                                           | `app/api/teacher`, `app/api/salidas`, `app/api/cancion`                                                                                                                                              |
| La IA lee la canción entera: formato, lector, contrato y pantalla                    | `core/music/cancion-para-la-ia.ts`, `server/cancion-para-la-ia.ts`, `features/salidas/pregunta-por-la-cancion.ts`, `PreguntarPorLaCancion.tsx`, `app/api/cancion/prompt.ts` (adr/0208)               |
| El cuerpo común de las dos rutas, y sus puertas                                      | `server/ai-route.ts`, `server/ai-gate.ts`                                                                                                                                                            |
| La llamada al modelo, y el único sitio con el SDK                                    | `server/ask-model.ts`                                                                                                                                                                                |
| Quién contesta —API, modelo de casa o dominio—                                       | `server/ai-model.ts`, `local-model.ts`                                                                                                                                                               |
| Por dónde entra texto libre, y qué lo acota                                          | `learn/teacher-contract.ts`, `salidas/contract.ts`                                                                                                                                                   |
| Una canción guardada, y qué papel hace cada parte                                    | `core/music/song.ts` (`ROLES`), `server/songs-repo.ts`                                                                                                                                               |
| Un acorde cualquiera, convertido en bloque                                           | `core/music/capture.ts` (`comoBloque`)                                                                                                                                                               |
| El montaje por bloques, y lo que dura cada acorde                                    | `core/music/arrangement.ts` + `state/`                                                                                                                                                               |
| El lienzo: arrastrar bloques, estirarlos, escucharlos                                | `features/arrange/`                                                                                                                                                                                  |
| La cola de acordes que hay que preguntar, y su panel                                 | `arrangement.ts` (`bloquesEnDuda`) + `ui/CorregirAcorde`                                                                                                                                             |
| Componer tocando: el micro escribe lo que suena                                      | `arrange/TocarParaEscribir` + `state/use-tocar-y-apuntar`                                                                                                                                            |
| Lo tocado convertido en una parte, para los dos sitios                               | `state/apuntar-lo-tocado.ts`                                                                                                                                                                         |
| La tonalidad que se deduce de una toma, y el hecho «De oído»                         | `state/apuntar-lo-tocado.ts` (`laTonalidadDeLaToma`, adr/0190, adr/0192)                                                                                                                             |
| Qué hiciste y por qué suena así (lista cerrada, con su unidad)                       | `core/music/lo-que-hiciste.ts` (`loQueHiciste`) + `features/arrange/LoQueHasHecho.tsx` (adr/0192)                                                                                                    |
| Las opciones para corregir un acorde, en la toma y en el lienzo                      | `core/music/corregir-un-acorde.ts` (`opcionesParaCorregir`) + `features/arrange/donde-esta.ts` (adr/0191)                                                                                            |
| «Probar el sonido» antes de tocar, con el medidor                                    | `app/screens/componer/ProbarElSonido.tsx`, que llega a la toma como un hueco (adr/0191)                                                                                                              |
| Qué se estaba tocando en una toma, y qué motor la lee                                | `core/music/capture.ts` (`PapelDeLaToma`, `especiesDeLaToma`, 0205)                                                                                                                                  |
| Ensayar lo escrito y puntuarlo                                                       | `core/music/ensayo.ts` + `state/use-ensayo.ts`                                                                                                                                                       |
| La lista «Qué se ve» de «Más», en componer (tonalidad, mástil, canciones…)           | `app/screens/ComposeScreen.tsx` (adr/0150, adr/0202)                                                                                                                                                 |
| El transporte de componer y su menú «Hoja»; el menú de pantallas                     | `features/arrange/BarraDelLienzo.tsx`, `app/AppShell.tsx` (adr/0202)                                                                                                                                 |
| El reparto del banco: áreas, divisores, espacios                                     | `state/banco.ts`, `ui/Area`, `ui/Divisor`                                                                                                                                                            |
| El pentagrama de la partitura, y las claves de sol y de fa                           | `arrange/Staff.tsx` + `ui/clef.ts`                                                                                                                                                                   |
| El pentagrama dibujado en una pregunta (`Exercise.pentagrama`)                       | `core/music/pentagrama.ts`, `ui/Pentagrama.tsx` (adr/0135)                                                                                                                                           |
| La unidad que explica una salida de la IA                                            | `core/music/la-unidad-que-lo-explica.ts`, `features/salidas/Idea.tsx` (adr/0136)                                                                                                                     |
| Guardar y abrir tus canciones                                                        | `features/songs/`, `src/app/api/canciones`                                                                                                                                                           |
| Ideas: pedir salidas de tu canción, y su verificación                                | `features/salidas/` (`Ideas.tsx`, `Idea.tsx`, `textos.ts`; adr/0124, adr/0153)                                                                                                                       |
| Ideas desde un audio grabado o subido, y su revisión                                 | `features/salidas/` (`GrabarlaAhora.tsx`, `SubirUnAudio.tsx`, `RevisarLaCancion.tsx`), `audio/leer-un-audio.ts` (adr/0154)                                                                           |
| Planes, permisos y si una unidad la abre el plan                                     | `src/core/billing/` (`plans.ts`, `access.ts`)                                                                                                                                                        |
| Cuántas preguntas del cupo gasta cada petición                                       | `core/billing/cost.ts` (`unidadesDe`, adr/0067)                                                                                                                                                      |
| La clase de un profesor: alumnos, PIN, tareas, progreso                              | `core/clase/` (dominio), `server/db/schema.ts` (siete tablas, adr/0172); sin rutas ni pantallas todavía                                                                                              |
| Meta diaria, racha, medallas, y lo que suma componer                                 | `core/music/progress.ts` (`practiceCompose`)                                                                                                                                                         |
| La píldora del día en aprender, su hoja y los ajustes                                | `learn/BarraDelDia.tsx`, `HojaDelDia.tsx`, `AjustesDeAprender.tsx` (adr/0165, adr/0203)                                                                                                              |
| Que lo compuesto llegue al avance sin saltarse capas                                 | `state/hechos-de-componer.ts`, `learn/use-ganancia-al-componer`                                                                                                                                      |
| La cola de repaso de lo fallado                                                      | `core/music/review.ts`                                                                                                                                                                               |
| El candado que impide mover las preguntas del repaso                                 | `core/music/huellas-del-repaso.ts` y `.json`, `pnpm repaso:huellas` (adr/0173)                                                                                                                       |
| El repaso y la práctica del día, hechos como una lección                             | `learn/SesionDePasos.tsx`, `ReviewSession.tsx` (`tandaDelRepaso`), `FinDeLaPractica.tsx`, `screens/PracticaScreen.tsx` (adr/0164)                                                                    |
| El simulacro de la prueba de acceso: partes, nota y pantalla                         | `core/music/simulacro.ts` (`PARTES_DEL_SIMULACRO`), `learn/FinDelSimulacro.tsx`, `screens/SimulacroScreen.tsx` (adr/0167, 0175)                                                                      |
| Por qué una pregunta sale o vuelve a la cola                                         | `core/music/review.ts` (`mergeReview` manda)                                                                                                                                                         |
| Cuentas, contraseñas, base de datos y cupos                                          | `src/server/`                                                                                                                                                                                        |
| El tope de intentos al entrar, y por qué son dos claves                              | `server/auth.ts`, `core/auth-errors.ts`                                                                                                                                                              |
| El marco de una pantalla, su ancho y lo que va al lado                               | `src/ui/Screen.tsx` (`Screen`, `aside`, `WorkHeader`)                                                                                                                                                |
| La diana de cada tonalidad en la rueda                                               | `features/wheel/WheelOfFifths.tsx` (`DIANA`, adr/0074)                                                                                                                                               |
| Lo que se ve cuando todavía no hay nada                                              | `src/ui/Vacio.tsx`, `ui/EmpezarPorTonalidad`                                                                                                                                                         |
| Un formulario, y el error que se anuncia                                             | `src/ui/Formulario.tsx`, `src/ui/Aviso.tsx`                                                                                                                                                          |
| La tonalidad plegada en una línea, con su rueda                                      | `features/wheel/BarraDeTonalidad.tsx`                                                                                                                                                                |
| Leer lo que llega de fuera, y el error que contestó                                  | `core/parse.ts`, `state/api-error.ts`                                                                                                                                                                |
| Tokens de diseño y las dos paletas                                                   | `src/ui/tokens.ts` (+ espejo en `globals.css`; `border-strong` para controles); el arte de píxel, `ui/paleta-de-la-sala.ts` (0201)                                                                   |
| Las tres letras, y desde dónde se sirven                                             | `app/fuentes.ts`, `app/_fuentes/`                                                                                                                                                                    |
| El piloto, el hueco y la ventana del profesor                                        | `.piloto`, `.hueco`, `.ventana-pixel` en `app/globals.css`                                                                                                                                           |
| El marco común, montado una vez para las pantallas de trabajo                        | `app/(marco)/layout.tsx` (las páginas viven en `src/app/(marco)/`)                                                                                                                                   |
| Qué se ve cuando una pantalla revienta o no existe                                   | `app/Averia.tsx`; `error.tsx`, `(marco)/error.tsx`, `global-error.tsx`                                                                                                                               |
| La marca del prompt, y cómo se borra en cualquier disfraz                            | `core/marca.ts`                                                                                                                                                                                      |
| El reparto de opciones de una pregunta, estable por unidad                           | `core/music/baraja.ts`                                                                                                                                                                               |
| Traer a la vista lo enfocado en una tira que se desplaza                             | `ui/use-traer-a-la-vista.ts`                                                                                                                                                                         |
| Cerrar un `popover` cuando el foco se va                                             | `ui/cerrar-al-salir-el-foco.ts`                                                                                                                                                                      |
| Listar los micrófonos sin abrir ninguno                                              | `audio/entradas-de-audio.ts`                                                                                                                                                                         |
| Qué trae cada plan, con las palabras de las tarjetas                                 | `features/account/lo-que-va-con-plan.ts`                                                                                                                                                             |
| Quién revisa un cambio y quién pone al día la documentación                          | `.claude/agents/` (`revisor`, `documentalista`)                                                                                                                                                      |
| El rótulo de un apartado y un enlace dentro de una frase                             | `.rotulo` y `.enlace` en `app/globals.css`                                                                                                                                                           |
| Qué micro se usa, y el mando para elegirlo                                           | `state/microfono.ts`, `workspace/ElegirMicro` (adr/0092)                                                                                                                                             |
| El canal de la tarjeta y el medidor de nivel                                         | `state/microfono.ts` (`canal`), `workspace/MedidorDeNivel`, `core/nivel-de-entrada.ts` (adr/0187)                                                                                                    |
| Oírse al tocar: el interruptor, su volumen y la rama                                 | `workspace/Oirme`, `state/oirme.ts`, `audio/monitor.ts`, `pulsarOirme` en `state/use-listening.ts` (adr/0189)                                                                                        |
| El recorrido de la primera visita y dónde se recuerda                                | `features/tour/`, `state/recorrido.ts` (adr/0094)                                                                                                                                                    |
| Cambiar de escala sin salir del mástil                                               | `fretboard/EscalaDelMastil.tsx` (adr/0093)                                                                                                                                                           |
| El bucle de intentos al modelo y el respaldo si falla                                | `server/ai-intentos.ts` (adr/0088)                                                                                                                                                                   |
| Las salidas que el dominio construye y elige                                         | `core/music/salidas/menu.ts` (`salidasPosibles`), `features/salidas/menu.ts` (`menuDe`), `app/api/salidas/salidas.ts` (adr/0155)                                                                     |
| Qué encaja de lo que se propone, y por qué (los once criterios)                      | `core/music/salidas/juez/encaje.ts` (adr/0097)                                                                                                                                                       |
| Lo que la petición sabe de tu canción además de los grados                           | `core/music/salidas/contexto.ts`, `salidas/menu.ts` (`contextoDe`)                                                                                                                                   |
| Poner una salida en la canción, cambiando solo su parte                              | `features/salidas/aplicar-salida.ts`                                                                                                                                                                 |
| Por qué no hay salidas para una canción                                              | `core/music/salidas/menu.ts` (`porQueNoHaySalidas`)                                                                                                                                                  |
| Medir las salidas: el dominio y lo que sirve la ruta                                 | `core/music/salidas/corpus/`, `pnpm examen:salidas`                                                                                                                                                  |
| Leer tu texto libre como una etiqueta, y lo que pesa                                 | `app/api/salidas/inspiracion.ts` (`traducirInspiracion`, `hayQueLeerlo`), su test (adr/0155)                                                                                                         |
| Que lo que dice una salida sea verdad, sitio por sitio                               | `core/music/salidas/lo-que-dice.ts` (adr/0101)                                                                                                                                                       |
| El profesor, y de dónde salen sus píxeles                                            | `ui/Mascota.tsx`; los dibuja `arte/mascota/build.py`                                                                                                                                                 |
| El icono de la pestaña y el de la pantalla de inicio                                 | `app/icon.svg`, `favicon.ico`, `apple-icon.png`; los saca `arte/mascota/iconos.py`                                                                                                                   |
| La escena de la portada, y de dónde salen sus capas                                  | `app/EscenaPortada.tsx`; la dibuja `arte/portada/build.py`                                                                                                                                           |
| Medir el motor de acordes con grabaciones                                            | `scripts/medir-tomas.ts`, `core/music/medir-tomas.ts`, `pnpm medir:tomas` (`docs/MEDIR.md`)                                                                                                          |
| El índice de anclas de privacidad y condiciones; si una unidad pide tonalidad        | `app/IndiceDeApartados.tsx` (adr/0144); `core/music/la-tonalidad-de-la-unidad.ts` (adr/0146)                                                                                                         |
| El banco por tiempo, GuitarSet y el contrato de un motor                             | `core/music/medir-por-tiempo.ts` (`MotorDeAcordes`), `core/music/guitarset.ts`, `scripts/guitarset-a-etiquetas.ts`                                                                                   |
| Leer un WAV                                                                          | `core/wav.ts`                                                                                                                                                                                        |
| Qué acepta cada modelo y cuánto cuesta                                               | `core/billing/cost.ts` (`MODEL_PRICES`), `server/ask-model.ts` (`opcionesDelModelo`, adr/0103)                                                                                                       |
| Ingreso neto, IVA y pago anual                                                       | `core/billing/cost.ts` (`netoDeUnCobroMicros`, adr/0106)                                                                                                                                             |
| La pasarela y los precios por país                                                   | `core/billing/` y `server/` (adr/0105)                                                                                                                                                               |
| Contar el uso y la retención, sin seguir a nadie                                     | `core/analytics.ts`, `server/metricas.ts`, `app/api/metricas`, `state/metricas.ts` (adr/0110)                                                                                                        |
| Los fallos a Sentry, sin datos de nadie                                              | `core/errores-sin-datos.ts`, `server/errores.ts`, `app/errores-del-navegador.ts`, `instrumentation*.ts` (adr/0184)                                                                                   |
| Titular, privacidad y aviso legal                                                    | `server/titular.ts`, `app/(marco)/privacidad`, `aviso-legal`, `condiciones` (adr/0111)                                                                                                               |
| Lo legal que falta para cobrar, para un abogado; el registro de tratamientos         | `docs/LEGAL-PARA-REVISAR.md`, `docs/REGISTRO-DE-TRATAMIENTOS.md`                                                                                                                                     |
| Condiciones de contratación: el texto, la página y el correo que las confirma        | `server/contratacion.ts`, `app/(marco)/contratacion`, `server/billing/confirmacion.ts` (adr/0181)                                                                                                    |
| Lo que se aceptó al pedir un plan; cancelar, desistir y devolver lo no usado         | `server/contratos.ts`, `features/account/MiSuscripcion.tsx`, `server/billing/reembolso.ts` (0178, 0179)                                                                                              |
| Una devolución que no sale: reintentarla y, al tercer fallo, deberla a mano          | `server/reembolsos.ts`, `server/billing/stripe.ts` (`cortarYDevolver`), `billing/aviso-de-deuda.ts` (0183)                                                                                           |
| Confirmar el correo; el vale de un solo uso                                          | `server/vales.ts`, `verificar-correo.ts`, `app/api/cuenta/verificar`, `app/(marco)/verificar`, `account/ConfirmaTuCorreo` (adr/0137)                                                                 |
| Qué lienzo se ve, según quien mira                                                   | `state/session-storage.ts` (`claveDelLienzo`), `state/dueno-del-lienzo.ts` (adr/0138)                                                                                                                |
| Descargar mis datos                                                                  | `server/mis-datos.ts` (`CADA_TABLA`), `app/api/cuenta/datos`, `account/DescargarMisDatos` (adr/0139)                                                                                                 |
| Saber si está lista para publicar; comprobar la publicada                            | `server/listo-para-publicar.ts` (`pnpm listo`), `core/humo-publicada.ts` (`pnpm humo`), `Caddyfile`, `compose.produccion.yml` (adr/0140)                                                             |
| El rótulo de versión de prueba; avisar de un fallo                                   | `server/beta.ts` (`enBeta`), `app/AvisarDeUnFallo.tsx`, `server/titular.ts` (adr/0140, 0141)                                                                                                         |
| La edad para crear cuenta                                                            | `server/users.ts` (`createUser`), `account/AccessForm` (adr/0111)                                                                                                                                    |
| El recorrido, por tramos y pantallas                                                 | `features/tour/` (`tramos.ts`), `state/recorrido.ts` (adr/0108)                                                                                                                                      |
| Qué sale del espectro: el croma y el bajo                                            | `audio/chroma.ts` (`leerEspectro`, adr/0107)                                                                                                                                                         |
| La escala de fábrica de una tonalidad, y leerla                                      | `state/workspace.ts` (`escalaDeLaTonalidad`), `state/session-store.ts` (`selectEscala`, adr/0109)                                                                                                    |
| Contra quién y a qué coste se examina la IA                                          | `scripts/contra-la-api.ts` (`--api`, adr/0112)                                                                                                                                                       |
| Techo de gasto de la IA, y cómo se cierra                                            | `server/ai-gasto.ts` (adr/0114)                                                                                                                                                                      |
| Plazo de gracia de un plan impagado                                                  | `core/billing/plans.ts` (`planEnVigor`)                                                                                                                                                              |
| La marca, su clave y el tope en el peor alfabeto                                     | `core/marca.ts` (adr/0115)                                                                                                                                                                           |
| Enlaces y cebos en lo que escribe el modelo                                          | `core/prosa-del-modelo.ts`                                                                                                                                                                           |
| Fundir el avance que sube a la cuenta                                                | `server/progress-repo.ts` (`fusionarAvance`, adr/0116)                                                                                                                                               |
| Tope de lo que escribe una cuenta                                                    | `server/tope-por-cuenta.ts`                                                                                                                                                                          |
| Lo que se hace al arrancar el servidor                                               | `src/instrumentation.ts`                                                                                                                                                                             |
| Tope de largo de la contraseña                                                       | `server/password.ts` (`MAX_PASSWORD_LENGTH`)                                                                                                                                                         |
| El rol con el que entra la aplicación a la base                                      | `scripts/rol-de-la-aplicacion.mjs` (adr/0117)                                                                                                                                                        |
| La copia diaria de la base, su rol y restaurarla                                     | `.github/workflows/copia.yml`, `scripts/copia.sh`, `scripts/rol-de-las-copias.mjs`, `scripts/restaurar-copia.sh` (adr/0185)                                                                          |
| TLS hacia la base de datos                                                           | `server/db/client.ts` (`tlsPara`, adr/0117)                                                                                                                                                          |
| Qué se ve cuando una dirección no existe                                             | `app/LaDireccionNoExiste.tsx`, `app/(marco)/not-found.tsx` (adr/0120)                                                                                                                                |
| Lo que se pide al abrir `/componer` y lo que va en diferido                          | `app/screens/componer/diferidos.tsx` (adr/0058)                                                                                                                                                      |
| Decirle a quien compone que su canción está en este navegador                        | `features/songs/EnEsteNavegador.tsx` (adr/0118)                                                                                                                                                      |
| Avisar de que no se guarda; pedir que no la borre el navegador                       | `noSeGuarda` y `guardarElLienzo` en `state/arrangement-store.ts`, `NoSeGuarda` en `app/screens/componer/avisos.tsx`, `pedirAlNavegadorQueNoLoBorre` en `state/session-storage.ts` (adr/0198)         |
| Cómo se coloca la tarjeta del recorrido                                              | `features/tour/seguir.ts` (adr/0120)                                                                                                                                                                 |
| La numeración de las octavas (La3 o La4) y dónde se pregunta                         | `core/music/numeracion.ts`, `state/numeracion.ts`, `tour/PreguntaDeLaNumeracion.tsx` (adr/0177)                                                                                                      |
| Por dónde iba la persona en una unidad                                               | `features/learn/sitio-en-la-unidad.ts` (adr/0123)                                                                                                                                                    |
| Si hay red, para quien necesita al profesor                                          | `state/use-en-linea.ts`                                                                                                                                                                              |
| La frase de cuando el micro no se abre                                               | `core/error-del-micro.ts` (`errorDelMicro`)                                                                                                                                                          |
| Escribir una cifra con la coma de aquí                                               | `core/cifras.ts` (`cifra`, `enPulsos`)                                                                                                                                                               |
| La cejilla de una forma de acorde                                                    | `core/instrument/voicings.ts` (`cejillaDe`)                                                                                                                                                          |
