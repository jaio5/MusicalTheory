/**
 * De qué va cada unidad, en una o dos frases: la mitad de su presentación que
 * se ve también en el camino.
 *
 * Está separada de los contenidos (`presentaciones.ts`) para que `/aprender`,
 * que solo enseña el resumen de la unidad siguiente, no descargue la lista de
 * lo que entra en cada una de las ciento veintidós.
 */

/** De qué va cada unidad, por su id y en el orden del temario. */
export const RESUMENES_DE_UNIDAD: Readonly<Record<string, string>> = {
  // 1º de Elemental: El sonido escrito
  'e1-notas':
    'Antes de hablar de acordes hay que saber nombrar lo que suena. Siete nombres, unas alteraciones que los mueven y una distancia mínima que lo mide todo.',
  'e2-escala-mayor':
    'Toda la música tonal sale de una fórmula de tonos y semitonos. Con ella se saca la escala mayor de cualquier nota, y cada grado tiene un nombre propio.',
  'e1-escala':
    'La fórmula, ahora con los dedos. Tócala subiendo y bajando: el micrófono va comprobando cada nota.',
  'e1-claves':
    'El pentagrama dice la altura de una nota por el sitio en el que cae, y la clave dice qué nota es cada sitio.',
  'e1-leer-notas':
    'Leer una nota es reconocerla de un vistazo, sin contar líneas. Aquí salen una tras otra en clave de sol y en clave de fa, y se nombran lo más deprisa que puedas.',
  'e1-ritmo':
    'La otra mitad de la música es cuánto dura cada sonido. Las figuras lo dicen, y el compás las agrupa.',
  'e1-oido-ritmo':
    'Primero suena el pulso y luego un compás de ritmo sobre una nota, y hay que decir cuál de los ritmos escritos era. Es el dictado rítmico, con las figuras que acabas de ver.',
  'e1-leer-ritmo':
    'Saber cuánto vale una figura no es lo mismo que tocarla a tiempo. Suena un compás de metrónomo y se pulsa el ritmo escrito, golpe a golpe.',
  'e2-sincopa':
    'El ritmo no es solo cuánto dura cada nota, sino en qué parte del pulso cae. Lo que suena donde no se espera es lo que hace que una canción empuje.',
  'e1-expresion':
    'La partitura no solo dice qué notas suenan: dice cómo. Cuánto suenan, cómo se unen o se separan y cuándo se frena.',
  'e1-cantar':
    'Leer una melodía y cantarla es la otra mitad de leer. Suena la cadencia y la primera nota, y se canta en Do mayor nota a nota; el micro escucha la altura.',
  'e1-dictado':
    'El dictado del conservatorio: suena una melodía y se escribe en el pentagrama. La primera nota ya está, y todas duran lo mismo.',
  // 2º de Elemental: Intervalos, frases y armaduras
  'e2-intervalos':
    'Un intervalo es la distancia entre dos notas. Se cuenta en dos pasos: cuántos nombres abarca y cuántos semitonos mide.',
  'e2-oido-intervalos':
    'Suenan dos notas de tu tonalidad y hay que decir qué intervalo forman. Es por donde empieza el oído: un acorde son intervalos apilados.',
  'e2-oido-melodia':
    'Suena la casa y luego unas pocas notas de tu escala, y hay que decir cuáles eran. Es el dictado del conservatorio, con las respuestas a la vista.',
  'e3-compuesto':
    'No todo el pulso se parte en dos. Cuando se parte en tres sale el 6/8 de las baladas, el 12/8 del blues y el balanceo del swing.',
  'e2-oido-sincopa':
    'El mismo dictado, ahora con lo que se sale del pulso: la síncopa, el contratiempo, el tresillo y el seis por ocho. Se oyen contra el pulso, que sigue sonando.',
  'e2-leer-ritmo':
    'Ahora lo que se sale del pulso, pulsado: la síncopa, el contratiempo y el tresillo, y el 6/8, que se cuenta en dos pulsos de tres corcheas.',
  'e2-motivo-y-frase':
    'Una melodía no se inventa nota a nota: se coge una idea corta, se repite, se varía, y con eso se arman frases que preguntan y contestan.',
  'e3-periodo-y-forma':
    'Dos frases que se contestan hacen un periodo, y unas pocas secciones que vuelven hacen una canción. Saber cómo se ordenan es saber dónde va cada idea.',
  'e3-rueda':
    'Cada tonalidad lleva sus alteraciones fijas al principio del pentagrama. El círculo de quintas las ordena y dice cuáles son vecinas.',
  'e2-leer-notas':
    'Más notas y más lejos del pentagrama: dos líneas adicionales por cada lado, en sol y en fa, y menos tiempo para cada una.',
  'e2-cantar':
    'Las mismas melodías, ahora en Sol y en Fa mayor con su armadura, y con saltos más grandes, hasta la quinta.',
  'e2-dictado':
    'Un dictado con saltos de cuarta y de quinta, en tonalidades de una alteración: la armadura ya pone el sostenido o el bemol.',
  // 3º de Elemental: El modo menor y otras escalas
  'e3-menores':
    'El modo menor no es una escala sino tres. La natural es la de la armadura; la armónica sube la séptima para tener sensible; la melódica sube también la sexta para poder cantarla. Y la dórica, que sube solo la sexta, es ya un modo.',
  'e2-menor':
    'La escala menor tal como sale de su armadura. Tócala entera y escucha cómo cae la tercera.',
  'p6-armonica':
    'La escala de la que sale la dominante en menor. Al tocarla se oye la segunda aumentada entre el sexto y el séptimo grado.',
  'e3-melodica':
    'La menor que sube la sexta y la séptima para cantarse sin el salto de la armónica. Tócala subiendo y bajando tal como se escribe al subir.',
  'e3-intervalos-alterados':
    'Un intervalo puede tener un semitono más que el mayor o el justo, o uno menos que el menor o el justo. Son los aumentados y los disminuidos, y el tritono es el más famoso.',
  'e3-cromatica':
    'Hay escalas que no salen de ninguna tonalidad: la cromática pasa por todos los semitonos y la de tonos por ninguno. Escribirlas bien es decidir qué nombre lleva cada sonido.',
  'e4-escalas':
    'Las escalas de la guitarra popular, explicadas con la teoría que ya tienes: qué quitan, qué añaden y sobre qué encajan.',
  'e3-pentatonica':
    'La escala mayor sin sus dos semitonos: quitando el cuarto y el séptimo grado quedan cinco notas que no rozan nunca.',
  'e4-pentatonica':
    'La escala menor natural sin su segundo ni su sexto grado: cinco notas, las mismas que la pentatónica mayor de su relativa.',
  'e4-blues': 'La pentatónica menor con una nota de paso: la quinta disminuida, la «blue note».',
  'e3-blues-mayor':
    'La pentatónica mayor con una nota de paso: la tercera menor, que se toca rozando la mayor. Es el blues que suena alegre.',
  'e3-oido-escalas':
    'Suena una escala entera desde tu tónica y hay que decir cuál es. Las menores se parecen mucho: lo que las separa es una o dos notas, y eso es lo que hay que oír.',
  'e3-formas-clasicas':
    'Las obras se ordenan con unos pocos planos: dos partes, una vuelta, un estribillo que regresa o un tema que se transforma. La canción los usa todos.',
  'e3-siete-claves':
    'Además de la de sol y la de fa en cuarta hay otras cinco. Cada una pone una nota en su línea, y así cada voz y cada instrumento escribe su registro sin líneas adicionales.',
  'e3-leer-notas':
    'La clave de do en tercera es la de la viola: el Do central en la tercera línea. Se lee como las demás, deprisa y sin contar desde abajo.',
  'e3-leer-ritmo':
    'Todos los compases del Elemental, del 2/4 al 12/8: el 9/8 y el 12/8 se cuentan en tres y cuatro pulsos de tres corcheas, un poco más deprisa.',
  'e3-cantar':
    'Cantar hasta con dos alteraciones y, por primera vez, en menor: la melodía sale de la menor natural y vuelve a su tónica.',
  'e3-dictado':
    'El dictado, hasta con dos alteraciones y en mayor y en menor, con saltos de hasta una sexta.',
  // 4º de Elemental: Los acordes de la tonalidad
  'e2-calidades':
    'Un acorde de tres notas se construye apilando terceras. Según sean mayores o menores sale una de cuatro especies, y cada una suena distinta.',
  'e2-repaso': 'Suena un acorde y hay que decir de qué especie es. La tercera es la que lo delata.',
  'e1-grados':
    'Cada nota de la escala da un acorde, y se nombra con un número romano. Con eso una progresión se escribe igual en cualquier tonalidad.',
  'e1-oido':
    'Saber que el V tira hacia el I y reconocerlo cuando suena son dos cosas, y la segunda es la que sirve con la guitarra puesta.',
  'e4-arpegio-tonales':
    'Los tres acordes que sostienen la tonalidad, en el mástil y nota a nota. El micrófono comprueba cada una.',
  'e3-oido':
    'Lo que dice el círculo se oye: la relativa son las mismas notas con otro centro, y a una vecina, la de arriba o la de abajo, solo se llega trayendo una nota de fuera.',
  'e4-cifrado':
    'Las canciones no se escriben en pentagrama sino en una hoja con los acordes encima de la letra. Cada cifrado dice la fundamental, la especie y, si hace falta, qué va en el bajo.',
  'e4-esquemas-pop':
    'Media música popular cabe en unos pocos bucles de acordes. Con los grados ya sabidos, se reconocen en cualquier tonalidad y se ve que muchos son el mismo empezando por otro sitio.',
  'e4-oido-esquemas':
    'Las canciones repiten unos pocos caminos de acordes. Aquí suenan en tu tonalidad y hay que reconocer cuál es, como se reconoce una cara.',
  'e4-armonizar':
    'Ya sabes qué acordes tiene tu tonalidad. Ahora, al revés: dada una melodía, cuáles le caben debajo y cuál cuenta lo que quieres.',
  'e4-transporte':
    'Una canción se puede cantar más aguda o más grave sin dejar de ser ella: se mueve entera la misma distancia. La cejilla hace lo mismo con la guitarra sin cambiar las formas.',
  'e4-caged':
    'Con cinco formas de acorde abierto y la cejilla se toca cualquier acorde en cualquier zona del mástil. Basta saber dónde cae su fundamental.',
  'e4-amalgama':
    'No todos los compases tienen los pulsos iguales: el 5/8 junta uno de dos corcheas y otro de tres. Y una pieza puede cambiar de compás, diciendo qué figura vale lo mismo antes y después.',
  'e4-grupos-artificiales':
    'El tresillo mete tres figuras donde caben dos. Hay más: el dosillo y el cuatrillo en los compuestos, y el quintillo y el seisillo en los simples.',
  'e4-leer-ritmo':
    'Tres compases seguidos y más deprisa, en simple y en compuesto, como en la lectura rítmica de la prueba de acceso.',
  'e4-enarmonias':
    'Si mayor y Dob mayor suenan igual y se escriben con otras letras. Son tonalidades enarmónicas, y sus armaduras suman doce alteraciones.',
  'e4-leer-notas':
    'Las cuatro claves del Elemental, también la de do en cuarta, con doce notas en cada una y dos segundos para cada nota.',
  'e4-cantar':
    'La lectura entonada de la prueba de acceso: hasta cuatro alteraciones, en mayor y en menor, con saltos hasta la octava.',
  'e4-dictado':
    'El dictado de la prueba de acceso, de alturas: hasta cuatro alteraciones y saltos hasta la octava.',
  // 1º de Profesional: Las cadencias y los modos
  'p6-cadencias':
    'Una cadencia es el final de una frase, y hay pocas formas de hacerlo. Unas cierran del todo, otras dejan la frase en el aire.',
  'p6-oido':
    'Suena el final de una frase y hay que decir si ha terminado o se ha quedado a medias.',
  'p5-modos':
    'Un modo son las notas de la escala mayor tomando otra como centro. Lo que cambia es dónde caen los semitonos, y con ellos el carácter.',
  'p5-oido':
    'Suenan tres acordes que vuelven a casa por caminos distintos, y hay que oír si traen la sensible: es la nota que separa el modo mayor del mixolidio, y el menor armónico del eólico. Luego, qué modo pinta la nota de fuera.',
  'p5-dorico': 'Un menor con la sexta mayor. Tócalo y escucha esa sexta.',
  'p5-frigio': 'Un menor con la segunda menor pegada a la tónica, el color del flamenco.',
  'p2-ornamentos':
    'Las notas pequeñas y los signos que adornan una nota: se escriben con sus vecinas de la escala, y cómo se tocan cambia con la época.',
  'p1-leer-ritmo':
    'Tres compases más deprisa, con la negra a 92: leer a primera vista sin pararse a contar.',
  'p1-leer-notas':
    'Las cuatro claves con tres líneas adicionales por cada lado: lo que se lee en una partitura de verdad.',
  'p1-cantar': 'Melodías que pasan de la octava, hasta con cinco alteraciones.',
  'p1-dictado': 'El dictado se sale de la octava, hasta con cinco alteraciones.',
  // 2º de Profesional: Los modos enteros
  'p3-mixolidio': 'Un mayor con la séptima menor. Es la escala del rock y de la dominante.',
  'p6-lidio': 'Un mayor con la cuarta aumentada. Tócalo y escucha cómo esa cuarta no baja.',
  'p6-locrio':
    'Un menor con la segunda y la quinta bemoles. Sin quinta justa la tónica no asienta, y por eso casi nadie compone en él.',
  'p6-oido-modos':
    'Suena un modo entero desde tu tónica, como los acabas de tocar, y hay que decir cuál es. Cada uno se reconoce por una nota: la que lo separa del mayor o del menor.',
  'p5-tonos':
    'Seis notas a un tono cada una. Sin semitonos no hay sensible ni nada que pida resolver, y por eso suena a sueño.',
  'p2-claves-y-transporte':
    'Quedan tres claves por leer, y cambiar de clave es también la forma de transportar de cabeza. Una melodía se escribe a otra altura moviendo cada nota lo mismo, y así se escribe para el clarinete o la trompa.',
  'p2-leer-ritmo':
    'Cuatro compases a la negra a 100: la lectura rítmica más larga y más rápida de la aplicación.',
  'p2-leer-notas':
    'Las siete claves, con dieciséis notas por clave y segundo y medio para cada una: leer como se lee a primera vista.',
  'p2-cantar':
    'Cantar en cualquiera de las veinticuatro tonalidades, con más de una octava de ámbito.',
  'p2-dictado':
    'El dictado en cualquiera de las veinticuatro tonalidades, con más de una octava de ámbito.',
  // 3º de Profesional: Funciones, inversiones y séptimas
  'p1-funciones':
    'Cada acorde hace un papel: reposa, se aleja o aprieta para volver. Ese papel es su función, y vale más que su nombre.',
  'p1-oido':
    'La función es lo que menos se puede estudiar leyendo. Aquí suena un acorde dentro de su tonalidad y hay que decir si reposa, se aleja o aprieta.',
  'p1-menor-andaluza':
    'El modo menor saca sus acordes de dos escalas: la natural da el VII y el VI, y la armónica, la dominante que cierra. Con ellos se hace la cadencia más reconocible de la música española.',
  'p2-inversiones':
    'Un acorde no cambia de nombre por cambiar de bajo, pero sí de color. Cada inversión tiene su cifrado y su uso.',
  'p2-oido-inversiones':
    'Un acorde no cambia de nombre por cambiar de bajo, pero se oye distinto. Aquí suena y hay que decir qué nota lleva abajo.',
  'p2-arpegio-inversiones':
    'El mismo acorde tres veces, empezando cada vez por otra de sus notas. Tocarlo así es encontrar en el mástil lo que el cifrado escribe con 6 y 6/4.',
  'p2-enlaces':
    'Pasar de un acorde a otro es mover cuatro voces. Hay maneras que suenan bien y maneras que la armonía clásica prohíbe, y cada regla tiene su razón.',
  'p2-notas-extranas':
    'Una melodía no canta solo las notas del acorde. Las que se cuelan entre ellas tienen nombre, según cómo llegan y cómo se van.',
  'p2-pedal':
    'A veces el bajo se queda quieto y los acordes cambian encima. La barra del cifrado lo escribe, y no siempre significa lo mismo.',
  'p2-cuatriadas':
    'Añadiendo otra tercera sale un acorde de cuatro notas. Según la tríada y la séptima que lleve, cambia lo que hace.',
  'p2-cifrado':
    'El acorde más importante de la armonía tonal. Lleva el tritono, y sus dos notas tienen un camino fijo al resolver.',
  'p2-oido':
    'Suena una tríada y luego la misma con su séptima. Hay que oír la nota que se añade: sobre la tónica o el cuarto grado descansa, y sobre la dominante pide resolver, suene antes o después.',
  'p3-oido-especies':
    'Suena una cuatríada y hay que decir de qué especie es. Las cuatro que más se usan se separan por una sola nota, y esa nota se oye.',
  'p3-arpegio-septimas':
    'Tres cuatríadas sobre la misma fundamental, nota a nota. De una a la siguiente cambia una sola nota, y bajo los dedos se nota cuál.',
  // 4º de Profesional: Dominantes secundarias, modulación y cromatismo
  'p3-cuatriadas-diatonicas':
    'Cada grado de la escala da una cuatríada, y no todas son iguales. Encadenadas como ii–V–I, son la cadencia del jazz.',
  'p3-arpegio-ii-v-i':
    'La cadencia del jazz en el mástil, nota a nota. Tres cuatríadas que caen por quintas hasta la tónica.',
  'p3-quintas':
    'El V–I se puede encadenar hacia atrás: cada acorde, una quinta por encima del siguiente. Así se recorren los siete grados sin salir de la tonalidad.',
  'p4-secundarias':
    'Cualquier grado mayor o menor puede tener su propia dominante. Durante un momento ese grado hace de tónica.',
  'p4-oido-secundarias':
    'Antes de un acorde puede sonar su propia dominante, con una nota que no es de la tonalidad. Aquí hay que oír si está o si suena el acorde de casa.',
  'p4-arpegio-secundaria':
    'La dominante de la dominante, su resolución y la vuelta a casa, nota a nota. Lo de fuera se toca: la sensible del acorde que viene y, en menor, también el sexto grado elevado.',
  'p4-modulacion':
    'Modular es cambiar de tónica de verdad, no un momento. Se va casi siempre a una tonalidad vecina, y se hace por un acorde que pertenece a las dos.',
  'p3-prestados':
    'Un acorde se puede tomar prestado del modo paralelo —el que tiene la misma tónica—. Es de fuera, pero lleva siglos usándose.',
  'p3-oido':
    'Suena la casa y luego otro acorde, y hay que decir si es de la tonalidad o viene de fuera, y si lo de fuera aclara u oscurece.',
  'p1-plagal-rock':
    'La armonía clásica cierra con la dominante; el rock, muchas veces, con la subdominante. Sin sensible, el final suena más abierto y más de guitarra.',
  'p5-napolitana':
    'Dos acordes alterados que la armonía clásica usa para llegar a la dominante con más fuerza.',
  'p5-disminuidos':
    'Tres terceras menores apiladas dan el acorde más inestable de la tonalidad. Hace de dominante, une dos acordes de paso y, por simétrico, solo hay tres distintos.',
  'p5-modulacion-cromatica':
    'No siempre se modula por un acorde común. Una nota que sube un semitono, un acorde que se lee con otras notas o un salto sin aviso llevan también a otra tonalidad, y más lejos.',
  // 5º de Profesional: Analizar las formas, y la armonía de la guitarra
  'p1-analisis':
    'Todo lo estudiado, junto y sobre una canción: de qué tonalidad es, qué hace cada acorde, cómo acaba cada frase y cómo se ordenan.',
  'p5-texturas':
    'Antes que la armonía, se oye cuántas líneas suenan y cómo se relacionan: una sola, todas a la vez o cada una a lo suyo.',
  'p5-variacion-y-rondo':
    'Tres formas por dentro: qué se queda y qué cambia en unas variaciones, dónde vuelve el estribillo de un rondó y cómo se reconoce una forma lied.',
  'p5-forma-sonata':
    'La forma de los primeros movimientos clásicos: dos temas que se oponen, un desarrollo que los rompe y una vuelta en la que se reconcilian.',
  'e4-compuestos':
    'Pasada la octava los intervalos siguen contando. Hacen falta para nombrar las notas que se suman encima de un acorde de séptima: la 9, la 11 y la 13.',
  'p5-tensiones':
    'Los cifrados de la guitarra moderna llevan números que no son grados: dicen qué nota se suma al acorde, contando desde su fundamental.',
  'p4-sustituciones':
    'Un acorde puede ir donde iría otro cuando hace su mismo papel y comparte sus notas. La sustitución tritonal lleva la idea al extremo.',
  'p4-oido':
    'Lo único que justifica una sustitución es que suene igual de bien en ese sitio. Aquí se oye la diferencia: el VI por la tónica, el II por el IV y el sustituto tritonal por la dominante.',
  // 6º de Profesional: El coral, los estilos y el jazz
  'p6-coral':
    'Un coral es la Armonía entera en poco espacio: cada acorde con su cifra, una cadencia en cada calderón y alguna modulación a un tono vecino.',
  'p6-estilos':
    'Barroco, Clasicismo y Romanticismo se distinguen por cómo reparten las voces, cómo ordenan las frases y qué acordes usan.',
  'p4-rearmonizar':
    'La misma melodía puede contar otra cosa con otros acordes debajo. Las herramientas ya las tienes —funciones, préstamos, dominantes secundarias—; aquí se usan sin que la melodía choque.',
  'p6-acorde-escala':
    'Sobre cada acorde de la tonalidad cabe una escala: sus mismas notas empezando por la fundamental. Saber cuál es dice qué se puede tocar encima, y qué nota le da su color.',
  'p6-jazz':
    'El jazz encadena dominantes y ii–V para que la armonía no se pare nunca. Con cuatro fórmulas se lee buena parte de los estándares, empezando por el blues.',
};

/** El resumen de una unidad. Sin él revienta, igual que `presentacionDe`. */
export function resumenDe(unitId: string): string {
  const resumen = RESUMENES_DE_UNIDAD[unitId];
  if (resumen === undefined) {
    throw new Error(`La unidad «${unitId}» no tiene resumen`);
  }
  return resumen;
}
