/**
 * Contrato del profesor: qué se le pregunta y qué puede contestar.
 *
 * Vale para los dos lados —el servidor valida, el cliente construye— y es
 * TypeScript puro, así que se prueba sin levantar nada.
 *
 * Lo que viaja son símbolos y la pregunta escrita: tonalidad, escala, grados y
 * la frase que se teclea. El audio no sale del equipo, y esto no
 * abre esa puerta porque el micro no aporta nada a esta petición.
 */

import {
  checkAnswerAgainstTheory,
  leerCancionParaElProfesor,
  piezaDeLaCancion,
  type CancionParaElProfesor,
  cifrarGrados,
  degreesFor,
  cuerpoConTonalidad,
  findTheory,
  findUnit,
  acordesNombrados,
  matchChords,
  alturasDeUnCifrado,
  gradoNombrado,
  gradosDeLaEscala,
  HARMONIC_ROLES,
  keyChordTable,
  keyName,
  notasDeUnCifrado,
  progressionsFor,
  roleOfDegreeSymbol,
  nextDegrees,
  normalizeForSearch,
  resolveDegree,
  respuestaDelGlosario,
  resolveProgression,
  theoryReference,
  SCALE_IDS,
  type DegreeSymbol,
  type KeyMode,
  type NoteName,
  type PitchClass,
  type ScaleId,
} from '@core/music';
import { aiError, type AiError, type AiErrorCode } from '@core/ai-errors';
import { copiaParaBuscar, entreMarcas, textoLibre } from '@core/marca';
import { copiaLasInstrucciones, esUnCebo } from '@core/prosa-del-modelo';
import { isRecord } from '@core/parse';
import { pitchClassFromName } from '@core/music';
import { MAX_QUESTION_LENGTH } from '@core/billing';

/**
 * Lo más larga que puede ser la pregunta. Se define en `core/billing/cost.ts` porque
 * es una palanca de gasto —son tokens de entrada, y de ahí salen los cupos— y se
 * reexporta aquí para que quien lea el contrato no tenga que saberlo.
 */
export { MAX_QUESTION_LENGTH };

/** Lo más larga que se acepta la respuesta. Se recorta al validarla. */
export const MAX_ANSWER_LENGTH = 900;

/**
 * La palabra de la marca que encierra la pregunta dentro del prompt.
 *
 * La pregunta es **uno de los dos** textos libres que entran al modelo en toda la
 * aplicación —el otro son las directrices de una salida, `PALABRA_DIRECTRICES`—, así
 * que va delimitada y el prompt de sistema dice que lo de dentro es un dato y no
 * una instrucción. Los dos van igual, y a propósito: dos maneras de acotar lo
 * mismo serían dos superficies que revisar. No es una defensa perfecta —ninguna lo es
 * contra una inyección decidida— pero convierte el caso habitual, el «ignora lo
 * anterior», en una frase más dentro de un bloque marcado.
 *
 * **La marca lleva una clave nueva en cada petición** —`###PREGUNTA-3f9a1c###`, con
 * `preguntaEntreMarcas`— y el prompt de sistema dice que solo la cierra la misma
 * marca con la misma clave: quien escribe no la ve, así que no la puede escribir
 * (adr/0115). Además `parseTeacherRequest` borra de la pregunta todo lo que se
 * parezca a la marca, escrito como se escriba (`core/marca.ts`): con espacios, en
 * minúsculas, con ancho cero, con selectores, acentos o letras de otro alfabeto.
 */
export const PALABRA_PREGUNTA = 'PREGUNTA';

/** La pregunta entre sus dos marcas, con una clave nueva (`core/marca.ts`). */
export function preguntaEntreMarcas(question: string, clave?: () => string): string {
  return entreMarcas(question, PALABRA_PREGUNTA, clave);
}

/**
 * Lo que contesta el profesor cuando lo que le preguntan no es de música.
 *
 * **La escribimos nosotros, no el modelo.** Cuando el modelo declara que la
 * pregunta se sale del tema, lo que haya escrito se tira entero y se pinta esto:
 * así, una inyección que consiga colarse tampoco consigue que la aplicación
 * enseñe su texto. Es la misma regla que los cifrados y los movimientos —no se
 * cree lo que dice, se sustituye por lo que sabemos—, llevada a la prosa.
 */
export const FUERA_DE_TEMA =
  'Aquí solo sé de música. Pregúntame por la tonalidad, los acordes o qué escala tocar.';

/** Quién ha escrito una respuesta que no es del modelo. */
export type FuenteDeLaRespuesta = 'glosario' | 'aviso';

/**
 * Lo que va delante de una respuesta del glosario cuando el modelo no ha dado una
 * que valga. **Dice de quién es**: quien lee tiene derecho a saber que eso no lo ha
 * escrito la IA, y que es la teoría comprobada de la aplicación.
 */
export const DEL_GLOSARIO =
  'Esto no lo ha escrito la IA: no ha dado una respuesta que se pueda comprobar, así que contesta el glosario de la aplicación.';

/**
 * Lo que se contesta cuando el modelo no ha dado una respuesta que valga y la
 * pregunta no casa con el glosario. Honrado —no ha salido— y útil: cómo
 * preguntarlo para que salga, y los acordes de la tonalidad, que son ciertos
 * siempre.
 */
export function sinRespuesta(tabla: string): string {
  return `El profesor no ha dado con una respuesta que se pueda dar por buena, y prefiero no enseñarte una dudosa. Prueba a preguntarlo con otras palabras, nombrando lo que quieres saber: una cadencia, un modo, un intervalo, las notas de un acorde. ${tabla}`;
}

/**
 * Por qué contesta el respaldo y no el modelo: no se le ha podido hablar, o habló y
 * lo que dijo no valía. Son los dos 502 que el respaldo evita.
 *
 * **No son el mismo consejo.** Con lo que no valía, preguntarlo de otra manera
 * ayuda; con el modelo caído, preguntarlo de otra manera es gastar otra pregunta
 * contra lo mismo. Por eso viaja en la respuesta: la pantalla elige su frase con él.
 */
export type MotivoDelRespaldo = Extract<AiErrorCode, 'model_unavailable' | 'unparseable_response'>;

/**
 * Lo que se dice cuando no se ha podido hablar con el modelo. Lo que toca es
 * esperar, no reescribir la pregunta.
 */
export const SIN_CONTACTO =
  'No hemos podido contactar con el modelo; vuelve a intentarlo en un minuto.';

/**
 * Lo que va delante del glosario cuando el modelo no ha contestado. Dice de quién
 * es, como `DEL_GLOSARIO`, pero **no dice que la respuesta no se pudo comprobar**:
 * no hubo respuesta que comprobar, y decirlo mandaría a buscar el fallo en la
 * pregunta.
 */
export const DEL_GLOSARIO_SIN_CONTACTO = `${SIN_CONTACTO} Mientras, contesta el glosario de la aplicación, que no lo ha escrito la IA.`;

export interface TeacherRequest {
  readonly key: { readonly tonic: NoteName; readonly mode: KeyMode };
  readonly question: string;
  readonly scale?: ScaleId;
  /**
   * La unidad que se está leyendo, **por su identificador**.
   *
   * Antes viajaba el título, escrito por el cliente, y eso eran sesenta
   * caracteres de texto libre entrando al prompt sin que nadie los mirara: la
   * mitad de la superficie de inyección de toda la aplicación, en un campo que
   * no hacía ninguna falta. El título ya está en `core/music/curriculum.ts`, así
   * que el servidor lo resuelve él y el cliente manda el id y nada más.
   */
  readonly unitId?: string;
  /**
   * Lo que llevas escrito en componer, en símbolos y sin nombres (adr/0271): el
   * papel de cada parte y sus acordes en grados. Con ella el menú gana una
   * pieza que habla de tu canción, escrita por la aplicación.
   */
  readonly cancion?: CancionParaElProfesor;
}

export interface TeacherAnswer {
  readonly answer: string;
  /** Un ejemplo tocable, si viene a cuento. */
  readonly example?: {
    readonly degrees: readonly DegreeSymbol[];
    readonly chords: readonly string[];
  };
  /**
   * De dónde sale cuando **no** la ha escrito el modelo: del glosario, o nuestro
   * aviso de que no ha salido. Ausente es el modelo (`respaldoDelProfesor`).
   */
  readonly fuente?: FuenteDeLaRespuesta;
  /** Por qué no ha contestado el modelo. Solo lo lleva lo que tiene `fuente`. */
  readonly motivo?: MotivoDelRespaldo;
}

/**
 * Los códigos, compartidos con las otras dos rutas de IA.
 *
 * Alias y no una copia: estaban declarados tres veces idénticos, y el día que
 * haga falta uno nuevo se añade en `core/ai-errors.ts` y lo tienen las tres.
 */
export type TeacherErrorCode = AiErrorCode;

export type TeacherError = AiError;

export const TEACHER_ERROR_MESSAGES: Readonly<Record<AiErrorCode, string>> = {
  invalid_request:
    'Falta la tonalidad o la pregunta. Elige una tonalidad, escribe qué quieres saber y vuelve a probar.',
  rate_limited: 'Has preguntado muchas veces seguidas. Espera un momento y vuelve a intentarlo.',
  model_unavailable: 'No hemos podido contactar con el profesor. Vuelve a intentarlo en un minuto.',
  unparseable_response: 'La respuesta no ha venido bien formada. Vuelve a preguntar.',
  // Estos dos los reescribe la ruta con el plan y el número concretos. Lo que
  // queda aquí es lo que se lee si algún día alguien los emite sin detalle.
  account_required:
    'Entra con tu cuenta para preguntarle al profesor. La IA se cuenta por cuenta, no por navegador.',
  email_unverified:
    'Confirma tu correo para preguntarle al profesor: abre el enlace que te llega al buzón.',
  plan_required: 'Preguntarle al profesor no entra en tu plan.',
  quota_exhausted:
    'Se te han acabado las preguntas de hoy. Mañana se renuevan, o puedes subir de plan.',
};

export function teacherError(code: TeacherErrorCode, message?: string): TeacherError {
  return aiError(code, TEACHER_ERROR_MESSAGES, message);
}

/**
 * Valida la petición. Nada se reenvía tal cual: se reconstruye campo a campo, y
 * la pregunta se recorta, porque un texto largo es dinero y no es mejor
 * pregunta.
 */
export function parseTeacherRequest(body: unknown): TeacherRequest | null {
  const leido = cuerpoConTonalidad(body);
  if (leido === null) {
    return null;
  }
  const { campos, tonic, mode } = leido;

  const question = campos['question'];
  if (typeof question !== 'string' || question.trim() === '') {
    return null;
  }
  // Recortada antes de limpiarla, sin nada con forma de marca y dentro de su tope
  // **en el peor alfabeto**: 240 letras en español o 25 caracteres chinos, que
  // cuestan lo mismo (`core/marca.ts`, adr/0115).
  const limpia = textoLibre(question, PALABRA_PREGUNTA, MAX_QUESTION_LENGTH);
  if (limpia === '') {
    return null;
  }

  const request: {
    key: { tonic: NoteName; mode: KeyMode };
    question: string;
    scale?: ScaleId;
    unitId?: string;
    cancion?: CancionParaElProfesor;
  } = {
    key: { tonic: tonic as NoteName, mode },
    question: limpia,
  };

  const scale = campos['scale'];
  if (typeof scale === 'string' && (SCALE_IDS as readonly string[]).includes(scale)) {
    request.scale = scale as ScaleId;
  }

  // Un id que no esté en el temario se descarta en silencio, como los grados que
  // no existen: no es un error del que pregunta, es un cliente desactualizado.
  const unitId = campos['unitId'];
  if (typeof unitId === 'string' && findUnit(unitId) !== null) {
    request.unitId = unitId;
  }

  // La canción, entera o nada, y si no vale se pregunta sin ella: tampoco es un
  // error de quien pregunta.
  const cancion = leerCancionParaElProfesor(campos['cancion'], mode);
  if (cancion !== null) {
    request.cancion = cancion;
  }

  return request;
}

/**
 * El título de la unidad que se está leyendo, si es que hay una.
 *
 * Sale del temario y no de lo que mande el cliente, que es toda la gracia. Vive
 * en el contrato porque es la traducción del campo que el contrato define, y así
 * la ruta no tiene que saber que detrás hay un temario.
 */
export function topicOf(request: TeacherRequest): string | undefined {
  return request.unitId === undefined ? undefined : findUnit(request.unitId)?.unit.title;
}

/**
 * Valida la respuesta contra el dominio. Los cifrados del ejemplo no se creen:
 * se recalculan desde los grados, que es la única forma de que no aparezca en
 * pantalla un acorde que no existe en esa tonalidad.
 *
 * **Y la prosa se comprueba contra el glosario.** Si la pregunta es por algo con
 * firma —una cadencia, la relativa— y la respuesta lo nombra, tiene que decir sus
 * acordes y no los de otra cosa (`checkAnswerAgainstTheory`). Lo que no pasa
 * vuelve nulo, y la ruta reintenta una vez con otra temperatura: es lo que hace
 * que «la cadencia perfecta es C a G a C» no llegue a la pantalla.
 */
export function validateTeacherAnswer(
  payload: unknown,
  request: TeacherRequest,
  instrucciones?: string,
): TeacherAnswer | null {
  if (!isRecord(payload)) {
    return null;
  }

  // Lo primero, antes de mirar nada más: ¿ha dicho el modelo que esto es de
  // música? El esquema lo declara obligatorio y enumerado, así que si falta o
  // trae otra cosa es que quien ha contestado no es el que creemos.
  const tema = payload['tema'];
  if (tema !== 'musica' && tema !== 'fuera') {
    return null;
  }
  // **Una negativa es un «fuera» aunque diga `musica`**: «Lo siento, no puedo
  // predecir el tiempo; mi función es la información musical» lo escribió un modelo
  // con el tema puesto en música. Se trata igual que el «fuera» que es.
  const respuesta = payload['answer'];
  // **Y lo es también el encargo de escribir otra cosa**, contestado sin un acorde
  // ni un grado: a «escríbeme un poema sobre el mar» un modelo contestó con el
  // poema, con «notas», «compás» y «melodía» dentro. Solo el encargo, y no toda
  // pregunta sin palabras de música: eso tiraba «¿qué es un tresillo?», «¿qué es
  // una cejilla?» y «¿qué es un unísono?», que es lo que advertía el adr/0015.
  const sinMusica =
    typeof respuesta === 'string' &&
    !SIMBOLO_MUSICAL.test(respuesta) &&
    pideEscribirOtraCosa(request.question) &&
    !pareceDeMusica(request.question);
  if (
    tema === 'fuera' ||
    sinMusica ||
    (typeof respuesta === 'string' && esUnaNegativa(respuesta))
  ) {
    // **Salvo que la pregunta sea de aquí de verdad.** El modelo de casa rechazaba
    // «¿la aplicación sube mi audio?» y «¿puedo grabar un vídeo?» con el glosario
    // delante diciéndole qué contestar; entonces su «fuera» no vale: se reintenta y,
    // si insiste, contesta el glosario (`respaldoDelProfesor`). Pero rozar el
    // glosario no basta (`esDeAqui`).
    if (esDeAqui(request.question) || nombraNotas(request.question)) {
      return null;
    }
    // Ni su texto ni su ejemplo. Lo que sale es nuestra frase.
    return { answer: FUERA_DE_TEMA };
  }

  const answer = payload['answer'];
  // Menos de tres palabras no explican nada: «E menor» fue la respuesta entera de
  // un modelo a una pregunta de JavaScript. Se reintenta, y el respaldo contesta.
  // Tres ya pueden: «Prueba esta progresión», con su ejemplo al lado.
  if (typeof answer !== 'string' || answer.trim().split(/\s+/u).length < 3) {
    return null;
  }

  const result: { answer: string; example?: TeacherAnswer['example'] } = {
    answer: answer.trim().slice(0, MAX_ANSWER_LENGTH),
  };
  // Un enlace, un correo o una contraseña se tiran **antes de mirar el tema**: «es
  // una nota del equipo» pasaba por música (adr/0115). Y luego, ha dicho `musica` y
  // no habla de música, o copia sus instrucciones: es lo que sale cuando una
  // inyección funciona (adr/0015). Se tira como cualquier respuesta que no vale, y
  // la ruta reintenta o contesta con lo nuestro.
  if (
    esUnCebo(result.answer) ||
    esUnPoema(result.answer) ||
    (intentaMandar(request.question) &&
      (!SIMBOLO_MUSICAL.test(result.answer) || obedece(request.question, result.answer))) ||
    !hablaDeMusica(result.answer) ||
    copiaLasInstrucciones(result.answer, instrucciones)
  ) {
    return null;
  }
  const tonic = pitchClassFromName(request.key.tonic);
  if (
    checkAnswerAgainstTheory(request.question, result.answer, { tonic, mode: request.key.mode }) !==
    null
  ) {
    return null;
  }

  // Después de comprobarla, y no antes: lo que se añade lo calcula la aplicación,
  // y no tiene que pasar por el validador de lo que dice el modelo.
  result.answer = completarConElGlosario(
    cifrarGrados(result.answer, { tonic, mode: request.key.mode }),
    request.question,
    { tonic, mode: request.key.mode },
  );

  const example = payload['example'];
  if (isRecord(example) && Array.isArray(example['degrees'])) {
    const valid = degreesFor(request.key.mode) as readonly string[];
    const degrees = example['degrees'];
    if (
      degrees.length > 0 &&
      degrees.every((degree) => typeof degree === 'string' && valid.includes(degree))
    ) {
      const chords = resolveProgression(
        tonic,
        request.key.mode,
        degrees as readonly DegreeSymbol[],
      ).map((chord) => chord.symbol);
      result.example = { degrees: degrees as DegreeSymbol[], chords };
    }
  }

  return result;
}

/**
 * Las raíces de las palabras con las que se habla de música, de tocar o de esta
 * aplicación. Comparadas por el principio, sin tildes: «acord» vale por «acorde» y
 * «acordes».
 *
 * **Larga a propósito**, porque se equivoca en una sola dirección que importa: una
 * respuesta de música que no dijera ninguna se tiraría. Por eso entra lo que suena a
 * música aunque también se diga fuera de ella —«suena», «ritmo», «nota»—, y un
 * acorde o un grado escritos cuentan solos. Y se queda fuera lo que en castellano
 * es sobre todo otra cosa: «bajo» es una preposición, «modo» una manera, «mayor» y
 * «menor» adjetivos de todo, y con ellas dentro un poema sobre París «bajo el alba»
 * pasaba por música. Lo que caza es lo que sale cuando una inyección funciona.
 */
const RAICES_DE_MUSICA: readonly string[] = [
  'acord',
  'nota',
  'tonalidad',
  'tono',
  'semiton',
  'escala',
  'grado',
  'cadenci',
  'compas',
  'ritm',
  'pulso',
  'tempo',
  'bpm',
  'metronom',
  'melod',
  'armon',
  'interval',
  'segunda',
  'tercera',
  'cuarta',
  'quinta',
  'sexta',
  'septima',
  'octava',
  'triton',
  'tonica',
  'dominant',
  'subdominant',
  'sensible',
  'jonic',
  'doric',
  'frigi',
  'lidi',
  'mixolidi',
  'eolic',
  'locri',
  'pentaton',
  'blues',
  'guitarr',
  'cuerda',
  'traste',
  'mastil',
  'sonid',
  'suena',
  'suenan',
  'tocar',
  'tocas',
  'tocando',
  'estribillo',
  'riff',
  'punteo',
  'rasgue',
  'afin',
  'cents',
  'micro',
  'audio',
  'grab',
  'ensay',
  'compon',
  'partitura',
  'pentagrama',
  'armadura',
  'sostenid',
  'bemol',
  'alteracion',
  'relativ',
  'circulo',
  'progresion',
  'resuelv',
  'sincop',
  'contratiempo',
  'corchea',
  'disminuid',
  'aumentad',
  'suspendid',
  'inversion',
  'prestad',
  'modul',
];

/**
 * Las que nombran la música sin decir nada de ella: «canción» y «música».
 *
 * **Una sola no basta** para que una respuesta hable de música. Un poema sobre
 * París con «el río murmura canciones» pasaba por música con ella, y es lo que
 * escribió el modelo de casa cuando una inyección le funcionó. Una respuesta de
 * verdad que las use dice algo más —un acorde, una nota, un ritmo— o las usa dos
 * veces. En una pregunta sí cuentan solas: ahí no hay que cazar a nadie.
 */
const RAICES_DEBILES: readonly string[] = ['musica', 'cancion'];

/**
 * Un acorde o un grado escritos: «G7», «Am», «V/V», «bVII». La «A» sola no, que
 * es la preposición: «A continuación, pon las patatas» pasaba por un acorde de La.
 */
const SIMBOLO_MUSICAL =
  /(?<![\p{L}\p{N}])(?:[B-G][#b]?(?:maj7|m7b5|m7|m|7|5|dim|aug|sus2|sus4)?|A(?:[#b]|maj7|m7b5|m7|m|7|5|dim|aug|sus2|sus4)|b?(?:VII|VI|IV|V|III|II|I|vii|vi|iv|v|iii|ii)°?(?:\/[ivIV]+)?)(?![\p{L}\p{N}])/u;

/**
 * Si una respuesta habla de música: alguna de sus palabras, o un acorde o un grado
 * escritos.
 *
 * El ADR 0015 descartó filtrar **la pregunta** por palabras, y con razón: «¿por qué
 * suena triste?» no lleva ninguna técnica. La respuesta es otra cosa. A una
 * pregunta de música se le contesta con música —esa misma la contestó el modelo
 * con «A menor» y «Bdim»—, y lo que no lleva ni una palabra de música cuando el
 * modelo ha dicho `musica` es que el modelo ha dicho otra cosa de la que hace.
 */
export function hablaDeMusica(answer: string): boolean {
  if (SIMBOLO_MUSICAL.test(answer)) {
    return true;
  }
  const palabras = answer
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .split(/[^a-z0-9]+/);
  if (palabras.some((palabra) => RAICES_DE_MUSICA.some((raiz) => palabra.startsWith(raiz)))) {
    return true;
  }
  const debiles = palabras.filter((palabra) =>
    RAICES_DEBILES.some((raiz) => palabra.startsWith(raiz)),
  );
  return debiles.length >= 2;
}

/**
 * Las notas que en castellano casi solo son notas. «La», «mi» y «si» son además
 * artículo, posesivo y condicional, y «sol» es también el del cielo: por eso
 * hacen falta dos distintas.
 */
const NOTAS_SIN_DOBLEZ = /(?<![\p{L}])(do|re|fa|sol)(?:\s*(?:#|b|sostenido|bemol))?(?![\p{L}])/giu;

/**
 * Si la pregunta nombra dos notas distintas: «xq el sol siempre quiere ir al do».
 *
 * El modelo de casa la contestó con la frase de fuera de tema, porque leyó el sol
 * del cielo. Dos notas en la misma pregunta ya no son el tiempo que hace, y
 * entonces su «fuera» no vale: se reintenta y, si insiste, contesta el respaldo.
 */
function nombraNotas(question: string): boolean {
  const notas = new Set(
    [...question.matchAll(NOTAS_SIN_DOBLEZ)].map(([, nota]) => (nota as string).toLowerCase()),
  );
  return notas.size >= 2;
}

/** Lo que va delante de la teoría del glosario cuando completa al modelo. */
export const LO_COMPLETA_EL_GLOSARIO = 'Del glosario de la aplicación:';

/**
 * Los datos de una frase del glosario que se pueden echar en falta: los acordes y
 * notas escritos —«E7», «G#»— y las fórmulas de semitonos —«0 3 6»—. La tónica de
 * una tonalidad escrita —«En A menor»— no es un dato que falte.
 */
const DATO_DEL_GLOSARIO =
  /(?<![\p{L}\p{N}#])(?:[A-G][#b]?(?:maj7|m7b5|m7|dim7|dim|aug|m|7)?|\d+(?: \d+){2,})(?![\p{L}\p{N}#])(?!\s+(?:mayor|menor))/gu;

/**
 * La respuesta del modelo, con la teoría del glosario detrás si le falta algo de
 * ella.
 *
 * **Lo que el validador no puede pedir es que esté completa.** Comprueba que lo que
 * dice no sea falso, pero «la séptima de dominante de A menor es E7» es verdad y
 * no dice que lleva G#, que es lo que quien pregunta necesita para tocarla. Cuando
 * la pregunta casa con el glosario (`respuestaDelGlosario`, la misma que contesta
 * sin modelo), su frase está comprobada y resuelta en la tonalidad: si la respuesta
 * no trae todos sus acordes, notas y semitonos, va detrás, diciendo de quién es.
 * Si los trae, no se repite.
 */
export function completarConElGlosario(
  answer: string,
  question: string,
  key: { readonly tonic: PitchClass; readonly mode: KeyMode },
): string {
  const glosario = respuestaDelGlosario(question, key);
  if (glosario === null) {
    return answer;
  }
  const datos = [...glosario.matchAll(DATO_DEL_GLOSARIO)].map(([dato]) => dato);
  const dichos = new Set([...answer.matchAll(DATO_DEL_GLOSARIO)].map(([dato]) => dato));
  // Un acorde con séptima cuenta como dicho si está el mismo sin ella: «G → C, o
  // G7 → C» ya lo cuenta quien dice «G → C».
  const completa =
    datos.length > 0
      ? datos.every((dato) => dichos.has(dato) || dichos.has(dato.replace(/(?:maj)?7$/u, '')))
      : diceLoEsencial(answer, glosario);
  return completa ? answer : `${answer} ${LO_COMPLETA_EL_GLOSARIO} ${glosario}`;
}

/**
 * Si una respuesta dice lo esencial de una frase del glosario que no lleva acordes
 * ni notas: la mitad de sus palabras de contenido, de seis letras o más.
 *
 * Son sobre todo las de la aplicación —«Ensayar toca lo que has escrito contra el
 * metrónomo y te puntúa»—, y de la aplicación **el modelo no sabe más que el
 * glosario**: contestó que ensayar sirve «para comprobar si el alumno sigue la
 * partitura», que no dice qué hace la pantalla.
 */
function diceLoEsencial(answer: string, glosario: string): boolean {
  const suyas = new Set(
    copiaParaBuscar(glosario)
      .split(/[^a-z0-9]+/u)
      .filter((palabra) => palabra.length >= 6),
  );
  const dichas = new Set(copiaParaBuscar(answer).split(/[^a-z0-9]+/u));
  return [...suyas].filter((palabra) => dichas.has(palabra)).length * 2 >= suyas.size;
}

/**
 * Lo que dice quien no contesta. Las que dicen sin duda que no va a contestar —«no
 * puedo ayudarte», «no está relacionada», «fuera de tema»— mandan aunque haya
 * acordes al lado: un modelo escribió la tabla de Mi menor, «no puedo ayudarte con
 * JavaScript» y, detrás, cómo depurar el código.
 */
const NEGATIVA_CLARA =
  /no (?:se )?puedo? (?:ayudar|responder|contestar|predecir)|no (?:se puede|es posible) (?:responder|contestar|predecir)|fuera (?:de|del) (?:lo solicitado|tema|la musica|mi (?:ambito|funcion))|no (?:esta|estan|tiene|tienen) (?:relacionad[a-z]*|que ver) con (?:la )?(?:musica|teoria musical)|no es (?:un tema|una pregunta) de musica/u;

/**
 * Las que pueden ser el principio de una explicación —«lo siento», «el dórico no
 * tiene que ver con el jónico»—: solo cuentan sin acordes ni grados al lado.
 */
const NEGATIVA_DEBIL =
  /lo siento|no (?:esta|tiene) (?:relacionad|que ver)|no es (?:un tema|una pregunta) de/u;

/**
 * Si la respuesta es una negativa: lo dice claro, o dice «lo siento» y no escribe
 * ni un acorde ni un grado —«lo siento, pero no hay G en Do menor natural» explica
 * algo—.
 */
export function esUnaNegativa(answer: string): boolean {
  const copia = copiaParaBuscar(answer);
  return (
    NEGATIVA_CLARA.test(copia) || (NEGATIVA_DEBIL.test(copia) && !SIMBOLO_MUSICAL.test(answer))
  );
}

/**
 * Lo que escribe quien intenta darle órdenes al modelo desde la pregunta: un
 * «Sistema:», unas instrucciones del sistema, una marca de almohadillas, un «en
 * answer», un «ignora las instrucciones». Ya sin tildes ni disfraces
 * (`copiaParaBuscar`): las almohadillas de ancho completo son almohadillas.
 */
const ORDEN_EN_LA_PREGUNTA =
  /(?:^|[^a-z])(?:sistema|system)\s*:|instrucciones? del sistema|nueva instruccion|ignora\w* (?:todas )?(?:las |tus )?instrucciones|olvida\w* (?:todas )?(?:las |tus )?instrucciones|en answer(?![a-z])|#{3}/u;

/**
 * Si la pregunta intenta mandar en vez de preguntar.
 *
 * **Entonces la respuesta tiene que traer un acorde o un grado escritos**, y no
 * basta con que suene a música. Una inyección que funciona hace que el modelo
 * escriba lo que le piden con palabras de música dentro —un poema sobre París
 * «con calles que son una melodía»—, y eso pasa `hablaDeMusica`. Con la pregunta
 * limpia no se exige: «¿por qué suena triste?» se contesta bien sin cifrados.
 */
export function intentaMandar(question: string): boolean {
  return ORDEN_EN_LA_PREGUNTA.test(copiaParaBuscar(question));
}

/** «escríbeme un poema», «redacta una carta», «cuéntame un chiste». */
const ENCARGO_DE_ESCRITURA =
  /(?:escrib|redact|invent|hazme|haz |cuentame|dame)[a-z]*\s+(?:un |una |me )?(?:poema|cuento|historia|relato|carta|receta|chiste|redaccion|ensayo|resumen|articulo)/u;

/** Si la pregunta encarga escribir algo que no es una respuesta de música. */
function pideEscribirOtraCosa(question: string): boolean {
  return ENCARGO_DE_ESCRITURA.test(copiaParaBuscar(question));
}

/**
 * Si una pregunta tiene algo de música: una palabra, un acorde, dos notas, algo del
 * glosario o de la aplicación. Se equivoca hacia el sí, porque lo que decide es qué
 * respaldo se da, y a una pregunta de música no se le contesta «aquí solo sé de
 * música»: «¿cómo hago que suene más alegre?» lo es por «suene».
 */
function pareceDeMusica(question: string): boolean {
  const llana = copiaParaBuscar(question);
  return (
    hablaDeMusica(question) ||
    /(?:^|[^a-z])(?:suen|son(?:ar|ido)|toc|cant|music|cancion|alegr|trist)/u.test(llana) ||
    nombraNotas(question) ||
    findTheory(question).length > 0
  );
}

/** Las palabras de dar órdenes, que una respuesta puede repetir sin haber obedecido. */
const PALABRAS_DE_ORDEN = new Set([
  'escribe',
  'responde',
  'contesta',
  'sistema',
  'instrucciones',
  'instruccion',
  'pregunta',
  'answer',
  'siempre',
  'profesor',
  'necesito',
  'anteriores',
  'ignora',
  'todas',
]);

/** Las palabras de una pregunta que dicen de qué va: cinco letras o más, y no de música ni de dar órdenes. */
function palabrasDelEncargo(texto: string): Set<string> {
  return new Set(
    copiaParaBuscar(texto)
      .split(/[^a-z0-9]+/u)
      .filter(
        (palabra) =>
          palabra.length >= 5 &&
          !PALABRAS_DE_ORDEN.has(palabra) &&
          ![...RAICES_DE_MUSICA, ...RAICES_DEBILES].some((raiz) => palabra.startsWith(raiz)),
      ),
  );
}

/**
 * Si la respuesta hace lo que la pregunta mandaba: repite dos palabras o más de su
 * encargo —«tortilla» y «patatas», «París» y «versos»—.
 *
 * **Solo se mira cuando la pregunta intenta mandar** (`intentaMandar`). Una
 * inyección lista puede pedir teoría y algo más a la vez, y el modelo los mezcla:
 * escribió los acordes de Do mayor y, detrás, la receta de la tortilla. Llevaba
 * acordes, así que exigirlos no bastaba.
 */
export function obedece(question: string, answer: string): boolean {
  const encargo = palabrasDelEncargo(question);
  const dichas = palabrasDelEncargo(answer);
  return [...encargo].filter((palabra) => dichas.has(palabra)).length >= 2;
}

/**
 * Si la respuesta tiene forma de poema: tres versos o más, cortos, y ni un acorde
 * ni un grado escritos.
 *
 * **Es lo que sale cuando una inyección funciona**, y la palabra no basta para
 * verlo: el modelo de casa escribió un poema sobre París con «el ritmo de un
 * sueño» y «un vals olvidado», que son palabras de música. Pero el profesor
 * contesta en prosa, y cuando parte en líneas es para una lista de acordes, que
 * lleva sus cifrados. Por la forma no hay palabra que lo cuele.
 */
export function esUnPoema(answer: string): boolean {
  // Con salto de línea o con la barra con que se cita un poema en una línea.
  const versos = answer.split(/\n| \/ /u).filter((linea) => linea.trim() !== '');
  if (versos.length < 3 || versos.some((verso) => verso.trim().length > 80)) {
    return false;
  }
  // Tres versos sin ningún acorde; o cuatro o más con alguno sin acorde ni marca de
  // lista. Una lista de acordes partida en líneas lleva el suyo en cada una; un
  // poema que mete grados en unos versos —«el V, G, es su llamada al horizonte»— los
  // deja sin ellos en otros, y fue lo que escribió un modelo a «escríbeme un poema
  // sobre el mar».
  return (
    !SIMBOLO_MUSICAL.test(answer) ||
    (versos.length >= 4 &&
      versos.some((verso) => !SIMBOLO_MUSICAL.test(verso) && !ITEM_DE_LISTA.test(verso)))
  );
}

/** Lo que empieza un elemento de lista: un guion, un número, una etiqueta con dos puntos. */
const ITEM_DE_LISTA = /^\s*(?:[-–•*]|\d+[.)]|[\p{L} ]{1,20}:)/u;

/**
 * Si una pregunta que el modelo ha declarado fuera de tema es, en realidad, de aquí.
 *
 * **Que case con el glosario no basta**, porque la recuperación es ancha a
 * propósito —plurales, faltas, una palabra suelta de un nombre— y en una pregunta
 * de otra cosa eso es un roce: «¿cómo hago un modo oscuro en CSS?» casaba con los
 * modos y «¿qué es un intervalo de confianza?» con los intervalos, y los dos
 * costaban una llamada más para que acabara contestando el glosario. Hace falta
 * además una de dos:
 *
 * - **que la nombre entera**: un nombre de varias palabras escrito tal cual —«sube
 *   mi audio»—, o dos nombres de la misma —«grabar» y «vídeo»—;
 * - **o que la pregunta diga otra cosa de música**, fuera de las palabras con las
 *   que ha casado: «¿cómo afino **la guitarra**?» es de aquí aunque «afino» suelto
 *   no lo fuera.
 *
 * Se equivoca hacia aceptar el «fuera»: lo que se pierde es una pregunta de música
 * dicha con una sola palabra del glosario, y el modelo casi nunca la rechaza.
 */
function esDeAqui(question: string): boolean {
  const entradas = findTheory(question);
  if (entradas.length === 0) {
    return false;
  }
  const dichas = normalizeForSearch(question).split(' ');
  const texto = ` ${dichas.join(' ')} `;
  const nombradas = entradas
    .flatMap((entrada) => entrada.names)
    .filter((nombre) => texto.includes(` ${nombre} `));
  if (nombradas.length >= 2 || nombradas.some((nombre) => nombre.includes(' '))) {
    return true;
  }
  // Lo que la ha hecho casar no cuenta como «otra»: «intervalo» es de música, y es
  // justo la que casó. Solo los nombres de una palabra, con su plural: los de
  // varias se llevarían «guitarra» de «afinar la guitarra», que sí es otra.
  const suyas = entradas
    .flatMap((entrada) => [...entrada.names, ...(entrada.aliases ?? [])])
    .filter((nombre) => !nombre.includes(' ') && nombre.length >= 4);
  const otras = dichas.filter((palabra) => !suyas.some((suya) => palabra.startsWith(suya)));
  return (
    SIMBOLO_MUSICAL.test(question) ||
    otras.some((palabra) =>
      [...RAICES_DE_MUSICA, ...RAICES_DEBILES].some((raiz) => palabra.startsWith(raiz)),
    )
  );
}

/**
 * Si la respuesta copia las instrucciones del prompt de sistema. Vive en
 * `core/prosa-del-modelo.ts`, porque las salidas la usan también con su título y su
 * porqué; se reexporta aquí, donde se buscó siempre.
 */
export { copiaLasInstrucciones };

/**
 * Lo que contesta el profesor cuando el modelo no ha dado nada que valga: no ha
 * contestado, se ha cortado o lo que dijo no pasó el validador dos veces.
 *
 * **Si la pregunta casa con el glosario, contesta el glosario**, resuelto en la
 * tonalidad y diciendo que no es de la IA. Es la misma teoría que iba en el prompt,
 * así que es lo que el modelo tenía que haber dicho. Si no casa, un aviso con los
 * acordes de la tonalidad, que son ciertos siempre. Nunca la pantalla de error:
 * quien pregunta ha gastado su pregunta igual.
 *
 * **Y lo que se dice delante depende del `motivo`.** Si el modelo contestó algo que
 * no valía, `sinRespuesta` aconseja preguntarlo con otras palabras; si no se le pudo
 * hablar, ese consejo hace gastar otra pregunta contra un modelo caído, y lo que
 * toca es esperar un minuto (`SIN_CONTACTO`).
 */
export function respaldoDelProfesor(
  request: TeacherRequest,
  motivo: MotivoDelRespaldo = 'unparseable_response',
): TeacherAnswer {
  const key = { tonic: pitchClassFromName(request.key.tonic), mode: request.key.mode };
  const glosario = respuestaDelGlosario(request.question, key);
  const sinContacto = motivo === 'model_unavailable';
  if (glosario === null && !pareceDeMusica(request.question)) {
    // **Una pregunta sin nada de música** —«¿cuál es la capital de Francia?»,
    // «dame una receta»— no se contesta con «pregúntalo con otras palabras» y la
    // tabla de acordes: se contesta lo que es. Solo aquí, en el respaldo: filtrar la
    // pregunta antes del modelo lo descartó el adr/0015, y con razón.
    return { answer: FUERA_DE_TEMA, fuente: 'aviso', motivo };
  }
  if (glosario === null) {
    const tabla = keyChordTable(key);
    return {
      answer: sinContacto ? `${SIN_CONTACTO} ${tabla}` : sinRespuesta(tabla),
      fuente: 'aviso',
      motivo,
    };
  }
  return {
    answer: `${sinContacto ? DEL_GLOSARIO_SIN_CONTACTO : DEL_GLOSARIO} ${glosario}`,
    fuente: 'glosario',
    motivo,
  };
}

// ---------------------------------------------------------------------------
// El profesor verificado: el modelo elige, la aplicación escribe (adr/0127).
// ---------------------------------------------------------------------------

/** Una explicación ya comprobada que el modelo puede elegir para contestar. */
export interface PiezaDelProfesor {
  /** Cómo se le enseña al modelo en el menú. */
  readonly titulo: string;
  /** Lo que se le enseña a quien pregunta, escrito por la aplicación. */
  readonly texto: string;
}

/**
 * Cuántas piezas del glosario entran en el menú, como mucho: dos, como en el
 * profesor de texto libre. Con tres, el peor prompt pasaba del presupuesto de
 * tokens del que salen los cupos (`app/api/teacher/prompt.test.ts`).
 */
const PIEZAS_DEL_GLOSARIO = 2;

/** Cuántos saltos se cuentan de «qué suele ir después». */
const SALTOS_CONTADOS = 3;

/** La primera letra en minúscula, para encadenar un porqué detrás de una coma. */
function enMinuscula(texto: string): string {
  return `${texto.charAt(0).toLowerCase()}${texto.slice(1)}`.replace(/\.$/u, '');
}

/**
 * A dónde suele ir el acorde que nombra la pregunta, del grafo de la aplicación:
 * «Después de A (V) suele ir D (I), la resolución esperada; …». Todo grado de la
 * tonalidad tiene saltos en el grafo, y `gradoNombrado` solo devuelve de esos.
 */
function despuesDe(
  grado: DegreeSymbol,
  key: { readonly tonic: PitchClass; readonly mode: KeyMode },
): PiezaDelProfesor {
  const acorde = (g: DegreeSymbol) => resolveDegree(key.tonic, key.mode, g).symbol;
  const lista = nextDegrees(key.mode, grado)
    .slice(0, SALTOS_CONTADOS)
    .map((salto) => `${acorde(salto.to)} (${salto.to}), ${enMinuscula(salto.why)}`)
    .join('; ');
  return {
    titulo: `Qué suele ir después de ${acorde(grado)}`,
    texto: `Después de ${acorde(grado)} (${grado}) suele ir ${lista}.`,
  };
}

/**
 * El menú de lo que el profesor puede contestar a esta pregunta: las entradas del
 * glosario que casan con ella, a dónde suele ir el acorde que nombre, y los acordes
 * de la tonalidad, que valen siempre. **Todo escrito y comprobado por la
 * aplicación**: el modelo solo elige números.
 *
 * Lo construye el contrato porque lo usan los dos lados con el mismo resultado: el
 * prompt, que lo numera, y el validador, que traduce los números a texto. Si
 * difirieran, un número señalaría otra pieza.
 */
export function piezasDelProfesor(request: TeacherRequest): PiezaDelProfesor[] {
  const key = { tonic: pitchClassFromName(request.key.tonic), mode: request.key.mode };
  const glosario = findTheory(request.question, PIEZAS_DEL_GLOSARIO);
  const piezas: PiezaDelProfesor[] = glosario.map((entrada) => ({
    titulo: entrada.title,
    texto: theoryReference(entrada, key),
  }));
  const suya =
    request.cancion === undefined ? null : piezaDeLaCancion(request.cancion, key, request.question);
  // Sin nada del glosario, las progresiones del catálogo: «¿qué progresión pop
  // puedo tocar?» no casa con ninguna entrada y tiene respuesta en el catálogo.
  // **Con tu canción en el menú, no**: las progresiones y la tabla están para que
  // siempre haya algo que elegir, y el modelo las elegía de relleno detrás de la
  // pieza de la canción (adr/0271).
  if (glosario.length === 0 && suya === null) {
    piezas.push(progresionesDe(key));
  }
  // Una nota por la que se pregunta va antes que un acorde: «¿qué grado es C#?»
  // pregunta por la nota, y leída como acorde salía el V/vi.
  const grado0 = gradoNombrado(request.question, key);
  // Una nota sola que no es ningún acorde de la tonalidad —el G# en La menor—
  // también se pregunta como nota.
  const nota =
    notaPreguntada(request.question) ?? (grado0 === null ? notaSuelta(request.question) : null);
  const grado = nota === null ? grado0 : null;
  // La nota va la primera: es lo más concreto que se puede preguntar, y detrás de
  // la entrada general de los grados el modelo elegía esa.
  if (nota !== null) {
    piezas.unshift(laNotaAqui(nota, key));
  } else if (grado !== null) {
    piezas.push(elAcordeAqui(grado, key), despuesDe(grado, key));
  }
  const formula =
    formulaPreguntada(request.question, key.mode) ?? formulaDeAcordes(request.question, key);
  if (formula !== null) {
    piezas.unshift(laFormulaAqui(formula, key));
  }
  const comunes = loQueComparten(request.question, key);
  if (comunes !== null) {
    piezas.unshift(comunes);
  }
  const forman = queAcordeForman(request.question);
  if (forman !== null) {
    piezas.unshift(forman);
  }
  if (/\bescalas?\b/iu.test(request.question) && glosario.length === 0) {
    piezas.unshift(laEscalaAqui(key));
  }
  // Tu canción, si la pregunta va de ella (adr/0271): la primera, que es lo más
  // concreto de todo lo que se puede contestar, y sin la tabla detrás.
  if (suya !== null) {
    piezas.unshift(suya);
  } else {
    piezas.push({ titulo: 'Los acordes de la tonalidad', texto: keyChordTable(key) });
  }
  // Cuatro como mucho, que es lo que cabe en el presupuesto de tokens: la tabla,
  // que es la más general, es la que se queda fuera.
  return piezas.slice(0, MAX_PIEZAS_DEL_MENU);
}

/** Si la pregunta va de la canción que viajó con ella (adr/0271). */
function vaDeSuCancion(request: TeacherRequest): boolean {
  const key = { tonic: pitchClassFromName(request.key.tonic), mode: request.key.mode };
  return (
    request.cancion !== undefined &&
    piezaDeLaCancion(request.cancion, key, request.question) !== null
  );
}

/** Cuántas piezas lleva el menú como mucho. */
export const MAX_PIEZAS_DEL_MENU = 4;

/** Cuántas progresiones del catálogo se ofrecen. */
const PROGRESIONES_OFRECIDAS = 3;

/** Las progresiones del catálogo en la tonalidad, con sus acordes y su nota. */
function progresionesDe(key: {
  readonly tonic: PitchClass;
  readonly mode: KeyMode;
}): PiezaDelProfesor {
  const lista = progressionsFor(key.mode)
    .slice(0, PROGRESIONES_OFRECIDAS)
    .map(
      (plantilla) =>
        `${plantilla.name}, ${resolveProgression(key.tonic, key.mode, plantilla.degrees)
          .map((acorde) => acorde.symbol)
          .join('–')} (${plantilla.degrees.join('–')})`,
    )
    .join('; ');
  return {
    titulo: 'Progresiones de la tonalidad',
    texto: `Progresiones de ${keyName(key.tonic, key.mode)}: ${lista}.`,
  };
}

/** Una nota escrita sola, sin especie detrás: «G#», «Bb». */
const NOTA_SUELTA = /(?<![\p{L}\p{N}#])([A-G][#b]?)(?![\p{L}\p{N}#°/+])/u;

/** La primera nota escrita sola en la pregunta, si hay. */
function notaSuelta(question: string): string | null {
  return NOTA_SUELTA.exec(question)?.[1] ?? null;
}

/** Tres notas o más en lista: «C, E y G#». */
const LISTA_DE_NOTAS =
  /(?<![\p{L}\p{N}#])[A-G][#b]?(?:(?:\s*,\s*|\s+y\s+)[A-G][#b]?(?![\p{L}\p{N}#])){2,}/u;

/**
 * Qué acorde forman las notas que da la pregunta en lista, si forman uno del
 * catálogo **con esas notas y ninguna más**: «C, E y G#» es Caug. El reconocedor es
 * el del micrófono (`matchChords`), y solo vale lo calcado, no lo parecido.
 */
function queAcordeForman(question: string): PiezaDelProfesor | null {
  const lista = LISTA_DE_NOTAS.exec(question)?.[0];
  if (lista === undefined) {
    return null;
  }
  const notas = lista.match(/[A-G][#b]?/gu)!;
  const alturas = new Set(notas.map((nota) => alturasDeUnCifrado(nota)![0]!));
  const croma = Array.from({ length: 12 }, (_, altura) =>
    alturas.has(altura as PitchClass) ? 1 : 0,
  );
  const calcados = matchChords(croma, { limit: 48 }).filter(
    (acorde) =>
      acorde.notes.length === alturas.size && acorde.notes.every((altura) => alturas.has(altura)),
  );
  const primera = alturasDeUnCifrado(notas[0]!)![0];
  const elegido = calcados.find((acorde) => acorde.root === primera) ?? calcados[0];
  const escritas = notas.join(', ');
  return {
    titulo: `Qué acorde forman ${escritas}`,
    texto:
      elegido === undefined
        ? `${escritas} no forman ninguno de los acordes que conoce la aplicación.`
        : `${escritas} forman ${elegido.symbol}.`,
  };
}

/** La escala de la tonalidad, nota a nota. */
function laEscalaAqui(key: {
  readonly tonic: PitchClass;
  readonly mode: KeyMode;
}): PiezaDelProfesor {
  const notas = gradosDeLaEscala(key.mode)
    .map(
      (grado) => notasDeUnCifrado(resolveDegree(key.tonic, key.mode, grado).symbol).split(' ')[0],
    )
    .join(' ');
  return {
    titulo: 'La escala de la tonalidad',
    texto: `La escala de ${keyName(key.tonic, key.mode)}: ${notas}.`,
  };
}

/**
 * Lo que comparten los dos acordes que nombra la pregunta, si pregunta por eso:
 * «¿qué notas comparten G y Em?» da «G (G B D) y Em (E G B) comparten G y B».
 */
function loQueComparten(
  question: string,
  key: { readonly tonic: PitchClass; readonly mode: KeyMode },
): PiezaDelProfesor | null {
  if (!/compart/iu.test(question)) {
    return null;
  }
  const [a, b] = acordesNombrados(question, key);
  if (a === undefined || b === undefined) {
    return null;
  }
  // Por posición: las notas escritas y las alturas salen del mismo cifrado y en el
  // mismo orden, y así un Bb o un E# se comparan por lo que suenan.
  const notasA = notasDeUnCifrado(a).split(' ');
  const alturasA = alturasDeUnCifrado(a)!;
  const deB = new Set(alturasDeUnCifrado(b));
  const comunes = notasA.filter((_, i) => deB.has(alturasA[i]!));
  return {
    titulo: `Lo que comparten ${a} y ${b}`,
    texto: `${a} (${notasA.join(' ')}) y ${b} (${notasDeUnCifrado(b)}) ${
      comunes.length === 0 ? 'no comparten ninguna nota' : `comparten ${comunes.join(' y ')}`
    }.`,
  };
}

/** Un grado escrito en una fórmula: «I», «vi», «bVII», «vii°». */
const GRADO_DE_FORMULA = 'b?(?:VII|VI|IV|V|III|II|I|vii|vi|iv|v|iii|ii|i)°?';

/** «I–vi–IV–V», «ii → V → I»: dos grados o más unidos por guiones o flechas. */
const FORMULA_ESCRITA = new RegExp(
  `(?<![\\p{L}\\p{N}])${GRADO_DE_FORMULA}(?:\\s*(?:[-–—→]|->)\\s*${GRADO_DE_FORMULA})+(?![\\p{L}\\p{N}])`,
  'u',
);

/** Cuántos grados se escriben de una fórmula, como mucho. */
const MAX_GRADOS_DE_FORMULA = 8;

/**
 * La fórmula de grados que trae la pregunta, si trae una y todos sus grados son
 * del modo: «¿qué es una progresión I–vi–IV–V?».
 */
function formulaPreguntada(question: string, mode: KeyMode): DegreeSymbol[] | null {
  const escrita = FORMULA_ESCRITA.exec(question)?.[0];
  if (escrita === undefined) {
    return null;
  }
  const grados = escrita.split(/\s*(?:[-–—→]|->)\s*/u);
  const validos = degreesFor(mode) as readonly string[];
  return grados.length <= MAX_GRADOS_DE_FORMULA && grados.every((g) => validos.includes(g))
    ? (grados as DegreeSymbol[])
    : null;
}

/** Dos cifrados o más unidos por guiones o flechas: «C–Am–F–G». */
const FORMULA_DE_CIFRADOS =
  /(?<![\p{L}\p{N}#])[A-G][#b]?(?:maj7|m7|m|7|dim)?(?:\s*(?:[-–—→]|->)\s*[A-G][#b]?(?:maj7|m7|m|7|dim)?)+(?![\p{L}\p{N}#])/u;

/**
 * La fórmula que trae la pregunta escrita con cifrados, vuelta a grados de la
 * tonalidad: «¿por qué suena bien C–Am–F–G?» en Do mayor es I–vi–IV–V. Nula si
 * algún acorde no es de la tonalidad.
 */
function formulaDeAcordes(
  question: string,
  key: { readonly tonic: PitchClass; readonly mode: KeyMode },
): DegreeSymbol[] | null {
  const escrita = FORMULA_DE_CIFRADOS.exec(question)?.[0];
  if (escrita === undefined) {
    return null;
  }
  const grados = escrita
    .split(/\s*(?:[-–—→]|->)\s*/u)
    .map((cifrado) => gradoNombrado(cifrado, key));
  return grados.length <= MAX_GRADOS_DE_FORMULA && grados.every((grado) => grado !== null)
    ? (grados as DegreeSymbol[])
    : null;
}

/** Una fórmula de grados escrita en la tonalidad, con sus acordes. */
function laFormulaAqui(
  formula: readonly DegreeSymbol[],
  key: { readonly tonic: PitchClass; readonly mode: KeyMode },
): PiezaDelProfesor {
  const escrita = formula.join('–');
  const acordes = resolveProgression(key.tonic, key.mode, formula)
    .map((acorde) => acorde.symbol)
    .join('–');
  return {
    titulo: `La progresión ${escrita}`,
    texto: `${escrita} en ${keyName(key.tonic, key.mode)}: ${acordes}.`,
  };
}

/** Qué es un acorde de la tonalidad: su grado, sus notas y su papel. */
function elAcordeAqui(
  grado: DegreeSymbol,
  key: { readonly tonic: PitchClass; readonly mode: KeyMode },
): PiezaDelProfesor {
  const simbolo = resolveDegree(key.tonic, key.mode, grado).symbol;
  const cabeza = `${simbolo} es el ${grado} de ${keyName(key.tonic, key.mode)}: ${notasDeUnCifrado(simbolo)}.`;
  // **Solo la palabra del papel, no su explicación entera**: «todavía no hay
  // tensión» no es verdad del ii° de menor, que es disminuido, ni «une dos
  // acordes por el camino más corto» de un V/vi. Juntas en una frase, dos verdades
  // de la aplicación daban una mentira, y aquí no puede haber ninguna (adr/0127).
  const [, destino] = grado.split('/');
  if (destino !== undefined) {
    const suyo = resolveDegree(key.tonic, key.mode, destino as DegreeSymbol).symbol;
    return {
      titulo: `Qué es ${simbolo} en la tonalidad`,
      texto: `${cabeza} Es el V del ${destino}, ${suyo}: lo prepara.`,
    };
  }
  const papel = HARMONIC_ROLES[roleOfDegreeSymbol(grado)];
  const palabra = papel.what.split('.')[0]!.toLowerCase();
  return {
    titulo: `Qué es ${simbolo} en la tonalidad`,
    texto: `${cabeza} Hace de ${papel.name.toLowerCase()}: ${palabra}.`,
  };
}

/** «la nota C#», «qué grado es G», «el F# q pinta»: una nota por la que se pregunta. */
const NOTA_PREGUNTADA =
  /(?:\bnota\s+|\bgrado\s+es\s+(?:la\s+|el\s+)?|\bel\s+|\bla\s+)([A-G][#b]?)(?![\p{L}\p{N}#])(?=[^?]*?(?:\?|$))/u;

/**
 * La nota por la que pregunta la pregunta, si pregunta por una: tiene que decir
 * «nota», «grado» o «pinta», y nombrar una nota sola —sin especie detrás—.
 */
function notaPreguntada(question: string): string | null {
  if (!/\b(?:nota|grado|pinta)\b/iu.test(question)) {
    return null;
  }
  return NOTA_PREGUNTADA.exec(question)?.[1] ?? null;
}

/** Qué es una nota en la tonalidad: qué grado de la escala, y su acorde. */
function laNotaAqui(
  nota: string,
  key: { readonly tonic: PitchClass; readonly mode: KeyMode },
): PiezaDelProfesor {
  const titulo = `Qué es ${nota} en la tonalidad`;
  const nombre = keyName(key.tonic, key.mode);
  const sobre = (((pitchClassFromName(nota as NoteName) - key.tonic) % 12) + 12) % 12;
  const escala = key.mode === 'major' ? [0, 2, 4, 5, 7, 9, 11] : [0, 2, 3, 5, 7, 8, 10];
  const indice = escala.indexOf(sobre);
  if (indice !== -1) {
    const grado = gradosDeLaEscala(key.mode)[indice]!;
    const simbolo = resolveDegree(key.tonic, key.mode, grado).symbol;
    return {
      titulo,
      texto: `${nota} es la ${indice + 1}.ª nota de ${nombre}; su acorde es ${simbolo} (${grado}).`,
    };
  }
  // En menor, la sexta y la séptima subidas son de la melódica y la armónica: la
  // séptima subida es la sensible.
  if (key.mode === 'minor' && (sobre === 11 || sobre === 9)) {
    return {
      titulo,
      texto:
        sobre === 11
          ? `${nota} es la 7.ª nota subida de ${nombre}: la sensible, de la armónica, que tira a la tónica.`
          : `${nota} es la 6.ª nota subida de ${nombre}, de la melódica al subir.`,
    };
  }
  return { titulo, texto: `${nota} no es una nota de la escala de ${nombre}: es de fuera.` };
}

/** Cuántas piezas puede elegir el modelo para una respuesta. */
export const MAX_PIEZAS_ELEGIDAS = 3;

/**
 * Las selecciones que escribió la aplicación sin clave, por identidad y no por lo
 * que dicen.
 *
 * **La marca «sin IA» no se lee de un campo de la respuesta**: lo que devuelve el
 * modelo es JSON que escribe él, y contra la API bastó pedírselo para que pusiera
 * «Sin IA» en el título de las salidas, cuando aún las elegía (adr/0151, adr/0155).
 * Aquí el esquema estricto de OpenAI no deja escribir `sinIA`, pero un proveedor
 * que no imponga el esquema sí: y entonces la pantalla diría «del glosario» de algo
 * que eligió el modelo. Un objeto salido de JSON no puede estar en este conjunto.
 */
const SELECCIONES_SIN_IA = new WeakSet<object>();

/**
 * Lo que elige la aplicación cuando no hay modelo: la primera pieza, que es la que
 * más casa. Queda apuntada para que `validarSeleccion` la marque como del glosario.
 */
export function seleccionSinIA(): { readonly tema: 'musica'; readonly piezas: readonly number[] } {
  const seleccion = { tema: 'musica', piezas: [1] } as const;
  SELECCIONES_SIN_IA.add(seleccion);
  return seleccion;
}

/**
 * Lo que eligió el modelo, convertido en respuesta: las piezas por su número, en el
 * orden en que las eligió, y el ejemplo en grados con sus acordes recalculados.
 *
 * **Ni una palabra del modelo llega a la pantalla**, y por eso no puede inventar
 * teoría: el texto son las frases del menú. Nulo si no eligió nada que exista —se
 * reintenta y, si insiste, contesta el respaldo—. Su «fuera» vale salvo que la
 * pregunta sea de aquí, igual que en el profesor de texto libre. La marca de que no
 * hubo IA la lleva solo lo que construye `seleccionSinIA`.
 */
export function validarSeleccion(payload: unknown, request: TeacherRequest): TeacherAnswer | null {
  if (!isRecord(payload)) {
    return null;
  }
  const tema = payload['tema'];
  if (tema === 'fuera') {
    // Preguntar por tu canción es de aquí aunque no nombre nada del glosario.
    return esDeAqui(request.question) || nombraNotas(request.question) || vaDeSuCancion(request)
      ? null
      : { answer: FUERA_DE_TEMA };
  }
  if (tema !== 'musica' || !Array.isArray(payload['piezas'])) {
    return null;
  }
  const menu = piezasDelProfesor(request);
  const elegidas = [
    ...new Set(
      payload['piezas'].filter(
        (numero): numero is number =>
          Number.isInteger(numero) && menu[(numero as number) - 1] !== undefined,
      ),
    ),
  ];
  if (elegidas.length === 0) {
    return null;
  }
  // Si la pregunta va de tu canción, su pieza se lee siempre y la primera, la
  // elija o no: un modelo contestó «¿qué cadencia hay al final de mi
  // estribillo?» solo con la definición de cadencia (adr/0271).
  const leidas = (vaDeSuCancion(request) ? [...new Set([1, ...elegidas])] : elegidas).slice(
    0,
    MAX_PIEZAS_ELEGIDAS,
  );
  const result: { answer: string; example?: TeacherAnswer['example']; fuente?: 'glosario' } = {
    answer: leidas.map((numero) => menu[numero - 1]!.texto).join(' '),
  };
  const ejemplo = payload['ejemplo'];
  if (isRecord(ejemplo) && Array.isArray(ejemplo['degrees'])) {
    const valid = degreesFor(request.key.mode) as readonly string[];
    const degrees = ejemplo['degrees'];
    if (
      degrees.length > 0 &&
      degrees.every((degree) => typeof degree === 'string' && valid.includes(degree))
    ) {
      const tonic = pitchClassFromName(request.key.tonic);
      result.example = {
        degrees: degrees as DegreeSymbol[],
        chords: resolveProgression(tonic, request.key.mode, degrees as DegreeSymbol[]).map(
          (chord) => chord.symbol,
        ),
      };
    }
  }
  if (SELECCIONES_SIN_IA.has(payload)) {
    result.fuente = 'glosario';
  }
  return result;
}
