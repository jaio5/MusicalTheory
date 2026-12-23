# Cómo se escribe aquí

Las reglas de escritura del proyecto: el idioma, los comentarios, la interfaz y
los tests. Vivían en `CLAUDE.md` y salieron de ahí porque ese fichero es el mapa
—enruta, no explica— y estas cincuenta líneas eran la mitad de lo que lo hacía
crecer.

**Casi todo lo de aquí lo vigila un test.** Cuando se dice «lo comprueba
`coherencia.test.ts`», no es una recomendación: es que romperlo pone la
construcción en rojo.

## El idioma

- **Todo en español**: código comentado, tests, documentación y commits.
- Los comentarios explican **por qué**, no qué. Lee un fichero vecino antes de
  escribir uno nuevo: el repositorio es consistente en esto.
- **Los identificadores, según la capa.** `core/` y `audio/` van en inglés
  —`CapturedChord`, `degreesFor`, `chordsOfRecording`— y `ui/`, `state/` y
  `server/` admiten español —`ANCHOS`, `elegirTema`, `versionesSinIA`—. No es un
  capricho: en `core/` no hay ni un identificador castellano entre sesenta, y
  meter uno crea trampas como tener `MAX_SECCIONES` (4) al lado de `MAX_SECTIONS`
  (12).
- Notas en cifrado anglosajón —C, D, E—, y cada tonalidad decide sostenidos o
  bemoles según su sitio en la rueda.
- Commits: `tipo(ámbito): frase en minúscula y sin tildes`, contando el efecto que
  se nota. Ejemplo real: `fix(mastil): se ve entero al abrirlo, sin arrastrar nada`.

## La interfaz

Se lee **a un metro y con las dos manos ocupadas**. De ahí sale casi todo lo
demás: nada por debajo de 12 px, **44 px de alto en todo lo que se pulsa**,
diagramas grandes, y el significado de un color al lado del color.

- **Los controles de formulario son tres y solo tres**: `ui/Field` para elegir una
  opción, `ui/Disclosure` para abrir un bloque y `ui/TextField` para escribir.
  Ninguno se escribe a mano —lo vigila `coherencia.test.ts`, **sin excepciones**: un
  `<input>` o `<textarea>` fuera de `ui/TextField` falla—, porque así salieron
  cinco pintas distintas. El campo de texto estuvo suelto en catorce sitios y lo
  que la copia escondía era peor: **ninguno llegaba a los 44 px**. El ancho se pide
  (`completo`, `auto`, `crece`); heredarlo llenaba una barra de herramientas con un
  desplegable de un dígito y doce rem.
- **En `WorkHeader`, el rótulo y su línea comparten fila.** La línea va con base
  cero (`flex-1 basis-0 truncate`) y no solo con `min-w-0`: `flex-wrap` decide
  dónde parte **antes** de encoger a nadie y mira el tamaño natural del texto, así
  que una frase de trescientos píxeles al lado de un rótulo de ochenta se bajaba y
  se quedaba una fila entera para ella. En componer eso eran 153 px de 640 en un
  teléfono —casi una cuarta parte de la pantalla— para decir dónde estás.
- **Toda pantalla entra por `ui/Screen`** —o por `WorkHeader` si es de taller— y
  ninguna se escribe su propio ancho, relleno ni `h1`. Lo vigilan dos tests que
  leen los ficheros (`app/screens/coherencia.test.ts`), porque la coherencia solo
  se ve en conjunto. **El ancho se pide entre dos**: `lectura` para el texto seguido
  y `completo` para el resto, con `aside` si algo acompaña a la derecha. La caja
  es `max-w-pantalla` con `px-margen`, y llena el ancho
  ([adr/0073](./adr/0073-las-pantallas-llenan-el-ancho.md)).
- **Dentro de la aplicación, la cabecera es la compacta**: `Screen` con
  `cabecera="compacta"` pinta la misma franja que `WorkHeader`, con la vuelta, el
  `h1`, una línea y la acción. **El titular de 48 px es para lo que se lee como un
  documento** —las páginas legales— y para la portada, que no pasa por `Screen`.
  El repaso cuelga del camino y abría con un titular de 48 px mientras el camino
  decía «Aprender» a 18: dos pantallas del mismo nivel a tres tallas de distancia.
  `coherencia.test.ts` sabe qué pantalla lleva cuál
  ([adr/0142](./adr/0142-menos-chapa.md)).
- **Un apartado es su título, sin raya.** `Section` llevaba una línea detrás de
  cada `h2`, y lo que hacía ya lo hacen los dos ritmos de hueco de `Screen`.
- **Los 44 px valen también para lo redondo.** Los tres controles de formulario los
  cumplían desde que existen, pero los botones sin texto no pasan por ellos y nadie
  los miraba: el conmutador de tema y los dos de la cuenta medían 36 px y el de
  grabar 32, los tres al lado de uno de 44 en la misma barra, y los enlaces de la
  barra de pantallas se quedaban en 26 a partir de los 768 px, que es donde esa
  barra entra. Se piden con `size-tap`, que es el mismo `--spacing-tap` que
  `min-h-tap`, y lo vigila `coherencia.test.ts` leyendo la clase **propia** de cada
  `<button>` y cada `<Link>` —la de dentro no, que un icono de `size-5` está bien—.
- **Los 44 px valen también fuera de la aplicación y dentro de un SVG.** Es donde
  se escaparon: la portada no pasa por `ui/Screen` ni por `ui/Button`, y su barra
  tenía enlaces de veinte píxeles y un «Abrir» de veintiséis; las veinticuatro
  casillas de la rueda de quintas son botones dentro de un `foreignObject`, así
  que ni el test que lee las clases ni nadie las medía, y las del anillo pequeño
  estaban en veintinueve. **Ahora la diana sale de una cuenta y no los radios**:
  36 unidades del lienzo de 260 en los dos anillos —el de dentro se agranda lo
  que su escala le quita—, que es lo máximo que cabe sin que se pisen, y lo que
  se ve es un disco más pequeño dentro. En pantalla, la diana mide `36 × ancho de
la rueda / 260`: llega a 44 con una rueda de 318 px, así que **las columnas donde
  vive se miden por ella**: el área de la tonalidad de componer mide 22 rem y no
  baja de 21,5, y la de al lado del profesor no baja de 22,5. Medido: 45 px en el
  banco de componer y en el profesor desde 1024, de 46 a 53 en el repaso, y de 44 a
  50 en un teléfono de 390. **En uno de 320 no puede** (35 a 41): dos anillos de
  doce que comparten ángulo no caben en 288 px con dianas de 44, y es la única
  excepción ([adr/0158](./adr/0158-tres-cabos-del-rediseno-pedir-a-la-vista-un-laton-y-la-rueda-en-44.md)).
- **Con el dedo, lo que se arrastra se sujeta primero (300 ms);
  `touch-action: none` solo en lo que no tiene eje que ceder.** Siete `none` pensados
  para el ratón dejaban la tira de acordes sin desplazarse en un teléfono
  ([adr/0102](./adr/0102-lo-que-se-lee-a-un-metro-se-ve-y-lo-que-se-pulsa-se-sujeta.md)).
- **Lo que se elige leyendo a un metro es un `Chip` de tono `opcion` y tamaño
  `grande`**: 16 px, 58 px de alto y borde `border-strong`. Seis contornos iguales
  en fila se leen como una rejilla, no como opciones.
- **Lo tapado se ve tapado**, con `inert:opacity-50 inert:saturate-50`: la variante y
  no una clase que cambie al hidratar.
- **Un mando se tabula una vez y se recorre con las flechas.** La rueda de
  quintas pedía veinticuatro turnos del tabulador —doce mayores y doce menores—,
  así que entrar en componer con el teclado y llegar a la lista de acordes era un
  viaje. Ahora hay una sola parada —la tonalidad puesta, o el Do de arriba— y las
  flechas hacen el resto: izquierda y derecha giran **dentro de su anillo**, arriba
  y abajo cambian de anillo sin moverse de sitio. Y la rueda deja de ser
  `role="img"` donde se pulsa: los hijos de una imagen son decoración por
  definición, así que veinticuatro botones dentro de un `img` es decir que no hay
  nada que tocar. En la portada, donde no se pulsa, sigue siendo una imagen.
- **Centrar a lo alto se hace con `my-auto` en el hijo, no con `justify-center`
  en la caja que se desplaza.** Es la trampa clásica de flexbox y aquí mordió: con
  `justify-content: center`, cuando el contenido no cabe se sale por los dos lados
  y el desplazamiento no llega a lo que sobra —el navegador ni siquiera lo cuenta
  en el `scrollHeight`—. En un portátil de 640 px con el micro abierto, el medidor
  de señal y los dos avisos del afinador quedaban debajo del borde y **no había
  forma de bajar hasta ellos**. Con el margen automático, se centra cuando sobra
  sitio y se desplaza cuando falta.
- **Se puede saltar a lo que importa.** La primera parada del tabulador es un enlace
  al contenido, oculto hasta que se enfoca. Sin él costaba ocho paradas llegar a
  `<main>`, y se repetían en cada página.
- **La pantalla llega a los cantos, así que hay que apartarse del hueco.** El
  `viewportFit: 'cover'` de `app/layout.tsx` es lo que hace que el tapizado de la
  barra de abajo no muera en una franja del color del sistema; a cambio,
  `env(safe-area-inset-*)` deja de valer cero y `AppShell` lo usa dos veces: abajo
  en la barra de pantallas y a los lados en el marco, para el hueco de la cámara
  con el teléfono tumbado.
- Los iconos son de `ui/icons.tsx`: **emoji no**, que no se tiñen. Y **con
  etiqueta**: un botón que solo lleva dibujo pide `aria-label`, y si además cabe
  el texto al lado, mejor el texto. Se dibuja lo que se reconoce por la forma
  —grabar, parar, cerrar, descargar, tirar— no lo que hay que descifrar.
- **Los títulos van en Fredoka** (`.titular`, que es `font-display` con su peso),
  la misma de la portada y del botón principal, el resto en Nunito y lo que se
  alinea en columna en la Atkinson Hyperlegible Mono. Las tres letras se sirven
  desde el repositorio (`app/fuentes.ts`), para que no dependan del equipo
  ([adr/0070](adr/0070-la-sala-encendida.md),
  [adr/0201](adr/0201-recreo-la-interfaz-se-lee-como-un-juego.md)).
- **Los cifrados de la partitura van en la letra de los títulos** (`font-display`, la
  del ensayo y de «A dónde ir»), a 22 px en pantalla, no en la mono: encima de un
  compás se leen, no se comparan dígito a dígito. El cuerpo es `CIFRADO_PX / escala`
  para que una hoja ancha no los convierta en carteles
  ([adr/0119](adr/0119-la-partitura-llena-su-hueco-y-el-lienzo-se-parte.md)).
- **El muñeco del profesor flota solo desde `lg`**, sobre el camino, que le deja su
  ancho a la derecha y su alto abajo (`features/learn/LearnPath.tsx`). Por debajo no
  flota: tapaba el final de los títulos, y al profesor se llega por la barra
  ([adr/0284](adr/0284-el-muneco-flota-solo-donde-cabe-al-lado.md)). **En la lección
  no flota**: se sienta en la hoja de respuesta, y «¿Te lo explico?» trae al
  profesor debajo del paso.
- **Una columna que se desplaza lo dice fundiendo el borde por el que sigue**
  (`hay-mas-abajo`, hermana de `hay-mas-al-lado`): la lleva «Qué poner ahora».
- **Fallar dice cuál era la buena, entre comillas**: «La buena era «X».»
  (`ui/HojaDeRespuesta`).
  La buena puede ser una nota, un acorde o una frase entera, y pegada a «Era» salía
  «Era La sube un semitono».
- **Una lección se monta con las piezas de `ui/`, y ninguna corrige.** La barra
  de arriba es `ui/BarraDeLeccion` (un `progressbar` que dice «Paso 3 de 7»); la
  de abajo, `ui/HojaDeRespuesta`, que enseña la acción —`ui/Comprobar`— mientras
  se contesta y, al comprobar, **sube tapando la barra y no la pregunta**: verde
  con círculo al acertar, granate con rombo al fallar, el porqué al cuerpo,
  «Continuar» siempre en el mismo sitio y con el foco, y la región viva montada y
  vacía desde el principio. «Comprobar» no nace apagado: sin respuesta va en
  contorno y dice qué falta. Cada tipo de ejercicio es una pieza de
  `ui/ejercicios/` —`OpcionMultiple`, `VerdaderoOFalso`, `LeerPentagrama`,
  `Ordenar`, `Emparejar`, `DictadoRitmico`— que lleva lo elegido por props y avisa
  de cada cambio; **lo bueno lo decide el dominio** y llega en `corregida`. Lo que
  se toca para construir es `ui/Ficha`, una tecla con el canto grueso, y **es un
  botón siempre**: ordenar se toca para poner y quitar, y arrastrar es un extra
  del ratón (WCAG 2.5.7); con el teclado, las flechas mueven la ficha, y en
  emparejar cada columna es una parada del tabulador. La pareja se ve por un
  número, no por un color. Las opciones se eligen también con 1-4, y la tecla
  (`.tecla`) solo se pinta donde hay ratón (`pointer-fine`). **Un paso se pinta de
  una sola manera**, `features/learn/pasos/PasoDeLeccion`, en la lección, el repaso
  y la práctica; el mástil donde se marcan notas es la primera posición, del aire
  al cuarto traste, con las casillas sin nombre: es la respuesta.
- **La racha es una válvula que se calienta** (`ui/ValvulaDeRacha`, de píxel: fría,
  tibia, naranja y blanca de calor), **la semana son siete pilotos**
  (`ui/SemanaDePilotos`: encendido, aro para hoy sin hacer, apagado y un punto para
  lo que falta por llegar, cuatro formas). La insignia es `ui/Insignia`, que trae
  su canto y su versión sin ganar. El ritmo de un dictado se escribe
  en una línea con `PentagramaDeRitmo` y cada ficha lleva su `FiguraRitmica`, los
  dos de `ui/Pentagrama` y con las medidas de `ui/grabado`.
- **La monoespaciada es para lo que se alinea en columna, no para la interfaz.**
  Notas, cifrados, cents, hercios, compases, XP, un correo: cosas que se comparan
  dígito a dígito o que crecen y encogen sin descolocar lo de al lado. Todo lo
  demás va en la sans.

  Esta regla llegó tarde y costó cara. La monoespaciada se había extendido a la
  navegación, a las pastillas, a los rótulos de apartado, a los botones y a los
  enlaces de vuelta —cerca de cien sitios—, y con ella la aplicación entera se
  leía como la salida de un terminal: media pantalla en letra de máquina de once
  píxeles. Los rótulos de apartado, además, iban en **versalitas con separación**
  —`font-mono text-xs tracking-widest uppercase`, escrito a mano en diecinueve
  ficheros—, que es la combinación más rápida que hay para que algo parezca un
  panel de administración de hace diez años. Ahora hay una sola clase, `.rotulo`,
  y es la sans a 12 px con peso.

  Lo que sí conserva la mono es el **contenido** de una pastilla cuando _es_ un
  dato: se pasa `font-mono` desde donde se usa, que es una decisión por sitio y no
  por componente.

- **Un estado vacío no es una frase gris en medio de la nada.** Se pinta con
  `ui/Vacio`, que pide tres cosas: un dibujo —para que el hueco parezca a propósito
  y no un fallo de carga—, un título con lo que falta, y **la acción**. Pedir sin
  ofrecer dónde es la manera más corta de dejar a alguien parado: componer decía
  «elige una tonalidad en la rueda» en mitad de setecientos píxeles de negro, con
  la rueda al lado sin parecer pulsable. Dos tamaños: el `normal` es el que ocupa
  una pantalla y el `discreto` el que va al final de una columna que ya tiene
  contenido, donde el grande dejaba la acción por debajo del pliegue. **El texto
  no pasa de veinte palabras** y lo cuenta su test: dice qué falta y dónde se pone,
  no cómo funciona la pantalla. «La canción está en blanco» llevaba cuarenta.
- **El relieve, solo donde se mira** ([adr/0142](./adr/0142-menos-chapa.md)).
  Llevan tarjeta **la hoja de la partitura, los diagramas de acorde, las cuerdas
  del afinador y las tarjetas de plan**, que son lo que se compara: cosas que se
  miran de cerca como piezas. **Una lista no es un montón de tarjetas** —«Para
  empezar», «Cómo funciona», «Lo que funciona sin cuenta», los cursos del camino—,
  ni la presentación de una unidad es una tarjeta alrededor de un texto: eso va
  sobre el fondo, separado por el hueco. Componer y el camino llegaron a ser tres
  columnas sobre el mismo negro, y la respuesta fue relieve en todo; el exceso
  contrario es igual de plano, porque cuando todo es una pieza nada lo es.
- **Nunca una tarjeta dentro de otra.** El `.hueco` dentro de una tarjeta sí, que
  es su papel —el sitio donde se trabaja dentro de la pieza—; una `superficie`
  dentro de otra no. Lo vigila `coherencia.test.ts` con el analizador de
  TypeScript, dentro de cada fichero, y cuenta `ui/Panel` como tarjeta.
- **Y un panel puede callarse el rótulo.** `ui/Panel` con `rotuloOculto` deja el
  título como nombre de la región y se ahorra la franja: el afinador vive en una
  pantalla que se llama «Afinar», y encima del aparato ponía otros cuarenta y
  cuatro píxeles con la palabra «Afinador». Eso es chapa, no información.
- **Un solo botón con el color de la acción por pantalla**, a la vista. Lo demás
  va en el discreto o en un enlace; la portada lleva uno por tramo. No lo vigila
  un test: se cuenta en el navegador
  ([adr/0204](adr/0204-una-accion-principal-por-pantalla.md)).
- **Un botón que trabaja lo dice, y no solo con el rótulo.** `cargando` en
  `ui/Button` pone la ruedecilla y marca `aria-busy`. Hace falta porque lo que más
  tarda aquí son las llamadas al modelo, que se pasan varios segundos: cambiar el
  texto a «Pensando…» y nada más deja dudando de si se ha pulsado. La ruedecilla
  va con `motion-safe`, así que quien pide menos movimiento no ve un arco parado
  —la regla global congela toda animación a 0,01 ms—; le queda el rótulo, que dice
  lo mismo.
- **Y mientras trabaja no se apaga: deja de hacer caso.** `cargando` lo marca
  `aria-disabled` e ignora el clic —también el Intro que envía el formulario—, pero
  no le pone `disabled`. Un botón que se apaga con el foco dentro lo suelta al
  `<body>`, y quien no ve la pantalla pierde el sitio justo después de pulsar. Pasaba
  al entrar, al cambiar la contraseña, al pedir el enlace de la olvidada y en el
  micro de la cabecera. Lo que no es un `Button` y también espera —el micro— usa
  `mientrasTrabaja`, de la misma pieza. **Y cuando lo pulsado desaparece**, el foco
  va a lo que lo sustituye: el aviso de la olvidada, el título de la unidad
  terminada, con `tabIndex={-1}` para no ser una parada más del tabulador.
- **Un botón no nace apagado por lo que falta.** Gris, no dice qué le pasa: se
  pulsa siempre y lo que falta se dice en el campo o con `ui/Aviso`. **Y lo que
  no tiene sobre qué actuar no se pinta**: «Escuchar la canción» y «MIDI» salen
  con el primer acorde, no antes ([adr/0145](adr/0145-lo-que-no-se-puede-hacer-no-se-ve.md)).
- **Lo que corrige no se apaga.** Al contestar una pregunta, las opciones se
  desactivan, y el `disabled:opacity-40` las dejaba todas al cuarenta por ciento:
  la acertada en verde y la fallada en roja son justo lo que hay que leer
  entonces. `ui/Chip` apaga solo lo que ya no dice nada.
- **La acción de una pantalla se ve como una acción.** El candado de plan tenía su
  única salida escrita en un enlace subrayado de doce píxeles, más pequeño que el
  aviso que la pedía. `ui/PlansLink` tiene dos formas y la de botón es la de casa;
  la de enlace se queda para la palabra suelta dentro de una frase.
- **Lo que aparece sin que nadie lo pida se dice solo, y la región va montada
  antes.** Un lector anuncia lo que **entra** en una región que ya estaba; una que
  nace con el texto dentro no se lee en todos. Así que la caja con `aria-live` va
  siempre y vacía, y lo que cambia es el texto de dentro. Lo que lo destapó: el
  copiloto en línea (retirado, [adr/0119](adr/0119-la-partitura-llena-su-hueco-y-el-lienzo-se-parte.md))
  sacaba sus acordes punteados en silencio, y un fantasma en pantalla
  **cambiaba lo que hace `Tab`** —deja de mover el foco y acepta lo propuesto—, así
  que quien no ve la pantalla pulsaba `Tab` para recorrerla y se encontraba cuatro
  acordes metidos en su canción. Si el aviso sale además a la vista, la región es
  la caja de fuera y no una copia escondida: dicho dos veces se oye dos veces.
- **Y una región viva se calla donde estorba**, con `aria-live="off"` y sin
  desmontarla: la del micro de la cabecera no habla durante la toma —se toca contra
  el clic ([adr/0072](adr/0072-la-claqueta-suena-toda-la-toma.md))— ni en el
  afinador, que ya dice la nota con su consejo.
- **El nombre de un control empieza por lo que se ve** (WCAG 2.5.3): la casilla
  que dice «Am» se llama «Am, A menor», no «A menor», o quien la pide por voz
  leyendo la pantalla no la encuentra.
- **El aro del foco va hacia dentro donde la caja recorta** (`-outline-offset-3`):
  el de la casa va tres píxeles por fuera, y un `overflow-hidden` se lo come.

## Los dos temas

**Sin elegir nada, manda el sistema** (`prefers-color-scheme`), también si cambia
con la página abierta. Elegido a mano —en el desplegable de la cuenta, o en la
esquina de la barra si no hay cuentas—, se guarda el claro o el oscuro y manda eso.
El oscuro sigue siendo el de partida: el del servidor y el de sin JavaScript
([adr/0147](adr/0147-el-tema-sigue-al-sistema-y-la-barra-se-queda-con-lo-suyo.md)).

**Los dos comparten el frío del fondo y el acento**: tinta azul y cobalto claro de
noche, hielo azulado y cobalto de día
([adr/0201](adr/0201-recreo-la-interfaz-se-lee-como-un-juego.md), sobre
[adr/0070](adr/0070-la-sala-encendida.md)). Los tokens conservan los nombres de la
sala —`brass` es el acento, y ya no es latón—, y el arte de píxel, sus colores
(`ui/paleta-de-la-sala.ts`). Y de ahí sale la regla que hay que
tener delante al colocar una caja: **subir es acercarse a la luz en los dos
temas** —lo vigila `ui/tokens.test.ts`—. El tema claro iba al revés, con blanco
puro abajo y grises cada vez más sucios encima, o sea que cuanto más importaba una
caja, más apagada se veía ([adr/0026](adr/0026-el-blanco-hielo.md)).

**El fondo es frío y el acento es cálido, y ese contraste es el diseño.** El ámbar
es lo único que tiene temperatura en toda la pantalla, y es eso lo que lo hace
visible sin subirle la saturación. Cuando el fondo era negro cálido, la aplicación
entera caía en el mismo cuarto de la rueda de color y el acento solo destacaba por
claridad, que es la mitad del trabajo que tiene que hacer un acento. Vale para los
dos temas: en claro, el gris frío hace el mismo papel que el grafito.

**Los nombres de los tokens vienen de un amplificador que ya no está.** `brass`,
`oxblood` y `tube` salieron de la idea original —uno de válvulas visto de noche— y
se quedan, porque lo que nombran no es un color sino un papel: el acento, lo que va
mal y lo que va bien. Ningún componente sabe qué tema hay puesto ni de qué color es
`brass` hoy.

Los nombres de los tokens no cambian entre uno y otro —`brass` es «el acento»
valga lo que valga—, así que ningún componente sabe qué tema hay puesto. Pero un
color nuevo se comprueba en los dos fondos.

**Un color con el que se escribe tiene que llegar a 4,5:1** sobre los tres fondos
—`background`, `surface` y `surface-alta`—, y lo comprueba `ui/tokens.test.ts` en
los dos temas. La regla se escribió tarde: el tema claro se hizo con ella delante
—el dorado bonito de las paletas se descartó por no llegar sobre blanco— y al
oscuro, el de partida (sin preferencia manda el sistema, adr/0147), no se le pasó la misma vara. Su rojo daba
**2,26:1** y era el color de veinticuatro mensajes de error.

De ahí sale la otra mitad, que el sistema ya seguía sin tenerla dicha: **los
colores van en pares y el papel está repartido**. `oxblood` y `tube` rellenan
—el tapizado del botón de escuchar, la barra de lo que llevas hecho— y
`oxblood-bright` y `tube-bright` son los que se leen; `brass-dim` es adorno y no
es ninguna de las dos cosas. Que no se escriba con los tres primeros lo vigila
`app/screens/coherencia.test.ts`, porque si no la excepción sería una puerta
abierta: un `text-tube` y ya hay un texto por debajo del mínimo con los dos
guardianes en verde.

**El código de tres estados lleva forma, no solo color.** Aquí hay dos códigos que
usan verde, ámbar y rojo —si un acorde entra en la tonalidad, y qué papel armónico
tiene— y verde contra rojo es justo la pareja que no distingue la deficiencia de
color más común, que le pasa a uno de cada doce hombres. Se dibuja con `ui/Marca`:
**círculo lleno, anillo y rombo**, y así la marca se lee sin ver el color. Que
nadie vuelva a pintar el punto a mano lo vigila `ui/tokens.test.ts` leyendo los
ficheros.

Las aplicaciones que se apoyan en el color para esto lo resuelven por el otro
lado: [Hooktheory](https://www.hooktheory.com/support/hookpad) envía cinco
paletas, dos de ellas pensadas para daltonismo, y Yousician tiene un interruptor
en ajustes. Con forma sale más barato y no hay nada que configurar ni una paleta
más que mantener en dos temas.

**Lo que se elige una vez se pliega en cuanto está elegido.** La tonalidad y la
afinación se tocan al empezar y no se vuelven, así que abiertas se comen la parte
alta de la pantalla —que es donde tiene que estar lo que se mira mientras se
toca—. Se abren solas mientras falten, con `abierto` de `ui/Disclosure`, y se
cierran a una línea que dice cuál está puesta. Lo usan componer, la unidad, el
afinador y el profesor.

**Y si debajo hay algo que crece y no se desplaza, lo que se abre flota en vez de
empujar** —`flotante` de `ui/Disclosure`—. Empujando hay que repartir el alto
entre los dos y no hay reparto bueno: si la barra no cede, a lo de abajo le tocan
cero píxeles; si cede, la rueda de quintas se queda **cortada por una recta**, que
no se lee como «hay más» sino como que algo se ha roto. Flotando no hay nada que
repartir —la rueda sale redonda y el lienzo no pierde un píxel— y es el mismo
trato que ya tenía el cajón de herramientas de componer. Donde debajo hay una
columna que sí se desplaza —el afinador, el profesor— empujar está bien y no hace
falta.

**Y el panel se reparte en fila en cuanto hay ancho.** Apilado, lo que acompaña a
la rueda son otros doscientos treinta píxeles y obligaba a desplazar incluso en un
escritorio con sitio de sobra a los lados; en fila la altura la pone la rueda sola.
De paso, el tope del panel **no le reserva sitio a la barra de herramientas, la
tapa**: mientras eliges tonalidad esa fila no sirve para nada, y reservarle sus
sesenta y un píxeles era justo lo que dejaba la rueda cortada en un teléfono.

**La profundidad se pide por su nombre**: `.superficie`, `.superficie-alta` y
`.superficie-viva` en `globals.css` —fondo, borde, radio, filo de luz y sombra en
una clase—. Nada de cajas con `border` suelto: un tema oscuro sin relieve se lee
plano, y lo que da modernidad es que se note qué está encima de qué.

**Y un panel necesita que el fondo de debajo no sea el suyo.** `.superficie` es
casi blanco en el tema claro, así que puesto sobre una franja blanca se queda
dibujado por su borde y no se eleva. Le pasó a la portada al alternar franjas: el
que manda en el reparto no es el orden de las secciones, es **lo que llevan
dentro**. No lo vigila ningún test; se ve mirando la página.

## La paleta cerrada y las piezas del sistema

**Dieciséis colores, los de la sala de la portada, y ninguno más**
([adr/0070](adr/0070-la-sala-encendida.md)). Todo lo que sale en pantalla se puede
pintar con ellos y la escena de píxel se pinta con ellos. Un tono de la paleta de
Tailwind —`bg-black/55`, `text-white`, un `bg-red-500`— o un color entre corchetes
lo caza `coherencia.test.ts`. Para un matiz, la opacidad de un token
(`bg-brass/20`) o `color-mix` en `globals.css`.

- **`night` y `bulb` son la sala, que no cambia con el tema**: el velo de detrás de
  un `popover` (`backdrop:bg-night/50`) y lo que va encima de la escena. No son un
  negro y un blanco para usar a gusto: en el tema claro, un `bg-night` en mitad de
  una pantalla es un agujero.
- **Lo que está puesto lleva su piloto** (`.piloto`): una luz de latón encendida
  debajo. La pantalla en la que estás, la pastilla marcada, la opción elegida. El
  latón **relleno** es solo para la acción; si algo puesto se rellena de latón, se
  confunde con el botón de al lado. El piloto no sustituye a `aria-pressed` ni a
  `aria-current`: quien pone la clase pone el atributo.
- **Y el latón relleno es `ui/Button`.** Un enlace con pinta de botón lo pide con
  `estiloBoton`, nunca con `bg-brass` escrito a mano: así salieron tres botones
  principales con estilos que ya divergían. `coherencia.test.ts` busca latón macizo
  con la letra del fondo encima en cualquier cadena, y latón macizo en un
  `<button>` o un `<Link>`; se libra solo el salto al contenido
  ([adr/0142](./adr/0142-menos-chapa.md)).
- **El botón tiene canto**: `canto-acento` el principal y `canto` los demás, una
  sombra dura por debajo que se acorta al pulsar
  ([adr/0201](adr/0201-recreo-la-interfaz-se-lee-como-un-juego.md)). Lo pone
  `ui/Button`; nadie lo escribe a mano.
- **Un solo sistema de radios**: `rounded-md` (12 px) para todo mando —un botón, un
  campo, una pastilla—, `rounded-lg` (18 px) para las tarjetas, y `rounded-full`
  solo para lo que es un círculo: un botón de icono de `size-tap`, un piloto, el
  avatar. `rounded-sm` es para lo que se dibuja pequeño dentro de otra cosa —una
  tecla de atajo, una nota— y `rounded-xl` para la escena de la portada. **Una
  pastilla redonda con texto no existe**: es un mando o un rótulo, y los dos van a
  12 px. Lo vigila `coherencia.test.ts`.
- **Cuatro profundidades y no más**: el fondo, `.superficie` para lo que se
  consulta, `.superficie-alta` para lo que se mira primero o flota, y `.hueco` para
  lo hundido dentro de una tarjeta —un dial, un pentagrama, la caja donde cae lo que
  tocas—. `.superficie-viva` es la alta encendida: lo de ahora, una por pantalla.
- **`.ventana-pixel` es solo para lo que dice el profesor.** Es el cuadro de
  diálogo de una consola de dieciséis bits, con las esquinas a escalones; puesto en
  cualquier tarjeta deja de decir quién habla. Ocupa `2 × --px` más por cada lado.
- **Una tarjeta entera que se pulsa lleva `.tarjeta-pulsable`**: sube dos píxeles y
  enciende el borde. Una que no hace nada no se mueve al pasar por encima.
- **Una pantalla tiene dos ritmos**: más aire entre la cabecera y lo primero que
  entre dos apartados, y más entre dos apartados que dentro de uno. Lo pone
  `ui/Screen`; dentro de un apartado, `gap-3` a `gap-4` entre piezas y `gap-6` a
  `gap-8` entre grupos.
- **La escala de letra tiene cinco escalones con nombre**: `text-fluid-title` para
  el título de una pantalla, `text-fluid-subtitle` para su línea,
  `.titulo-apartado` para un apartado, el cuerpo a 16 px y `.rotulo` a 12 px para
  nombrar una caja —nunca un trozo de página, ni en mayúsculas—.
- **Lo que se lee seguido va al cuerpo, ni a 14 px ni a 12.** `text-sm` llegó a
  estar en ciento noventa sitios, y en `/planes` dieciocho de veintitrés párrafos
  iban así: la letra más pequeña para lo que más se lee. Un párrafo, una lista, una
  definición o una caja con `max-w-prose` no llevan `text-sm`, `text-xs` ni un
  tamaño entre corchetes, y lo vigila `screens/coherencia.test.ts`. Los 14 px son
  **de los mandos** —el botón y la pastilla compactos, el segmentado, la
  navegación—, y los pone su componente
  ([adr/0122](adr/0122-lo-que-se-lee-va-al-cuerpo.md)). `text-xs` entró después,
  cuando en `/aprender` había 545 palabras a 12 px frente a 139 a 16
  ([adr/0142](adr/0142-menos-chapa.md)): lo que es texto corrido sube al cuerpo **o
  desaparece**. Los ficheros que aún lo tenían van en una lista del test que solo
  puede encoger.
- **Un precio va en la letra de los títulos con `tabular-nums`**, no en la mono: la
  mono espaciaba «4,99 €» letra a letra. Y lo que no es un dato no va en la mono
  aunque ocupe su sitio: «sin configurar» donde iría un correo es una frase.
- **Lo que se mueve al llegar es la cabecera de la pantalla, y nada más**
  (`.entra-pantalla`, en `ui/Screen`). Una cascada de tarjetas entrando cada vez
  que se cambia de pantalla es esperar. Lo que responde a algo usa la curva de la
  casa, `ease-salida`, y las duraciones de `--duracion-*`.

**Una clase de `@layer components` no admite variantes.** `hover:filo-luz-alto`
estuvo meses en el botón principal sin generar nada, porque en Tailwind v4 solo lo
que se declara con `@utility` acepta `hover:` o `md:`. Si una pieza de
`globals.css` se va a pedir con variante, va en `@utility`; si no, en
`@layer components`. No falla nada: simplemente no ocurre.

## Un ejemplo escrito en un comentario es una clase de verdad

Tailwind v4 escanea **los comentarios** igual que el código: de `.ts`, de `.tsx` y
del propio CSS. Escribir ahí algo con pinta de utilidad genera esa utilidad.

Costó las nueve pantallas. Un `shadow-[var(--` con puntos suspensivos dentro,
puesto como ejemplo dentro de un comentario de un test, se convirtió en una regla
con `--tw-shadow: var(--...)`, que no es CSS válido: **la hoja entera dejó de
compilar y la aplicación devolvió 500 en todas partes con los 2.174 tests en
verde.** Ningún test toca la hoja compilada, así que ninguno lo vio.

La regla es: un ejemplo dentro de un comentario **o es una clase que se pueda
generar, o no se parece a una**. Nada de utilidades a medias ni con puntos
suspensivos dentro de los corchetes.

Y quien lo caza es `pnpm build`, que compila la hoja de verdad. Si tocas estilos
—o comentarios que hablan de estilos—, pásalo antes de dar nada por terminado.

## El movimiento

**Lo que depende del scroll se hace con `animation-timeline`, no con
JavaScript.** Es lo que evita el rodeo entero de un `IntersectionObserver`: para
que algo aparezca, un observador tiene que pintarlo invisible primero, y eso deja
media página en blanco en un navegador sin JavaScript. Y degrada solo: donde no
está soportado, la duración es `auto` —que computa a cero— y con `both` el
elemento se queda en el último fotograma, o sea visible. No hace falta un
`@supports`.

**Quien pide menos movimiento no recibe ninguno, y eso incluye el retardo y la
línea de tiempo.** La regla de `prefers-reduced-motion` anula las cuatro cosas:
duración, repeticiones, transiciones y —desde
[adr/0026](adr/0026-el-blanco-hielo.md)— `animation-delay` y `animation-timeline`.
Las dos últimas hacían falta porque sin ellas apagar el movimiento apagaba el
contenido: un trozo con 240 ms de retardo se queda transparente ese cuarto de
segundo, y una animación atada al scroll no la mueve una duración de 0,01 ms, así
que se queda en el primer fotograma para siempre.

Por eso **lo que se mueve, se mueve con CSS**: una transición la frena esa regla
sin preguntar nada. La rueda de quintas giraba con GSAP, que escribe el transform
él mismo y se la saltaba, y había que acordarse de preguntar en `ui/motion.ts`;
ahora es una transición y GSAP ya no está
([adr/0057](adr/0057-la-rueda-gira-sin-gsap.md)). `prefersReducedMotion` queda
para lo que decide desde JavaScript si se mueve —la escena de la portada, la
mascota—.

**Lo que es de píxel se mueve a saltos y a múltiplos enteros.** La mascota y la
escena de la portada son dibujos de píxel, y un píxel a medio camino entre dos
posiciones no existe: el navegador lo pinta repartido entre las dos y sale
borroso. Así que ahí no hay curvas ni escalas: `step-end` o `steps()` para cambiar
de fotograma, desplazamientos de un número entero de píxeles del dibujo y el
tamaño a un múltiplo entero, que en la portada elige una consulta de contenedor
([adr/0068](adr/0068-la-mascota-es-de-pixel.md),
[adr/0069](adr/0069-la-portada-es-una-escena-de-pixel.md)). Por eso la escena no
lleva `entra`, como el resto del encabezado: su desplazamiento de 0,75 rem la
movía por fracciones de píxel.

**El arte de aprender es la sala en pequeño, y sale de un script**
(`arte/aprender/build.py`): una viñeta por curso (`ui/Vineta`, que exporta
`Viñeta`), una insignia por medalla (`ui/Insignia`) y la celebración de un segundo
(`ui/EscenaDeCelebracion`). Es **PNG con paleta y con los colores de `tokens.ts`,
ni uno más** —`ui/arte.test.tsx` lee la paleta de cada imagen—, de noche en los dos
temas como la portada, y se pinta como fondo a una `escala` entera con
`.pixel-arte` (`ui/arte-de-pixel.css`), así que solo se descarga lo que se pinta.
Cada viñeta es su imagen, de unos dos kilobytes; las quince insignias, una hoja.
**La celebración es la sala en PNG y el profesor en SVG encima**, con los
`--mascota-*` del oscuro: se mueve con `steps()` y a píxeles enteros, una vez, y
lo quieto es el final —con movimiento reducido sale ya encendida—. Las caras de la
lección son `gesto` en `ui/Mascota` (`contenta`, `pensando`, `celebrando`): un
fotograma quieto cada una, sin parpadeo; si tiene que saltar, lo mueve quien la
pone. Cambiar un dibujo es cambiar el script y ejecutarlo; con `--muestra` deja la
hoja de contacto en los dos fondos.

**En la lección se mueven cuatro cosas y nada más**, todas en `globals.css` y solo
con movimiento aceptado: la barra crece deslizando su tira
(`.barra-leccion-relleno`, la curva de la casa), la hoja de respuesta sube
(`.hoja-sube`, 180 ms), la opción buena salta dos píxeles (`.salto-pixel`) y la
elegida mala tiembla tres a cada lado dos veces (`.temblor`). Las dos últimas, y el
filamento de la racha al encenderse (`.valvula-calienta`), son de píxel y van con
`step-end` o `steps()` y a píxeles enteros; lo vigila `ui/tokens.test.ts`. Con
menos movimiento, la hoja aparece ya arriba y la barra salta a su sitio. La
celebración y el arte son aparte (`ui/arte-de-pixel.css`).

**El encabezado de la portada es un escenario oscuro en los dos temas**
([adr/0071](adr/0071-la-sala-va-a-sangre-detras-del-titular.md)): la sala va a
sangre y el titular se escribe en su pared. Lo que va dentro lleva
`.escenario-oscuro`, que vuelve a declarar las variables del oscuro, así que se
escribe con las clases de siempre —`text-text`, `bg-brass`— y no con `bulb` a mano.

Y una de las de media hora: **`color-scheme: dark` en `:root`** es lo que hace que
el navegador pinte en oscuro lo que dibuja él y no nosotros —la lista de un
`<select>`, la barra de scroll, el cursor—. Sin esa línea aparecen parches blancos
que no se arreglan con ninguna clase de Tailwind.

## Los tests

- Vitest corre en **entorno `node` por defecto**. Un test que necesite DOM lleva
  `// @vitest-environment jsdom` en la primera línea.
- `include` es `src/**/*.test.ts(x)`: los tests viven al lado del código.
- **Lo que mide tiempo de reloj va en un `*.reloj.test.ts`**: que algo tarde menos
  de tantos milisegundos, o que dos caminos tarden lo mismo. Corren en su propio
  proyecto de Vitest, después del resto y un fichero cada vez, y sin la cobertura
  ([adr/0121](adr/0121-la-base-de-los-tests-se-migra-una-vez-y-el-reloj-corre-aparte.md)).
  Mezclados con los demás medían la carga de la máquina. `tarda`, en
  `core/cronometro-para-tests.ts`. Si uno falla, es una regresión, no ruido.
- **Las consultas se prueban contra Postgres**: PGlite, dentro del proceso
  (`server/db/para-tests.ts`), con la base migrada una vez por pasada
  (`vitest.base-de-prueba.ts`). La integración continua pasa además esos ficheros
  contra un Postgres de verdad y con el rol de la aplicación, que PGlite no puede
  probar.
- **Los tests que leen ficheros son a propósito.** `coherencia.test.ts` y
  `prompts.test.ts` comprueban cosas que solo se ven en conjunto —que ninguna
  pantalla se escriba su propio ancho, que ninguna ruta gaste cupo por su cuenta—.
  Son feos y han cazado lo que ningún test unitario podía.
- **La cobertura está en el cien por cien y el tope lo exige** (`vitest.config.ts`,
  `pnpm coverage`). No es una cifra para presumir: es lo que convierte «esto no
  puede pasar» en algo escrito. Bajar de ahí significa una de dos cosas —falta una
  prueba, o falta explicar por qué esa rama no puede darse—, y las dos se arreglan
  antes de dar nada por terminado. Las pruebas de reloj no corren con la cobertura
  puesta —medir tiempos con el instrumentador encima no mide nada—, así que
  `pnpm test` y `pnpm coverage` son dos comprobaciones distintas.
- **Una rama que no puede darse se quita; si no se puede quitar, se marca.** Lo
  primero casi siempre se puede: preguntar por la longitud de una lista y luego por
  su primer elemento deja una rama muerta, y juntarlas en una la borra. Cuando lo
  que sobra es una comprobación que **TypeScript exige y la realidad no** —que una
  `ref` está montada, que una escala tiene notas—, va un `/* v8 ignore next */`
  **con su razón detrás del `--`**, nunca a secas. Un `ignore` sin motivo es una
  línea que nadie volverá a mirar.

  Y antes de marcar, mirar si la función puede dejar de devolver nulo: `casillaEn`
  en `arrange/MelodyLane.tsx` lo hacía, y sus tres llamantes comprobaban un nulo
  que tampoco podía llegar. Hacerla total borró cuatro ramas muertas de un golpe.

  **Sobre una expresión, `next` no marca nada: hay que usar `start` y `stop`.** Un
  `?? 'la canción'` en mitad de una plantilla, o un `drag?.x ?? 0` dentro de un
  `style`, siguen saliendo sin cubrir con el `/* v8 ignore next */` justo encima,
  porque la rama no queda en la línea del comentario. Encerrarla entre
  `/* v8 ignore start -- razón */` y `/* v8 ignore stop */` sí. `next` se queda
  para sentencias enteras: un `if` de guarda, un `return` temprano.
