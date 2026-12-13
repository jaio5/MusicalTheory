# ADR 0191 — Lo que no se pilla se corrige donde se ve, y lo que no sirve aún espera

Fecha: 2026-12-11 · Estado: aceptada · Sigue a:
[ADR 0190](./0190-componer-se-entra-tocando-y-la-tonalidad-se-deduce.md) (se entra
tocando) · Se apoya en:
[ADR 0152](./0152-los-acordes-se-miden-con-guitarras-reales-y-el-motor-se-queda.md)
(lo que acierta el motor) y
[ADR 0124](./0124-el-motor-de-salidas-se-parte-por-oficio.md) (qué puede vivir en `ui/`)

## Contexto

Con el ADR 0190 se entra a componer tocando, y la tonalidad sale de lo tocado. Eso
pone delante la parte que más duda: con guitarras reales el motor escribe bien la
tríada un 55–60 % del tiempo (ADR 0152). Quien no sabe música tiene que poder
arreglar lo que no se pilló **sin saber qué es un grado ni dónde está el lienzo**.

Y la toma seguía siendo aparatosa para quien solo quiere tocar:

- **Corregir estaba en otro sitio.** Lo dudoso salía marcado en la lista de la
  toma, pero se corregía en Escribir, y con una sola alternativa, la del motor, más
  «Estaba bien».
- **Cinco mandos antes de «Tocar»**: el papel (Rítmica, Punteo o Solo grabar), el
  clic y su volumen. Todos vienen bien puestos.
- **La entrada del estudio era un bloque entero** debajo del botón: cuatro piezas y
  un párrafo.
- **No había manera de saber si se te oía** antes de grabar: el nivel vive en el
  mando del micro, que hay que saber que existe.
- **Con la canción en blanco** se veían Ideas y Ensayar, que no tienen sobre qué
  trabajar, y el mástil, las canciones y las sesiones del raíl.

## Decisión

### Se corrige en la toma, con un toque

Cada acorde de «Lo que ya llevas» es un botón. **El dudoso lleva «?» y borde de
trazos**, y lo dice su nombre accesible («Am, dudoso. Cambiarlo»). Al tocarlo se
abre `CorregirAcorde` con:

- **Las opciones de `opcionesParaCorregir`** (`core/music/corregir-un-acorde.ts`):
  primero las alternativas del motor y después los acordes de la tonalidad, sin
  repetir y sin el que ya está. Es la lista que un músico probaría.
- «Estaba bien» **solo si dudaba**: en lo que no dudó no hay nada que dar por bueno.
- «Quitarlo» y «Dejarlo así».
- Tras cambiar algo, **«Deshacer el cambio»**, con el `undo` del montaje.

El lienzo usa la misma lista de opciones: dos sitios que corrigen lo mismo no
ofrecen cosas distintas. `dondeEsta` sale del lienzo a `features/arrange/donde-esta.ts`
para que lo usen los dos.

Tras la toma se ofrecen también **«Verlo en la partitura» e «Ideas para seguir»**:
lo siguiente que se hace, sin buscar la pestaña.

### Lo que viene bien puesto, plegado

- **El papel, el clic y su volumen** van en «Opciones de la toma», plegado. **El
  resumen dice lo que está puesto** («Rítmica, con clic»), para que nadie grabe un
  punteo creyendo que apunta acordes. Mientras se toca se ve el papel y el clic
  sigue a mano junto al botón.
- **La entrada del estudio, en una línea**: «Con el micro vale para probar; con la
  guitarra por cable acierta más». Lo demás, al desplegarla.

### Probar el sonido antes de tocar

«Probar el sonido» abre el micro y enseña el `MedidorDeNivel` encima de «Tocar».
Vive en `app/screens/componer/ProbarElSonido.tsx` y llega a la toma como un hueco
(`probarElSonido`): junta el micro, que es uno para toda la aplicación ([ADR 0079](./0079-el-marco-se-monta-una-vez-y-el-micro-sobrevive-a-navegar.md)),
con el medidor, que es de otro feature, y un feature no importa de otro.

### Con la canción en blanco, lo que no sirve aún espera

Sin un acorde ni una nota, **Ideas y Ensayar** se esconden salvo que sean el espacio
abierto, y en Tocando también **el mástil, las canciones y las sesiones** del raíl.
Con `invisible` y no quitándolos: guardan su sitio, y cuando la canción guardada
llega al montar no se mueve nada.

**El metrónomo se queda**, aunque el plan decía plegarlo: es el único sitio donde
se cambia el tempo antes de tocar, y el clic de la toma va a ese tempo.

## Lo medido

Mandos que se pueden pulsar a la vista en la primera carga de `/componer`, sin nada
guardado, con Chromium (`button`, `a`, `input`, deslizadores e interruptores
visibles; los dos plegables, que son un `summary`, no cuentan):

| Ancho            | Antes del 0190 | Con el 0190 | Ahora |
| ---------------- | -------------- | ----------- | ----- |
| Teléfono, 390 px | 41             | 20          | 13    |
| Portátil, 1280   | 24             | 26          | 16    |

El auditor de componer (`auditar-componer.mjs`), en la primera pantalla de quien
llega sin nada guardado, cuenta 49 → 16 mandos en el teléfono, el teléfono alto y la
tableta, y 25 → 17 en el portátil y el escritorio. Antes esa primera pantalla era
Escribir; ahora es Tocando: lo que se compara es lo que ve alguien nuevo, no la misma
área. El vacío del área sube (71–96 %), porque el área es un solo botón grande.
**El auditor ponía la tonalidad pulsando «C mayor» al abrir** y, con la rueda
plegada (ADR 0190), salían rotos treinta de los treinta y cinco casos: ahora la pone
desde Escribir.

Con el WAV de C, G, Am y F como micro y sin tonalidad elegida, en los dos anchos: el
medidor sale al pulsar «Probar el sonido»; al parar, «Parece que tocas en A menor»
con Am F C G Am, los dos Am dudosos; tocar el primero ofrece C, F, G, Dm, E y Em;
elegir F lo cambia, «Deshacer el cambio» lo devuelve y recargar lo conserva. Ideas y
Ensayar aparecen en cuanto hay canción. Ningún error en la consola.

**Lo que no está medido es con una guitarra de verdad**, ni con personas.

## Alternativas descartadas

- **Seguir corrigiendo en Escribir.** Es donde está la partitura, pero quien empieza
  no sabe que tiene que ir allí, y la toma ya enseña los acordes.
- **Solo la alternativa del motor.** Cuando el motor se equivoca, su alternativa
  suele equivocarse igual: hace falta la tonalidad entera.
- **Los doce acordes mayores y menores.** Veinticuatro botones para alguien que no
  sabe cuál buscar; los de la tonalidad son los que probaría un músico.
- **Quitar los mandos con la canción vacía** en vez de esconderlos. La canción
  guardada llega al montar, y la fila de espacios saltaría.
- **Plegar también el metrónomo.** Se quedaría sin sitio donde poner el tempo.
- **El medidor en `ui/`.** Sería una cuarta pieza conectada (ADR 0124).

## Consecuencias

- La toma tiene ahora su propio corregir, y tiene que seguir diciendo lo mismo que
  el lienzo: los dos leen `opcionesParaCorregir` e `isDoubtful`.
- Escondido no es quitado: un lector de pantalla tampoco lo encuentra
  (`visibility: hidden`), y vuelve con la canción.
- Lo siguiente es decir **qué hiciste y por qué suena bien**, escrito por el
  dominio.
