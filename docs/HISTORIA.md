# Historia: cómo se llegó hasta aquí

Veinte fases, de un `package.json` vacío a una aplicación que escucha, enseña y
compone. **Aquí solo está lo que se hizo y en qué orden**; lo que falta está en
[ROADMAP.md](./ROADMAP.md) y el porqué de cada decisión, en [adr/](./adr/).

Esto existe porque el orden importó: casi todas las fases salieron de un fallo o
de una limitación de la anterior, y esa cadena explica el proyecto mejor que
cualquier descripción.

| Fase   | Qué trajo                                                                                       |
| ------ | ----------------------------------------------------------------------------------------------- |
| **0**  | Esqueleto y dominio puro: Next, TypeScript con alias, Vitest, y `core/` sin navegador.          |
| **1**  | Detección de tono propia por autocorrelación, y el afinador.                                    |
| **2**  | Rueda de quintas y mástil. La afinación y los trastes suben a `core/instrument`.                |
| **3**  | Modo aprender: el ejercicio como máquina de estados pura, con el instante por parámetro.        |
| **4**  | Modo componer: los siete grados, los caminos entre ellos y el porqué de cada uno.               |
| **5**  | Ideas de IA. Nace `app/api/ideas` y la regla de que el SDK vive en un solo fichero.             |
| **6**  | Grabación con cámara, con el vídeo compuesto en un canvas y descargado en local.                |
| **7**  | Persistencia local de sesiones sobre IndexedDB, con la interfaz por delante.                    |
| **8**  | Cuentas y planes. Nace `src/server/`, que solo abre `app/` y ESLint vigila en los dos sentidos. |
| **9**  | Aprender como una aplicación de idiomas: XP, racha, medallas y desbloqueo lineal.               |
| **10** | Una pantalla por cosa, y elegir por dónde empezar. Aparecen los tres planes de pago.            |
| **11** | Que los cupos cuadren con el dinero: dejan de escribirse a mano y se calculan del precio.       |
| **12** | El avatar, el registro y los ajustes de la cuenta.                                              |
| **13** | Docker: Postgres, migraciones y aplicación en un comando.                                       |
| **14** | Que parezca una aplicación y no nueve pantallas: un solo marco, dos temas, tokens.              |
| **15** | Rodaje con guitarra real. Salió el fallo del micro mudo, que ningún test podía ver.             |
| **16** | Canciones en tu cuenta: el modelo de datos con sus secciones y sus topes.                       |
| **17** | Versiones de tu canción, verificadas contra el dominio movimiento a movimiento.                 |
| **18** | Cobrar de verdad: escrita como puerto y **sin ejecutar nunca**.                                 |
| **19** | Lo que exige publicar: borrar la cuenta, echar sesiones, correo como puerto, vale de un uso.    |
| **20** | Semilla multiinstrumento: se decide **no** construirla todavía, y por qué.                      |

Después de la veinte, en un solo día (26 de agosto de 2026):

| Qué                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Un modelo de casa —Ollama— para poder preguntarle a la IA sin clave y sin factura.                                                                                                                                                                                                                                                                                                                                                          |
| El esquema de las ideas deja de pedir de menos: de 0 de 4 peticiones válidas a 36 de 36.                                                                                                                                                                                                                                                                                                                                                    |
| Un solo canal de texto libre, y el profesor declara si le preguntan de música.                                                                                                                                                                                                                                                                                                                                                              |
| El sonido se guarda y al parar se vuelve a escuchar entero, con ventana cuatro veces mayor.                                                                                                                                                                                                                                                                                                                                                 |
| Las versiones pasan a ser **salidas**: canciones distintas con sus partes, no retoques.                                                                                                                                                                                                                                                                                                                                                     |
| Repaso de toda la aplicación: código muerto fuera, tres fallos reales arreglados.                                                                                                                                                                                                                                                                                                                                                           |
| Componer gana una segunda cara: la canción por bloques que se arrastran y suenan.                                                                                                                                                                                                                                                                                                                                                           |
| El punteo, en rejilla o en partitura, y los acordes se escriben o se arrastran.                                                                                                                                                                                                                                                                                                                                                             |
| Lo que se oye llega con su duda, se dice qué no se supo leer y se puede corregir.                                                                                                                                                                                                                                                                                                                                                           |
| Qué nota puede seguir, siempre a la vista, y el punteo que tocas cae en la partitura.                                                                                                                                                                                                                                                                                                                                                       |
| Aprender gana unidades de oído: suena un acorde en tu tonalidad y dices qué era.                                                                                                                                                                                                                                                                                                                                                            |
| Remate: el lienzo se guarda, los acordes se reordenan escritos y el bVII deja de ser A#.                                                                                                                                                                                                                                                                                                                                                    |
| La interfaz se lee: fuera la monoespaciada de todo lo que no es un dato, y la rueda de pie.                                                                                                                                                                                                                                                                                                                                                 |
| Grabarse pasa a ser solo sonido, que se oye ahí mismo; se va la cámara y su capa entera.                                                                                                                                                                                                                                                                                                                                                    |
| El micrófono pasa a ser uno de verdad, y la tonalidad se recuerda de una vez para otra.                                                                                                                                                                                                                                                                                                                                                     |
| La pregunta se ve como lo que hay que hacer, y cada botón que trabaja lo dice.                                                                                                                                                                                                                                                                                                                                                              |
| La rueda se recorre con las flechas, y abrirla en un móvil deja de vaciar la pantalla.                                                                                                                                                                                                                                                                                                                                                      |
| La aplicación deja de prometer que detecta la tonalidad rasgueando: pide notas sueltas.                                                                                                                                                                                                                                                                                                                                                     |
| La clave de sol se dibuja de su trazo y por fin se reconoce; la armadura deja de pisarla.                                                                                                                                                                                                                                                                                                                                                   |
| Se usa la profundidad que ya estaba escrita: la partitura es hoja y las columnas se separan.                                                                                                                                                                                                                                                                                                                                                |
| Lo que estaba escrito tres y cinco veces pasa a estarlo una: rutas, oyentes y avisos.                                                                                                                                                                                                                                                                                                                                                       |
| Componer suma a la racha y a la meta, y una parte dice si es estrofa, estribillo o idea.                                                                                                                                                                                                                                                                                                                                                    |
| El grabado se mide en espacios de pentagrama, y la clave deja de parecer una clave de fa.                                                                                                                                                                                                                                                                                                                                                   |
| Componer pasa a ser un banco de areas que se pliegan, con su reparto por espacio de trabajo.                                                                                                                                                                                                                                                                                                                                                |
| Se compone tocando: el micro escribe acordes y punteo, y la toma de audio se queda al lado.                                                                                                                                                                                                                                                                                                                                                 |
| Ensayar lo escrito cuenta compases, racha y cual se atraganta, sin castigar por fallar.                                                                                                                                                                                                                                                                                                                                                     |
| Se retiran las ideas, que ya no tenían ruta ni panel, y las salidas bajan de Pro a Medio.                                                                                                                                                                                                                                                                                                                                                   |
| La portada cambia el vídeo por un local de ensayo de píxel, con el profesor sobre el ampli.                                                                                                                                                                                                                                                                                                                                                 |
| La claqueta suena toda la toma, y el clic es un golpe de ruido que el micro no confunde.                                                                                                                                                                                                                                                                                                                                                    |
| Las pantallas llenan el ancho: margen que crece, dos anchos y un `aside` pegado a un lado.                                                                                                                                                                                                                                                                                                                                                  |
| La diana de la rueda sale de una cuenta, y pulsar abajo en «C» ya no elige La menor.                                                                                                                                                                                                                                                                                                                                                        |
| El profesor tiene delante un glosario comprobado: de 12 a 26 de 28 preguntas bien.                                                                                                                                                                                                                                                                                                                                                          |
| El cobro guarda la suscripción en la cuenta y cancela primero en Stripe: sin probarlo contra él.                                                                                                                                                                                                                                                                                                                                            |
| Los topes cuentan la dirección que vio nuestro proxy, y entrar lleva tres claves.                                                                                                                                                                                                                                                                                                                                                           |
| El marco se monta una vez para todas las pantallas, y el micro abierto sigue abierto al navegar.                                                                                                                                                                                                                                                                                                                                            |
| Cambiar de modo recuerda lo que era cada bloque: ir y volver deja la canción como estaba.                                                                                                                                                                                                                                                                                                                                                   |
| El lienzo de componer se guarda solo en el navegador, y vuelve al recargar.                                                                                                                                                                                                                                                                                                                                                                 |
| Ensayar cuenta dos compases con el mismo metrónomo, y componer se pinta sin saltar al hidratar.                                                                                                                                                                                                                                                                                                                                             |
| Lo que trabaja no se apaga y el foco se mueve a mano: tres fronteras de error y atajos con AltGr.                                                                                                                                                                                                                                                                                                                                           |
| Las opciones se barajan por unidad y las formas de acorde dejan de pedir cejillas imposibles.                                                                                                                                                                                                                                                                                                                                               |
| Componer sencillo: una página de prueba en una columna, sin el banco de trabajo de `/componer`.                                                                                                                                                                                                                                                                                                                                             |
| El profesor siempre contesta: respaldo común si el modelo falla y glosario de 50 a 59 entradas.                                                                                                                                                                                                                                                                                                                                             |
| Las salidas las construye el dominio y el modelo elige: de 51 % a 100 % válidas, sin copiar.                                                                                                                                                                                                                                                                                                                                                |
| Los cifrados salen de una tabla por especie: `C6` deja de guardarse como `CmMaj7`.                                                                                                                                                                                                                                                                                                                                                          |
| Componer sencillo pasa a ser para tocar: cinco estados, un botón fijo y 2 toques hasta tocar.                                                                                                                                                                                                                                                                                                                                               |
| Se quita componer sencillo: una sola pantalla de componer y la tonalidad solo por notas.                                                                                                                                                                                                                                                                                                                                                    |
| El micro se elige una vez, en todo momento y por su nombre, desde la barra de todas las pantallas.                                                                                                                                                                                                                                                                                                                                          |
| La escala se cambia dentro del mástil: flecha, desplegable y flecha en su cabecera.                                                                                                                                                                                                                                                                                                                                                         |
| La primera visita trae un recorrido de 21 pasos (19 en teléfono) que se puede volver a ver.                                                                                                                                                                                                                                                                                                                                                 |
| Aprender sigue al conservatorio: 41 unidades (hoy 121, adr/0128 y 0134) que se presentan antes de enseñar, y dictado de intervalos.                                                                                                                                                                                                                                                                                                         |
| Las salidas se juzgan por lo que encajan: contexto en la petición, once criterios y tres exámenes.                                                                                                                                                                                                                                                                                                                                          |
| Estética e interfaz: el mástil es una hoja en el teléfono, el dedo sujeta antes de arrastrar y no hay campo a mano.                                                                                                                                                                                                                                                                                                                         |
| Primeros cinco minutos: recorrido de 5 pasos sin modal, aprender en Do mayor y se entra por escribir.                                                                                                                                                                                                                                                                                                                                       |
| Preguntar lo dudoso sin ir a buscarlo: la pregunta sale sola, una y con la cuenta de las que quedan.                                                                                                                                                                                                                                                                                                                                        |
| El lienzo se guarda solo en el navegador (IndexedDB) y reabrir ya no desagrupa los bloques: un campo más en el JSON.                                                                                                                                                                                                                                                                                                                        |
| El primer fotograma de componer en un teléfono deja de saltar (CLS de 0,116 a 0, adr/0083).                                                                                                                                                                                                                                                                                                                                                 |
| La canción vive en este navegador y se dice; dos pestañas se avisan; un solo buscador de acordes (adr/0118).                                                                                                                                                                                                                                                                                                                                |
| La partitura llena su hueco, lo elegido se cambia en su sitio y el lienzo se parte (adr/0119).                                                                                                                                                                                                                                                                                                                                              |
| La primera visita no se mueve y cada pantalla trae lo suyo; la precarga de la barra (adr/0120).                                                                                                                                                                                                                                                                                                                                             |
| La base de los tests se migra una vez, el reloj corre aparte y la CI va en trabajos paralelos (adr/0121).                                                                                                                                                                                                                                                                                                                                   |
| Lo que se lee va al cuerpo y los cortes de la navegación tienen nombre (adr/0122).                                                                                                                                                                                                                                                                                                                                                          |
| La unidad se retoma por donde iba (adr/0123).                                                                                                                                                                                                                                                                                                                                                                                               |
| El motor de salidas se parte por oficio y `versions` pasa a llamarse `salidas` (adr/0124).                                                                                                                                                                                                                                                                                                                                                  |
| Los ADR viejos llevan aviso y el texto no se reescribe (adr/0125).                                                                                                                                                                                                                                                                                                                                                                          |
| La IA también puede contestar con la API de OpenAI (adr/0126).                                                                                                                                                                                                                                                                                                                                                                              |
| El profesor y las salidas: el modelo elige y la aplicación escribe, sin teoría inventada por construcción; el texto libre solo queda en el examen (adr/0127).                                                                                                                                                                                                                                                                               |
| Aprender pasa de 41 a 82 unidades en los mismos diez cursos, con arpegios que se tocan, oído que suena en el repaso y un camino que se pliega por cursos (adr/0128 a 0133).                                                                                                                                                                                                                                                                 |
| Aprender pasa a 86 unidades: dictado rítmico y escalas enteras que suenan, preguntas con el pentagrama dibujado, y las salidas de la IA enlazan la unidad que las explica (adr/0134 a 0136).                                                                                                                                                                                                                                                |
| Preparar la beta pública: el correo se confirma antes de la IA, el lienzo es de quien mira, «Descargar mis datos», `pnpm listo` y `pnpm humo` con los ficheros de Vercel y de Caddy, un rótulo de versión de prueba y las condiciones de uso; las marcas de «sin IA» dejan de leerse del texto del modelo (adr/0137 a 0141).                                                                                                                |
| El profesor cuenta los saltos, cifra cada grado, completa con el glosario, comprueba las notas de un acorde y las que dos comparten, tira poemas e inyecciones y OpenAI va estricto con vuelta atrás en tres escalones, vista contestar a modelos reales, y probado contra la API de OpenAI con Luna: el profesor 88/88, y cinco tandas ciegas de 40 preguntas leídas a mano (adr/0126).                                                    |
| Rediseño minimalista: menos chapa (cabecera compacta, una tarjeta nunca dentro de otra, un solo sistema de radios), portada en cuatro apartados, tema que sigue al sistema, planes que dicen la diferencia y el marco de componer en un raíl (adr/0142 a 0150).                                                                                                                                                                             |
| Los acordes se miden con guitarras reales (GuitarSet y Guitar-TECHS): el diferido acierta la tríada un 55–60 % del tiempo con una acústica; se queda el motor con el pegado de subconjuntos, y NNLS y basic-pitch se descartan (adr/0152).                                                                                                                                                                                                  |
| «Ideas», un cuarto espacio de componer: pides con qué tenías pensado y en qué inspirarte, la teoría contesta sola sin IA o sin cupo, las ideas se ven en tablatura o partitura y se piden también desde un audio que se graba o se sube, leído en el navegador y revisado antes (adr/0151 a 0154).                                                                                                                                          |
| Ideas las elige el dominio y la IA solo entiende lo que escribes: elegir con un modelo daba menos que el dominio solo (11 de 16 frente a 14), así que se quitó; pedir ideas ya no gasta cupo, salvo una pregunta cuando la IA lee tu texto (adr/0155).                                                                                                                                                                                      |
| El diferido elige la secuencia con un Viterbi sobre todas las plantillas y sin la sexta ni los suspendidos: la tríada por tiempo pasa de 55 a 60 % con el U-87 y de 66 a 69 % con la pastilla, y de 82–84 a 94–95 % en Guitar-TECHS; el peso del bajo, HPSS y suavizar el croma no ganan (adr/0156).                                                                                                                                        |
| Aviso legal y política de privacidad escritos, con el titular leído del entorno (adr/0111).                                                                                                                                                                                                                                                                                                                                                 |
| Entrar tiene tope de intentos antes de comprobar la contraseña (adr/0054), por correo y dirección juntos (adr/0078).                                                                                                                                                                                                                                                                                                                        |
| Componer se entra tocando y sin pedir tonalidad: se deduce de lo tocado, se fija y se dice con «Cambiar» (adr/0190).                                                                                                                                                                                                                                                                                                                        |
| Lo que no se pilla se corrige en la toma con un toque, las opciones van plegadas, «Probar el sonido» enseña el nivel y con la canción en blanco Ideas y Ensayar esperan (adr/0191).                                                                                                                                                                                                                                                         |
| La toma dice qué hiciste y por qué suena así, con una lista cerrada que escribe el dominio, y tocar da la medalla «De oído» (adr/0192).                                                                                                                                                                                                                                                                                                     |
| Componer es la hoja y su transporte: la tab a todo el ancho, el raíl y las vistas recogidos en «Más» y «Hoja», el reto en una píldora y las pantallas en un menú (adr/0202).                                                                                                                                                                                                                                                                |
| Aprender es el camino a toda la pantalla: el día en una píldora de la cabecera y los ajustes tras su botón (adr/0203).                                                                                                                                                                                                                                                                                                                      |
| Una acción principal por pantalla: en profesor y en cuenta, un solo botón con el color de la acción (adr/0204).                                                                                                                                                                                                                                                                                                                             |
| Los power chords se escriben como quintas: un papel de la toma hace que el motor solo busque quintas, y la quinta oída entra en la canción (adr/0205).                                                                                                                                                                                                                                                                                      |
| Una nota suelta en una rítmica deja de escribirse como acorde: se mide si lo que suena cabe en la serie de una sola nota (adr/0206).                                                                                                                                                                                                                                                                                                        |
| Tocar canciones: una tablatura de Guitar Pro corre a la vez que su vídeo de YouTube, con la marca quieta, y se guarda en la cuenta sin el vídeo (adr/0207).                                                                                                                                                                                                                                                                                 |
| La IA lee la canción entera: «Pregúntale por tu canción» manda la canción en símbolos y una pregunta, y vuelve un consejo dicho como opinión y hasta tres variantes de una parte que el dominio comprueba; en los tres planes, gasta dos preguntas (adr/0208).                                                                                                                                                                              |
| La IA corrige la canción entera: cejilla, transportar, cambiar un acorde en todas partes y escribir lo dudoso, como cuatro operaciones que la aplicación comprueba, cuenta con sus palabras y hace al pulsar (adr/0209).                                                                                                                                                                                                                    |
| La tablatura se edita por trastes: menos y más sobre la nota elegida, un teclado de trastes sin puntero fino, la cifra tecleada sobre la nota y cuatro botones para lo que dura ([adr/0210](./adr/0210-la-tablatura-se-edita-por-trastes.md))                                                                                                                                                                                               |
| Las herramientas en una pantalla: `/afinar` lleva tres pestañas, con un metrónomo a toda pantalla y la cejilla de la canción con lo que suena y con qué formas se toca ([adr/0211](./adr/0211-las-herramientas-son-una-pantalla-con-pestanas.md))                                                                                                                                                                                           |
| La accesibilidad, medida: axe por las dieciocho rutas, en dos tamaños y dos temas, con cada cosa abierta y el foco recorrido con el tabulador (`auditar-accesibilidad.mjs`); salieron dos fallos —un título que saltaba de nivel en `/planes` y un gris a 4,42:1 en «Escribir», en claro— y se arreglaron                                                                                                                                   |
| Sin red, un enlace no te saca de la aplicación: pulsar una pantalla de la barra, la portada o una unidad llevaba a la página de error del navegador —pasaba con las cinco, no solo con «Profesor»—; ahora el marco para el clic, lo que navega por código pregunta antes (`screens/use-ir-a.ts`) y un aviso dice que lo de la pantalla sigue ahí                                                                                            |
| En un teléfono, con la canción en blanco y sin tonalidad, «Más» se abría vacío en Tocando: ahora dice qué saldrá ahí                                                                                                                                                                                                                                                                                                                        |
| «Subir un audio» pregunta qué suena: una guitarra sola o una canción entera, que se lee con el ajuste para mezclas —64 % de tríada en voz y piano frente al 37 % del motor de serie— ([adr/0214](./adr/0214-quien-sube-un-audio-dice-si-es-una-cancion-entera.md))                                                                                                                                                                          |
| La primera cifra con una banda: con tinyAAM —veinte canciones sintetizadas, sin voz, con sus acordes— el ajuste para mezclas escribe bien la tríada el 90 % del tiempo en el conjunto ciego y el motor de serie el 79 %; no son grabaciones reales y falta compararse con otro programa (`docs/MEDIR.md`)                                                                                                                                   |
| Contra dos programas libres, con tinyAAM: por tríada, el ajuste para mezclas escribe bien el 78 % del tiempo en el ajuste y el 90 % en el ciego; Chordino, el 81 y el 92 %; madmom, el 87 y el 92 %. Moises no se puede medir porque no exporta sus acordes (`docs/MEDIR.md`)                                                                                                                                                               |
| El banco de acordes admite canciones grabadas: lee las anotaciones `.lab` de la comunidad junto al audio que ponga quien lo tiene, y aparta una de cada tres como conjunto ciego por su nombre (`pnpm canciones:etiquetas`, `docs/MEDIR.md`). Sin cifra todavía                                                                                                                                                                             |
| Un ajuste del motor para grabaciones con más que una guitarra: solo mayores y menores y un parecido mínimo más bajo (`PARA_UNA_MEZCLA`). Con voz y piano de verdad, la tríada por tiempo pasa de 38 a 64 % en el ciego de Winterreise (`docs/MEDIR.md`). No lo usa ninguna pantalla                                                                                                                                                         |
| El afinador, con la nota arriba: escuchando el orden es nota y aguja, cuerdas, «Dejar de escuchar» y afinación, y lo reordena el afinador sin desmontar las cuerdas, que recuerdan cuáles van ya ([adr/0212](./adr/0212-escuchando-la-nota-va-arriba-y-las-cuerdas-debajo.md))                                                                                                                                                              |
| «Pregúntale por tu canción» recuerda la pregunta anterior: viaja con la siguiente lo que se preguntó, lo que se contestó y si se puso una variante, recortado y solo si la canción le deja sitio en su tope, para que cueste lo mismo ([adr/0213](./adr/0213-la-pregunta-por-la-cancion-recuerda-la-anterior.md))                                                                                                                           |
| «Pregúntale por tu canción» propone también una parte que la canción no tiene: llega como una variante más, comprobada, y se pone al final ([adr/0215](./adr/0215-la-ia-propone-una-parte-nueva-como-una-variante-mas.md))                                                                                                                                                                                                                  |
| «Pregúntale por tu canción» propone también la forma: ordenar las partes y cambiar sus vueltas, como dos cambios más que hace la aplicación ([adr/0216](./adr/0216-la-forma-son-dos-cambios-mas-ordenar-y-vueltas.md))                                                                                                                                                                                                                      |
| El oído se practica suelto: «Solo oído», desde la práctica del día, son hasta ocho pasos de escuchar con lo terminado, y cuentan para la misma racha ([adr/0217](./adr/0217-el-oido-se-practica-suelto-y-cuenta-como-la-practica-del-dia.md))                                                                                                                                                                                               |
| El oído suelto se elige por familias: intervalos y melodías, ritmo, escalas o acordes, solo las que tienen algo hecho ([adr/0223](./adr/0223-el-oido-suelto-se-elige-por-familias.md))                                                                                                                                                                                                                                                      |
| En la práctica de oído, uno de cada dos dictados se escribe: el ritmo con fichas y la melodía en el pentagrama ([adr/0224](./adr/0224-los-dictados-de-la-practica-de-oido-tambien-se-escriben.md))                                                                                                                                                                                                                                          |
| Leer un ritmo lleva semicorcheas desde 3.º del Elemental —cuatro, corchea y dos, dos y corchea, corchea con puntillo y semicorchea—, a 72 la negra como mucho ([adr/0225](./adr/0225-el-ritmo-que-se-lee-lleva-semicorcheas-y-va-mas-despacio.md))                                                                                                                                                                                          |
| Se leen las siete claves: do en 1.ª, do en 2.ª y fa en 3.ª se dibujan y se leen deprisa en 2.º del Profesional, sin armadura ([adr/0226](./adr/0226-se-leen-las-siete-claves-y-las-tres-nuevas-sin-armadura.md))                                                                                                                                                                                                                            |
| Las pistas de la banda se encienden y se apagan mientras suena la canción: cada instrumento sale por su salida y el interruptor mueve su volumen ([adr/0227](./adr/0227-las-pistas-de-la-banda-se-mezclan-mientras-suena.md))                                                                                                                                                                                                               |
| En `/tocar`, el trozo que se repite se elige por compases enteros y cada extremo se corrige de uno en uno ; y repetir ya vuelve al principio con un vídeo de verdad, que alphaTab deshacía el salto, y a una pista sin cuerdas se le pinta su pentagrama en vez de nada ([adr/0218](./adr/0218-el-trozo-que-se-repite-se-elige-por-compases.md))                                                                                            |
| «Pregúntale por tu canción» tiene su examen, `pnpm examen:cancion`: diecinueve preguntas por el camino de la ruta; pasado una vez contra el modelo de pago el 18 de diciembre de 2026 (17 de 19) ([MEDIR.md](./MEDIR.md), «4 bis»)                                                                                                                                                                                                          |
| En `/tocar` se puede tocar con un vídeo o un sonido del propio equipo en vez de YouTube: suena desde el aparato, no sube; y si el navegador no sabe reproducirlo, lo dice ([adr/0219](./adr/0219-tocar-con-un-video-o-un-sonido-propio-que-no-sube.md))                                                                                                                                                                                     |
| Una canción de `/tocar` montada con un fichero propio se guarda sin él —título, tablatura y coincidencia— y al abrirla pide el fichero ([adr/0220](./adr/0220-una-cancion-con-fichero-propio-se-guarda-sin-el.md))                                                                                                                                                                                                                          |
| En `/tocar`, para las grabaciones que cambian de tempo, se clavan compases a su momento del vídeo y entre ellos se reparte el tiempo ([adr/0221](./adr/0221-puntos-de-coincidencia-en-medio-de-la-cancion.md))                                                                                                                                                                                                                              |
| En la hoja de tablatura, la forma con que se coge un acorde se elige entre sus seis candidatas y los de al lado se recolocan ([adr/0222](./adr/0222-la-forma-de-un-acorde-se-elige-en-la-hoja.md))                                                                                                                                                                                                                                          |
| La toma se lee sola: ya no se elige rítmica o punteo, sale de lo oído al parar y se cambia con un toque; 116 de 120 tomas de GuitarSet a ciegas ([adr/0228](./adr/0228-la-toma-se-lee-sola.md))                                                                                                                                                                                                                                             |
| En `Tocando` se sube una grabación —MP3, WAV o M4A, leída en el navegador— y entra en la canción como acordes o como punteo, leída sola ([adr/0229](./adr/0229-una-grabacion-se-escribe-en-la-cancion.md))                                                                                                                                                                                                                                  |
| El tempo de una grabación que se sube sale del audio —ataques y cada cuánto se repiten— y una canción vacía se escribe a ese tempo, con la mitad y el doble a un toque; 79 de 120 tomas a ciegas ([adr/0230](./adr/0230-el-tempo-de-una-grabacion-sale-del-audio.md))                                                                                                                                                                       |
| Con la hoja en blanco se empieza de una idea: una sensación, un estilo o una frase, tres arranques que se oyen y uno que se escribe con su tonalidad y su tempo ([adr/0231](./adr/0231-una-cancion-empieza-de-una-idea.md))                                                                                                                                                                                                                 |
| Los acordes de una grabación los lee un modelo propio: una red pequeña entrenada aquí con GuitarSet y Guitar-TECHS, que corre en el navegador con sus pesos servidos aparte; a ciegas el acorde exacto pasa del 48 al 63 % del tiempo y en un punteo ya no escribe acordes. Entrenada solo con GuitarSet se hundía con las especies que allí casi no hay ([adr/0233](./adr/0233-los-acordes-de-una-grabacion-los-lee-un-modelo-propio.md)). |
| Al parar, la toma se relee de lo grabado con el modelo de acordes y eso es lo que se escribe; si no se puede, queda lo que se oyó en vivo ([adr/0234](./adr/0234-la-toma-se-relee-al-parar.md)).                                                                                                                                                                                                                                            |
| En Tocando, con la hoja en blanco, un titular dice qué pasa al tocar y «Tocar» va antes que probar el sonido y las opciones de la toma ([adr/0235](./adr/0235-en-tocando-lo-que-se-hace-va-antes-de-lo-que-se-prepara.md)).                                                                                                                                                                                                                 |
| Dentro de una lección —unidad, repaso, práctica o simulacro— las pantallas van en el menú y la fila de abajo no se pinta, como en componer ([adr/0236](./adr/0236-dentro-de-una-leccion-las-pantallas-van-en-el-menu.md)).                                                                                                                                                                                                                  |
| La portada enseña las cinco pantallas, con componer primero y dicho como es hoy, y contesta a «¿Reconoce acordes?» con la cifra medida ([adr/0237](./adr/0237-la-portada-cuenta-las-cinco-pantallas-y-componer-va-primero.md)).                                                                                                                                                                                                             |

## Los fallos que enseñaron algo

De todo lo de arriba, lo que conviene no olvidar son los tropiezos, porque casi
ninguno se veía leyendo el código:

- **La tira de acordes no se desplazaba con el dedo.** Siete `touch-action: none`
  eran la respuesta al arrastre con el ratón, y a 390 px con ocho acordes
  `scrollLeft` se quedaba en 0 y un barrido descolocaba los bloques. Lighthouse en
  100 y la sonda a cero no lo veían: lo escrito a mano y lo de dentro de un SVG se
  escapa a los tests
  ([adr/0102](./adr/0102-lo-que-se-lee-a-un-metro-se-ve-y-lo-que-se-pulsa-se-sujeta.md)).
- **El juez de las salidas había aprendido su corpus.** Se ajustó con 38 casos y
  subió de 68 % a 98,6 %; con 48 casos nuevos, 48 % bien y 14 % mal. Un corpus
  que se usa para ajustar deja de medir, y por eso hay tres, uno ciego
  ([adr/0097](./adr/0097-las-salidas-se-juzgan-por-lo-que-encajan.md)).
- **El micro se quedaba mudo** y había que pararlo y arrancarlo otra vez. Solo
  apareció con una guitarra delante, en la fase 15.
- **Los cupos de IA perdían dinero**: cuarenta al día son mil doscientas al mes, y
  nadie lo había multiplicado. De ahí salió `core/billing/cost.ts` (fase 11).
- **El ROADMAP llegó a afirmar que el reconocimiento de acordes era imposible**
  cuando llevaba dos commits funcionando. De ahí la regla de actualizar el
  documento que describía lo que cambias.
- **La clave de sol costó tres intentos, y los dos primeros fueron por mirar en
  vez de medir.** Esta misma tabla decía desde su fase que «por fin se reconoce», y
  no se reconocía. El primer intento ensanchó el gancho a ojo; el segundo culpó a
  la regla de relleno —una teoría que se cayó sola al superponer el trazo sobre el
  dibujo—; el tercero salió en cuanto se contaron las proporciones contra las de
  una clave de imprenta: la tenía **espejada**, con la masa a la izquierda cuando
  va a la derecha. Y los dos errores de diseño que quedaban los cazó `clef.test.ts`,
  no la vista. Dibujar una letra es un oficio con números, no un ajuste fino.
- **El esquema de las ideas no exigía lo que el validador daba por hecho**, así
  que el modelo devolvía respuestas impecables que se barrían enteras y la ruta
  contestaba 502 con el cupo ya gastado.
- **Medir el ruido con un percentil no vale si no hay silencio**: el umbral subía
  por encima de la propia guitarra y detectaba cero acordes en ocho segundos.
- **Un reloj de tres minutos leía la grabadora equivocada** y cortaba por la mitad
  una grabación posterior.
- **La monoespaciada se extendió sin que nadie lo decidiera**, de las notas y los
  cents a la navegación, los botones y diecinueve rótulos en versalitas: cerca de
  cien sitios, y la aplicación entera con pinta de terminal. Nadie lo vio porque
  cada sitio, por separado, parecía razonable.
- **La rueda de quintas giraba las letras con el disco**, «como el aparato de
  verdad», y once de las doce tonalidades quedaban tumbadas o boca abajo. Era el
  control con el que empieza todo lo demás.
- **Dos botones de escuchar, dos micrófonos.** En `/afinar` hay dos sitios que
  abren el micro y el estado de sesión es uno; cada uno guardaba su entrada en
  sus propias referencias. Al arrancar desde el afinador, el de la barra se
  pintaba encendido y al pulsarlo llamaba a _su_ parada, que no tenía nada
  abierto: la pantalla decía «sin escuchar» y **el micrófono seguía abierto**. Se
  vio contando pistas vivas en un Chromium de verdad, no leyendo el código.
- **La tonalidad no se recordaba**, y era lo único que no. La aplicación se
  acordaba de que te gusta el rock y se olvidaba de en qué estabas tocando, así
  que las cinco pantallas volvían a pedirla en cada recarga.
- **Abrir la rueda en un teléfono vaciaba componer.** La barra de tonalidad es
  `shrink-0` y abierta medía 613 px de 800: a lo que crece —el acorde, la lista,
  la canción— le tocaban **cero**, y no había forma de desplazarse hasta ello.
  Elegías el tono y la pantalla parecía romperse. Se vio midiendo el reparto de
  alto en un navegador de verdad; ningún test que lea texto lo habría visto.
- **La rueda pedía veinticuatro turnos del tabulador** y llevaba `role="img"` con
  veinticuatro botones dentro, que es decirle a un lector de pantalla que ahí no
  hay nada que tocar.
- **«Toca unos compases y la detectamos sola» era verdad solo a veces.** Lo decían
  seis pantallas. La tonalidad sale de un histograma de alturas que llena el motor
  de tono, y ese es monofónico: rasgueando acordes no entra ni una nota y no se
  detecta nunca; con la escala tarda cuatro segundos. Se vio tocándole a la
  aplicación dos ficheros por el micrófono falso, no leyendo el código.
- **La clave de sol no parecía una clave de sol**, dos intentos seguidos. Estaba
  escrita curva a curva como silueta, y de ahí salió una espiral con un palo: le
  faltaban los **dos cruces con el mástil**, que son lo que la hace reconocible, y
  escribiendo el contorno a mano hay que llevar la cuenta de los dos lados de cada
  cruce. Se arregló cambiando de idea: se declara la línea que recorre la pluma y
  cuánto pesa en cada punto —que es como se piensa una letra— y el contorno sale
  de desplazarla a los dos lados.
- **Y la armadura se escribía encima de la clave.** El hueco anterior al primer
  compás era un número fijo calculado para Do mayor, que no tiene alteraciones; en
  Fa sostenido son seis sostenidos y se metían en la clave y en el primer compás.
- **Centrar el afinador con `justify-center` le quitó el scroll.** Es la trampa
  clásica de flexbox: cuando el contenido no cabe se sale por los dos lados y no
  hay forma de bajar hasta lo que sobra. Se arregló el mismo día que se introdujo,
  y solo porque una sonda midió qué elementos no alcanzaba ningún ancestro.
- **Un botón que suma dos no puede vivir sobre un dominio que acota.** Los
  compases de una parte se alargaban de dos en dos, y `setBars` no deja bajar de
  lo que hay escrito: pegado a ese suelo, el «−» movía **uno** en vez de dos, y
  desde el suelo mismo no movía nada. El número saltaba distinto según lo que
  hubiera dentro, que es la peor clase de fallo porque parece capricho. De uno en
  uno no puede pasar: el tope solo corta cuando de verdad no queda sitio, y
  entonces el botón ya está apagado. De paso, el número se escribe —de cuatro a
  dieciséis eran doce pulsaciones— y lo tecleado se valida **al salir** y no a
  cada tecla, o borrar el campo para poner «10» lo dejaba en el mínimo al primer
  dígito y el segundo ya no entraba.
- **Y la barra que se abre encima de algo que crece no debía repartir, sino
  flotar.** Arreglado el reparto, la rueda de quintas salía **cortada por una
  recta** —lo que toca no es «hay más abajo», es «esto está roto»—. Sacándola del
  flujo no hay nada que repartir: la rueda sale redonda y el lienzo pasa de 328 px
  a 576. Es lo que ya hacía el cajón de herramientas de esa misma pantalla, que se
  abre hacia arriba; esta se abre hacia abajo.
- **Un tope en `vh` es una medida que caduca.** El `max-h-[38dvh]` que impedía
  que la rueda abierta se comiera componer se midió a ojo en un teléfono, y dejó
  de valer en cuanto la cabecera creció al ganar el conmutador de caras: 153 px
  de cabecera más 288 de barra más 61 de herramientas en 514 de pantalla dejaban
  **doce píxeles** para componer, con los 2.230 tests en verde. El número no
  estaba mal elegido, estaba condenado: dependía de lo que midieran sus vecinos.
  Lo reparte flexbox, que sí lo sabe.
- **Y el scroll no se puede poner en el hijo de un `<details>`.** El navegador
  mete `::details-content` por medio, así que el hijo con `min-h-0` no se entera
  de que su abuelo se ha encogido: el `<details>` se quedaba en 158 px y lo de
  dentro seguía midiendo 468 y saliéndose. Se probaron cuatro CSS distintos en la
  página de verdad antes de dar con el que funciona, que es poner el scroll en el
  propio `<details>`.
- **Medir una pantalla pide distinguir lo que no se está dibujando.** La sonda
  que recorre las pantallas daba veintitrés falsos positivos en 1920: eran los
  contenidos de un `<details>` **cerrado**, porque Chrome sigue devolviendo sus
  tamaños aunque no los pinte. Lo resuelve `checkVisibility`. Un medidor sin
  calibrar es peor que ninguno, así que ahora se comprueba devolviendo el fallo:
  con él detecta trece problemas, sin él cero.
- **Extraer una pieza compartida deja dos rastros que ningún test ve.** Al sacar
  el reproductor de progresiones a un hook, los tres sitios que lo usaban se
  quedaron con `useEffect` y `useRef` importados y sin usar, y con dos listas de
  dependencias incompletas: lo dijo ESLint, no la batería de tests. Y al meter el
  import del nuevo módulo con un script, cayó **dentro** de un `import` de varias
  líneas y rompió el fichero. Un `assert` de lo que se sustituye no basta: hay que
  mirar dónde acaba lo que se añade.
- **Un arreglo escrito y sin enchufar tumbaba una pantalla entera.** Cambiar a una
  tonalidad menor con bloques puestos lanzaba `RangeError` —los dos modos no
  nombran los mismos grados— y React tiraba el árbol encima de media hora de
  trabajo. La acción que lo arreglaba llevaba tiempo escrita, probada, y con un
  comentario que decía «lo llama el cambio de rueda»: no lo llamaba nadie.
- **Tres fallos de maquetación que ningún test veía y una captura sí.** La columna
  del acorde se salía de la pantalla porque un hijo de `flex` tiene
  `min-width: auto` y el centro se plantaba en lo que medía su barra; el mástil
  salía del tamaño de un sello porque las variables del reparto colgaban de una
  fila de la que el área de abajo era **hermana**, no hija; y en un teléfono la
  canción quedaba en una rendija con el inspector del acorde llevándose media
  pantalla. Los cinco comandos pasaban en los tres casos.
- **Centrar en una caja que recorta saca lo que no cabe por los dos lados.** Está
  escrito en el repositorio desde hace tiempo y se volvió a caer en ello dos veces
  seguidas, en tocar y en ensayar: `justify-center` dentro de un `overflow-hidden`
  deja el botón fuera de alcance en cuanto la ventana es baja.
- **Preguntarle a lo que todavía no existe.** El ensayo miraba su propio guion
  —que no se construye hasta empezar— para saber si había algo que ensayar, y
  decía «no hay nada» con la canción escrita delante. Había que preguntarle al
  montaje.
- **Un test que mira una sola tonalidad aprueba un temario que miente en doce.**
  Las lecciones se escribieron en Do mayor, se generan en la tonalidad de quien
  estudia y se comprobaban solo en Do mayor. En menor decían que `Em7` es «la
  única con tercera mayor y séptima menor», que `G7` lleva la quinta bemol y que
  la cadencia perfecta cierra «porque la sensible sube medio tono a la tónica»,
  con un quinto grado que no tiene sensible. Y la pregunta de la armadura miraba
  dónde cae la **nota** en la rueda y no la tonalidad, así que ocho de las
  veinticuatro contestaban mal —Do mayor y La menor entre ellas, que son con las
  que arranca la aplicación—. Nada de esto se ve leyendo el código: se ve
  generando las veinticuatro y leyéndolas.
- **Lo que sale de un generador no se publica sin mirarlo con calma.** El vídeo de
  la portada llevaba semanas en la primera página que ve cualquiera, y mirado
  despacio tenía dos cosas que no podían estar: el chico del fotograma tenía cara
  de un personaje de anime con dueño, y en la esquina de abajo seguía la estrella
  del generador. Ningún test mira eso, y para algo que se va a cobrar era el problema
  más caro de la página. Se cambió por una escena dibujada aquí, píxel a píxel
  ([adr/0069](./adr/0069-la-portada-es-una-escena-de-pixel.md)).
- **Una auditoría completa, el 2 de octubre de 2026, encontró lo que seis comandos en
  verde no veían.** Seguridad, rendimiento, accesibilidad y recorrido de extremo a
  extremo, con navegador y medidas, y de ahí salieron los ADR 0077 a 0085. Lo que
  enseñó, en una línea cada cosa:
  - **Cancelar bajaba el plan y no le decía nada a Stripe**, que seguía cobrando; y
    otro Checkout para cambiar de plan cobraba dos suscripciones. Escrito, probado y
    nunca ejecutado contra Stripe ([adr/0077](./adr/0077-la-suscripcion-se-guarda-en-la-cuenta.md)).
  - **El tope de entrar dejaba sin entrar a su dueño, y la dirección la escribía quien
    pedía**: con doce peticiones cambiando `X-Forwarded-For`, cada una tenía su
    contador. Los «cien milisegundos» de `scrypt` eran 31
    ([adr/0078](./adr/0078-los-topes-se-cuentan-con-la-direccion-que-vio-nuestro-proxy.md)).
  - **«`qwen3:8b` acierta los ocho» era falso**: resiste dos de ocho disfraces de la
    marca, y borrar bien la marca no cambió el número
    ([adr/0015](./adr/0015-un-solo-canal-de-texto-libre.md), «Corrección»).
  - **Navegar cerraba el micro con la barra diciendo que seguía escuchando**: cada
    página montaba su marco y al irse arrastraba al micro
    ([adr/0079](./adr/0079-el-marco-se-monta-una-vez-y-el-micro-sobrevive-a-navegar.md)).
  - **Cambiar de modo atascaba el deshacer y no devolvía la canción**: lo que el
    ADR 0030 daba por cierto no lo era
    ([adr/0080](./adr/0080-cambiar-de-modo-recuerda-lo-que-era-cada-bloque.md)).
  - **Recargar borraba el lienzo entero** de quien lo monta en muchas sesiones
    ([adr/0081](./adr/0081-el-lienzo-se-guarda-solo-en-el-navegador.md)).
  - **Componer saltaba al hidratar en un teléfono**, CLS de 0,116: el servidor pintaba
    lo de escritorio y el cliente lo corregía
    ([adr/0083](./adr/0083-componer-pinta-lo-de-escritorio-y-las-clases-lo-esconden.md)).
  - **Un botón que trabaja soltaba el foco al `<body>`**, y el panel de «Tempo»
    enseñaba 13 de sus 82 píxeles al llegar con el tabulador
    ([adr/0084](./adr/0084-lo-que-trabaja-no-se-apaga-y-el-foco-se-mueve-a-mano.md)).
  - **Una unidad de oído se aprobaba pulsando siempre la primera**, y una forma de F
    pedía la cejilla encima de una cuerda al aire
    ([adr/0085](./adr/0085-la-baraja-es-por-unidad-y-las-formas-se-eligen-por-nombre.md)).
- **El 90–99 % de los acordes era de una guitarra que no existe.** La sintética tiene
  justo los armónicos que se le pusieron, y con GuitarSet la tríada por tiempo salió
  en un 53–62 %. Y un conjunto anotado por otros puede no ser ciego para todos:
  basic-pitch se entrenó con GuitarSet, así que su cifra ahí no valía y hubo que
  medirlo con Guitar-TECHS
  ([adr/0152](./adr/0152-los-acordes-se-miden-con-guitarras-reales-y-el-motor-se-queda.md)).
