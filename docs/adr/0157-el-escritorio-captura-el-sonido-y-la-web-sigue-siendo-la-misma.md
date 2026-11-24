# ADR 0157 — El escritorio captura el sonido y la web sigue siendo la misma

> **Revisado en parte por [ADR 0187](./0187-el-canal-de-la-tarjeta-y-su-nivel.md)
> (2026-11-24):** la entrada del navegador ya no vale cero de latencia; dice la que
> da Chromium (la de la pista y `baseLatency`), y la toma la descuenta igual.

Fecha: 2026-10-30 · Estado: aceptada · Amplía:
[ADR 0079](./0079-el-marco-se-monta-una-vez-y-el-micro-sobrevive-a-navegar.md) (el micrófono es uno: ahora hay dos
maneras de abrirlo, y se elige en un solo sitio) y
[ADR 0072](./0072-la-claqueta-suena-toda-la-toma.md) (la latencia de entrada,
que no se descontaba, se descuenta cuando se sabe)

## Contexto

En el navegador, el sonido lo captura `getUserMedia` y lo procesa el navegador.
Eso tiene tres límites que no se arreglan desde la página: **la latencia de
entrada no se sabe** (la toma con claqueta no la descontaba, ADR 0072), **la
tarjeta de sonido la elige el sistema** con los nombres que el navegador quiera
dar, y en macOS el WebKit de por medio pide el permiso como quiere.

Se probó una envoltura de escritorio con Tauri 2 (la «espiga», en `escritorio/`)
para contestar dos preguntas antes de decidir: si el IPC de Tauri llega desde una
página servida por Next con su CSP, y si el sonido de `cpal` cruza entero hasta
la página. Las dos salieron que sí (`escritorio/LEEME.md`).

## Decisión

**Una ventana de Tauri 2 que carga la web de siempre, y un programa que solo
añade la captura del sonido.** Solo Windows por ahora.

- **La ventana abre la URL de la aplicación** (en desarrollo,
  `http://localhost:3000`). No hay una segunda aplicación: cuentas, IA, cupos y
  cobro son los de la web, y cada despliegue llega al escritorio sin reinstalar.
  Las claves siguen en el servidor.
- **El programa captura con `cpal` 0.18 sobre WASAPI** (`escritorio/src-tauri`).
  El callback mezcla a mono y escribe en un búfer circular sin reservar memoria
  (`anillo.rs`); un hilo propio, dueño del flujo, lo vacía cada 10 ms y manda un
  paquete por un `Channel` de Tauri: 12 bytes de cabecera (tipo, latencia de
  captura, muestras perdidas) y el sonido en `f32`.
- **Tres comandos, y la capacidad remota solo con ellos**: `entradas_nativas`,
  `abrir_entrada(id)` y `cerrar_entrada`, para el origen que abre la ventana y
  nada más: `http://localhost:3000/*` en depuración y el de `CAOS_URL` en release
  (la capacidad la escribe `escritorio/src-tauri/build.rs`). El `id` es el `DeviceId` de
  `cpal`, estable entre arranques, y es lo que se guarda como micrófono elegido.
- **La CSP de `src/proxy.ts` no se toca.** `connect-src 'self'` no deja a la
  página hacer `fetch` a `http://ipc.localhost`, y Tauri cae solo a `postMessage`
  de WebView2. Funciona; el precio es que los bytes del canal llegan como un array
  de números en vez de un `ArrayBuffer`, y la página lee los dos
  (`leerPaquete`). La consola apunta tres violaciones de `connect-src` al abrir:
  son esos intentos, y no se ha cargado nada.
- **El análisis es el mismo nodo por nodo.** El sonido entra en un
  `AudioWorkletNode` y de ahí a `audio/cadena-de-analisis.ts`, que es la misma
  cadena de la web: dos pasos bajos a 3 kHz y los analizadores de 2048 y 8192.
  Las dos entradas la montan con la misma función, así que **siguen valiendo las
  medidas del [ADR 0152](./0152-los-acordes-se-miden-con-guitarras-reales-y-el-motor-se-queda.md)**.
  El procesador del worklet va como texto en un `blob:`, que la CSP admite tal
  como está (`'strict-dynamic'`).
- **El `AudioContext` va a la frecuencia del aparato**, no a la de los altavoces:
  no hay que remuestrear nada, y el analizador ve las muestras como salieron de
  la tarjeta. **La deriva entre relojes la aguanta la cola del worklet**: 50 ms de
  objetivo, y fuera de la franja de 25 a 75 ms tira o repite una muestra cada ocho
  bloques de 128 (1,7 cents mientras corrige, por debajo de los ±5 del afinador).
- **La frecuencia se mide al abrir**: 300 ms contando tramas con el instante de
  captura de cada bloque. Si se aparta más de un 2 % de la que dice el aparato,
  manda la medida, redondeada a la estándar más cercana (`frecuencia_de_verdad`).
  Hizo falta: la M-Track de este equipo dice 44 100 Hz y entrega 48 000.
- **El grabador recibe un `MediaStream`** de un `MediaStreamAudioDestinationNode`
  colgado del worklet, sin filtrar, como en la web. El micrófono sigue siendo uno.
- **Se elige en un solo sitio**: `crearEntradaDeCasa` y `ponerAlDiaLasEntradas`
  (`state/use-listening.ts`) preguntan `enEscritorio()` (`audio/escritorio.ts`,
  `isTauri()`). La lista nativa llega con la forma de `enumerateDevices`, así que
  **el mando de la barra (`ElegirMicro`) es el mismo** y en el escritorio enseña
  las entradas del programa.
- **`@tauri-apps/api` 2.12.4, fijada, solo se importa desde `src/audio/`**: lo
  vigila ESLint y `capas.test.ts`.
- **La latencia se descuenta en la toma con claqueta**: la entrada de escritorio
  la sabe (lo que dice `cpal` de la captura más lo que espera de media en la cola
  del worklet, `latencia-conocida.ts`), y `use-tocar-y-apuntar.ts` corre el
  compás uno esos milisegundos. La del navegador no la sabe y vale cero: nada
  cambia en la web.

## Consecuencias

Medido el 30-10-2026 en Windows, con la ventana de verdad y el afinador en
`/afinar` (`CAOS_ESPIGA=1`, `escritorio/LEEME.md`). El micro de mesa no oía los
altavoces (pico de 0,01 con un La sonando), así que la prueba suma un seno al
sonido capturado dentro del callback (`CAOS_ESPIGA_TONO`, solo en la prueba): el
camino entero es el de verdad, del aparato al afinador.

| Entrada                         | Tono      | El afinador dice            | Latencia de captura |
| ------------------------------- | --------- | --------------------------- | ------------------- |
| fifine, la del sistema, 48 kHz  | 220 Hz    | «A3, está afinada» 58 de 59 | 13–14 ms            |
| fifine, elegida en el mando     | 110 Hz    | «A2, está afinada» 74 de 75 | 13–14 ms            |
| M-Track (dice 44,1, entrega 48) | 329,63 Hz | «E4, está afinada» 74 de 75 | 5,6 ms              |

La que falta en cada fila es la primera lectura, «No se oye nada», antes de que
llegue sonido. Cero muestras perdidas en todas. Sin medir la frecuencia de verdad,
la M-Track daba «E4, suena alta» 41 de 58 veces con el tono generado y habría
leído una guitarra real un semitono y medio alta; con la corrección de la cola a
una muestra por bloque, el del sistema daba «suena alta» 8 de 55.

A la latencia de captura se suman los 50 ms de la cola: el sonido llega a los
analizadores unos 55–65 ms después de entrar en el aparato, y eso es lo que se
descuenta. El viaje por el canal no se mide (el programa y la página no
comparten reloj).

**Lo que no se gana**, para decirlo así:

- **No acierta más acordes.** El techo del motor es el algoritmo (ADR 0152), no
  la captura.
- **No arregla Safari en iOS**, que es donde más estorba el procesado del
  navegador: esto es escritorio, y Windows.
- **La latencia percibida apenas baja**: la dominan las ventanas de 43 y 171 ms
  del análisis. Lo que cambia es que **pasa a ser conocida**.
- **Sin red no abre**: carga la web.

**Lo que sí:** la latencia conocida y descontada, **elegir la tarjeta por su
nombre de verdad** y un identificador estable, y la frecuencia real de un aparato
que miente sobre ella.

**La dirección se fija al compilar y el instalador ya sale** (30-10-2026): en
release la ventana y la capacidad siguen a `CAOS_URL`, que es obligatoria y `https`,
y `tauri build` deja un NSIS de 2,24 MiB, probado solo con `https://ejemplo.invalid`
y sin instalar (`escritorio/LEEME.md`).

**Lo que queda**, en `docs/PARA-PUBLICAR.md` y `docs/DESPLIEGUE.md`: la dirección
de verdad, que no existe porque la web no se ha publicado nunca; firmar el
programa y el instalador (falta el certificado); macOS (pide un Mac y la cuenta de
Apple); y la fase 3, medir con una guitarra de verdad web contra
nativo. **Dos caminos de audio que mantener** es el coste fijo: lo compartido
vive en `cadena-de-analisis.ts` para que un cambio en la cadena llegue a los dos.

## Alternativas descartadas

**El servidor de Next como sidecar de Node dentro del programa.** La clave de la
IA iría dentro de un binario que se descarga, el webhook de Stripe no llega a un
`127.0.0.1` y un servidor HTTP en un puerto local lo alcanza cualquier proceso del
equipo. Sería una versión anónima y sin IA, no la aplicación.

**Exportar estático (`output: 'export'`).** Next no exporta el proxy, las
cabeceras, las cookies, las rutas de API ni Auth.js, que son casi todo lo que
hace el servidor. Sería un segundo build con su propia CSP y ramas de «estoy en
estático» por todas partes.

**Abrir `ipc:` y `http://ipc.localhost` en la CSP para la ventana.** Daría
`ArrayBuffer` en vez de un array de números, y nada más: `postMessage` ya llega
entero (297 envíos de 10 ms en 3 s, todos en la página). A cambio habría una
política distinta según quién mire, que es una puerta más que vigilar en el
fichero de seguridad de la aplicación.

**Un DAW propio en nativo** (análisis y grabación en Rust). Obliga a medir el
motor otra vez con otra FFT y a mantener la interfaz dos veces. Lo único nativo
es lo que la web no puede hacer: capturar.

**Calcular la FFT en Rust y mandar el espectro.** Mismo problema que el anterior:
otra ventana es otro motor, y las medidas del ADR 0152 dejarían de valer.

**Remuestrear en el worklet a la frecuencia de los altavoces.** Código propio en
cada paquete para no ganar nada: un `AudioContext` a 44,1 o 48 kHz lo acepta
Chromium sin más.

**Eventos de Tauri en vez de un canal.** Son JSON y Tauri los describe como no
pensados para mucho caudal; el canal está hecho para esto y entrega en orden.
