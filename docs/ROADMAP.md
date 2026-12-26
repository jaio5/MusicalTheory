# Lo que falta

**Ordenado por lo que impide usarla a diario**, no por lo que falta para
publicar. Hoy esto corre en un equipo y lo usa una persona; lo comercial está
recogido aparte, en [PARA-PUBLICAR.md](./PARA-PUBLICAR.md), y no se mezcla con
esto para no confundir lo que estorba hoy con lo que hará falta algún día.

Lo que ya se hizo, en [HISTORIA.md](./HISTORIA.md). El porqué de cada decisión,
en [adr/](./adr/).

## En corto

Repasado el 23 de diciembre de 2026. El detalle de cada cosa está más abajo, en su
apartado.

**Lo que solo puede hacer quien la usa, o alguien de fuera:**

- **Tocar con una guitarra de verdad, en un teléfono y en Safari.** Casi todo lo
  del micro está medido con grabaciones ajenas o con un WAV: faltan tomas propias
  ([MEDIR.md](./MEDIR.md)), el micro de un teléfono y el toque en iOS.
- **Que un músico lea y oiga lo que propone la IA**: los consejos y las variantes
  de «Pregúntale por tu canción», los arranques de una idea, los puentes a otra
  tonalidad y los patrones de la banda.
- **Que la prueben personas**: sesiones y entrevistas, en [VALIDAR.md](./VALIDAR.md).
- **Publicar y cobrar**: Stripe contra el servicio real y la revisión legal, en
  [PARA-PUBLICAR.md](./PARA-PUBLICAR.md) y
  [LEGAL-PARA-REVISAR.md](./LEGAL-PARA-REVISAR.md).
- **Decisiones de precio**: bajar la salida de las ideas de 900 a 300 tokens, o
  subir el tope de un prompt, mueve los cupos de los planes.
- **Material que tiene que venir de fuera**: canciones con sus acordes anotados,
  un sexto corpus escrito por un músico ajeno, preguntas nuevas para el profesor
  y una definición citable de la escala menor mixta.

**Lo que queda escrito aquí y no se cierra sin medir:** las dos piden
grabaciones que el motor no haya visto, y el conjunto ciego de GuitarSet ya está
gastado (adr/0228, adr/0289).

- **Una nota sola, escrita como nota** sin que nadie lo diga, en la toma y en
  diferido. A mano ya se cambia, con «Era una nota suelta».
- **La tablatura del punteo** donde falla lo previsible: arpegios, anclas y
  deslizar por una cuerda.

## El objetivo

Desde el 14 de diciembre de 2026 hay uno solo, y manda sobre el orden de abajo:
**que los músicos aprendan como si jugaran y reciban ayuda para componer, con la
IA en todo lo que ayude y de la manera más fácil para quien la usa.** El punto
fuerte es componer: tocas, la aplicación reconoce lo que tocas y la IA te ayuda a
convertirlo en una canción y a moldearla a tu gusto —seguirla, aconsejarte,
enseñarte variantes, una banda que se suma—, siempre con tu criterio por delante.

Lo que eso pide y todavía no existe:

- **Que un músico lea lo que aconseja.** «Pregúntale por tu canción» lee la canción
  entera, opina, propone variantes y hace nueve correcciones cerradas
  ([adr/0208](./adr/0208-la-ia-lee-la-cancion-entera-y-opina.md),
  [adr/0209](./adr/0209-la-ia-corrige-la-cancion-entera-y-la-aplicacion-lo-hace.md)).
  Está examinada contra `gpt-6-luna` ([MEDIR.md](./MEDIR.md), «4 bis»): en la
  última pasada hace lo pedido en 19 de 19 y la forma en 74 de 75. Lo que el
  examen no cuenta es si el consejo afirma algo falso de la canción o si la
  variante suena mejor: eso se lee y se oye. De veinte peticiones de variante,
  quince trajeron una que pasó el dominio. La pantalla sigue diciendo que es una
  opinión y que puede equivocarse.
- **La tablatura se edita por trastes** sin haberla probado a mano en un teléfono
  ([adr/0210](./adr/0210-la-tablatura-se-edita-por-trastes.md)), y el afinador con
  la nota arriba está medido con un tono sintético en Chromium, no con una guitarra
  ([adr/0212](./adr/0212-escuchando-la-nota-va-arriba-y-las-cuerdas-debajo.md)).
- **Que la conversación siga más de dos veces.** La pregunta siguiente lleva la
  anterior, lo que se contestó y si se puso una variante
  ([adr/0213](./adr/0213-la-pregunta-por-la-cancion-recuerda-la-anterior.md)), y la
  tercera, además, la pregunta de antes
  ([adr/0264](./adr/0264-la-pregunta-por-la-cancion-recuerda-tambien-la-de-antes.md)):
  examinado contra el modelo de pago, la tercera respuesta conserva lo que se
  pidió al principio en 22 de 25 en vez de en 7 de 25. A la cuarta ya no sabe de la
  primera, y solo con canciones que le dejan sitio en su tope. No lo ha leído un
  músico.
- **El profesor ya lee la canción**: si preguntas por ella o por una de sus
  partes, contesta con sus acordes y en qué acaba, escrito por la aplicación y
  sin subir lo que cuesta
  ([adr/0271](./adr/0271-el-profesor-lee-tu-cancion-con-una-pieza-mas-del-menu.md)).
  Dice también la cadencia con la que acaba una parte y qué acordes comparten
  dos
  ([adr/0272](./adr/0272-el-profesor-dice-la-cadencia-y-lo-que-comparten-dos-partes.md)).
  No dice si está bien ni qué cambiar. Contra el modelo de pago, 7 de 7 en una
  pasada con una sola canción. Probado en el navegador, el modelo dejó fuera la
  pieza de la canción en una pregunta y la rellenó en otra: ahora se lee siempre
  y sin la tabla detrás
  ([adr/0273](./adr/0273-la-pieza-de-tu-cancion-se-lee-siempre-y-sin-relleno.md)).
- **Que la forma dé más de sí.** Una
  parte nueva ya la propone, como una variante más que se pone al final
  ([adr/0215](./adr/0215-la-ia-propone-una-parte-nueva-como-una-variante-mas.md)), y
  la forma también: ordenar las partes y cambiar sus vueltas
  ([adr/0216](./adr/0216-la-forma-son-dos-cambios-mas-ordenar-y-vueltas.md)), darle otro papel a una parte y repetirla en otro sitio como una copia ([adr/0241](./adr/0241-la-ia-cambia-el-papel-de-una-parte-y-la-repite.md)). La parte nueva solo trae acordes y una parte no es la misma en dos sitios: la que vuelve es una copia. Examinado contra el modelo de pago ([adr/0268](./adr/0268-la-forma-se-examina-y-ordenar-admite-partes-que-vuelven.md)): 59 de 60 en la última pasada, después de enseñar al dominio a leer una forma con partes que vuelven, que antes no se hacía nunca. Quitar una parte también se pide preguntando, y la frase dice lo que se lleva ([adr/0270](./adr/0270-quitar-una-parte-preguntando.md)): 15 de 15 en el examen.
- **Una banda que toque contigo en el momento.** La de hoy (`core/music/banda.ts`)
  acompaña la canción escrita, con reglas; no escucha ni improvisa. Mirado el 14 de
  diciembre de 2026 qué hay fuera, con búsquedas y sin probar nada: casi todo lo que
  se anuncia como «jam con IA» genera una pista de acompañamiento fija a partir de
  estilo, tonalidad y tempo, que es lo que ya hace la banda de aquí; lo que escucha
  y sigue en directo son modelos de audio que piden un equipo potente y trabajan con
  el sonido, no con símbolos. Antes de decidir nada hay que probarlos.
- **Revisar lo que se promete y ya no cuadra**, empezando por «el audio no sale del
  dispositivo» si una ayuda que valga la pena necesita oírte.
- **Mirar con calma qué hacen bien otras aplicaciones de música** y traerlo: la
  búsqueda de ese día dio sobre todo listas de recomendaciones sin detalle, y no
  sirve para decidir pantallas.

## 1. Que acierte con la guitarra delante

Es lo primero porque todo lo demás cuelga de aquí: si lo que se oye está mal, las
lecciones corrigen mal y las salidas se construyen sobre una semilla falsa.

- **Los acordes de una grabación los lee un modelo propio: hecho el 20 de
  diciembre de 2026**
  ([adr/0233](./adr/0233-los-acordes-de-una-grabacion-los-lee-un-modelo-propio.md)).
  Una red pequeña, entrenada aquí con GuitarSet y Guitar-TECHS, que corre en el
  navegador; las plantillas quedan de respaldo. A ciegas, con una acústica, el
  acorde exacto pasa del 48 al 63 % del tiempo con el micro y del 55 al 64 % con
  la pastilla, la tríada del 57 al 70 % y del 63 al 71 %, y en un punteo ya no
  escribe acordes; con una eléctrica y un guitarrista que no ha visto, 96–97 %
  exacto frente a 93 %. **Lo que falta**: afirma en falso algo más (de 0,6 a 1,0–1,2
  por minuto); no está medido con una guitarra de quien la usa, con un teléfono
  ni con distorsión; lo que se ve mientras se toca sigue saliendo del motor en
  vivo, aunque al parar la toma se relee con el modelo y eso es lo que se escribe
  ([adr/0234](./adr/0234-la-toma-se-relee-al-parar.md)), sin probar con un micro
  de verdad ni en Safari; y con cuatro guitarristas
  de entrenamiento, lo que más subiría la cifra son más grabaciones anotadas. El conjunto ciego de GuitarSet ya se gastó: la próxima medida limpia es con tomas propias. Sin los pesos leen las plantillas, que con guitarras de verdad se quedan en un 60–69 % de la tríada ([adr/0152](./adr/0152-los-acordes-se-miden-con-guitarras-reales-y-el-motor-se-queda.md)).
- **Acertar como los programas que sacan los acordes de una canción** (pedido el
  15 de diciembre de 2026). La vara es otra: canciones grabadas, con la mezcla
  entera, y sus acordes anotados por la comunidad. El banco ya las lee
  (`pnpm canciones:etiquetas`, [MEDIR.md](./MEDIR.md)) y aparta un conjunto ciego
  por el nombre de cada canción. **Falta todo lo demás**: las canciones, que pone
  quien las tiene; la línea base del motor de hoy con ellas, que está hecho para una
  guitarra sola y con voz y piano de verdad escribe bien la tríada el 37 % del
  tiempo; eligiendo solo entre mayores y menores y con el umbral más bajo
  (`PARA_UNA_MEZCLA`) llega al 64 % en el ciego (Winterreise) y **al 90 % con una banda sintetizada y sin voz** (tinyAAM, siete
  canciones ciegas: es el caso fácil, no una cifra de pop o rock). **«Subir un audio» ya lo usa** cuando se dice que suena una canción entera
  ([adr/0214](./adr/0214-quien-sube-un-audio-dice-si-es-una-cancion-entera.md)); los acordes que escribe el programa de
  referencia para las mismas canciones, porque ninguno publica su acierto —el banco
  ya los mide si se dejan en `.lab` (`scripts/motores/de-fichero.ts`)—; y, según
  lo que salga, otro motor que pasar por el mismo banco con `--motor`.
- **Medir con cinco guitarras y tres micros: el script está, faltan las tomas.**
  `pnpm medir:tomas` pasa una carpeta de grabaciones por el motor en diferido y da
  acierto, dudas y «seguro y falso» por acorde, guitarra y micro; el protocolo y el
  umbral —85 % en C, G, D, Am, Em y F, y los fallos con «?»— están en
  [MEDIR.md](./MEDIR.md). Es lo que pide casi todo lo de abajo.
- **Rodaje con guitarra: hecho una vez, el 23 de septiembre de 2026, y lo que
  salió está aquí.** El afinador, bien: afina las seis cuerdas y recupera una
  desafinada media vuelta. Los acordes, no: con C, F, G y Am sueltos **se inventa
  alguno**; rasgueando, falla; una inversión —C/E—, falla; una cuerda que roza, la
  escribía **como si estuviera seguro**; y un punteo de dos notas iguales seguidas
  **se apunta como acordes**. El análisis en diferido arrastra lo mismo.
- **La claqueta: hecha, y suena toda la toma.** Se cuentan dos compases, el clic
  sigue durante la toma y lo apuntado empieza donde cae el compás uno
  ([adr/0072](./adr/0072-la-claqueta-suena-toda-la-toma.md), que sustituye en parte
  al [0053](./adr/0053-la-claqueta-cuenta-y-se-calla.md)). **Lo que queda es
  tocar con una guitarra de verdad**: el acierto de los acordes está medido con
  grabaciones ajenas, no tocando con la claqueta; los retrasos de 40 y 520 ms están calibrados con una guitarra sintética; la latencia
  de entrada del micro no se descuenta. Una nota que cruza la
  barra ya se liga en la hoja
  ([adr/0286](./adr/0286-una-nota-que-cruza-la-barra-se-liga.md)), y **el
  tresillo de corcheas se escribe a mano**
  ([adr/0291](./adr/0291-el-tresillo-de-corcheas-se-escribe.md)): la toma no lo
  reconoce, la IA lo
  lee en semicorcheas —en la tab en texto va en tres columnas con su «3»
  ([adr/0293](./adr/0293-el-tresillo-en-la-tab-en-texto.md)) y al MusicXML sale escrito, con su corchete
  ([adr/0292](./adr/0292-el-tresillo-sale-escrito-en-el-musicxml.md)), leído con alphaTab y sin abrir en otro programa— y no hay tresillo de negras ni de semicorcheas.
- **«Traer punteo» de la hoja ya lee cada análisis**, como la toma de `Tocando`
  (`state/oir-lo-apuntado.ts`): salen los ataques y los silencios. **Sin probar
  con un micro**, y sigue sin cuenta ni claqueta: el compás uno es el instante en
  que se pulsa «Apuntar lo que toco».
- **Una canción empieza de una idea: hecho el 20 de diciembre de 2026**
  ([adr/0231](./adr/0231-una-cancion-empieza-de-una-idea.md)). Con la hoja en
  blanco, «Empezar de una idea» en `Tocando`: una sensación, un estilo o una frase,
  tres arranques que se oyen y uno que se elige, con su tonalidad y su tempo.
  La frase que la lista no entiende la lee la IA para quien tiene el plan de las
  ideas, por la ruta de Ideas. Un arranque de folk va a tres por cuatro y pone
  el compás de la canción
  ([adr/0295](./adr/0295-un-arranque-puede-ir-a-tres-por-cuatro.md)); los demás
  van a cuatro. **Falta** que los oiga un músico.
- **Una grabación que ya tienes se escribe en la canción: hecho el 20 de diciembre
  de 2026** ([adr/0229](./adr/0229-una-grabacion-se-escribe-en-la-cancion.md)).
  «Subir una grabación», en `Tocando`: se lee en el navegador, sale sola si es
  rasgueo o punteo y entra como una toma. **El tempo sale del audio** cuando la
  canción está vacía ([adr/0230](./adr/0230-el-tempo-de-una-grabacion-sale-del-audio.md)):
  a ciegas con GuitarSet, exacto en 79 de 120 tomas y un pariente —mitad, doble,
  tresillo— en otras 32; se dice y lleva «La mitad» y «El doble». **La barra de la hoja de «Tocar» sale de dónde cambian
  los acordes** ([adr/0289](./adr/0289-la-barra-sale-de-donde-cambian-los-acordes.md));
  en una toma de componer el uno sigue siendo el primer sonido. **Falta** el tempo
  de una toma en vivo sin claqueta. Probado con tomas de GuitarSet como fichero, no con una nota
  de voz de un teléfono ni con un MP3 de verdad.
- **La toma se lee sola: hecho el 20 de diciembre de 2026**
  ([adr/0228](./adr/0228-la-toma-se-lee-sola.md)). No se elige rítmica o punteo:
  al parar sale de cuánto de lo que suena lleva nota en el motor de tono, se dice
  como qué se leyó y se cambia con un toque. Con GuitarSet, 116 de 120 tomas a
  ciegas. **Lo que no hace**: una toma que mezcla acordes y punteo se escribe
  entera como una de las dos cosas, y partirla sola se midió y se descartó
  ([adr/0232](./adr/0232-una-toma-no-se-parte-sola-entre-rasgueo-y-punteo.md)); los power chords hay que seguir diciéndolos; y
  no está medido con una eléctrica, con el micro de un teléfono ni con arpegios
  que dejan sonar las cuerdas. Un acorde oído que era una nota
  suelta ya se cambia por ella
  ([adr/0287](./adr/0287-un-acorde-oido-que-era-una-nota.md)), y una nota oída que
  era un acorde, por él
  ([adr/0288](./adr/0288-una-nota-oida-que-era-un-acorde.md)). **Acertar qué acorde es** ha subido con el modelo de
  acordes (adr/0233); medirlo con quien la usa sí pide las grabaciones.
- **El modelo de armónicos está cambiado**
  ([adr/0107](./adr/0107-los-armonicos-se-miden-en-su-serie.md)). Cada armónico se
  mide en su propia serie y no en una tabla, se mira hasta el duodécimo y el bajo
  desempata `Am7` contra `C6`: con dos guitarras de Karplus-Strong distintas y un
  conjunto ciego, la tríada pasa del 60–75 % al 90–99 %, y el La y el Si menor, de
  casi nunca a casi siempre. Con guitarras de verdad da el 60–69 % de arriba: la
  sintética tiene justo los armónicos que se le pusieron. Y una nota sola sigue sin
  separarse de un acorde en diferido: sale como su quinta (`C5`), a veces sin «?».
  En vivo ya no se lee como acorde
  ([adr/0206](./adr/0206-una-nota-sola-no-es-un-acorde.md)); falta que la toma la
  escriba como nota, que un punteo rápido de acústica se reconozca (hoy, un 22 %
  de las ventanas por micro) y llevarlo al diferido.
- **Los power chords se leen bien solo si la toma lo dice** (papel «Power chords»,
  [adr/0205](./adr/0205-una-toma-de-power-chords-solo-busca-quintas.md)). Falta
  medirlo con tomas tocadas de verdad y con distorsión. Una grabación subida se
  relee buscando solo quintas con «Eran power chords»
  ([adr/0297](./adr/0297-una-grabacion-subida-se-relee-como-power-chords.md)),
  probado solo con un sonido sintético.
- **Los umbrales del motor de tono** se ajustaron tras una sola tarde de pruebas.
  Hay medidor para afinarlos con datos, y eso sigue sin hacerse.
- **Las inversiones se leen como el acorde en estado fundamental.** El croma
  olvida la octava a propósito ([adr/0004](./adr/0004-reconocimiento-de-acordes-por-croma.md)),
  así que C/E y C son el mismo vector. **El bajo ya se detecta aparte**
  ([adr/0107](./adr/0107-los-armonicos-se-miden-en-su-serie.md)), pero solo
  desempata. **Escribirlas sí se puede**: un bloque guarda su bajo, se teclea
  `C/E` o se elige en el acorde, y suena, sale en la tablatura y se guarda
  ([adr/0281](./adr/0281-un-bloque-guarda-su-bajo.md)). **Y la IA las lee** al opinar de la
  canción ([adr/0285](./adr/0285-la-ia-lee-el-bajo-de-una-inversion.md)). **Un bajo
  que no es del acorde —`C/D`, `C/B`— también se teclea y se guarda**, como su
  distancia a la fundamental
  ([adr/0299](./adr/0299-un-bajo-que-no-es-del-acorde.md)); ese la IA no lo lee.
  **Y la IA las escribe en sus variantes**
  ([adr/0301](./adr/0301-la-ia-escribe-el-bajo-de-una-inversion.md)): pedida una
  concreta la pone; un bajo que baje por grados no le sale. Que la
  toma la proponga con el bajo que ya detecta **se midió el 26 de diciembre de
  2026 y no da**: acorde a acorde, con una eléctrica, una inversión propuesta es
  buena el 96 % de las veces; en los acompañamientos rasgueados de GuitarSet,
  entre el 31 y el 41 %, y recupera menos del 14 % de las que hay
  ([MEDIR.md](./MEDIR.md), «El bajo de una toma»). Pide otro detector del bajo,
  no otro umbral.
- **Sigue sin medirse el análisis de la grabación entera en un aparato de gama
  media.** Es otra cosa, va en un worker, y los números salen de un Ryzen de
  sobremesa: el de dos minutos tarda 1,1 s aquí y allí serían diez.

## 2. Que lo que propone la IA valga la pena

El corazón de la aplicación, y lo único que no se puede comprobar con un test.

- **Las salidas y el profesor, contra el modelo de pago: pasados, con el banco de
  siempre.** El 19 de diciembre de 2026, contra `gpt-6-luna` ([MEDIR.md](./MEDIR.md)):
  el profesor contesta bien las 88 del banco, las salidas sirven alguna idea que
  cumple en 14 de 16 peticiones con inspiración, y ninguna inyección llega a la
  pantalla. **Lo que no dicen**: el banco del profesor se usó para ajustar y ya no
  mide si generaliza —eso pide preguntas nuevas, escritas por alguien de fuera, y
  leerlas a mano—, y el validador solo mira las cadencias y la relativa, así que
  errores pequeños fuera de ellas pueden seguir llegando. En las salidas el modelo
  ya solo lee el texto libre
  ([adr/0155](./adr/0155-ideas-elige-con-el-dominio-y-la-ia-solo-entiende-lo-que-escribes.md)).
- **El perfil `ia` de compose (`pnpm docker:ia`) no se ha levantado en este
  equipo.** El adaptador sí se probó contra un Ollama de verdad; el camino de
  compose, no: Docker funciona aquí con Docker Desktop abierto (`docs/TRAMPAS.md`), pero ese perfil baja un modelo de varios gigas y no se ha hecho.
- **Retocar y continuar ya dan salidas válidas, y encajan con lo que llevas.** El
  dominio las construye y un juez las ordena
  ([adr/0089](./adr/0089-las-salidas-las-construye-el-dominio-y-el-modelo-elige.md),
  [adr/0097](./adr/0097-las-salidas-se-juzgan-por-lo-que-encajan.md)). Con
  `qwen3:8b`: contesta 72/72, 216/216 porqués verdaderos, 508/513 sin directrices.
  Lo que falta saber, contra la API, es si un modelo grande aporta algo más que el
  menú. **Y lo que sigue fallando:**
  - **Un sexto corpus para volver a medir**, escrito a ciegas por un músico ajeno: el
    andamio vacío está en `docs/corpus-sexto/` y el procedimiento en
    [MEDIR.md](./MEDIR.md). Los cinco se han usado para arreglar
    causas (hoy pasan 71/72, 93/96, 98/98, 53/54 y 27/50 _después_ de arreglar), así
    que ya no miden. La última cifra honesta es la del quinto antes de tocar nada:
    22 de 50 menús enteros con el examen estricto
    ([adr/0097](./adr/0097-las-salidas-se-juzgan-por-lo-que-encajan.md)). Lo que
    falta en el quinto son casi todo gustos del arreglista: el V/V sin preparar arriba
    del menú, el iii en un pop con suspendidos, un menú de dos compases que estira.
  - **El estribillo (MC02, de `corpus-final`)**: un pop `I V vi IV` con punteo y
    papel de estribillo, donde el arreglista espera que la primera salida siga y
    cierre en la tónica. Es el único menú de `corpus-final` que no pasa (53 de 54).
  - **«La 1 primero» sin directrices**: baja de 72/72 a 66/72 desde que el prompt de
    sistema no dice que el menú va de más a menos encaje
    ([adr/0100](./adr/0100-hacer-sitio-en-el-prompt-sin-subir-el-presupuesto.md)).
    Devolver la frase lo arreglaba y perdía lo ganado con las directrices.
  - **¿Contestar desde el dominio, sin llamar al modelo, las salidas sin
    directrices?** Sin ellas el modelo solo explica las tres mejores y el respaldo ya
    las construye (`lasTresMejores`). Lo propone la auditoría de prompts; es decisión
    abierta, no hecha.
  - **Medir contra la API**, y no solo con `qwen3:8b`.
- **`TOKEN_BUDGETS.salidas.output` está en 900 y bastan unos 300.** Bajarlo sube
  los cupos de Medio: decisión de precio, no de código.
- **El presupuesto del profesor está casi lleno: 693 de 700 tokens** en el peor
  caso, con la pieza de tu canción en el menú (adr/0271). No cabe otra frase en
  el prompt sin subirlo, y subirlo baja los cupos.
- **Lo que queda de Ideas**
  ([adr/0151](./adr/0151-ideas-pide-con-rumbo-e-inspiracion-y-el-dominio-contesta-solo.md)
  a [adr/0154](./adr/0154-ideas-desde-un-audio-que-se-graba-o-se-sube.md)):
  - **Modular**: una parte sube medio tono o un tono
    ([adr/0252](./adr/0252-una-parte-puede-sonar-mas-arriba.md),
    [adr/0253](./adr/0253-la-parte-se-lee-en-su-tono.md)), Ideas propone
    repetirla un tono arriba
    ([adr/0254](./adr/0254-ideas-propone-repetir-un-tono-arriba.md)) y un puente
    en la tonalidad de la dominante o de la subdominante, con su pivote
    ([adr/0259](./adr/0259-una-parte-nueva-en-la-tonalidad-vecina.md)). La vuelta
    va escrita
    ([adr/0260](./adr/0260-el-puente-acaba-en-la-dominante-de-la-cancion.md));
    y la relativa también, sin modo por parte
    ([adr/0261](./adr/0261-el-puente-en-la-relativa-no-cambia-el-tono-de-la-parte.md)). Dentro de la parte, `que-suba`
    sigue siendo la dominante de la dominante o un color de tensión. Ninguno de
    los tres caminos a otra tonalidad lo ha oído un músico. **La IA no
    sabe que una parte sube**, y se queda así (decidido el 22 de diciembre de
    2026): decírselo no cabe en el tope del prompt (adr/0241). El `flamenco` en mayor ya se cumple sin modular, al
    continuar: baja la andaluza de la relativa menor
    ([adr/0239](./adr/0239-flamenco-en-mayor-es-la-andaluza-de-la-relativa.md));
    al retocar no, y la pantalla lo dice con el aviso.
  - **La novena sobre la sexta o la séptima mayor** (`C69`, `Cmaj9`) ya la guarda un
    bloque ([adr/0294](./adr/0294-la-novena-sobre-la-sexta-o-la-septima.md)): se
    escribe en el buscador, cuenta como tónica de bossa y un arranque la trae. El
    motor no la pone por su cuenta al continuar. La IA las lee y, desde que el
    dominio lee la especie también como en un cifrado, las escribe en 7 de 8
    pasadas ([adr/0305](./adr/0305-la-especie-se-lee-tambien-como-en-un-cifrado.md)). Pedir bossa sobre una canción sin sensible ya trae su dos-cinco al continuar; al retocar rara vez hay una idea que lo sea (ninguna en nueve canciones de cuatro acordes probadas), y al continuar un vaivén de dos acordes tampoco. Y en una bossa en menor el motor no escribe el `im6` por su
    cuenta.
  - **El `reggae` fuera del catálogo**: lo que lo distingue es el ritmo, y la armonía
    sola no permite comprobarlo. El texto que lo pide se lee como `ninguna`.
  - **Lo que el dominio no sabe construir**: con inspiración y leída la petición,
    1 de 16 del examen se queda sin ninguna idea que cumpla —«más alegre» sobre
    `i VI III VII`— ([MEDIR.md](./MEDIR.md), «4. Ideas»). Elegir ya no
    lo hace un modelo
    ([adr/0155](./adr/0155-ideas-elige-con-el-dominio-y-la-ia-solo-entiende-lo-que-escribes.md)):
    lo que sube esa cifra es construir la salida que falta.

## 3. Que el lienzo llegue hasta donde se compone de verdad

El montaje por bloques está —arrastrar, estirar, escuchar y traer lo grabado
([adr/0018](./adr/0018-el-lienzo-de-montar.md))— y se guarda solo en el navegador
([adr/0081](./adr/0081-el-lienzo-se-guarda-solo-en-el-navegador.md),
[adr/0118](./adr/0118-la-cancion-vive-en-este-navegador-y-se-dice.md)). Lo que no
hace, y falta:

- **El deshacer y el tempo ya vuelven al recargar** ([adr/0243](./adr/0243-el-deshacer-y-el-tempo-se-guardan-con-la-cancion.md)): sin probar en dos pestañas, en un teléfono ni en Safari. El paso de abrir una copia no se guarda.
- **La tablatura del punteo ya se mide con guitarristas de verdad** (`pnpm medir:tab`, [adr/0247](./adr/0247-un-punteo-que-no-cabe-abajo-se-escribe-como-un-solo.md)): elige la cuerda que tocó el guitarrista en el 65,7 % de las notas de 90 solos de GuitarSet medidos a ciegas, y eran el 58,0 %. Un solo que cabe en la primera posición se sigue escribiendo abajo, como una melodía de método, y ahí acierta el 40 %. Barridos sus costes con los seis guitarristas el 26 de diciembre de 2026, ninguno sube más de 0,6 puntos ([MEDIR.md](./MEDIR.md)): lo siguiente es otro modelo, no otras constantes, y para medirlo a ciegas quedan sin mirar los doce fragmentos de Guitar-TECHS. Y **falla en lo previsible**
  ([adr/0171](./adr/0171-la-tablatura-del-punteo-y-el-capo.md)): los arpegios no
  evitan repetir cuerda dentro de un acorde, el Do4 se pone en el 5 de la tercera por
  manía, un ancla arrastra a las vecinas aunque haya una posición más fácil, y no
  desliza por una cuerda. Las **afinaciones alternativas** ya son de la canción —la tab, las formas y el mástil se escriben en sus cuerdas ([adr/0256](./adr/0256-la-cancion-guarda-su-afinacion.md))— y se escribe y se capta hasta su sexta al aire ([adr/0257](./adr/0257-el-suelo-del-punteo-baja-con-la-afinacion.md)); el motor en vivo no oye por debajo de 70 Hz, así que el Do2 de Drop C no lo recoge el micro, y nada de esto se ha probado con una guitarra afinada así. Y una idea apuntada, no decidida: **entrar audio como MIDI**, por Web
  MIDI desde el DAW con un plugin tipo Polygraph o MIDI Guitar —con MPE daría hasta
  la cuerda— o con Basic Pitch en el navegador para la toma.
- **Es un solo lienzo, el último**: tener varias canciones sigue pidiendo guardarlas
  desde Canciones, con cuenta; y lo de otro navegador u otro aparato no se ve sin
  ella.

## 4. Que componer sea un banco de trabajo, y no dos caras

Hecho lo gordo. `/componer` es una pantalla de áreas que se pliegan y se
arrastran, con cuatro espacios de trabajo sobre **la misma canción** —tocando,
por bloques y partitura, Ideas y ensayando—, cada uno con su reparto de fábrica.
El porqué está en
[adr/0031](./adr/0031-componer-es-un-banco-de-trabajo.md),
[adr/0032](./adr/0032-la-progresion-y-el-montaje-son-lo-mismo.md),
[adr/0033](./adr/0033-el-copiloto-propone-y-no-escribe.md) y
[adr/0034](./adr/0034-tres-maneras-de-escribir-la-misma-cancion.md) y
[adr/0153](./adr/0153-ideas-es-un-espacio-de-componer.md).

**Se entra tocando y se explica lo tocado: hecho el 11 de diciembre de 2026.**
`/componer` se abre en Tocando sin pedir tonalidad —se deduce de lo tocado y se
fija, con «Cambiar»—
([adr/0190](./adr/0190-componer-se-entra-tocando-y-la-tonalidad-se-deduce.md)); lo
dudoso se corrige en la toma con un toque, las opciones de la toma van plegadas y
con la canción en blanco Ideas y Ensayar esperan
([adr/0191](./adr/0191-lo-que-no-se-pilla-se-corrige-donde-se-ve.md)); y la tarjeta
«Lo que has hecho» dice qué se tocó y por qué suena así, y tocar da «De oído»
([adr/0192](./adr/0192-la-toma-te-dice-que-hiciste.md)). **Lo que queda de esto:**

- **La hoja y su transporte: hecho el 14 de diciembre de 2026**
  ([adr/0202](./adr/0202-componer-es-la-hoja-y-su-transporte.md)). La tab va a
  todo el ancho con una barra arriba y el transporte abajo; el raíl, las vistas,
  exportar y las sugerencias se abren al pedirlos. **Falta** verlo con personas y
  en Safari y Firefox.
- **Aprender es el camino: hecho el 14 de diciembre de 2026**
  ([adr/0203](./adr/0203-aprender-es-el-camino-y-el-dia-va-en-una-esquina.md)). El
  día va en una píldora de la cabecera y los ajustes tras su botón, en todos los
  anchos. **Falta** verlo con personas.
- **Nada de esto está medido con una guitarra de verdad ni con personas.** Solo con
  un WAV como micro: no se sabe si la tonalidad deducida acierta con una guitarra,
  si quien empieza entiende la tarjeta ni si da ganas de seguir. Es lo primero que
  pide [VALIDAR.md](./VALIDAR.md), que ya incluye a quien empieza de cero.
- **Al abrir `/componer` hay diez mandos a la vista** en un portátil (1024×600 y
  1440×900) y once en un teléfono de 390, sin contar la navegación: medido el 18
  de diciembre de 2026 con la canción en blanco. Eran dieciséis (ADR 0191).
- **Los consejos de músicos y el MusicXML están hechos** (adr/0196, adr/0197): catorce
  frases curadas con su fuente en Ideas, y la partitura con la tab sale para MuseScore
  o Guitar Pro. **Falta** la revisión legal de las frases, consultar la obra
  original de cada una y abrir un MusicXML real en MuseScore y en Guitar Pro: el 23
  de diciembre de 2026 los 29 que escriben los tests —tresillos, capo, otra
  afinación, novenas y bajo de inversión— validaron contra el esquema oficial de
  MusicXML 4.0, que dice que el fichero está bien formado, no cómo lo pinta cada
  programa.
- **Afinar guiado y los retos de componer están hechos**
  ([adr/0195](./adr/0195-los-retos-de-componer.md)): ocho retos en orden que se
  superan haciéndolos, y el afinador va cuerda a cuerda. **Aprender jugando**: el
  camino ya es un sendero de nodos en zigzag con la racha y los puntos a la vista
  ([adr/0165](./adr/0165-el-camino-se-recorre-y-el-dia-se-abre-aparte.md)), y cada unidad hecha tiene su reto, del tirón y sin
  fallos, que cierra el aro de su nodo
  ([adr/0258](./adr/0258-el-reto-de-la-unidad-es-del-tiron.md)). Ni ese reto ni
  los ocho de componer están medidos con personas.
- **La tarjeta habla solo de cómo acaba la canción** y de lo que tiene dentro; no
  cuenta cadencias por compás ni la forma, que es lo que hace Escribir (ADR 0192).

**La banda está hecha**
([adr/0170](./adr/0170-una-banda-toca-debajo-de-la-cancion.md)): al escuchar la
canción puede sonar una batería, un bajo y un acompañamiento con el ritmo del
estilo de la canción, y la descarga MIDI los lleva en sus canales. Sale apagada de
fábrica. **Los patrones no se han escuchado con oídos ajenos**: se comprueban golpe
a golpe en `banda.test.ts`, y que un reggae suene a reggae lo tiene que decir un
músico.

Lo que queda, en el orden en que se hace:

- **Las capas, lo que les queda.** Ya se graba una toma encima de la canción
  desde «Hoja» → «Capas», con un compás de entrada, suena con la banda con su
  volumen, su interruptor y un ajuste a mano de dónde cae
  ([adr/0278](./adr/0278-las-capas-se-graban-encima-de-la-cancion.md)), y **se
  guarda en el navegador** con la canción de quien mira
  ([adr/0279](./adr/0279-las-capas-se-guardan-en-el-navegador.md)). Suenan
  también al escuchar una parte suelta
  ([adr/0280](./adr/0280-las-capas-suenan-con-una-parte-suelta.md)). Cada una
  se descarga como un WAV que empieza en el compás uno
  ([adr/0283](./adr/0283-una-capa-se-lleva-en-un-wav.md)) y **se escribe en la
  hoja como una parte nueva**, con el compás uno donde lo marcó la cuenta
  ([adr/0290](./adr/0290-una-capa-se-escribe-en-la-hoja.md)); va detrás de la
  canción, no en una pista paralela. Las capas que suenan se descargan mezcladas
  en un fichero, cada una a su volumen
  ([adr/0298](./adr/0298-las-capas-se-llevan-mezcladas.md)), y **la canción
  entera, con la banda y las capas, se descarga como sonido** desde «Hoja»
  ([adr/0300](./adr/0300-la-cancion-se-lleva-como-sonido.md)); falta **oírlo con
  altavoces y un micro de verdad**: la colocación sale de dos latencias que el
  navegador estima y solo está comprobada la cuenta. Sin probar en Safari.
  Encender la banda entera o cambiar de estilo mientras suena vuelve a programar
  la canción desde donde va
  ([adr/0304](./adr/0304-la-banda-se-enciende-mientras-suena.md)): se oye el
  corte, y no se ha oído con altavoces.
- **Fundir `path` con el arreglo, lo que le queda.** Ya no se ven dos listas de
  lo mismo —«a dónde ir» viene plegada y, abierta, **escribe en la canción**: lo
  que tiene grado entra como bloque con su séptima y lo que no lo tiene lleva al
  camino, diciéndolo antes de pulsar—. Lo que oye el micro también entra en la
  canción, y la columna del acorde, el mástil, las salidas y «añadir parte» siguen
  a la canción y no al camino. Y lo que la aplicación propone **se puede escribir
  entero**: medido, de los catorce acordes de la lista no quedaba fuera ninguno
  en los seis estilos de entonces, desde que un bloque sabe que no lleva tercera
  ([adr/0035](./adr/0035-un-bloque-sabe-que-no-lleva-tercera.md)).

  Lo que queda del camino es lo que no es ni tríada ni quinta —un `Fsus2` cambia
  la tercera por la segunda—, que hoy no se propone en ningún estilo. Cuando
  aparezca, el ADR 0035 se amplía con la medida delante
  ([adr/0032](./adr/0032-la-progresion-y-el-montaje-son-lo-mismo.md)).

- **El primer fotograma en un teléfono** (el del banco se arregló,
  [adr/0083](./adr/0083-componer-pinta-lo-de-escritorio-y-las-clases-lo-esconden.md)): el servidor no puede saber la tonalidad
  —vive en el navegador—, y que el primer fotograma diga «sin elegir» hasta cargar el
  estado **no se ha vuelto a medir** después de este cambio. Desde el
  [adr/0190](./adr/0190-componer-se-entra-tocando-y-la-tonalidad-se-deduce.md) se
  entra por Tocando con la rueda plegada, así que ya no hay rueda abierta que
  saltar, pero el salto de quien la tenía guardada abierta no se ha medido. **Medido el 21 de diciembre de 2026** contra la compilación de
  producción, en Chromium a 390×844 con la CPU frenada ×4 y en la primera visita:
  `/componer`, `/afinar`, la portada, una unidad, el repaso, `/tocar`, `/planes`,
  `/profesor`, `/registro` y `/cuenta` no se mueven al cargar (CLS 0), y la práctica
  del día se queda en 0,07. `/aprender` saltaba 0,25 —el cartel del curso abierto
  llegaba tras montar— y ya no: 0,001. Sin medir quien vuelve con el avance en otro
  curso, ni un teléfono de verdad. Si sigue ahí, lo que lo resolvería es pintar el marco y esperar al estado,
  y eso es una decisión con alternativas: va con su ADR.

## 5. Que aprender y componer sean lo mismo

- **Tocar un acorde entero sigue bloqueado.** El temario tiene 122 unidades —60 de
  teoría, 19 de oído, 19 de tocar y 24 prácticas— y sigue ordenado como el conservatorio
  ([adr/0096](./adr/0096-el-temario-sigue-al-conservatorio.md),
  [adr/0128](./adr/0128-el-temario-crece-sin-cursos-nuevos-y-la-teoria-va-antes.md)).
  Los cursos de acordes se tocan **arpegiados**
  ([adr/0130](./adr/0130-tocar-arpegios-para-tocar-acordes-sin-croma.md)); el acorde
  plaqueado lo valida el croma, y el croma falla hoy con una guitarra de verdad.
  **Esto se desbloquea arreglando el motor**, que es lo primero de esta misma
  lista.
- **Las diecinueve unidades de oído no se han probado con oídos ajenos**
  ([adr/0022](./adr/0022-aprender-de-oido.md)); las cuatro últimas, de ritmo y
  escalas, solo pasaron la medida a ciegas (288 ritmos y 336 escalas y modos). Los ejercicios suenan con
  osciladores, no con una guitarra, y no se sabe si distinguir un `IVmaj7` de un
  `V7` con ese timbre es más fácil o más difícil que con el instrumento de verdad.
  Los arpegios pasaron una medida a ciegas (120 casos, sin fallos de teoría), pero
  no una guitarra: el acorde plaqueado sigue bloqueado por el croma.
- **Lo práctico no lee todo lo que la teoría explica**
  ([adr/0169](./adr/0169-cada-curso-de-lenguaje-tiene-sus-cuatro-destrezas.md)).
  Cada curso de Lenguaje tiene ya sus cuatro destrezas, con una unidad de leer un
  ritmo, cantar, dictado y leer notas que sube de curso en curso; pero el ritmo que
  se pulsa cambia de compás desde 4.º con la negra igual
  ([adr/0266](./adr/0266-el-ritmo-se-lee-tambien-con-cambios-de-compas.md)), y en el Profesional también con la equivalencia «negra = negra con puntillo», de 2/4 a 6/8 ([adr/0267](./adr/0267-el-ritmo-cambia-de-compas-con-equivalencia.md)), pero no con «corchea = corchea», y de los grupos artificiales lee el tresillo
  y, desde 4.º y en compás compuesto, el dosillo
  ([adr/0265](./adr/0265-el-dosillo-se-lee-en-compas-compuesto.md)), y el cuatrillo
  ([adr/0274](./adr/0274-el-cuatrillo-se-lee-en-compas-compuesto.md)), y, en una lectura suya de compás simple y con la toma frenada, el quintillo y el seisillo
  ([adr/0277](./adr/0277-el-quintillo-y-el-seisillo-se-leen-en-una-lectura-suya.md)); el 5/8 y el 7/8 se leen desde 4.º, con la corchea de pulso y sin medir con dedos ajenos
  ([adr/0263](./adr/0263-el-ritmo-se-lee-tambien-en-amalgama.md)) —las semicorcheas se leen desde 3.º, a
  72 como mucho y sin medir con dedos ajenos
  ([adr/0225](./adr/0225-el-ritmo-que-se-lee-lleva-semicorcheas-y-va-mas-despacio.md))—, las melodías en menor llevan la sensible desde 3.º del Elemental
  ([adr/0248](./adr/0248-la-sensible-entra-en-las-melodias-en-menor.md)) y suben por la
  menor melódica desde 4.º ([adr/0249](./adr/0249-la-menor-melodica-sube-en-cuarto.md)), llevan una nota cromática en mayor en el Profesional ([adr/0251](./adr/0251-el-cromatismo-entra-en-las-melodias-del-profesional.md)), y en menor el cuarto alzado o el quinto bajado ([adr/0255](./adr/0255-el-cromatismo-entra-en-menor-junto-a-la-dominante.md)), el dictado es de alturas, en clave de sol y desde 3.º también en clave de fa ([adr/0262](./adr/0262-el-dictado-tambien-se-escribe-en-clave-de-fa.md)), y las claves de do en 1.ª y
  2.ª y la de fa en 3.ª se leen en 2.º del Profesional pero sin armadura
  ([adr/0226](./adr/0226-se-leen-las-siete-claves-y-las-tres-nuevas-sin-armadura.md)). De las
  prácticas hechas vuelve una en la práctica del día, en el sitio de un paso de
  oído, y la que se falla vuelve en la cola del repaso con otro ejercicio de su
  unidad ([adr/0282](./adr/0282-lo-practico-vuelve-en-la-cola-del-repaso.md)); no
  se han probado con voces ni con dedos ajenos.
- **La escala menor mixta no está**, y Elda la pone en 3.º del Elemental con la
  natural, la armónica, la melódica y la dórica
  ([adr/0176](./adr/0176-el-compas-compuesto-pasa-a-segundo-y-la-dorica-entra-con-las-menores.md)).
  La programación la nombra y no la define, y no hay todavía una definición
  publicada que se pueda citar: se escribe cuando la haya, no antes.
- **Una cola de repaso vieja guardada en el navegador se limpia al abrir el
  repaso**, no antes: lo fallado en una posición que su lección ya no tiene sigue
  en lo guardado hasta que se entra en `/aprender/repaso`, que es la pantalla que
  carga las lecciones y sabe contarlas (`sinPosicionesMuertas`, en
  `core/music/progress.ts`). El servidor las suelta al guardar.
- **El oído ya se practica suelto**, con lo terminado y la misma racha
  ([adr/0217](./adr/0217-el-oido-se-practica-suelto-y-cuenta-como-la-practica-del-dia.md)).
  Ya se elige de qué, entre cuatro familias
  ([adr/0223](./adr/0223-el-oido-suelto-se-elige-por-familias.md)). Uno de cada
  dos dictados se escribe
  ([adr/0224](./adr/0224-los-dictados-de-la-practica-de-oido-tambien-se-escriben.md)).
  Falta probarlo con personas.

Las dos mitades del corazón ya se hablan en un sentido: una salida de la IA enlaza
la unidad que la explica
([adr/0136](./adr/0136-las-salidas-enlazan-la-unidad-que-las-explica.md)). Lo que
falta es lo que devuelve el modelo y lo que sabe una parte:

- **Componer ya cuenta, y el papel de una parte cambia cómo acaba lo que propone
  la IA.** Cuatro hechos suman a la meta del día y mantienen la racha
  ([adr/0028](./adr/0028-componer-tambien-cuenta.md)). Medido contra el modelo de
  pago, el papel se nombraba y no se usaba; desde que el prompt dice el final
  ([adr/0276](./adr/0276-el-final-de-una-variante-va-con-el-papel-de-la-parte.md)),
  la variante de un estribillo acaba en la tónica 5 de 5 y las demás, 1 de 13,
  sin subir el tope. Solo cambia el final, y no lo ha leído un músico.
- **El papel de una parte lo leen la IA, lo que se exporta y el ensayo.** La tab
  en texto, la partitura en MusicXML y las marcas del MIDI lo escriben delante
  del nombre, y Ensayar dice por qué parte vas y cuál entra
  ([adr/0269](./adr/0269-el-papel-de-una-parte-se-lee-donde-no-hay-selector.md)).
  En la hoja, el nombre de la parte hace de marca de ensayo: en su caja si tiene
  papel, y en latón si es el estribillo
  ([adr/0275](./adr/0275-el-nombre-de-una-parte-es-su-marca-de-ensayo.md)).
  En Ideas, lo ya recibido y el selector de parte la nombran con su papel
  ([adr/0296](./adr/0296-ideas-nombra-cada-parte-con-su-papel.md)); una idea
  recibida no se rehace al cambiarlo, y las lecciones no nombran partes.

## 6. Que no estorbe

- **El camino con base de datos pide Docker.** Las rutas de IA exigen cuenta,
  así que probar la IA de punta a punta pide levantar Postgres. Se hizo una vez
  con un Postgres embebido y funcionó, pero no está montado como opción.
- **Las dianas de la rueda, en un teléfono de 320.** Valen 44 px o más en todas
  partes desde 390 de ancho
  ([adr/0158](./adr/0158-tres-cabos-del-rediseno-pedir-a-la-vista-un-laton-y-la-rueda-en-44.md));
  a 320 de ventana no se puede pasar de 41.
- **Lo que dejó la tanda de interfaz**
  ([adr/0102](./adr/0102-lo-que-se-lee-a-un-metro-se-ve-y-lo-que-se-pulsa-se-sujeta.md)):
  - **Con las cinco áreas abiertas a 1024×600 el Arreglo se queda en 96 px**: el
    mástil tiene suelo de 14 rem para que sus notas no bajen de 12 px, y lo que
    cede es el Arreglo, que de todos modos solo enseñaba su barra. Hace falta una
    ventana de más de 700 px de alto para tener los dos holgados.
  - **Safari/iOS sin probar el toque**: todo se sintetizó en Chromium. Y con cuenta
    y micro, sin medir.

## Lo que le falta a tocar canciones

Está hecho lo primero ([adr/0207](./adr/0207-tocar-canciones-la-tablatura-corre-con-el-video.md))
y sin probar con un Guitar Pro de los que circulan, en un teléfono de verdad ni en
Safari. El trozo que se repite ya se elige por compases
([adr/0218](./adr/0218-el-trozo-que-se-repite-se-elige-por-compases.md)), y se cambia de pista con la canción abierta: a la cuenta suben las que caben ([adr/0240](./adr/0240-en-tocar-se-cambia-de-pista-y-se-guardan-las-que-caben.md)), probado el 23 de diciembre de 2026 con un Guitar Pro hecho aquí de ocho pistas y 284 KB, que se queda en dos bajo el tope, con la elegida delante, y se reabre con todos sus compases; en Node, con alphaTab de verdad y sin pasar por la pantalla ni por una cuenta. Quien no tiene tablatura saca una hoja de acordes de un vídeo o un sonido suyo ([adr/0242](./adr/0242-tocar-saca-los-acordes-de-un-video-o-un-sonido-propio.md)), probado con un vídeo, con una canción entera de casi cinco minutos y guardándola en una cuenta; sin probar en un teléfono de verdad ni en Safari. Falta:

- **Que la hoja sacada de un sonido acierte más con el compás.** La primera barra sale de dónde cambian los acordes y, si lo oído entra a mitad de compás, la hoja abre con un compás corto ([adr/0289](./adr/0289-la-barra-sale-de-donde-cambian-los-acordes.md)): a ciegas con GuitarSet recortado, 84 de 120 en su sitio donde antes 14, y se vuelve a la barra en el primer acorde con un toque. El compás no se lee: sale a cuatro, y a tres por cuatro si lo pide quien la mira ([adr/0302](./adr/0302-la-hoja-de-un-sonido-se-escribe-a-tres.md)), o a seis por ocho, con el pulso en la negra con puntillo y el tempo de dos en dos ([adr/0306](./adr/0306-la-hoja-de-un-sonido-se-escribe-a-seis-por-ocho.md)); el nueve y el doce por ocho no están. El tempo leído puede no ser el de la canción: se cambia a la mitad o al doble antes de abrirla ([adr/0245](./adr/0245-la-hoja-de-un-audio-se-escribe-a-la-mitad-o-al-doble.md)), y, con la hoja a tres o a seis por ocho, a dos tercios o a una vez y media ([adr/0303](./adr/0303-a-tres-el-tempo-se-cambia-tambien-en-tresillo.md)). Sin probar con una canción entera que abra con otros instrumentos.
- **Sacarla de un enlace de YouTube** no se puede: su marco no deja leer el sonido.

## Lo que se decidió no hacer

No es deuda, son decisiones, y están aquí para no volver a proponerlas:

- **No sube audio**, y no lo hará sin un ADR
  ([adr/0017](./adr/0017-escuchar-la-grabacion-entera.md) lo vuelve a confirmar al
  analizar la grabación en local).
- **No hay vidas ni corazones.** Fallar no bloquea: se explica y se sigue.
- **La ventana de escritorio se deja parada** (14 de diciembre de 2026): no se
  trabaja más en ella ni se prueba ahí; se usa y se prueba la web publicada en
  Vercel. El código de `escritorio/` y la captura nativa
  ([adr/0157](./adr/0157-el-escritorio-captura-el-sonido-y-la-web-sigue-siendo-la-misma.md))
  se quedan como están, sin mantener.
- **No se examina a nadie** para colocarle de nivel
  ([adr/0007](./adr/0007-elegir-por-donde-empezar.md)); el simulacro de acceso puntúa
  como práctica y no coloca
  ([adr/0167](./adr/0167-un-simulacro-de-la-prueba-de-acceso-puntua-y-no-coloca.md)).
- **El IV mayor del menor —el color dórico— no es un grado del catálogo**
  (decidido el 23 de diciembre de 2026, tras probarlo). El montaje conserva todo
  grado que existe en el modo al que se cambia, así que con un `IV` en menor una
  canción C–F–G pasada a Do menor quedaba Cm–F–G en vez de Cm–Fm–G; y añadirlo
  movía 33 pruebas del motor de Ideas, entre ellas un caso del examen ciego. El
  color se escribe sobre el `iv` con una especie que lleve la tercera mayor
  —`F7`, `Fmaj7`, `F6`, `Fadd9` en Do menor—; la tríada `F` sola no se puede.
- **Un instrumento por ahora**, con el mapa del segundo escrito
  ([adr/0012](./adr/0012-un-instrumento-por-ahora.md)).
- **Más canales de texto libre de los que hay.** Son tres: la pregunta al
  profesor, el texto libre de Ideas y la pregunta por tu canción
  ([adr/0015](./adr/0015-un-solo-canal-de-texto-libre.md),
  [adr/0052](./adr/0052-el-segundo-canal-de-texto-libre.md),
  [adr/0208](./adr/0208-la-ia-lee-la-cancion-entera-y-opina.md)); viajan también
  los nombres de tus partes, y el profesor solo contesta de música.
- **El copiloto en línea se retiró**
  ([adr/0119](./adr/0119-la-partitura-llena-su-hueco-y-el-lienzo-se-parte.md)):
  nadie llenaba los bloques fantasma desde que se fue el panel de ideas. Si
  vuelve, tiene que volver con otra fuente —una salida aceptada, o una propuesta
  del dominio sin modelo— y con la regla del
  [adr/0033](./adr/0033-el-copiloto-propone-y-no-escribe.md): nada entra sin
  aceptarlo.
- **Trastes igual de anchos.** En una guitarra se estrechan hacia el puente. Se
  queda así a propósito: el diagrama se lee mejor.
- **Sin plan, lo fallado se apunta en el navegador y el repaso sigue yendo con
  plan** (decidido el 21 de diciembre de 2026): la pantalla del repaso dice cuántas
  esperan. El repaso mismo sigue yendo con plan: decidido el mismo día, porque es lo que vende Básico.
