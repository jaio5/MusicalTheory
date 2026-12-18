/**
 * Lo que se cuenta al entrar en una unidad: de qué va y qué va a entrar.
 *
 * Se entraba directo a la teoría y a las preguntas sin saber hacia dónde iban,
 * que es justo lo que no hace una clase: el profesor dice primero qué se va a
 * ver hoy, y así cada explicación cae en un sitio que ya estaba preparado. Y lo
 * que se promete aquí es **lo que luego se pregunta**: los contenidos hacen de
 * contrato con la lección, y la prueba no se sale de él (adr/0096).
 *
 * **Vive aparte del temario, y por peso.** Iba dentro de `COURSES`, y el temario
 * lo lee todo el que lee el avance: la cuenta, que no pinta ninguna, el repaso,
 * el trozo que componer descarga al sumar y el camino entero. Aquí solo lo
 * importa quien lo pinta, que es la pantalla de la unidad.
 *
 * El resumen va aparte, en `resumenes.ts`: el camino de `/aprender` enseña el de
 * la unidad siguiente y nada más, y con los contenidos en el mismo fichero se
 * los llevaba todos —el empaquetador no separa un módulo por lo que se usa de
 * él—. Los dos van por id de unidad, que es la llave que no cambia
 * (`curriculum.ts`), y en el orden del temario.
 */

import { resumenDe } from './resumenes';

/** Lo que se cuenta antes de empezar una unidad. */
export interface Presentacion {
  /** De qué va la unidad, en una o dos frases y sin tecnicismos todavía. */
  readonly resumen: string;
  /** Lo que va a entrar, punto por punto. Es lo que luego se pone a prueba. */
  readonly contenidos: readonly string[];
}

/** Lo que va a entrar en cada unidad, por su id. */
export const CONTENIDOS_DE_UNIDAD: Readonly<Record<string, readonly string[]>> = {
  // 1º de Elemental: El sonido escrito
  'e1-notas': [
    'Los siete nombres de las notas y su orden',
    'Sostenido, bemol y becuadro: qué hace cada uno',
    'Tono y semitono, y dónde están los dos semitonos naturales',
    'Notas enarmónicas: un mismo sonido con dos nombres',
  ],
  'e2-escala-mayor': [
    'La fórmula: tono, tono, semitono, tono, tono, tono, semitono',
    'Por qué hacen falta alteraciones fuera de Do',
    'Los nombres de los grados: tónica, supertónica, mediante, subdominante, dominante, superdominante y sensible',
    'Grados tonales y grados modales',
  ],
  'e1-escala': [
    'Subir y bajar la escala mayor de la tonalidad elegida',
    'Notar dónde caen los dos semitonos en el mástil',
  ],
  'e1-claves': [
    'Líneas, espacios y líneas adicionales',
    'La clave de sol en segunda línea',
    'La clave de fa en cuarta línea',
    'Por qué la guitarra se escribe una octava más alta de lo que suena',
  ],
  'e1-leer-notas': [
    'Nombrar notas sueltas en clave de sol y en clave de fa',
    'Ocho notas seguidas, con una línea adicional por cada lado',
    'El objetivo: tres segundos por nota, con una mal como mucho',
  ],
  'e1-ritmo': [
    'Las figuras, de la redonda a la semicorchea, y lo que vale cada una',
    'Sus silencios',
    'El puntillo y la ligadura',
    'Compases simples: 2/4, 3/4 y 4/4, y cuántas corcheas caben en cada uno',
  ],
  'e1-oido-ritmo': [
    'Oír el pulso y contar las partes del compás',
    'Negras, corcheas, blancas y el silencio de negra',
    'La negra con puntillo y su corchea',
    'Elegir, entre cuatro escritos, el ritmo que ha sonado',
  ],
  'e1-leer-ritmo': [
    'Negras, corcheas, blancas, el silencio de negra y la negra con puntillo',
    'Compases de 2/4, 3/4 y 4/4, con la negra a 60',
    'Un toque por nota y ninguno en los silencios',
    'Cada golpe dice si entró a tiempo, pronto o tarde',
  ],
  'e2-sincopa': [
    'Partes fuertes y débiles, y la «y» de cada parte',
    'Síncopa y contratiempo, y en qué se diferencian',
    'La anacrusa: lo que entra antes de la primera barra',
    'La síncopa del rasgueo pop',
  ],
  'e1-expresion': [
    'Dinámica: de pp a ff, crescendo y diminuendo',
    'Articulación: legato, staccato y acento',
    'Agógica: ritardando y a tempo',
  ],
  'e1-cantar': [
    'El I–IV–V–I y la primera nota, de referencia',
    'Melodías en Do mayor de tres a siete notas, que empiezan y acaban en la tónica',
    'Por grados conjuntos y con saltos de tercera',
    'Se acierta la altura, en cualquier octava',
  ],
  'e1-dictado': [
    'Melodías en Do mayor, entre el Do central y su octava',
    'Por grados conjuntos y con saltos de tercera',
    'Escribir cada nota en su línea o su espacio',
    'Melodías de tres a siete notas',
  ],
  // 2º de Elemental: Intervalos, frases y armaduras
  'e2-intervalos': [
    'Clasificación numérica: de la segunda a la octava',
    'Justos, mayores, menores, aumentados y disminuidos',
    'Inversión de intervalos: suman nueve y cambian de especie',
    'Consonancias y disonancias',
  ],
  'e2-oido-intervalos': [
    'Segundas y terceras, mayores y menores',
    'Cuarta, quinta y octava justas, y la sexta mayor',
    'Intervalos melódicos, subiendo y bajando, y armónicos',
  ],
  'e2-oido-melodia': [
    'Reconocer de oído una melodía corta que sale de la tónica',
    'Grados conjuntos y saltos a las notas del acorde de la tónica',
    'Elegir, entre cuatro, las notas que han sonado',
  ],
  'e3-compuesto': [
    'Compases compuestos: el 6/8, el 9/8 y el 12/8, por grupos de tres corcheas',
    'El tresillo de corcheas',
    'Las corcheas swing y el shuffle',
  ],
  'e2-oido-sincopa': [
    'La síncopa: la nota larga donde no cae el pulso',
    'El contratiempo: la corchea entre golpe y golpe',
    'El tresillo frente a las dos corcheas',
    'El seis por ocho, con el pulso partido en tres',
  ],
  'e2-leer-ritmo': [
    'La síncopa, el contratiempo y el tresillo de corcheas',
    'El 6/8, con la negra con puntillo a 50',
    'Compases simples con la negra a 66',
    'Dos compases seguidos',
  ],
  'e2-motivo-y-frase': [
    'El motivo: una idea de uno o dos compases',
    'Repetirlo y variarlo: la progresión melódica',
    'La frase de cuatro compases, que acaba abierta o cerrada',
    'Pregunta y respuesta',
  ],
  'e3-periodo-y-forma': [
    'El periodo de ocho compases: antecedente y consecuente',
    'Periodo paralelo y contrastante',
    'Estrofa, estribillo, pre-estribillo, puente, intro y outro',
    'Las formas estrófica y AABA',
  ],
  'e3-rueda': [
    'La armadura y el orden de los sostenidos y los bemoles',
    'Saber la tonalidad mirando la armadura',
    'Tonalidades vecinas: una quinta arriba y una abajo',
    'Tonalidad relativa: la misma armadura con otro centro',
  ],
  'e2-leer-notas': [
    'Notas con dos líneas adicionales, por encima y por debajo',
    'Diez notas seguidas en cada clave',
    'El objetivo: dos segundos y medio por nota',
  ],
  'e2-cantar': [
    'Do, Sol y Fa mayor, con su armadura',
    'Saltos de cuarta y de quinta',
    'Melodías de cuatro a ocho notas que vuelven a la tónica',
  ],
  'e2-dictado': [
    'Do, Sol y Fa mayor, con su armadura',
    'Saltos de cuarta y de quinta',
    'Melodías de cuatro a ocho notas',
  ],
  // 3º de Elemental: El modo menor y otras escalas
  'e3-menores': [
    'La escala menor natural y su relativa mayor',
    'La escala menor armónica: la sensible y la segunda aumentada',
    'La escala menor melódica: subiendo y bajando',
    'Modo mayor y modo menor: la tercera manda',
    'La dórica: el VI subido y sin sensible, que es un modo',
  ],
  'e2-menor': ['Subir y bajar la menor natural', 'Oír la tercera menor sobre la tónica'],
  'p6-armonica': ['Subir y bajar la menor armónica', 'Oír la sensible y la segunda aumentada'],
  'e3-melodica': [
    'Subir y bajar la menor melódica ascendente',
    'Oír la sexta y la séptima mayores encima de la tercera menor',
  ],
  'e3-intervalos-alterados': [
    'Aumentados y disminuidos: un semitono más o menos',
    'La cuarta aumentada y la quinta disminuida, el tritono',
    'Invertirlos: el aumentado pasa a disminuido',
    'Intervalos enarmónicos, y ampliar y reducir los alterados',
  ],
  'e3-cromatica': [
    'La escala cromática, subiendo con sostenidos y bajando con bemoles',
    'La escala de tonos, y por qué solo hay dos',
    'Enarmonía práctica: cuándo hace falta una doble alteración',
  ],
  'e4-escalas': [
    'Las pentatónicas como escalas sin semitonos',
    'La escala de blues y su quinta disminuida',
    'Qué escala va encima de cada tonalidad',
  ],
  'e3-pentatonica': [
    'Las cinco notas que quedan al quitar el IV y el VII',
    'Tocarla subiendo y bajando',
  ],
  'e4-pentatonica': [
    'Las cinco notas de la pentatónica menor',
    'Por qué comparte notas con la pentatónica mayor relativa',
  ],
  'e4-blues': ['Subir y bajar la escala de blues', 'Oír la quinta disminuida de paso'],
  'e3-blues-mayor': [
    'Subir y bajar la escala de blues mayor',
    'Oír la tercera menor que roza la mayor',
  ],
  'e3-oido-escalas': [
    'La mayor y las tres menores, desde la misma tónica',
    'La nota que separa la armónica y la melódica de la natural',
    'Las dos pentatónicas y la de blues',
    'Una escala que baja',
  ],
  'e3-formas-clasicas': [
    'Binaria (AB), ternaria (ABA) y rondó (ABACA)',
    'Tema y variaciones',
    'Adónde va la primera parte de una binaria',
    'Estrofa, estribillo y AABA vistos como formas clásicas',
  ],
  'e3-siete-claves': [
    'Las siete claves y la nota que da cada una',
    'Quién lee cada clave, hoy y en la escritura antigua',
    'Leer en clave de do en tercera y en cuarta',
    'Para qué sirve que haya tantas',
  ],
  'e3-leer-notas': [
    'Leer en clave de do en tercera',
    'Repasar sol y fa con diez notas en cada una',
    'El objetivo: dos segundos y medio por nota',
  ],
  'e3-leer-ritmo': [
    'Compases de 2/4, 3/4 y 4/4, con la negra a 76',
    'El 6/8, el 9/8 y el 12/8, con la negra con puntillo a 56',
    'Más síncopas, contratiempos y tresillos',
  ],
  'e3-cantar': [
    'Tonalidades hasta con dos sostenidos o dos bemoles',
    'Mayores y menores',
    'Saltos hasta la sexta',
    'Melodías de cinco a ocho notas',
  ],
  'e3-dictado': [
    'Tonalidades hasta con dos sostenidos o dos bemoles',
    'Mayores y menores',
    'Saltos hasta la sexta',
  ],
  // 4º de Elemental: Los acordes de la tonalidad
  'e2-calidades': [
    'Fundamental, tercera y quinta',
    'Tríada mayor, menor, disminuida y aumentada, por sus intervalos',
    'Qué especie sale sobre cada grado de la escala',
  ],
  'e2-repaso': ['Mayor, menor y disminuido, solo con el oído'],
  'e1-grados': [
    'Los siete acordes de la tonalidad',
    'El número romano y lo que dice su mayúscula o minúscula',
    'I, IV y V: los grados tonales, los que sostienen la tonalidad',
  ],
  'e1-oido': ['Reconocer de oído la tónica, la subdominante y la dominante'],
  'e4-arpegio-tonales': [
    'Tocar nota a nota el I, el IV y el V de la tonalidad elegida, y volver al I',
    'Cada acorde de abajo arriba: fundamental, tercera y quinta',
    'En menor, el iv menor y el V mayor, con la sensible',
  ],
  'e3-oido': [
    'Distinguir de oído la relativa de la vecina',
    'Notar la nota nueva que trae un cambio de tonalidad',
    'La vecina de abajo: su acorde es de casa, y la nota que la separa no',
  ],
  'e4-cifrado': [
    'Mayor, menor y disminuido: la letra sola, la m y el dim',
    'La séptima: 7 y maj7, y cuál lleva el V',
    'La barra: qué nota va en el bajo',
    'Leer una hoja de acordes por sus grados',
  ],
  'e4-esquemas-pop': [
    'I–V–vi–IV y sus rotaciones; en menor, i–VI–III–VII',
    'El doo-wop, I–vi–IV–V, y la cadencia andaluza en menor',
    'I–IV–V: los tres acordes del rock and roll',
    'El blues de doce compases: qué acorde va en cada compás',
  ],
  'e4-oido-esquemas': [
    'Reconocer cuatro esquemas de acordes que sostienen medio repertorio',
    'En mayor, I–V–vi–IV, I–IV–V–IV, vi–IV–I–V e I–vi–IV–V; en menor, los suyos, con la cadencia andaluza',
    'Volver a casa desde la subdominante o desde la dominante',
  ],
  'e4-armonizar': [
    'En el tiempo fuerte, la nota de la melodía es del acorde',
    'Los tres acordes de la tonalidad que tienen una nota',
    'Las notas de paso, en tiempo débil',
    'Qué acorde cierra una frase que acaba en la tónica',
  ],
  'e4-transporte': [
    'Transportar: mismos grados, otros nombres',
    'Subir o bajar una canción contando semitonos',
    'La cejilla: en el traste n, n semitonos más arriba',
    'Qué forma tocar para sonar en tu tonalidad',
  ],
  'e4-caged': [
    'Las cinco formas abiertas y la cejilla',
    'En qué cuerda cae la fundamental de las formas de E y de A',
    'En qué traste va el acorde de tu tonalidad',
    'El orden C–A–G–E–D por el mástil',
  ],
  'e4-amalgama': [
    'Compases de amalgama: 5/8, 7/8 y 5/4',
    'Dónde cae el acento en cada grupo',
    'Cambios de compás y hasta dónde valen',
    'Las equivalencias: negra = negra y negra = negra con puntillo',
  ],
  'e4-grupos-artificiales': [
    'Qué es un grupo artificial y cómo se escribe',
    'Tresillo, quintillo y seisillo en los compases simples',
    'Dosillo y cuatrillo en los compuestos',
    'Cuánto ocupa cada uno',
  ],
  'e4-leer-ritmo': [
    'Tres compases de corrido',
    'La negra a 84 y la negra con puntillo a 60',
    'Todas las figuras y compases del Elemental',
  ],
  'e4-enarmonias': [
    'Las tonalidades enarmónicas, mayores y menores',
    'Por qué sus armaduras suman doce',
    'Cuál se escribe y por qué',
    'Las notas con doble alteración',
  ],
  'e4-leer-notas': [
    'Leer en clave de do en cuarta',
    'Sol, fa y do en tercera, otra vez',
    'Doce notas por clave, a dos segundos cada una',
  ],
  'e4-cantar': [
    'Tonalidades hasta con cuatro sostenidos o cuatro bemoles',
    'Saltos hasta la octava',
    'Melodías de hasta ocho notas',
  ],
  'e4-dictado': [
    'Tonalidades hasta con cuatro sostenidos o cuatro bemoles',
    'Saltos hasta la octava',
    'Melodías de hasta ocho notas',
  ],
  // 1º de Profesional: Las cadencias y los modos
  'p6-cadencias': [
    'Cadencia perfecta: V–I, y por qué es la más conclusiva',
    'Cadencia imperfecta: el mismo enlace sin tanto peso',
    'Cadencia plagal: IV–I',
    'Semicadencia: la frase que se para en la dominante',
    'Cadencia rota: V–VI',
  ],
  // Prometía solo conclusiva o suspensiva, y la mitad de las preguntas son la
  // plagal y la rota.
  'p6-oido': [
    'Distinguir de oído una cadencia conclusiva de una suspensiva',
    'Reconocer la plagal y la rota',
  ],
  'p5-modos': [
    'Jónico, dórico, frigio, lidio, mixolidio, eólico y locrio',
    'La nota característica de cada uno',
    'Modos mayores y modos menores',
  ],
  /*
    Prometía una melodía modal y reconocer el modo por su nota, y lo que suena
    son tres acordes que vuelven a casa: la pregunta es si traen sensible. Es
    lo que separa el jónico del mixolidio y el menor armónico del eólico, y es
    lo que se dice. Las dos últimas preguntan la nota característica, pero solo
    la de los dos modos que caben sobre la tónica de quien estudia.
  */
  'p5-oido': [
    'Oír si una vuelta a casa lleva sensible',
    'El V, con sensible, y el VII, sin ella',
    'Volver por descanso: el IV',
    'La nota característica: lidio y mixolidio sobre una tónica mayor, dórico y frigio sobre una menor',
  ],
  'p5-dorico': ['Subir y bajar el modo dórico', 'Oír su sexta mayor'],
  'p5-frigio': ['Subir y bajar el modo frigio', 'Oír su segunda menor'],
  'p2-ornamentos': [
    'La apoyatura y la acciacatura, y cuánto valen',
    'El mordente y el mordente inferior',
    'El trino y por dónde empieza',
    'El grupeto y el grupeto invertido',
    'Cómo se escribe cada signo',
  ],
  'p1-leer-ritmo': [
    'La negra a 92 y la negra con puntillo a 66',
    'Tres compases de corrido',
    'Simples y compuestos',
  ],
  'p1-leer-notas': [
    'Notas con tres líneas adicionales',
    'Catorce notas por clave',
    'Las cuatro claves, a dos segundos por nota',
  ],
  'p1-cantar': [
    'Tonalidades hasta con cinco alteraciones',
    'Un ámbito de más de una octava',
    'Saltos hasta la octava',
  ],
  'p1-dictado': [
    'Tonalidades hasta con cinco alteraciones',
    'Un ámbito de más de una octava',
    'Saltos hasta la octava',
  ],
  // 2º de Profesional: Los modos enteros
  'p3-mixolidio': ['Subir y bajar el modo mixolidio', 'Oír su séptima menor'],
  'p6-lidio': ['Subir y bajar el modo lidio', 'Oír su cuarta aumentada'],
  'p6-locrio': ['Subir y bajar el modo locrio', 'Oír su segunda menor y su quinta disminuida'],
  'p6-oido-modos': [
    'Los modos menores: dórico, frigio, eólico y locrio',
    'Los modos mayores: lidio, mixolidio y jónico',
    'Reconocer cada uno por su nota característica',
  ],
  'p5-tonos': [
    'Subir y bajar la escala de tonos enteros',
    'Oír que ninguna nota tira hacia la tónica',
  ],
  'p2-claves-y-transporte': [
    'Leer en do en 1.ª, en do en 2.ª y en fa en 3.ª',
    'Transportar por escrito: la letra, los semitonos y la armadura de llegada',
    'Transportar cambiando de clave, y las diferencias',
    'Los instrumentos transpositores: qué suena y qué se escribe',
  ],
  'p2-leer-ritmo': [
    'Cuatro compases de corrido',
    'La negra a 100 y la negra con puntillo a 72',
    'Simples y compuestos',
  ],
  'p2-leer-notas': [
    'Las siete claves: también do en 1.ª y 2.ª y fa en 3.ª',
    'Dieciséis notas seguidas, con tres líneas adicionales',
    'Segundo y medio por nota',
  ],
  'p2-cantar': [
    'Las doce tónicas, en mayor y en menor',
    'Un ámbito de más de una octava',
    'Saltos hasta la octava',
  ],
  'p2-dictado': [
    'Las doce tónicas, en mayor y en menor',
    'Un ámbito de más de una octava',
    'Saltos hasta la octava',
  ],
  // 3º de Profesional: Funciones, inversiones y séptimas
  'p1-funciones': [
    'Las tres funciones y qué grados hacen cada una',
    'Por qué el VI puede hacer de tónica y el II de subdominante',
    'El tritono de la dominante',
    'La dominante en modo menor, que se trae del menor armónico',
  ],
  'p1-oido': ['Reconocer de oído tónica, subdominante y dominante'],
  'p1-menor-andaluza': [
    'Los acordes del modo menor y el V de la armónica',
    'La cadencia andaluza: i–VII–VI–V',
    'La cadencia frigia: iv6–V',
  ],
  'p2-inversiones': [
    'Estado fundamental, primera y segunda inversión',
    'El cifrado: 6 y 6/4, y el acorde con barra del cifrado americano',
    'Por qué la segunda inversión se usa con cuidado',
  ],
  'p2-oido-inversiones': [
    'Oír qué nota lleva el acorde en el bajo: fundamental, tercera o quinta',
    'Estado fundamental, primera inversión (6) y segunda inversión (6/4)',
    'El 6/4 de floreo y el cadencial, con el bajo quieto',
    'La dominante en primera inversión, con la sensible en el bajo',
  ],
  'p2-arpegio-inversiones': [
    'Tocar la tónica arpegiada en estado fundamental, en primera y en segunda inversión',
    'Empezar cada una por su bajo: la fundamental, la tercera o la quinta',
  ],
  'p2-enlaces': [
    'La nota común se mantiene y el resto va por el camino más corto',
    'Movimiento directo, contrario y oblicuo',
    'Quintas y octavas paralelas, y por qué se evitan',
    'La sensible sube a la tónica',
  ],
  'p2-notas-extranas': [
    'Nota de paso y bordadura',
    'Apoyatura y retardo: sin preparar y preparado',
    'Anticipación y escapada',
  ],
  'p2-pedal': [
    'La nota pedal de tónica y de dominante',
    'El acorde con barra: un acorde sobre un bajo',
    'Cuándo la barra es una inversión y cuándo no',
  ],
  'p2-cuatriadas': [
    'Las cuatríadas de cada grado',
    'Séptima mayor, de dominante, menor, semidisminuida y disminuida',
    'Cómo se cifra cada una',
  ],
  'p2-cifrado': [
    'Cómo se forma sobre el V grado',
    'La resolución: la sensible sube y la séptima baja',
    'Sus inversiones y su cifrado: 7, 6/5, +6 y +4',
  ],
  /*
    Prometía reconocer de oído la especie de cada séptima, y lo que pregunta
    es otra cosa, más modesta y más útil: oír la nota que se añade y si
    descansa o pide resolver. Reconocer las cinco especies de oído es de otro
    nivel, y la unidad no lo hace.
  */
  'p2-oido': [
    'Oír la séptima que se añade a un acorde',
    'Distinguir la séptima que descansa de la de dominante, que pide resolver',
    'La séptima sobre el cuarto grado, que también descansa',
    'Las dos cuatríadas al revés: la tensión es del acorde y no del orden',
  ],
  'p3-oido-especies': [
    'Distinguir de oído maj7, 7, m7 y m7b5',
    'De maj7 a 7: la séptima que baja medio tono',
    'De m7 a m7b5: la quinta que baja medio tono',
  ],
  'p3-arpegio-septimas': [
    'Tocar nota a nota maj7, 7 y m7 sobre la tónica',
    'La séptima que baja de maj7 a 7, y la tercera que baja de 7 a m7',
    'En menor, dos de las tres no son de la tonalidad: aquí se comparan especies, no grados',
  ],
  // 4º de Profesional: Dominantes secundarias, modulación y cromatismo
  'p3-cuatriadas-diatonicas': [
    'La cuatríada de cada grado, en mayor y en menor',
    'Qué grados llevan séptima mayor',
    'El ii–V–I con séptimas, y la séptima que baja a la tercera',
  ],
  'p3-arpegio-ii-v-i': [
    'Tocar nota a nota el ii7, el V7 y el Imaj7 de la tonalidad elegida',
    'En menor, el iiø7, el V7 y el i7',
  ],
  'p3-quintas': [
    'El bajo que cae por quintas, del vi–ii–V–I al círculo entero',
    'La quinta disminuida del círculo diatónico, y por qué está',
    'Qué es una secuencia',
  ],
  'p4-secundarias': [
    'Qué es una dominante secundaria: el V de otro grado',
    'Cómo se escribe: V/V, V/II, V/VI',
    'Qué nota alterada trae y hacia dónde resuelve',
  ],
  'p4-oido-secundarias': [
    'Oír si un acorde es de la tonalidad o la dominante del que le sigue',
    'La nota de fuera que trae: la sensible del acorde al que va',
    'En mayor, V/V, V/vi y V/ii; en menor, V/V y V/iv',
  ],
  'p4-arpegio-secundaria': [
    'Tocar nota a nota el V7/V, el V y la tónica',
    'Lo que trae de fuera el V7/V: la sensible del V y, en menor, también el sexto grado elevado',
  ],
  'p4-modulacion': [
    'Los tonos vecinos: los que se diferencian en una alteración o menos',
    'El acorde pivote',
    'Modulación y tonicalización: cuánto dura el cambio',
  ],
  'p3-prestados': [
    'El modo paralelo y qué acordes se le toman',
    'El bVII y el iv en mayor',
    // Decía «la dominante mayor en menor», que no es un préstamo: es el V de
    // la propia tonalidad menor, por la armónica.
    'En menor, la tónica mayor: la tercera de picardía',
  ],
  'p3-oido': [
    'Reconocer de oído un acorde de fuera',
    'Oír si lo prestado aclara u oscurece',
    'En mayor, el iv menor y el bIII, prestados del menor',
    'En menor, el VI: mayor, y aun así de casa',
  ],
  'p1-plagal-rock': [
    'La cadencia plagal, IV–I, y su sitio en el rock',
    'El bVII: un acorde mayor un tono por debajo de la tónica',
    'El doble plagal, bVII–IV–I',
    'El giro mixolidio, I–bVII–IV',
  ],
  'p5-napolitana': [
    'La sexta napolitana: el II rebajado en primera inversión',
    'Las sextas aumentadas: italiana, francesa y alemana',
    'Hacia dónde resuelven las dos',
  ],
  'p5-disminuidos': [
    'La séptima disminuida sobre la sensible, y cómo resuelve',
    'El V7b9 sin fundamental',
    'Los disminuidos de paso',
    'Por qué solo hay tres séptimas disminuidas',
  ],
  'p5-modulacion-cromatica': [
    'La modulación por una nota alterada',
    'La séptima disminuida que lleva a cuatro tónicas',
    'La sexta alemana leída como dominante',
    'La subida de tono del último estribillo',
  ],
  // 5º de Profesional: Analizar las formas, y la armonía de la guitarra
  'p1-analisis': [
    'Encontrar la tónica: dónde reposa la música',
    'El grado y la función de cada acorde',
    'Las cadencias al final de cada frase',
    'Dos frases que forman un periodo',
  ],
  'p5-texturas': [
    'La monodia, aunque cante mucha gente',
    'La homofonía y la melodía acompañada',
    'La polifonía y el contrapunto',
    'El contrapunto imitativo: canon, invención y fuga',
  ],
  'p5-variacion-y-rondo': [
    'Qué conserva una variación del tema',
    'La variación en el otro modo',
    'La passacaglia y la chacona, sobre un bajo que se repite',
    'El estribillo del rondó, siempre en la tónica',
    'La forma lied y el minueto con trío',
  ],
  'p5-forma-sonata': [
    'Exposición, desarrollo y reexposición',
    'Adónde va el segundo tema',
    'El puente entre los dos temas',
    'Qué hace el desarrollo',
    'La sonatina',
  ],
  'e4-compuestos': [
    'Simple más octava: la novena, la undécima y la decimotercera',
    'Cuántos semitonos miden',
    'Las tensiones de un acorde, y add9 frente a sus2',
  ],
  'p5-tensiones': [
    'Las notas añadidas: add9 y la sexta',
    'Las suspendidas: sus2 y sus4',
    'Las tensiones 9, 11 y 13 sobre la dominante',
    'Por qué la 11.ª choca con la tercera mayor',
  ],
  'p4-sustituciones': [
    'Sustituir por función y por notas comunes',
    'El VI por el I y el II por el IV',
    'El sustituto tritonal de la dominante',
  ],
  'p4-oido': [
    'Reconocer de oído si suena el acorde o su sustituto',
    'El VI en lugar de la tónica y el II en lugar del IV',
    'La dominante y su sustituto tritonal, juntos y cada uno por su lado',
  ],
  // 6º de Profesional: El coral, los estilos y el jazz
  'p6-coral': [
    'Las cadencias, en los calderones',
    'Cifrar un acorde por su bajo',
    'Perfecta, rota y las demás',
    'Las notas de paso, que no se cifran',
    'Reconocer una modulación a la dominante',
  ],
  'p6-estilos': [
    'El Barroco: bajo continuo, contrapunto y dinámica por bloques',
    'El Clasicismo: melodía acompañada y forma sonata',
    'El Romanticismo: cromatismo y tonalidades lejanas',
    'Mirar los tres rasgos a la vez',
  ],
  'p4-rearmonizar': [
    'La condición: la nota de la melodía sigue en el acorde nuevo',
    'Un sustituto de la misma función',
    'Un préstamo del modo paralelo',
    'Una dominante secundaria, y cuándo choca',
  ],
  'p6-acorde-escala': [
    'Un modo para cada cuatríada de la tonalidad',
    'La nota que distingue a cada modo',
    'La escala de la dominante',
  ],
  'p6-jazz': [
    'Los turnarounds que vuelven al principio de la forma',
    'El ii–V relacionado',
    'Las dominantes extendidas',
    'El blues de jazz',
  ],
};

/**
 * La presentación entera de una unidad, para la pantalla que la abre.
 *
 * Una unidad del temario sin presentación es un fallo del temario y no algo que
 * pueda pasar al usarla —lo vigila `presentaciones.test.ts`—, así que revienta
 * en vez de pintar una unidad que entra sin decir a qué.
 */
export function presentacionDe(unitId: string): Presentacion {
  const contenidos = CONTENIDOS_DE_UNIDAD[unitId];
  if (contenidos === undefined) {
    throw new Error(`La unidad «${unitId}» no tiene presentación`);
  }
  return { resumen: resumenDe(unitId), contenidos };
}
