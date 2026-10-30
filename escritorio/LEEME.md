# La envoltura de escritorio

Una ventana de Tauri 2 que carga la web de Caos ordenado y solo añade la captura
nativa del sonido con `cpal` sobre WASAPI. La decisión, lo que gana y lo que no,
en [docs/adr/0157](../docs/adr/0157-el-escritorio-captura-el-sonido-y-la-web-sigue-siendo-la-misma.md).
Solo Windows.

| Pieza                                        | Qué es                                                                                                  |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `src-tauri/Cargo.toml`, `Cargo.lock`         | Versiones fijadas: `tauri` 2.12.4, `tauri-build` 2.7.3, `cpal` 0.18.2, `serde` 1.0.228                  |
| `src-tauri/tauri.conf.json`                  | «Caos ordenado», `es.caosordenado.escritorio`; la ventana `principal` abre `http://localhost:3000`      |
| `src-tauri/capabilities/entrada-nativa.json` | Capacidad remota: `http://localhost:3000/*` puede llamar a los tres comandos de la entrada y a nada más |
| `src-tauri/build.rs`                         | Manifiesto de la aplicación: da a cada comando su permiso (`allow-abrir-entrada`...)                    |
| `src-tauri/src/captura.rs`                   | `entradas_nativas`, `abrir_entrada(id)` y `cerrar_entrada`; el paquete y la frecuencia medida           |
| `src-tauri/src/anillo.rs`                    | El búfer circular del callback: un escritor, un lector, sin reservar memoria                            |
| `src-tauri/src/espiga.rs`, `src/prueba.js`   | La prueba sola del afinador, **solo con `CAOS_ESPIGA=1`**                                               |
| `respaldo/index.html`                        | El `frontendDist` que Tauri exige; la ventana no lo usa                                                 |
| `sincronizar.sh`                             | Copia esta carpeta a `C:\Users\javie\caos-escritorio\` para compilar allí                               |

La otra mitad está en el repositorio: `src/audio/native-audio-input.ts` lee los
paquetes y los mete en la misma cadena de análisis que la web.

No hace falta el CLI de Tauri ni un `package.json`: la ventana no empaqueta
ninguna web, así que basta `cargo build`. El CLI hará falta para generar un
instalador (`bundle.active` está en `false`).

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
  "cd /d C:\Users\javie\caos-escritorio\src-tauri && C:\Users\javie\.cargo\bin\cargo.exe build && C:\Users\javie\.cargo\bin\cargo.exe test"

# 4a. La ventana normal.
cmd.exe /c "C:\Users\javie\caos-escritorio\src-tauri\target\debug\caos-ordenado.exe"

# 4b. La prueba sola: abre /afinar, pulsa «Escuchar la guitarra», apunta qué
#     nota dice el afinador, lo escribe en la terminal y se cierra.
cmd.exe /c "cd /d C:\Users\javie\caos-escritorio\src-tauri && set CAOS_ESPIGA=1&& target\debug\caos-ordenado.exe"

# 5. Si cambió Cargo.lock, traerlo de vuelta (sincronizar.sh lo borraría).
cp /mnt/c/Users/javie/caos-escritorio/src-tauri/Cargo.lock escritorio/src-tauri/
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
