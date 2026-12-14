# ADR 0207 — Tocar canciones: la tablatura corre a la vez que el vídeo

Fecha: 2026-12-14 · Estado: aceptada · Ajusta:
[ADR 0110](./0110-contar-sin-seguir.md) (contar sin seguir) y
[ADR 0113](./0113-los-topes-cuentan-lo-que-cabe-y-agrupan-lo-que-es-de-uno.md)

## Contexto

Aprender una canción de otro se hace hoy fuera de la aplicación: una tablatura en
una pestaña, el vídeo en otra y la mano parando y rebobinando. Lo que se pide es
tenerlo junto, «como un juego de ritmo»: el vídeo de la canción arriba y su
tablatura pasando a la vez.

La canción de `/componer` no sirve para esto. Una parte lleva sesenta y cuatro
notas de punteo y una canción entera de alguien son miles; y la aplicación exporta
MIDI y MusicXML, pero no importa nada.

## Decisión

**Una pantalla nueva, `/tocar`, donde se monta una canción con un fichero de
tablatura y un vídeo de YouTube, y la tablatura corre como una tira bajo una marca
que no se mueve.**

- **La tablatura la lee y la pinta alphaTab** (`@coderline/alphatab`, MPL-2.0),
  que abre Guitar Pro 3 a 8 y MusicXML. Pesa 1,2 MB minificado: se pide con
  `import()` dentro de `media/hoja-importada.ts` y solo lo descarga quien abre una
  canción. Va **sin hilos** (`useWorkers: false`) y sin su sintetizador, en su
  modo de «medio externo»: no suena, pregunta por dónde va quien suena. Su fuente
  de signos (Bravura, OFL) se sirve desde `public/alphatab/font/`.
- **El vídeo es un marco de YouTube y nada más.** No se carga `iframe_api`, que
  sería código suyo en nuestro origen: se le habla con `postMessage`, el protocolo
  que usa ese guion por debajo (`media/video-de-youtube.ts`). La política de
  contenido gana una línea, `frame-src https://www.youtube-nocookie.com`, y nada en
  `script-src`. **El marco no existe hasta que se pulsa «Tocar»**: abrir la
  pantalla no conecta con YouTube.
- **Manda el vídeo.** Tiene su botón dentro del marco, se para a cargar y se
  acaba cuando quiere; la tablatura le pregunta la hora en cada fotograma y se
  pone ahí. Como YouTube la dice a saltos, entre aviso y aviso se estima con el
  reloj del navegador.
- **Coincidir son dos números** (`core/tutorial`): en qué momento del vídeo
  empieza la tablatura y cuánto dura en el vídeo un milisegundo de tablatura. Se
  fijan con la canción delante —«Aquí empieza», un poco antes o después, más
  lenta o más rápida—, no en un formulario.
- **Se guarda en la cuenta, sin el vídeo**: tabla `tutoriales`, con el título, el
  identificador del vídeo, los dos números y **solo la pista que se toca**,
  reexportada por alphaTab como Guitar Pro y en base64. Así cabe en el techo de
  128 KB de una petición ([ADR 0113](./0113-los-topes-cuentan-lo-que-cabe-y-agrupan-lo-que-es-de-uno.md))
  sin subirlo. La puerta es la de las canciones: cuenta y un plan que las guarde.
  **Sin cuenta se puede montar y tocar**; lo que no se puede es guardar.

## Alternativas descartadas

- **Un importador de MusicXML propio, pintado con `HojaDeTab`.** Sin dependencia y
  con el aspecto de la aplicación, pero no lee Guitar Pro, que es en lo que están
  casi todas las tablaturas, y habría que escribir a mano ligados, bends y
  repeticiones. Elegido en contra por quien usa la aplicación.
- **Un fichero de vídeo propio** en vez de YouTube. No mete a ningún tercero y la
  hora es exacta, pero obliga a descargar el vídeo. Elegido en contra por quien usa
  la aplicación. Queda como mejora: `MedioQueSuena` no sabe que detrás hay YouTube.
- **Cargar `iframe_api`.** Es lo documentado, y con `strict-dynamic` habría
  funcionado sin tocar `script-src`; a cambio, guion de un tercero con acceso a la
  página entera. El protocolo de mensajes no está documentado y puede cambiar: si
  cambia, lo que se rompe es esta pantalla, no la seguridad de las demás.
- **Guardar solo en el navegador.** No sube a nadie la tablatura de una obra ajena,
  pero no se ve en otro aparato. Elegido en contra por quien usa la aplicación.
- **Guardar el fichero entero.** Una canción con batería, bajo y tres guitarras no
  cabe en una petición, y subir el techo de todas las rutas por esta era abrir lo
  que [ADR 0113](./0113-los-topes-cuentan-lo-que-cabe-y-agrupan-lo-que-es-de-uno.md)
  cerró.
- **La hoja con cursor** —varios sistemas a la vista y el vídeo a un lado—. Se
  enseñó en boceto junto a la tira y se eligió la tira.

## Consecuencias

- **[ADR 0110](./0110-contar-sin-seguir.md) se ajusta**: sigue sin haber analítica
  ni cookies de terceros en la aplicación, pero quien pulsa «Tocar» en `/tocar`
  carga un marco de YouTube, que ve su dirección IP y aplica su propia política.
  La política de privacidad lo dice.
- **A la base sube una pista de tablatura de una obra que puede no ser de quien la
  sube.** Queda privada de su cuenta, sale en su exportación de datos y se borra
  con ella; aun así es algo que revisar antes de abrir al público
  (`docs/PARA-PUBLICAR.md`, `docs/LEGAL-PARA-REVISAR.md`).
- La regla 4 de las capas se queda como estaba: **el audio no sale del
  dispositivo**; aquí no se graba ni se escucha nada.

## Lo que está comprobado y lo que no

Comprobado en Chromium, contra la aplicación en desarrollo y con un Guitar Pro
fabricado con música inventada: se monta, el vídeo obedece, la tablatura corre con
la marca quieta a 96 px del borde, cambia de compás, cambia de velocidad y «Aquí
empieza» la recoloca; en 1280×800 y en 390×844.

**No comprobado**: un Guitar Pro de los que circulan (solo el fabricado), guardar
y abrir contra un Postgres de verdad desde el navegador (el repositorio está
probado con una base de pruebas), Safari y Firefox, un teléfono de verdad —donde
el navegador puede exigir que el primer toque sea dentro del vídeo—, y cuánto se
desvía la marca en una canción entera.
