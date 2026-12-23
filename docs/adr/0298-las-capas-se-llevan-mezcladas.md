# ADR 0298 — Las capas se llevan mezcladas en un fichero

Fecha: 2026-12-23 · Estado: aceptada · Completa:
[ADR 0283](./0283-una-capa-se-lleva-en-un-wav.md)

## Contexto

Cada capa se descarga sola, limpia y sin su volumen (adr/0283), que es lo que hace
falta para seguir con ella en otro programa. Quien graba dos voces o una voz y una
guitarra y solo quiere oírlas juntas fuera de aquí tenía que abrir ese otro
programa para sumarlas, y rehacer a oído los volúmenes que ya había puesto.

Probándolo salió además un fallo que ya estaba: **con una capa grabada, escuchar
la canción la dejaba colgada**. El reproductor le decía a la fuente de la capa
cuándo parar antes de decirle cuándo empezar; el navegador lanza un error ahí, el
final de la canción no llegaba a programarse y el botón se quedaba en «Parar» sin
sonar nada. Los dobles de las pruebas se lo tragaban.

## Decisión

- **Con dos capas o más que suenen, «Descargar la mezcla»** las guarda en un solo
  WAV (`mezclaDeLasCapas`, `core/music/capas.ts`): cada una desde el compás uno,
  en su sitio y **a su volumen**, que aquí sí cuenta. Las calladas y las de otro
  tempo no entran: es lo que suena al escuchar.
- **Si la suma se pasa del tope, baja entera** hasta caber, en vez de recortar los
  picos.
- Va a la frecuencia de muestreo de la primera capa; una grabada a otra se lleva a
  esa interpolando.
- **La canción de debajo no va**, y la pantalla lo dice.
- **El `stop` de la fuente de una capa va después de su `start`**, y los dobles de
  audio de las pruebas lanzan, como el navegador, si se para lo que no ha
  empezado.

## Alternativas descartadas

- **La mezcla entera, con la canción y la banda.** Pide renderizar el reproductor
  fuera de tiempo real con sus osciladores y sus muestras: es otra pieza, y sigue
  pendiente.
- **Recortar la suma en el tope.** Dos voces fuertes se saturarían justo donde
  coinciden.
- **Normalizar siempre al máximo.** Una mezcla que se puso baja a propósito
  saldría alta.
- **Un limitador.** Cambia el sonido de lo que se grabó; bajar todo por igual, no.

## Consecuencias

- El sonido sigue sin salir del equipo: lo escribe el navegador en la carpeta de
  descargas.
- La mezcla dura lo que la capa más larga.
- Comprobado en Chromium a 390 con el micro de mentira: con una capa no se ofrece;
  con dos, el botón (221×46) descarga `mezcla-de-capas-100bpm.wav`, un WAV válido
  a 44,1 kHz, y la consola queda limpia. Y la segunda capa se graba con la primera
  sonando, que antes del arreglo se quedaba colgada. **No se ha oído ni se ha
  abierto en otro programa.**
