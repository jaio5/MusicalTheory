# La envoltura de escritorio

Una ventana de Tauri 2 que carga la web de Caos ordenado y solo añade la captura
nativa del sonido con `cpal` sobre WASAPI. La decisión, lo que gana y lo que no,
en [docs/adr/0157](../docs/adr/0157-el-escritorio-captura-el-sonido-y-la-web-sigue-siendo-la-misma.md).
Solo Windows.

| Pieza                                  | Qué es                                                                                                                                                 |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `src-tauri/Cargo.toml`, `Cargo.lock`   | Versiones fijadas: `tauri` 2.12.4, `tauri-build` 2.7.3, `cpal` 0.18.2, `serde` 1.0.228                                                                 |
| `src-tauri/tauri.conf.json`            | «Caos ordenado», `es.caosordenado.escritorio`, la versión del `package.json` de la raíz; la ventana `principal` (`create: false`) y el instalador NSIS |
| `src-tauri/build.rs`                   | **La dirección** (`CAOS_URL`) y la capacidad remota que la sigue; el manifiesto que da a cada comando su permiso (`allow-abrir-entrada`...)            |
| `src-tauri/src/main.rs`                | Abre la ventana `principal` en la dirección fijada al compilar (`ORIGEN`)                                                                              |
| `src-tauri/src/captura.rs`             | `entradas_nativas`, `abrir_entrada(id)` y `cerrar_entrada`; el paquete y la frecuencia medida                                                          |
| `src-tauri/src/anillo.rs`              | El búfer circular del callback: un escritor, un lector, sin reservar memoria                                                                           |
| `src-tauri/src/espiga.rs`, `prueba.js` | La prueba sola del afinador, **solo con `CAOS_ESPIGA=1`** y solo en depuración                                                                         |
| `respaldo/index.html`                  | El `frontendDist` que Tauri exige; la ventana no lo usa                                                                                                |
| `sincronizar.sh`                       | Copia esta carpeta y el `package.json` de la raíz a `C:\Users\javie\caos-escritorio\` para compilar allí                                               |

La otra mitad está en el repositorio: `src/audio/native-audio-input.ts` lee los
paquetes y los mete en la misma cadena de análisis que la web.

Para compilar y probar basta `cargo build`: la ventana no empaqueta ninguna web.
El CLI de Tauri solo hace falta para el instalador, y vive en la copia de Windows,
no en el repositorio.

## La dirección

**La ventana abre una dirección fijada al compilar**, y la capacidad remota deja
llamar a los tres comandos a ese origen exacto y a ningún otro. Las dos salen de
`build.rs`, así que no pueden separarse:

- **En depuración** (`cargo build`, `cargo test`), `http://localhost:3000`, la web
  de `pnpm dev`. `CAOS_URL` no cuenta.
- **En release** (`cargo build --release`, `tauri build`), la de `CAOS_URL`, que
  tiene que ser `https://anfitrion[:puerto]`, sin ruta, y no local. **Sin ella, o con
  `localhost`, la compilación se para** con un mensaje que lo dice: un `.exe` que
  abriera `localhost:3000` en el ordenador de otra persona le enseñaría una página
  en blanco, o la de quien tenga ese puerto.

La capacidad (`entrada-nativa`) la escribe `build.rs` en el `OUT_DIR` de cargo, con
el origen dentro, y se la pasa a `tauri-build`: un fichero en `capabilities/` se
quedaría con el origen de la última compilación. Para leer la que se compiló:
`target\release\build\caos-ordenado-*\out\entrada-nativa.json`.

La ventana está en `tauri.conf.json` con `create: false` (de allí salen el título y
el tamaño) y `main.rs` la abre con la dirección. El `devUrl` de ese fichero sigue en
`localhost:3000`, pero solo lo lee `tauri dev`, que aquí no se usa.

## El canal

Cada 10 ms, un paquete de bytes en little-endian: `u32` tipo (0 sonido, 1 el
aparato se ha ido), `f32` latencia de captura en ms (`callback - capture` del
último bloque), `u32` muestras perdidas desde que se abrió, y detrás el sonido en
mono como `f32`. Por la CSP de la aplicación, a la página le llega como un array
de números y no como `ArrayBuffer` (adr/0157).

Al abrir, el programa espera 300 ms y **mide la frecuencia de verdad** con los
instantes de captura; si se aparta más de un 2 % de la que dice el aparato, contesta
la medida.

## Lo que pide Windows

Rust con la cadena `stable-x86_64-pc-windows-msvc` (`C:\Users\javie\.cargo\bin\`),
la carga «Desarrollo para el escritorio con C++» de Visual Studio (MSVC y el SDK de
Windows) y WebView2. `cargo` encuentra MSVC solo; no hace falta abrir la consola de
desarrollador.

## Por qué se compila en una copia en `C:`

`cargo.exe` de Windows sobre `\\wsl.localhost\...` es lento y `cmd.exe` no admite
una ruta UNC como directorio de trabajo. Así que el código vive aquí, en el
repositorio, y se compila en una copia desechable en el disco de Windows. La copia
no lleva `target/`: se queda allí entre compilación y compilación, y **nunca debe
aparecer en esta carpeta** (`.gitignore` la ignora, y `documentacion.test.ts`
recorre todo el repositorio).

La copia repite la forma del repositorio, porque `tauri.conf.json` lee la versión
de `../../package.json`:

```
C:\Users\javie\caos-escritorio\
  package.json   el de la raíz, solo por la versión
  escritorio\    esta carpeta (rsync --delete)
  cli\           el CLI de Tauri; sincronizar.sh no lo toca
```

## El procedimiento

Desde WSL, en la raíz del repositorio:

```bash
# 1. La web, como siempre. Windows la ve en su localhost:3000.
pnpm dev

# 2. Copiar la envoltura al disco de Windows.
escritorio/sincronizar.sh

# 3. Compilar y pasar las pruebas con el cargo de Windows. El `cd /mnt/c/...`
#    evita que cmd.exe se queje de arrancar en una ruta UNC.
cd /mnt/c/Users/javie && cmd.exe /c \
  "cd /d C:\Users\javie\caos-escritorio\escritorio\src-tauri && C:\Users\javie\.cargo\bin\cargo.exe build && C:\Users\javie\.cargo\bin\cargo.exe test"

# 4a. La ventana normal.
cmd.exe /c "C:\Users\javie\caos-escritorio\escritorio\src-tauri\target\debug\caos-ordenado.exe"

# 4b. La prueba sola: abre /afinar, pulsa «Escuchar la guitarra», apunta qué
#     nota dice el afinador, lo escribe en la terminal y se cierra.
cmd.exe /c "cd /d C:\Users\javie\caos-escritorio\escritorio\src-tauri && set CAOS_ESPIGA=1&& target\debug\caos-ordenado.exe"

# 5. Si cambió Cargo.lock, traerlo de vuelta (sincronizar.sh lo borraría).
cp /mnt/c/Users/javie/caos-escritorio/escritorio/src-tauri/Cargo.lock escritorio/src-tauri/
```

Ojo con `set X=1&& ...`: sin espacio antes de `&&`, o el valor lleva un espacio
detrás y `CAOS_ESPIGA` no vale `1`.

La prueba admite tres cosas más:

- `CAOS_ESPIGA_TONO=220`: suma un seno de esos hercios a lo que capta el aparato,
  para probar la cadena entera sin nadie tocando. Solo con `CAOS_ESPIGA=1`.
- `CAOS_ESPIGA_URL=http://localhost:3000/afinar?segundos=6&entrada=M-Track`: cuánto
  escucha y qué entrada elige antes en el mando de la barra (por un trozo de su
  nombre). Con un `&` en la dirección, `cmd.exe /c` desde WSL la parte: ponla en un
  `.bat`.
- Mientras escucha, el programa escribe cada 2 s las muestras, la frecuencia, la
  latencia de captura media, las perdidas y el pico.

## El instalador

Un `.exe` de NSIS, por usuario (no pide administrador), en español, que instala
WebView2 con su descargador si el equipo no lo tiene (`downloadBootstrapper`). Lo
hace el CLI de Tauri, **`@tauri-apps/cli` 2.12.4, fijada**, la que va con `tauri`
2.12.4. Se instala una vez en la copia de Windows:

```bash
cd /mnt/c/Users/javie && cmd.exe /c \
  "npm install --prefix C:\Users\javie\caos-escritorio\cli --save-exact @tauri-apps/cli@2.12.4"
```

Y el instalador, tras `escritorio/sincronizar.sh`:

```bash
cd /mnt/c/Users/javie && cmd.exe /c \
  "cd /d C:\Users\javie\caos-escritorio\escritorio\src-tauri && set CAOS_URL=https://ejemplo.invalid&& set PATH=C:\Users\javie\.cargo\bin;%PATH%&& C:\Users\javie\caos-escritorio\cli\node_modules\.bin\tauri.cmd build"
```

Sale en `target\release\bundle\nsis\Caos ordenado_<versión>_x64-setup.exe`. La
primera vez, el CLI baja NSIS y su DLL de GitHub a su caché, comprobando el hash.
**Con `https://ejemplo.invalid` es una prueba de que se empaqueta, no algo que
repartir**: la ventana abriría una dirección que no existe. Con la de verdad, la
misma orden.

**Sin firmar, Windows SmartScreen avisa** al abrir el instalador: «Windows protegió
su PC», con «Editor desconocido», y hay que pulsar «Más información» y «Ejecutar de
todas formas». Smart App Control de Windows 11 puede no dejarlo abrir.

### La firma, cuando haya certificado

`tauri.conf.json` tiene los dos huecos en `bundle.windows`, en `null`. Con un
certificado OV en el almacén de Windows, se pone su huella:

```json
"certificateThumbprint": "<huella SHA-1 del certificado>",
"digestAlgorithm": "sha256",
"timestampUrl": "http://timestamp.digicert.com"
```

Con la clave en un token o un HSM que firma con su propia herramienta, en su lugar
`signCommand`, donde `%1` es el fichero que firmar:

```json
"signCommand": "signtool.exe sign /fd sha256 /tr http://timestamp.digicert.com /td sha256 /sha1 <huella> %1"
```

Tauri firma entonces el programa y el instalador. La huella no es secreta, pero
tampoco hace falta tocar el fichero: `tauri build --config` admite el mismo trozo de
JSON en la orden. Qué certificado y cuánto cuesta, en `docs/PARA-PUBLICAR.md`.

## Lo que contestó

**La espiga (fase 1).** El IPC llega desde `http://localhost:3000` con la CSP de
`src/proxy.ts` sin tocar, cayendo a `postMessage` de WebView2; los bytes del canal
llegan como un array de números. Un origen que no está en `remote.urls` no consigue
que llegue ningún comando. 3 s del micro por defecto (fifine, 48 kHz, estéreo): todo
llega a la página, con unos 13 ms de latencia de captura.

**La entrada nativa (fase 2, 30-10-2026).** El afinador lee la nota por la entrada
nativa: «A3, está afinada» con un seno de 220 Hz por el fifine; «E4, está afinada»
74 de 75 lecturas por la M-Track elegida en el mando; «A2, está afinada» 74 de 75
por el del sistema. Latencia de captura: 13–14 ms el fifine, 5,6 ms la M-Track. Cero
muestras perdidas. La M-Track dice 44 100 Hz y entrega 48 000: lo arregla la medida
al abrir. Las tablas, en el adr/0157.

**La dirección y el instalador (30-10-2026).** Un release sin `CAOS_URL` se para en
`build.rs` con su mensaje, y con `http://localhost:3000` también. Con
`CAOS_URL=https://ejemplo.invalid`, `tauri build` deja `Caos ordenado_0.1.0_x64-setup.exe`
de 2,24 MiB (2 348 466 bytes) y la capacidad compilada admite solo
`https://ejemplo.invalid/*`. No se ha instalado. En depuración, la prueba sola del
afinador sigue diciendo «A3, está afinada» con el seno de 220 Hz: la ventana abierta
desde `main.rs` y la capacidad escrita por `build.rs` dejan pasar los tres comandos.
