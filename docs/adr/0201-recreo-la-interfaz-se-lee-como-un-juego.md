# ADR 0201 — Recreo: la interfaz se lee como un juego

Fecha: 2026-12-14 · Estado: aceptada · Ajusta:
[ADR 0070](./0070-la-sala-encendida.md) (la paleta y las letras),
[ADR 0026](./0026-el-blanco-hielo.md) (el tema claro) y
[ADR 0142](./0142-menos-chapa.md) (las esquinas y el botón)

## Contexto

Quien usa la aplicación dice que hay demasiada información en pantalla y que la
interfaz no está quedando pulida: la quiere «limpia y pulida como la de un juego»,
con componer y aprender sintiéndose como tal. El reparto de las pantallas se
rehace por fases (componer primero); antes hacía falta decidir **el aspecto**, que
dejó cambiar.

Se le enseñaron tres direcciones sobre la misma pantalla —Escribir con cuatro
acordes, en portátil y teléfono, en los dos temas—: la paleta de entonces, limpia;
«Recreo», blanco frío y azul cobalto con letra redonda y botones con canto; y
«Estudio», blanco y negro con un solo naranja. Eligió Recreo.

## Decisión

**La interfaz toma el aspecto «Recreo».**

- **El acento es azul cobalto** y no latón: `#2450E8` de día y `#8BA6FF` de noche.
  El fondo sigue siendo frío en los dos temas —hielo azulado y tinta azul—, un
  punto más azul que antes. El rojo y el verde no cambian, salvo el verde relleno
  del oscuro, que sube a `#458B67` para llegar a 3:1 sobre la superficie alta nueva.
- **Las letras son Fredoka para títulos y rótulos de botón, y Nunito para lo que
  se lee**, servidas desde el repositorio como las de antes. La monoespaciada
  sigue siendo Atkinson Hyperlegible Mono: una cifra de traste o de cents tiene
  que distinguir el «1» de la «l».
- **Las esquinas suben**: 6, 12, 18 y 26 px. La regla de qué radio lleva cada cosa
  no cambia: `md` para todo mando, `lg` para las tarjetas, redondo solo lo que es
  un círculo.
- **El botón tiene canto** (`canto` y `canto-acento` en `globals.css`): una sombra
  dura por debajo que se acorta al pulsar mientras el botón baja tres píxeles. El
  principal lleva la letra de los títulos.
- **Los nombres de los tokens no cambian.** `brass` sigue siendo «el acento»,
  `oxblood` «lo que va mal» y `tube` «lo que va bien»: ya nombraban un papel y no
  un color (`ui/tokens.ts`). Las variables del CSS conservan también el suyo
  (`--laton`).
- **El arte de píxel se queda con sus colores.** Las viñetas, las insignias, la
  celebración y la escena de la portada pintan un local de ensayo de noche —
  madera, latón, una bombilla—, y esos materiales no son azules porque lo sea un
  botón. Sus veintitrés colores, que eran los de la interfaz, viven ahora en
  `ui/paleta-de-la-sala.ts`, y `ui/arte.test.tsx` comprueba cada píxel contra
  ella. La mascota ya llevaba su paleta aparte.

Siguen siendo dieciséis colores de interfaz y ninguno más, dos temas, 44 px en lo
que se pulsa y el contraste que vigila `ui/tokens.test.ts`, que pasa entero con la
paleta nueva.

## Consecuencias

- **La sala ya no es de donde sale la paleta.** La interfaz y el dibujo se
  separan: la escena y las viñetas son ilustraciones cálidas dentro de una
  interfaz fría. Los comentarios que explican un color por la sala («el latón»,
  «la bombilla») cuentan de dónde vino el nombre, no lo que se ve.
- **La letra del cuerpo deja de ser una dibujada para poca vista.** Nunito se lee
  bien al cuerpo, pero no distingue «I», «l» y «1» como la Atkinson. Donde eso
  importa —cifrados, trastes, cents— sigue la monoespaciada.
- Las dos letras nuevas pesan 30 y 39 kB; las que sustituyen, 27 y 34.
- Quien regenere el arte (`arte/aprender/build.py`) pinta con la paleta de la
  sala, no con `tokens.ts`.

## Alternativas descartadas

**La paleta de entonces, limpia.** Es la que menos cuesta y la que conserva la
identidad de la sala. Se le enseñó como referencia y no la eligió: lo que pide es
que se sienta como un juego, y el latón sobre tinta se lee como un aparato.

**«Estudio»: blanco y negro con un solo naranja.** La más sobria; la hoja manda y
el color solo marca lo que suena. No la eligió.

**Botones de píldora entera**, como en el boceto. Se descarta porque
[ADR 0142](./0142-menos-chapa.md) quitó la pastilla redonda con texto por una
razón que sigue en pie —se confunde con un rótulo— y lo vigila un test. El canto y
los 12 px dan la tecla de juego sin reabrir eso.

**Renombrar los tokens** (`brass` a `accent`, `--laton` a `--acento`). Sería lo
honrado con el color que ahora llevan. Se descarta hoy por lo mismo que en el
ADR 0070: son cerca de trescientas sustituciones en ficheros que las fases
siguientes van a rehacer, con tests que leen los nombres de clase, y los nombres
ya decían un papel. Queda como limpieza posible al acabar el rediseño.

**Repintar el arte de píxel con la paleta nueva.** Mantendría una sola paleta. Se
descarta porque el dibujo es una sala con madera y latón, y pintarla de cobalto
la deja sin materiales.

**Nunito también para las cifras.** Una sola familia. Se descarta porque las
columnas de cents y los trastes piden ancho fijo y glifos que no se confundan.
