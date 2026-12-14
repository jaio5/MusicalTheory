# ADR 0200 — El análisis que falla en el worker no se repite en el hilo

Fecha: 2026-12-14 · Estado: aceptada · Ajusta:
[ADR 0017](./0017-escuchar-la-grabacion-entera.md) (escuchar la grabación entera)

## Contexto

Lo que se graba o se sube en Ideas se analiza entero en un worker
(`audio/analyze-recording.ts`), para que la pantalla no se congele: dos minutos son
1,1 s en un sobremesa y hasta diez veces más en un móvil, y un audio subido llega a
cinco minutos. Si el worker no daba acordes, el análisis se repetía entero en el
hilo principal, en tres casos:

1. **El worker no llega a arrancar**: no hay `Worker`, el empaquetador no lo
   construye o su script no carga.
2. **El análisis falla dentro** y el worker contesta `ok: false`.
3. **Se acaba el plazo**, fijo en 30 s, con el worker trabajando.

Solo el primero tiene sentido. En el segundo, el análisis es determinista: en el
hilo falla igual, después de congelar la pantalla lo que tarde. En el tercero, un
móvil lento con cinco minutos de audio podía quedarse sin plazo trabajando bien, y
entonces se tiraba su trabajo y se empezaba de cero en el hilo principal: otros
treinta segundos o más con la pantalla congelada.

Y ninguna de las dos pantallas que lo usan, `SubirUnAudio` y `GrabarlaAhora`,
atrapaba un análisis rechazado: grabar se quedaba en «Leyendo los acordes…».

## Decisión

**En el hilo principal solo se analiza si el worker no ha llegado a arrancar.**

- Si el worker contesta `ok: false` o se acaba el plazo, `analyzeRecording` rechaza
  con `NoSeLeyo` (`'fallo'` o `'plazo'`). Un evento `error` sigue cayendo aquí: el
  worker atrapa todo lo que falla al analizar, así que un `error` es que su script
  no cargó y no ha empezado nada.
- **El plazo crece con la grabación**: 30 s más un segundo por cada segundo de
  sonido (`plazoDelWorker`). Cinco minutos de audio esperan cinco minutos y medio,
  muy por encima de lo medido; sigue siendo solo la red por si el worker no
  contesta nunca.
- `oirLaGrabacion` devuelve `'no-se-leyo'` si el análisis falla, y las dos
  pantallas lo dicen: «No he podido leer los acordes. Vuelve a probar, y si se
  repite, con un trozo más corto» (`NO_SE_LEYO`), con el botón para volver a
  grabar o elegir otro.

## Alternativas descartadas

- **Seguir repitiéndolo en el hilo, pero troceado**, cediendo el turno a la
  pantalla entre trozos. No congela, pero tarda más que el worker y pide partir
  `offline-chords` en pasos reanudables para un caso que en el fallo de dentro
  vuelve a fallar.
- **Solo alargar el plazo.** Arregla el móvil lento, pero el fallo de dentro
  seguiría congelando la pantalla para fallar otra vez, y las pantallas seguirían
  sin decir nada.

## Consecuencias

- Quien sube un audio largo en un equipo lento espera lo que tarde el worker, con
  la pantalla viva, en vez de perder ese trabajo a los 30 s.
- Si el análisis falla, se dice en vez de congelar o quedarse esperando; volver a
  probar es grabar o elegir otra vez.
- Con el worker colgado de verdad, la espera es más larga que antes: hasta cinco
  minutos y medio con el audio más largo. Con la pantalla viva y diciendo
  «Leyendo los acordes…».
