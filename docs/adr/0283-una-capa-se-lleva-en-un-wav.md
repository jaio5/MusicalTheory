# ADR 0283 — Una capa se lleva en un WAV que empieza en el compás uno

Fecha: 2026-12-23 · Estado: aceptada · Completa:
[ADR 0279](./0279-las-capas-se-guardan-en-el-navegador.md)

## Contexto

Las capas se guardan en el navegador y no se suben (adr/0279). Quien graba una
voz encima de su canción no tenía manera de sacarla de ahí: borrar los datos del
navegador, o abrir otra canción, se la llevaba, y no se podía seguir con ella en
otro programa.

## Decisión

**Cada capa tiene un botón «Descargar»** que la guarda en el equipo como un WAV
de un canal y 16 bits, a la frecuencia a la que se grabó (`escribirWav` en
`core/wav.ts`, `MandoDeLasCapas.tsx`).

**El fichero empieza en el compás uno de la canción** (`capaDesdeElCompasUno`):
lo grabado durante el compás de entrada se quita y lo que se haya movido la capa
a mano va dentro —con silencio delante si hace falta—. Puesto en el segundo cero
de otro programa, al tempo que lleva en el nombre (`capa-1-100bpm.wav`), cae
donde cae aquí.

El volumen y el interruptor de la capa no se aplican: son de la mezcla, no de la
toma.

## Alternativas descartadas

- **La grabación tal cual**, con el compás de entrada delante. Es lo que hay
  guardado, pero quien la abre en otro sitio tendría que buscar a oído dónde
  empieza la canción, que es justo lo que la aplicación ya sabe.
- **La mezcla entera** —la banda y las capas en un fichero—. Las capas solas sí
  se llevan mezcladas desde el
  [adr/0298](./0298-las-capas-se-llevan-mezcladas.md). Pide renderizar el
  reproductor fuera de tiempo real, con sus muestras; es otra pieza, y no
  sustituye a llevarse la toma limpia.
- **Un formato comprimido.** El navegador no codifica MP3 y lo que `MediaRecorder`
  da cambia de un navegador a otro; un WAV lo abre todo.

## Consecuencias

- El sonido sigue sin salir del equipo: lo escribe el navegador en la carpeta de
  descargas, como la toma de «Tocando» (`docs/RECORDING.md`).
- Tres minutos de capa son unos 16 MB a 44,1 kHz.
- Una capa grabada a otro tempo que el de ahora también se descarga: el nombre
  dice a cuál va.
- Comprobado con tests y en Chromium con el micro de mentira: el fichero se
  descarga y es un WAV válido. No se ha abierto en otro programa ni se ha oído.
