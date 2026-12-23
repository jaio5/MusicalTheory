# Caos ordenado — guía para trabajar aquí

Aplicación web para **aprender música y componer con ayuda**: escucha lo que tocas por el micro, te enseña la teoría por unidades y te propone por dónde puede seguir lo que llevas. **El objetivo, desde el 14 de diciembre de 2026**: que los músicos aprendan como si jugaran y reciban ayuda para componer, con la IA en todo lo que ayude y de la manera más fácil para quien la usa; el punto fuerte es componer —tocas, reconoce lo que tocas y la IA te ayuda a convertirlo en una canción a tu gusto— (`docs/ROADMAP.md`). Next.js 16 + React 19 + TypeScript, Tailwind v4, Zustand, Vitest. Cuentas con Auth.js y Postgres (Drizzle), opcionales. Node 22+ y pnpm.

Hoy corre en un equipo y la usa una persona; **se publicará y se cobrará**, y eso vive aparte en `docs/PARA-PUBLICAR.md`. **Este fichero es el mapa, no la documentación**: el porqué está en `docs/`, en los ADR y en los comentarios.

**Lo que sabes de Next.js es de una versión anterior.** La que vale es la que trae el paquete, en `node_modules/next/dist/docs/`. @AGENTS.md lleva el bloque que escribe Next —desde la 16.5, los avisos de actualización—: va en inglés y **no se toca**, lo reescribe `next dev`, y si falta lo pega al final de este fichero.

## Antes de dar nada por terminado

Los seis tienen que pasar. Corren solos en cada empujón (`.github/workflows/ci.yml`).

```bash
pnpm test         # vitest
pnpm typecheck    # tsc --noEmit
pnpm lint         # eslint, incluidas las reglas de capas
pnpm format:check # prettier
pnpm coverage     # vitest con cobertura: el tope está en el 100 %
pnpm build        # build de producción
```

**La cobertura está en el cien por cien y el tope lo exige**: bajar de ahí es que falta una prueba o falta explicar la rama con `v8 ignore` **y su razón** (`docs/ESTILO.md`). `pnpm dev` levanta en http://localhost:3000 y no necesita base de datos ni claves. Las cuentas piden Postgres y lo da Docker (`pnpm docker:up`); **para verlo funcionando**, el skill `.claude/skills/arrancar/`. Todo lo de Docker, el `.env` y los puertos: [docs/TRAMPAS.md](docs/TRAMPAS.md).

## Lo que muerde si no lo sabes

Una línea cada una; el porqué, las demás trampas y los enlaces, en [docs/TRAMPAS.md](docs/TRAMPAS.md).

- **Tras tocar un `.md`, `pnpm format`.** **Un ejemplo de clase en un comentario es una clase de verdad**: lo caza `pnpm build` (`docs/ESTILO.md`).
- **Lo que se abre sobre algo que crece flota** (`ui/Disclosure`); desde una fila que se desplaza es un `popover` (`adr/0065`). **Los cortes de la navegación son `barra-arriba` y `ventana-baja`** y los vigila un test (`adr/0122`).
- **El texto corrido va al cuerpo, sin `text-sm`** (`adr/0122`). **Dieciséis colores y ninguno más**; `@layer components` no admite `hover:` (`adr/0070`). **Un `data-tour` lo busca algún paso** (`adr/0108`).
- **El vídeo de `/tocar` manda y la tablatura le sigue**; alphaTab va sin hilos y cada hoja pinta en una caja suya (`adr/0207`).
- **Un `loading` de Next en `(marco)` convierte los 404 en 200**, y la cuenta la lee el layout de `(marco)` (`adr/0120`). **El lienzo va en diferido y Tocando no** (`adr/0058`, `adr/0190`).
- **El profesor: el modelo elige y la aplicación escribe**; `PROFESOR_MODO=libre` es solo para el examen (`adr/0127`). **Ideas las elige el dominio y la IA solo lee el texto libre** (`adr/0155`); **«Pregúntale por tu canción» sí enseña prosa del modelo, dicha como opinión, y sus variantes las comprueba el dominio** (`adr/0208`), y **recuerda las dos preguntas anteriores solo si caben en lo que ya se paga** (`cabeLoAnterior`, `adr/0213`, `adr/0264`); **las correcciones a toda la canción y a su forma son nueve operaciones cerradas que escribe y hace la aplicación** (`adr/0209`, `adr/0216`, `adr/0241`, `adr/0270`). **Las pestañas se avisan por `BroadcastChannel`** (`adr/0118`). **Lo que mide reloj va en `*.reloj.test.ts`** (`adr/0121`).
- **Los acordes de una grabación los lee un modelo cuyos pesos bajan aparte** (`public/modelo-de-acordes.bin`); sin ellos, o con las especies acotadas, leen las plantillas, y `pnpm medir:tomas` mide el modelo salvo con `--plantillas` (`adr/0233`). **Al parar, la toma se relee de lo grabado** y eso es lo que se escribe; lo de en vivo queda si no se puede (`adr/0234`).
- **Las capas se guardan en el navegador bajo la clave del lienzo, nunca se suben**, y abrir otra canción las borra preguntando antes (`adr/0278`, `adr/0279`); **una capa se escribe en la hoja como parte nueva, detrás de la canción** (`adr/0290`). **El micrófono es uno** (`state/use-listening.ts`, `adr/0079`), y **lo que viaja al worklet con `toString()` no nombra nada de fuera** (`adr/0186`). **`docker compose up -d` no reconstruye** y `down` no para un perfil: `pnpm docker:up` y `pnpm docker:down`. Todo escucha en `127.0.0.1` y la aplicación entra como `caos_app` (`adr/0055`, `adr/0117`).
- **Un modelo nuevo va a `MODEL_PRICES`** antes de ponerlo en `ANTHROPIC_MODEL` u `OPENAI_MODEL` (`adr/0103`, `adr/0126`). **`planOf` traduce los nombres viejos** (`adr/0104`); **las variables de Stripe van juntas** (`adr/0105`).
- **Mover una pregunta del repaso lo frena un candado**: `pnpm repaso:huellas` (`adr/0173`). **Una octava que se enseña pasa por `conOctava` u `octavasEn`** (`adr/0177`). **Una parte se lee con `enSuTono`**, y la altura que se escribe se guarda sin su `octava` (`adr/0253`).
- **Cancelar es `cancel_at_period_end`**, no borrar el plan, y lo que pasa al cobrar se lee en el registro con `[cobro] ` (`adr/0178`, `adr/0179`).
- **Aprender no pide tonalidad**; la escala se lee con `selectEscala` (`adr/0109`). **El bajo solo desempata acordes con las mismas notas** (`adr/0107`). **Los exámenes de la IA solo van a la API con `--api`** (`adr/0112`).
- **Sin cuenta solo cuenta la vuelta quien dice que sí**, borrar la cuenta llama a `olvidarCuenta` y sin `TITULAR_*` no se abre al público (`adr/0110`, `adr/0111`).
- **El techo `IA_TOPE_*_USD` cierra la IA también a quien paga** (`adr/0114`). **El SDK va con `maxRetries: 0`** y una ruta que llame al modelo pasa por `responderConModelo`. **El tope por minuto es por cuenta; el de dirección existe con `TRUSTED_PROXY_HOPS`.**
- **La marca del prompt no se escribe a mano**, un tope de texto libre se cuenta con `tokensEnElPeorCaso`, y una regex sobre texto ajeno se recorta antes (`adr/0115`). Una clave de tope no lleva nada de fuera en claro (`adr/0113`, `adr/0116`).
- **Un barril de pantallas las lleva todas al paquete de todas** (`adr/0045`). **`@core/music` hace `export *` de `salidas`**, cuyo índice nombra cada export; **`ui/` tiene tres piezas conectadas** y ESLint cierra el resto (`adr/0124`). Y `song.ts` solo importa tipos de `arrangement.ts`.

## Las capas y quién importa a quién

```
app/ → features/ → state/ → audio/ ↘
     ↘           → ui/              core/
      server/    → media/ ──────────↗
```

Cinco reglas, todas menos la cuarta vigiladas por ESLint:

1. **`core/` es TypeScript puro.** Si un test de `core/` necesita un `window`, la pieza está mal colocada.
2. **Un `feature` no importa de otro.** Lo compartido sube a `core/`, `ui/` o `state/`.
3. **`audio/` y `media/` exponen interfaces**: nada de `AudioContext` suelto en un componente.
4. **El audio no sale del dispositivo.** A la IA viajan símbolos —con la canción entera, también el punteo en notas— y el texto libre que escribes (hasta 240 caracteres, y los nombres de tus partes) y, al seguir preguntando por tu canción, tus dos preguntas anteriores y lo que contestó la IA a la última, recortadas (`adr/0213`, `adr/0264`); a la base, correo, nombre, identificadores, números, fechas, nombres de sección y, de una canción para seguir, las pistas de la tablatura que subes que quepan (`adr/0240`) o la hoja de acordes leída de tu fichero (`adr/0242`).
5. **`src/server/` solo lo abre `app/`**, y no importa del navegador.

Alias: `@core/*`, `@audio/*`, `@media/*`, `@server/*`, `@state/*`, `@features/*`, `@ui/*`, `@/*`. Las capas de arriba importan de `@core/music` y `@core/billing` —los índices—, no de los ficheros sueltos.

## Dónde está cada cosa

La tabla completa —cuentas, topes, analítica, titular, arranque, la marca— está en [docs/ENCONTRAR-UN-FICHERO.md](docs/ENCONTRAR-UN-FICHERO.md); esto es lo que más se busca.

| Busco...                                               | Está en                                                                                                           |
| ------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------- |
| Teoría musical, y qué acorde proponer                  | `src/core/music/`, `suggestions.ts`, `progressions.ts`                                                            |
| Las salidas: motor, pantalla y ruta                    | `core/music/salidas/` (`salidasPosibles`), `features/salidas/Ideas.tsx`, `app/api/salidas`                        |
| Detección de tono y de acordes                         | `audio/autocorrelation.ts`, `procesador-de-tono.ts` (0186), `chroma.ts` (`leerEspectro`, 0107)                    |
| Los acordes de una grabación, y entrenar su modelo     | `audio/acordes-de-una-grabacion.ts`, `modelo-de-acordes.ts`, `scripts/modelo-de-acordes/` (0233)                  |
| Medir el motor con grabaciones; leer un WAV            | `scripts/medir-tomas.ts`, `core/music/medir-tomas.ts`, `core/wav.ts`                                              |
| La canción: bloques, partes, lienzo                    | `core/music/arrangement.ts`, `song.ts`, `features/arrange/`, `arrange/cabezal.ts`                                 |
| Las capas: grabar encima de la canción y mezclarlas    | `features/arrange/MandoDeLasCapas.tsx`, `use-capa-encima.ts`, `state/capas.ts`, `capas-guardadas.ts` (0278, 0279) |
| Lo que /componer pide al abrir, y lo diferido          | `app/screens/componer/diferidos.tsx` (0058)                                                                       |
| Decir que la canción vive en este navegador            | `features/songs/EnEsteNavegador.tsx` (0118)                                                                       |
| La escala de una tonalidad, y cómo se lee              | `state/workspace.ts` (`escalaDeLaTonalidad`), `state/session-store.ts` (`selectEscala`)                           |
| El recorrido de la primera visita                      | `features/tour/` (`tramos.ts`, `seguir.ts`), `state/recorrido.ts`                                                 |
| Retomar una unidad; saber si hay red                   | `learn/sitio-en-la-unidad.ts` (0123), `state/use-en-linea.ts`                                                     |
| Por qué no abre el micro; cifras con coma; la cejilla  | `core/error-del-micro.ts`, `core/cifras.ts`; `core/instrument/voicings.ts` (`cejillaDe`)                          |
| Un pentagrama en una pregunta; la unidad de una salida | `core/music/pentagrama.ts`, `ui/Pentagrama.tsx` (0135); `la-unidad-que-lo-explica.ts` (0136)                      |
| Tocar canciones: tablatura de fuera y vídeo            | `features/tocar/`, `media/hoja-importada.ts`, `video-de-youtube.ts`, `medio-propio.ts` (0207, 0219–20, 0240)      |
| Sacar los acordes de un vídeo o un sonido propio       | `features/tocar/hoja-de-un-audio.ts`, `core/tutorial/hoja-de-lo-oido.ts`, `hojaDeAcordes` (0242)                  |
| Una dirección que no existe                            | `app/LaDireccionNoExiste.tsx`, `app/(marco)/not-found.tsx`                                                        |
| La tab del punteo y el capo; la cuerda de una nota     | `core/instrument/tablatura-del-punteo.ts`, `features/arrange/MandoDelCapo.tsx` (0171)                             |
| Escribir el traste de una nota; lo que dura            | `features/arrange/traste.ts`, `LoElegido.tsx` (0210)                                                              |
| La IA: rutas, llamada al modelo, qué cuesta            | `server/ai-route.ts`, `ask-model.ts`, `core/billing/cost.ts`                                                      |
| La IA lee la canción entera y opina                    | `core/music/cancion-para-la-ia.ts`, `features/salidas/pregunta-por-la-cancion.ts`, `api/cancion` (0208)           |
| Planes, cupos, ingreso neto, pago anual                | `src/core/billing/` (`cost.ts`: `netoDeUnCobroMicros`), 0105/0106                                                 |
| El cobro: contratos, suscripción, reembolso            | `server/contratos.ts`, `server/billing/` (`stripe.ts`, `reembolso.ts`), `api/suscripcion` (0178, 0181)            |
| Cuentas, la edad para crearlas                         | `src/server/`, `users.ts` (`createUser`), `account/AccessForm`                                                    |

**`/componer` es un banco de trabajo de áreas** con cuatro espacios, cuatro entradas a la misma canción: `Tocando`, `Escribir`, `Ideas` y `Ensayar`. **Se ve la hoja y su transporte; lo demás se abre desde «Más» y «Hoja»** ([adr/0202](docs/adr/0202-componer-es-la-hoja-y-su-transporte.md)). **Se entra por `Tocando`, sin pedir tonalidad ni si es rasgueo o punteo: sale de lo que toques** ([adr/0228](docs/adr/0228-la-toma-se-lee-sola.md)), o **de una idea, con la hoja en blanco** ([adr/0231](docs/adr/0231-una-cancion-empieza-de-una-idea.md)); lo que no se pilla se corrige en la misma toma y te dice qué hiciste ([adr/0190](docs/adr/0190-componer-se-entra-tocando-y-la-tonalidad-se-deduce.md), [adr/0191](docs/adr/0191-lo-que-no-se-pilla-se-corrige-donde-se-ve.md), [adr/0192](docs/adr/0192-la-toma-te-dice-que-hiciste.md)); `Ideas` es donde se pide ayuda a la IA ([adr/0153](docs/adr/0153-ideas-es-un-espacio-de-componer.md)). Las demás rutas: `/aprender` (solo el camino), `/aprender/[unidad]`, `/aprender/repaso`, `/aprender/practica`, `/aprender/simulacro`, `/profesor`, `/tocar` (una canción con su tablatura corriendo a la vez que el vídeo, [adr/0207](docs/adr/0207-tocar-canciones-la-tablatura-corre-con-el-video.md)), `/afinar` («Herramientas»: afinador, metrónomo y cejilla en tres pestañas, [adr/0211](docs/adr/0211-las-herramientas-son-una-pantalla-con-pestanas.md)), `/planes` con `/planes/[plan]`, `/contratacion`, `/registro`, `/cuenta`, `/olvidada`, `/privacidad`, `/aviso-legal`, `/condiciones`, `/verificar` y la portada `/`. Las páginas viven en `src/app/(marco)/`, menos la portada. Hay **dos planes de pago, Básico y Medio, con pago anual**.

## La documentación, y qué contesta cada fichero

Leer el que toque antes de tocar código de esa zona. **Son la fuente del porqué.**

| Fichero                        | Contesta                                                                     |
| ------------------------------ | ---------------------------------------------------------------------------- |
| `docs/ESTILO.md`               | Cómo se escribe: idioma, comentarios, interfaz, temas, tests                 |
| `docs/ENCONTRAR-UN-FICHERO.md` | Cómo está ordenado el código y la tabla completa «busco X»                   |
| `docs/TRAMPAS.md`              | Lo que solo se descubre tropezando, con su porqué y sus enlaces              |
| `docs/ARCHITECTURE.md`         | Capas, qué importa qué, notas para quien viene de Angular                    |
| `docs/DOMAIN-MUSIC.md`         | La teoría que implementa el código, en lenguaje de músico                    |
| `docs/AUDIO-PITCH.md`          | Cómo se detecta el tono y el acorde, y qué limitaciones tienen               |
| `docs/RECORDING.md`            | Permisos, formatos, descarga local del sonido                                |
| `docs/AI.md`                   | Contrato de los route handlers y las puertas del gasto                       |
| `docs/CUENTAS-Y-PLANES.md`     | Qué da cada plan, qué cuesta la IA y qué se guarda de ti                     |
| `docs/MEDIR.md`                | Medir el motor con guitarras reales y la IA contra la API                    |
| `docs/VALIDAR.md`              | Validar con personas: sesiones, entrevistas, umbrales, cuándo parar          |
| `docs/ROADMAP.md`              | **Lo que falta**, ordenado por lo que estorba a diario                       |
| `docs/PARA-PUBLICAR.md`        | **Lo que hará falta al publicar y cobrar**, y lo escrito sin ejecutar        |
| `docs/LEGAL-PARA-REVISAR.md`   | Lo que un abogado tiene que revisar para cobrar, sin revisar aún             |
| `docs/HISTORIA.md`             | Las fases hechas, una línea cada una, y los fallos que enseñaron             |
| `docs/DESPLIEGUE.md`           | Qué hace falta para publicar y qué se rompe según dónde                      |
| `docs/adr/`                    | Decisiones con sus alternativas descartadas. Van doscientos noventa y cuatro |

Tres reglas: **toda decisión con alternativas reales se escribe como ADR** con sus descartadas; **cuando cambies comportamiento, actualiza el documento que lo describía**; y **los documentos hablan en presente y solo de lo que se puede comprobar**, que lo no ejecutado vive en `PARA-PUBLICAR.md` diciéndolo. Todo en español; los comentarios explican **por qué**. Commits: `tipo(ámbito): frase en minúscula y sin tildes`, contando el efecto: `fix(mastil): se ve entero al abrirlo`.

## Lo que este proyecto no hace

Cada una, con su porqué, en [docs/TRAMPAS.md](docs/TRAMPAS.md).

- **No sube audio** (con cuenta sí sube el avance y las canciones, sin sonido; las capas grabadas se quedan en el navegador, `adr/0279`) **ni graba vídeo** ([adr/0023](docs/adr/0023-grabar-solo-el-sonido.md)).
- **El cobro está escrito, no ejecutado**: Stripe Managed Payments, cancelar al final del periodo, desistimiento y devolución de lo no usado (`adr/0174`, `0178`–`0182`); no se ha probado contra Stripe real ni se ha publicado, y hoy nadie paga (`docs/PARA-PUBLICAR.md`). **No esconde el texto del Grado Profesional**: viaja en el JS; se cobra el camino y la IA (`adr/0116`).
- **No tiene vidas ni corazones, ni examina a nadie** para colocarle de nivel: el simulacro de acceso puntúa como práctica y no coloca (`adr/0167`).
- **No exige cuentas**, **no las crea a menores de 14** ni **manda correos sin configurarlo**.
- **No usa analítica de terceros ni cookies de seguimiento** ([adr/0110](docs/adr/0110-contar-sin-seguir.md)). El único tercero en la página es el marco de YouTube de `/tocar`, que no existe hasta que se pulsa «Tocar» y al que se habla sin cargar su guion (`adr/0207`).
- **No detecta la tonalidad en vivo rasgueando**: el motor de tono es monofónico. Al parar una toma la saca de los acordes leídos, y eso no está medido con guitarras reales (`adr/0190`).
- **No distingue un power chord de un acorde abierto mirando el croma**: los armónicos de la quinta rellenan la tercera. Se dice antes de tocar, con el papel «Power chords» de la toma, y entonces solo busca quintas ([adr/0205](docs/adr/0205-una-toma-de-power-chords-solo-busca-quintas.md)).
- **No acierta siempre con los acordes**: al leer una grabación de guitarra acústica, el modelo de acordes escribe bien el acorde exacto un 63 % del tiempo y la tríada un 70 %, medido a ciegas ([adr/0233](docs/adr/0233-los-acordes-de-una-grabacion-los-lee-un-modelo-propio.md)); sin sus pesos leen las plantillas, que se quedan en 48–55 % y 57–63 %, y con ellas una nota sola sale como su quinta (`C5`); en vivo no se lee como acorde ([adr/0206](docs/adr/0206-una-nota-sola-no-es-un-acorde.md), [adr/0152](docs/adr/0152-los-acordes-se-miden-con-guitarras-reales-y-el-motor-se-queda.md)).
