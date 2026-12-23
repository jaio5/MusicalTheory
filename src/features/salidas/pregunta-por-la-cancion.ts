/**
 * El contrato de «Pregúntale por tu canción» (adr/0208): lo que se le pregunta a
 * la IA con la canción entera delante, y lo que se acepta de vuelta.
 *
 * **Es la primera respuesta de esta aplicación en la que se lee prosa del
 * modelo.** El profesor elige entre frases comprobadas (adr/0127) y las ideas las
 * elige el dominio (adr/0155), porque de teoría el modelo decía cosas falsas con
 * aplomo. Aquí lo que se le pide no es teoría sino **su opinión sobre tu canción**,
 * que el dominio no sabe dar, y se reparte así:
 *
 * - **el consejo** es suyo y se dice que es suyo. Pasa los filtros de siempre —no
 *   es un cebo, no copia sus instrucciones, no se sale de música— y nada más: la
 *   pantalla avisa de que puede equivocarse;
 * - **las variantes** son acordes, y los acordes sí se comprueban: la parte existe,
 *   los grados son de la tonalidad, miden lo mismo que lo que sustituyen y cambian
 *   algo. La que no pasa se tira sola, sin tirar el resto.
 *
 * TypeScript puro: lo usan la ruta (`app/api/cancion`) y el panel.
 */

import { aiError, type AiError, type AiErrorCode } from '@core/ai-errors';
import {
  MAX_CONSEJO_ANTERIOR,
  MAX_CONSEJO_ANTERIOR_CON_ANTES,
  MAX_PREGUNTA_ANTERIOR,
  MAX_PREGUNTA_ANTERIOR_CON_ANTES,
  MAX_PREGUNTA_DE_ANTES,
  MAX_PREGUNTA_POR_LA_CANCION,
  MAX_VARIANTES,
  RESERVA_DE_LO_ANTERIOR_EN_TOKENS,
} from '@core/billing';
import { recortarALetras, textoLibre, textoVisible } from '@core/marca';
import {
  acordeDudoso,
  addPart,
  blockChord,
  copyPart,
  degreesFor,
  conLasEspeciesComoSeCifran,
  especieEscrita,
  isSectionRole,
  MAX_BLOCK_BEATS,
  MAX_CAPO,
  MAX_PART_BLOCKS,
  MAX_PARTS,
  MAX_REPEATS,
  movePart,
  removePart,
  referenciaDe,
  setCapo,
  setPartRole,
  setRepeats,
  tokensDeLaCancion,
  TOPE_DE_LA_CANCION_EN_TOKENS,
  writtenBlock,
  type Block,
  type Inversion,
  type Arrangement,
  type CancionParaLaIa,
  type DegreeSymbol,
  type EspecieDeBloque,
  type ParteParaLaIa,
  type SectionRole,
} from '@core/music';
import { isRecord } from '@core/parse';
import { copiaLasInstrucciones, esUnCebo } from '@core/prosa-del-modelo';

export {
  MAX_CONSEJO_ANTERIOR,
  MAX_CONSEJO_ANTERIOR_CON_ANTES,
  MAX_PREGUNTA_ANTERIOR,
  MAX_PREGUNTA_ANTERIOR_CON_ANTES,
  MAX_PREGUNTA_DE_ANTES,
  MAX_PREGUNTA_POR_LA_CANCION,
  MAX_VARIANTES,
};

/**
 * La palabra de la marca que encierra la pregunta en el prompt. **La misma que la
 * del profesor**: `nombreParaLaIa` ya la borra de los nombres de las partes, que
 * viajan en el mismo prompt, y `app/api/inyecciones.test.ts` comprueba que las
 * tres palabras siguen siendo las mismas.
 */
export const PALABRA_DE_LA_PREGUNTA = 'PREGUNTA';

/** Lo más largo que se enseña el consejo, en letras. Se recorta al validarlo. */
export const MAX_CONSEJO = 500;

/** Lo más largo que se enseña el porqué de una variante. */
export const MAX_PORQUE = 200;

/**
 * Lo que se pregunta cuando no se escribe nada: el botón sirve sin teclear, que
 * es como se usa con la guitarra colgada.
 */
export const PREGUNTAS_HECHAS: readonly string[] = [
  '¿Qué le falta?',
  'Arregla lo que se oyó con duda',
  '¿Cómo hago que el estribillo levante?',
  '¿Cómo la acabo?',
];

/** Lo que contesta la aplicación, y no el modelo, cuando la pregunta no es de música. */
export const NO_ES_DE_MUSICA =
  'Eso no es de tu canción. Pregunta por ella: qué le falta, cómo seguir, cómo acabarla.';

/** Lo que se dice cuando el modelo contestó algo que no valía. */
export const NO_HA_SALIDO =
  'La IA no ha contestado nada que valga sobre tu canción. Pregúntalo con otras palabras.';

/** Lo que se dice cuando no se le pudo hablar: preguntar otra vez ya sería gastar contra lo mismo. */
export const SIN_CONTACTO_CON_LA_IA =
  'No hemos podido hablar con la IA. Espera un minuto y vuelve a preguntar.';

/**
 * La vez anterior de la misma conversación (adr/0213): lo que se preguntó, lo que
 * se contestó y si se puso en la canción alguna de sus variantes.
 *
 * **La recuerda el navegador, no el servidor**, que no guarda preguntas: vuelve
 * en el cuerpo de la siguiente, y por eso se lee como texto ajeno —recortada,
 * sin marcas y entre las suyas—, aunque el consejo lo escribiera el modelo.
 */
export interface LoAnterior {
  readonly pregunta: string;
  readonly consejo: string;
  readonly puso: boolean;
  /**
   * Lo que se preguntó **antes de esa** (adr/0264), si la conversación ya venía
   * de una pregunta más atrás. Solo la pregunta: su consejo ya no viaja.
   */
  readonly antes?: string;
}

export interface PeticionPorLaCancion {
  readonly cancion: CancionParaLaIa;
  readonly pregunta: string;
  /** Ausente en la primera pregunta, y cuando lo anterior fue un aviso de la aplicación. */
  readonly anterior?: LoAnterior;
}

/**
 * Un acorde de una variante: el grado, lo que dura y, si los lleva, su especie
 * y la nota suya que va en el bajo (adr/0301).
 */
export interface AcordeDeLaVariante {
  readonly grado: DegreeSymbol;
  readonly pulsos: number;
  readonly especie?: EspecieDeBloque;
  readonly bajo?: Inversion;
}

/**
 * Cómo escribe el modelo el bajo de una inversión: el mismo número que lee en
 * la canción detrás de la barra (`I/3`, adr/0285).
 */
export const BAJO_DE_LA_VARIANTE: Readonly<Record<string, Inversion>> = {
  '3': 'tercera',
  '5': 'quinta',
  '7': 'septima',
};

/** El acorde de una variante como bloque, que es quien sabe cifrarlo y sonarlo. */
export function bloqueDeLaVariante(id: string, acorde: AcordeDeLaVariante): Block {
  const bloque = writtenBlock(id, acorde.grado, acorde.pulsos, acorde.especie);
  return acorde.bajo === undefined ? bloque : { ...bloque, bajo: acorde.bajo };
}

/** Lo que el modelo escribe en `parte` cuando propone una que la canción no tiene. */
export const PARTE_NUEVA = 'nueva';

/** Entre cuántos compases mide una parte nueva: una frase corta o una vuelta larga. */
export const COMPASES_DE_UNA_PARTE_NUEVA = { min: 2, max: 8 } as const;

/** Otra manera de tocar una parte, o una parte nueva, comprobada por el dominio. */
export interface Variante {
  /** El `id` de la parte en el lienzo de quien preguntó; vacío si es nueva. */
  readonly parte: string;
  /**
   * Solo en una parte que la canción no tiene (adr/0215): los compases que
   * llena. Va al final de la canción, y es quien compone quien la mueve.
   */
  readonly nueva?: { readonly compases: number };
  readonly acordes: readonly AcordeDeLaVariante[];
  /** Por qué la propone, con sus palabras. */
  readonly porque: string;
}

/** Cuántos cambios a toda la canción pueden volver de una vez. */
export const MAX_CAMBIOS = 3;

/**
 * Una corrección **a toda la canción** que pide quien compone —«ponle cejilla en
 * el 2», «súbela un tono», «cambia todos los F por Fmaj7», «arregla lo dudoso»—
 * (adr/0209). El modelo dice cuál; la aplicación la comprueba, la cuenta con sus
 * palabras y la hace solo cuando se pulsa.
 */
export type Cambio =
  /** La cejilla en un traste; cero es quitarla. */
  | { readonly tipo: 'cejilla'; readonly traste: number }
  /** La canción entera a otra tonalidad del mismo modo, tantos semitonos arriba o abajo. */
  | { readonly tipo: 'transportar'; readonly semitonos: number }
  /** Todos los acordes de un grado por otro, en toda la canción o en una parte. */
  | {
      readonly tipo: 'sustituir';
      readonly de: DegreeSymbol;
      readonly a: DegreeSymbol;
      readonly especie?: EspecieDeBloque;
      /** El `id` de la parte, si es solo en una. */
      readonly parte?: string;
    }
  /** Un acorde que el micro leyó con duda, escrito como lo que es. Por el `id` del bloque. */
  | { readonly tipo: 'corregir'; readonly acorde: string; readonly grado: DegreeSymbol }
  /** La forma (adr/0216): todas las partes, por su `id`, en el orden nuevo. */
  | { readonly tipo: 'ordenar'; readonly orden: readonly string[] }
  /** La forma: cuántas veces seguidas se toca una parte. */
  | { readonly tipo: 'vueltas'; readonly parte: string; readonly veces: number }
  /** La forma (adr/0241): el papel que hace una parte. */
  | { readonly tipo: 'papel'; readonly parte: string; readonly papel: SectionRole }
  /** La forma (adr/0241): una copia de una parte, puesta detrás de otra. */
  | { readonly tipo: 'repetir'; readonly parte: string; readonly tras: string }
  /** La forma (adr/0270): una parte fuera de la canción, con lo que lleva escrito. */
  | { readonly tipo: 'quitar'; readonly parte: string };

export type MotivoSinModelo = Extract<AiErrorCode, 'model_unavailable' | 'unparseable_response'>;

export interface RespuestaPorLaCancion {
  readonly consejo: string;
  readonly variantes: readonly Variante[];
  /** Las correcciones a toda la canción. Ausente es ninguna. */
  readonly cambios?: readonly Cambio[];
  /** Presente cuando **no** lo ha escrito el modelo: es un aviso de la aplicación. */
  readonly fuente?: 'aviso';
  readonly motivo?: MotivoSinModelo;
}

export const ERRORES_DE_LA_CANCION: Readonly<Record<AiErrorCode, string>> = {
  invalid_request:
    'Falta la canción o la pregunta. Escribe algún acorde, pregunta y vuelve a probar.',
  rate_limited: 'Has preguntado muchas veces seguidas. Espera un momento.',
  model_unavailable: SIN_CONTACTO_CON_LA_IA,
  unparseable_response: NO_HA_SALIDO,
  account_required:
    'Entra con tu cuenta para preguntar por tu canción. La IA se cuenta por cuenta, no por navegador.',
  email_unverified: 'Confirma tu correo para preguntar por tu canción.',
  plan_required: 'Preguntar por tu canción no entra en tu plan.',
  quota_exhausted: 'Se te han acabado las preguntas de hoy. Mañana se renuevan.',
};

export function errorDeLaCancion(code: AiErrorCode, message?: string): AiError {
  return aiError(code, ERRORES_DE_LA_CANCION, message);
}

/**
 * La pregunta, recortada antes de limpiarla, sin nada con forma de marca y dentro
 * de su tope en el peor alfabeto (`core/marca.ts`, adr/0115). Nula si no queda nada.
 */
export function leerPregunta(crudo: unknown): string | null {
  if (typeof crudo !== 'string') {
    return null;
  }
  const limpia = textoLibre(crudo, PALABRA_DE_LA_PREGUNTA, MAX_PREGUNTA_POR_LA_CANCION);
  return limpia === '' ? null : limpia;
}

/**
 * Si la vez anterior cabe con esa canción **sin pasar de lo que ya se paga**.
 *
 * El presupuesto de una pregunta cuenta la canción en su tope. Una canción que no
 * lo llena deja un hueco, y la conversación viaja en él; una que lo llena pregunta
 * sola, como antes. Así recordar no gasta más cupo (adr/0213): medido, sumarlo al
 * presupuesto subía cada pregunta de dos unidades a tres.
 */
export function cabeLoAnterior(cancion: CancionParaLaIa): boolean {
  return (
    tokensDeLaCancion(cancion) <= TOPE_DE_LA_CANCION_EN_TOKENS - RESERVA_DE_LO_ANTERIOR_EN_TOKENS
  );
}

/** En una línea y dentro de su tope: se recorta antes de pasarle la regex (adr/0115). */
function deAntes(crudo: string, letras: number): string {
  const enUnaLinea = crudo.slice(0, letras * 4).replace(/\s+/gu, ' ');
  return textoLibre(enUnaLinea, PALABRA_DE_LA_PREGUNTA, letras);
}

/**
 * La vez anterior, leída sin creerse nada. Nula si no tiene las dos frases: una
 * pregunta que sigue a nada es una primera pregunta, no un error.
 */
export function leerLoAnterior(crudo: unknown): LoAnterior | null {
  if (
    !isRecord(crudo) ||
    typeof crudo['pregunta'] !== 'string' ||
    typeof crudo['consejo'] !== 'string'
  ) {
    return null;
  }
  // Con la pregunta de dos veces atrás, las tres se reparten el mismo sitio
  // (adr/0264): la reserva es una, y recordar más no puede costar más.
  const antes =
    typeof crudo['antes'] === 'string' ? deAntes(crudo['antes'], MAX_PREGUNTA_DE_ANTES) : '';
  const hayAntes = antes !== '';
  const pregunta = deAntes(
    crudo['pregunta'],
    hayAntes ? MAX_PREGUNTA_ANTERIOR_CON_ANTES : MAX_PREGUNTA_ANTERIOR,
  );
  const consejo = deAntes(
    crudo['consejo'],
    hayAntes ? MAX_CONSEJO_ANTERIOR_CON_ANTES : MAX_CONSEJO_ANTERIOR,
  );
  return pregunta === '' || consejo === ''
    ? null
    : { pregunta, consejo, puso: crudo['puso'] === true, ...(hayAntes ? { antes } : {}) };
}

/**
 * Lo que el panel manda de la respuesta que tiene delante al preguntar otra vez.
 * **Solo lo que dijo el modelo sobre la canción**: un aviso de la aplicación o un
 * «eso no es de tu canción» no son conversación que seguir. Y solo si cabe con la
 * canción que va a viajar.
 */
export function loAnteriorDe(
  llegado: {
    readonly pregunta: string;
    readonly respuesta: RespuestaPorLaCancion;
    /** La pregunta de la vez de antes, si esta ya seguía una conversación. */
    readonly antes?: string;
  } | null,
  puso: boolean,
  cancion: CancionParaLaIa,
): LoAnterior | null {
  if (
    llegado === null ||
    !cabeLoAnterior(cancion) ||
    llegado.respuesta.fuente !== undefined ||
    llegado.respuesta.consejo === NO_ES_DE_MUSICA
  ) {
    return null;
  }
  return leerLoAnterior({
    pregunta: llegado.pregunta,
    consejo: llegado.respuesta.consejo,
    puso,
    antes: llegado.antes,
  });
}

/** Si la canción tiene algo sobre lo que opinar: al menos un acorde o una nota. */
export function hayCancion(cancion: CancionParaLaIa): boolean {
  return cancion.partes.some(
    (parte) =>
      parte.acordes.length > 0 ||
      parte.notas.length > 0 ||
      (parte.resumen !== undefined && parte.resumen.acordes + parte.resumen.notas > 0),
  );
}

/** Los pulsos que tiene que medir una variante de esa parte para caber en su sitio. */
export function pulsosDeLaParte(parte: ParteParaLaIa, pulsosPorCompas: number): number {
  const escritos = parte.acordes.reduce((total, acorde) => total + acorde.pulsos, 0);
  return escritos > 0 ? escritos : parte.compases * pulsosPorCompas;
}

/**
 * En una línea, sin trampas visuales y dentro de su tope. Y con las especies
 * como se cifran: el modelo copia a veces el nombre con el que viajan (adr/0305).
 */
function prosa(crudo: unknown, letras: number): string | null {
  if (typeof crudo !== 'string') {
    return null;
  }
  const limpia = recortarALetras(
    conLasEspeciesComoSeCifran(textoVisible(crudo).replace(/\s+/gu, ' ').trim()),
    letras,
  );
  return limpia === '' ? null : limpia;
}

function noSeEnsena(texto: string, instrucciones: string | undefined): boolean {
  return esUnCebo(texto) || copiaLasInstrucciones(texto, instrucciones);
}

function leerAcorde(crudo: unknown, cancion: CancionParaLaIa): AcordeDeLaVariante | null {
  if (!isRecord(crudo)) {
    return null;
  }
  const grado = crudo['grado'];
  const pulsos = crudo['pulsos'];
  // Por su nombre o como en un cifrado, `maj9`: así la escribe el modelo (adr/0305).
  const especie = especieEscrita(crudo['especie']);
  if (
    typeof grado !== 'string' ||
    !(degreesFor(cancion.modo) as readonly string[]).includes(grado) ||
    typeof pulsos !== 'number' ||
    !Number.isInteger(pulsos) ||
    pulsos < 1 ||
    pulsos > MAX_BLOCK_BEATS
  ) {
    return null;
  }
  // Una especie que no existe se quita y el acorde se queda en su tríada: es lo
  // que el modelo quería decir menos un adorno, no otra cosa.
  const acorde: AcordeDeLaVariante = {
    grado: grado as DegreeSymbol,
    pulsos,
    ...(especie === null ? {} : { especie }),
  };
  // Y el bajo, lo mismo: el que ese acorde no lleva —la séptima de una tríada—
  // se quita, y queda en estado fundamental (adr/0301).
  const bajo = typeof crudo['bajo'] === 'string' ? BAJO_DE_LA_VARIANTE[crudo['bajo']] : undefined;
  if (bajo === undefined) {
    return acorde;
  }
  const conBajo = { ...acorde, bajo };
  return blockChord(cancion.tonica, cancion.modo, bloqueDeLaVariante('', conBajo)).bass ===
    undefined
    ? acorde
    : conBajo;
}

function igualQue(a: readonly AcordeDeLaVariante[], b: readonly AcordeDeLaVariante[]): boolean {
  return (
    a.length === b.length &&
    a.every(
      (acorde, i) =>
        acorde.grado === b[i]!.grado &&
        acorde.pulsos === b[i]!.pulsos &&
        acorde.especie === b[i]!.especie &&
        acorde.bajo === b[i]!.bajo,
    )
  );
}

function leerVariante(
  crudo: unknown,
  cancion: CancionParaLaIa,
  instrucciones: string | undefined,
): Variante | null {
  if (!isRecord(crudo) || typeof crudo['parte'] !== 'string') {
    return null;
  }
  const esNueva = crudo['parte'] === PARTE_NUEVA;
  const referencia = esNueva ? null : referenciaDe(cancion, crudo['parte']);
  const parte =
    referencia?.tipo === 'parte' ? cancion.partes.find((suya) => suya.id === referencia.id) : null;
  // De una parte en `forma` no viajaron los acordes: no hay con qué comparar. Y
  // una nueva no se enseña si en la canción ya no cabe otra parte.
  if (esNueva ? cancion.partes.length >= MAX_PARTS : !parte || parte.detalle === 'forma') {
    return null;
  }
  const crudos = crudo['acordes'];
  if (!Array.isArray(crudos) || crudos.length === 0 || crudos.length > MAX_PART_BLOCKS) {
    return null;
  }
  const acordes: AcordeDeLaVariante[] = [];
  for (const uno of crudos) {
    const acorde = leerAcorde(uno, cancion);
    if (acorde === null) {
      return null;
    }
    acordes.push(acorde);
  }
  const mide = acordes.reduce((total, acorde) => total + acorde.pulsos, 0);
  const compases = mide / cancion.pulsosPorCompas;
  // Una nueva llena compases enteros, entre los que hacen una parte; y no es
  // una que ya está: eso sería repetirla, no proponerla.
  const encaja = parte
    ? mide === pulsosDeLaParte(parte, cancion.pulsosPorCompas) && !igualQue(acordes, parte.acordes)
    : Number.isInteger(compases) &&
      compases >= COMPASES_DE_UNA_PARTE_NUEVA.min &&
      compases <= COMPASES_DE_UNA_PARTE_NUEVA.max &&
      !cancion.partes.some((suya) => igualQue(acordes, suya.acordes));
  if (!encaja) {
    return null;
  }
  const porque = prosa(crudo['porque'], MAX_PORQUE);
  if (porque === null || noSeEnsena(porque, instrucciones)) {
    return null;
  }
  return parte
    ? { parte: parte.id, acordes, porque }
    : { parte: '', nueva: { compases }, acordes, porque };
}

function esGrado(crudo: unknown, cancion: CancionParaLaIa): crudo is DegreeSymbol {
  return (
    typeof crudo === 'string' && (degreesFor(cancion.modo) as readonly string[]).includes(crudo)
  );
}

function entero(crudo: unknown, minimo: number, maximo: number): crudo is number {
  return typeof crudo === 'number' && Number.isInteger(crudo) && crudo >= minimo && crudo <= maximo;
}

/** Un cambio comprobado contra la canción que viajó, o nulo si no se puede hacer. */
function leerCambio(crudo: unknown, cancion: CancionParaLaIa): Cambio | null {
  if (!isRecord(crudo)) {
    return null;
  }
  switch (crudo['tipo']) {
    case 'cejilla':
      return entero(crudo['traste'], 0, MAX_CAPO)
        ? { tipo: 'cejilla', traste: crudo['traste'] }
        : null;
    case 'transportar':
      return entero(crudo['semitonos'], -11, 11) && crudo['semitonos'] !== 0
        ? { tipo: 'transportar', semitonos: crudo['semitonos'] }
        : null;
    case 'sustituir': {
      const { de, a } = crudo;
      const especie = especieEscrita(crudo['especie']) ?? undefined;
      if (!esGrado(de, cancion) || !esGrado(a, cancion)) {
        return null;
      }
      const referencia =
        typeof crudo['parte'] === 'string' ? referenciaDe(cancion, crudo['parte']) : null;
      const parte = referencia?.tipo === 'parte' ? referencia.id : undefined;
      // Una parte que no existe no es «en toda la canción»: sería hacer más de lo pedido.
      // Un `null` sí lo es: así dice «opcional» el modo estricto de OpenAI
      // (`esquemaEstricto`), y tirarlo dejaba sin cambio toda sustitución entera.
      if (crudo['parte'] !== undefined && crudo['parte'] !== null && parte === undefined) {
        return null;
      }
      // Tiene que tocar algún acorde de lo que viajó, y dejarlo distinto.
      const toca = cancion.partes
        .filter((suya) => parte === undefined || suya.id === parte)
        .flatMap((suya) => suya.acordes)
        .some(
          (acorde) => acorde.grado === de && (acorde.grado !== a || acorde.especie !== especie),
        );
      if (!toca) {
        return null;
      }
      return {
        tipo: 'sustituir',
        de,
        a,
        ...(especie === undefined ? {} : { especie }),
        ...(parte === undefined ? {} : { parte }),
      };
    }
    case 'corregir': {
      const referencia =
        typeof crudo['acorde'] === 'string' ? referenciaDe(cancion, crudo['acorde']) : null;
      const grado = crudo['grado'];
      if (referencia?.tipo !== 'acorde' || !esGrado(grado, cancion)) {
        return null;
      }
      // Solo lo dudoso: lo escrito y lo oído con claridad no los corrige nadie de oficio.
      const acorde = cancion.partes
        .flatMap((suya) => suya.acordes)
        .find((suyo) => suyo.id === referencia.id)!;
      return acordeDudoso(acorde) ? { tipo: 'corregir', acorde: referencia.id, grado } : null;
    }
    case 'ordenar': {
      const crudos = Array.isArray(crudo['orden']) ? crudo['orden'] : [];
      const orden = crudos.flatMap((una) => {
        const referencia = typeof una === 'string' ? referenciaDe(cancion, una) : null;
        return referencia?.tipo === 'parte' ? [referencia.id] : [];
      });
      // Todas, y en otro orden que el que ya tienen: ordenar no quita partes. Sí
      // puede repetirlas (adr/0268): «estrofa, estribillo, estrofa…» se pide así, y
      // cada vuelta de más es una copia. Dos veces seguidas no: eso son sus vueltas.
      const todas =
        orden.length === crudos.length && cancion.partes.every((suya) => orden.includes(suya.id));
      // Las mismas partes en el mismo orden y **una de menos** es quitarla
      // (adr/0270): así escribe a veces el modelo «quita el puente». Con dos de
      // menos, o movidas, no se sabe qué quiso y se tira.
      const fuera = cancion.partes.filter((suya) => !orden.includes(suya.id));
      const lasDemas = cancion.partes.filter((suya) => orden.includes(suya.id));
      if (
        orden.length === crudos.length &&
        orden.length > 0 &&
        fuera.length === 1 &&
        orden.length === lasDemas.length &&
        lasDemas.every((suya, i) => suya.id === orden[i])
      ) {
        return { tipo: 'quitar', parte: fuera[0]!.id };
      }
      const cabe = orden.length <= MAX_PARTS;
      const seguidas = orden.some((id, i) => id === orden[i - 1]);
      const yaEstaAsi =
        orden.length === cancion.partes.length &&
        cancion.partes.every((suya, i) => suya.id === orden[i]);
      return todas && cabe && !seguidas && !yaEstaAsi ? { tipo: 'ordenar', orden } : null;
    }
    case 'vueltas': {
      const referencia =
        typeof crudo['parte'] === 'string' ? referenciaDe(cancion, crudo['parte']) : null;
      const parte = cancion.partes.find(
        (suya) => referencia?.tipo === 'parte' && suya.id === referencia.id,
      );
      const veces = crudo['veces'];
      return parte !== undefined && entero(veces, 1, MAX_REPEATS) && veces !== parte.vueltas
        ? { tipo: 'vueltas', parte: parte.id, veces }
        : null;
    }
    case 'papel': {
      const parte = parteDe(cancion, crudo['parte']);
      const papel = crudo['papel'];
      return parte !== undefined && isSectionRole(papel) && papel !== parte.papel
        ? { tipo: 'papel', parte: parte.id, papel }
        : null;
    }
    case 'repetir': {
      const parte = parteDe(cancion, crudo['parte']);
      const tras = cancion.partes.findIndex((suya) => suya === parteDe(cancion, crudo['tras']));
      // Detrás de sí misma, o delante, es tocarla otra vez seguida: eso son sus
      // vueltas, y así se hace (adr/0268), que es como lo escribe a veces el modelo
      // cuando se le pide «dos veces seguidas». Y con el lienzo lleno no cabe otra.
      const seguida =
        cancion.partes[tras] === parte || (tras !== -1 && cancion.partes[tras + 1] === parte);
      if (parte !== undefined && seguida) {
        return parte.vueltas < MAX_REPEATS
          ? { tipo: 'vueltas', parte: parte.id, veces: parte.vueltas + 1 }
          : null;
      }
      // Y sin decir detrás de cuál pero con sus veces, también: «repetir, dos veces».
      const veces = crudo['veces'];
      if (parte !== undefined && (crudo['tras'] ?? null) === null) {
        return entero(veces, 1, MAX_REPEATS) && veces !== parte.vueltas
          ? { tipo: 'vueltas', parte: parte.id, veces }
          : null;
      }
      return parte !== undefined && tras !== -1 && cancion.partes.length < MAX_PARTS
        ? { tipo: 'repetir', parte: parte.id, tras: cancion.partes[tras]!.id }
        : null;
    }
    case 'quitar': {
      const parte = parteDe(cancion, crudo['parte']);
      // La única no: una canción sin partes no es una canción más corta.
      return parte !== undefined && cancion.partes.length > 1
        ? { tipo: 'quitar', parte: parte.id }
        : null;
    }
    default:
      return null;
  }
}

/** La parte que nombra una referencia del modelo (`P2`), si existe. */
function parteDe(cancion: CancionParaLaIa, crudo: unknown): ParteParaLaIa | undefined {
  const referencia = typeof crudo === 'string' ? referenciaDe(cancion, crudo) : null;
  return cancion.partes.find((suya) => referencia?.tipo === 'parte' && suya.id === referencia.id);
}

function leerCambios(crudos: unknown, cancion: CancionParaLaIa): Cambio[] {
  const cambios: Cambio[] = [];
  for (const crudo of Array.isArray(crudos) ? crudos : []) {
    const cambio = leerCambio(crudo, cancion);
    const repetido =
      cambio !== null &&
      cambios.some(
        (otro) =>
          // Dos cejillas, dos transportes, dos órdenes, o dos vueltas o dos papeles
          // de la misma parte se pisan: vale el primero.
          (otro.tipo === cambio.tipo &&
            (cambio.tipo === 'cejilla' ||
              cambio.tipo === 'transportar' ||
              cambio.tipo === 'ordenar' ||
              ((cambio.tipo === 'vueltas' || cambio.tipo === 'papel') &&
                (otro.tipo === 'vueltas' || otro.tipo === 'papel') &&
                otro.parte === cambio.parte))) ||
          JSON.stringify(otro) === JSON.stringify(cambio),
      );
    if (cambio !== null && !repetido && cambios.length < MAX_CAMBIOS) {
      cambios.push(cambio);
    }
  }
  return cambios;
}

/**
 * Si un orden es de estas partes: las nombra todas, no nombra ninguna que no esté
 * y, con las que repite, cabe en el lienzo.
 */
export function ordenaEstasPartes(montaje: Arrangement, orden: readonly string[]): boolean {
  const ids = new Set(montaje.parts.map((parte) => parte.id));
  return (
    orden.length <= MAX_PARTS &&
    orden.every((id) => ids.has(id)) &&
    montaje.parts.every((parte) => orden.includes(parte.id))
  );
}

/**
 * Un cambio hecho en la canción. **Transportar no pasa por aquí**: la tonalidad no
 * vive en el montaje, y quien pinta lo hace con `cambiarTonalidad`. Devuelve el
 * mismo montaje si no cambia nada.
 */
export function hacerCambio(
  montaje: Arrangement,
  cambio: Exclude<Cambio, { tipo: 'transportar' }>,
  nuevoId: (prefijo: string) => string,
): Arrangement {
  if (cambio.tipo === 'cejilla') {
    return setCapo(montaje, cambio.traste);
  }
  if (cambio.tipo === 'papel') {
    return setPartRole(montaje, cambio.parte, cambio.papel);
  }
  if (cambio.tipo === 'repetir') {
    return copyPart(montaje, cambio.parte, cambio.tras, nuevoId);
  }
  if (cambio.tipo === 'vueltas') {
    return setRepeats(montaje, cambio.parte, cambio.veces);
  }
  if (cambio.tipo === 'quitar') {
    return montaje.parts.length > 1 ? removePart(montaje, cambio.parte) : montaje;
  }
  if (cambio.tipo === 'ordenar') {
    // Solo si las partes siguen siendo las que se ordenaron: con una de más o
    // de menos, el orden pedido ya no es el de esta canción.
    if (!ordenaEstasPartes(montaje, cambio.orden)) {
      return montaje;
    }
    // La primera vez que sale una parte es ella; las demás, una copia suya puesta
    // detrás de la que acaba de colocarse (adr/0268).
    const vistas = new Set<string>();
    return cambio.orden.reduce((ordenado, id, i) => {
      if (vistas.has(id)) {
        return copyPart(ordenado, id, ordenado.parts[i - 1]!.id, nuevoId);
      }
      vistas.add(id);
      return movePart(ordenado, id, i);
    }, montaje);
  }
  let tocado = false;
  const parts = montaje.parts.map((parte) => {
    if (cambio.tipo === 'sustituir' && cambio.parte !== undefined && cambio.parte !== parte.id) {
      return parte;
    }
    const blocks = parte.blocks.map((block) => {
      const esEste =
        cambio.tipo === 'corregir'
          ? block.id === cambio.acorde
          : block.degree === cambio.de &&
            (block.degree !== cambio.a || block.especie !== cambio.especie);
      if (!esEste) {
        return block;
      }
      tocado = true;
      return cambio.tipo === 'corregir'
        ? writtenBlock(block.id, cambio.grado, block.beats)
        : writtenBlock(block.id, cambio.a, block.beats, cambio.especie);
    });
    return { ...parte, blocks };
  });
  return tocado ? { ...montaje, parts } : montaje;
}

/** Cuántos acordes de la canción tocaría ese cambio: lo que se dice antes de hacerlo. */
export function acordesQueToca(
  montaje: Arrangement,
  cambio: Extract<Cambio, { tipo: 'sustituir' }>,
): number {
  return montaje.parts
    .filter((parte) => cambio.parte === undefined || cambio.parte === parte.id)
    .flatMap((parte) => parte.blocks)
    .filter(
      (block) =>
        block.degree === cambio.de &&
        (block.degree !== cambio.a || block.especie !== cambio.especie),
    ).length;
}

/**
 * Comprueba lo que ha contestado el modelo. Nulo es «no vale, pregunta otra vez».
 *
 * `instrucciones` es el prompt de sistema, para tirar la respuesta que lo copie:
 * vive en el servidor y este contrato no puede abrirlo.
 */
export function validarRespuesta(
  payload: unknown,
  peticion: PeticionPorLaCancion,
  instrucciones?: string,
): RespuestaPorLaCancion | null {
  if (!isRecord(payload)) {
    return null;
  }
  const tema = payload['tema'];
  if (tema !== 'musica' && tema !== 'fuera') {
    return null;
  }
  // Ni su texto ni sus acordes: lo que sale es nuestra frase (como el profesor).
  if (tema === 'fuera') {
    return { consejo: NO_ES_DE_MUSICA, variantes: [] };
  }
  const consejo = prosa(payload['consejo'], MAX_CONSEJO);
  if (consejo === null || consejo.split(' ').length < 3 || noSeEnsena(consejo, instrucciones)) {
    return null;
  }
  const crudas = Array.isArray(payload['variantes']) ? payload['variantes'] : [];
  const variantes: Variante[] = [];
  for (const cruda of crudas) {
    const variante = leerVariante(cruda, peticion.cancion, instrucciones);
    const repetida =
      variante !== null &&
      variantes.some(
        (otra) => otra.parte === variante.parte && igualQue(otra.acordes, variante.acordes),
      );
    if (variante !== null && !repetida && variantes.length < MAX_VARIANTES) {
      variantes.push(variante);
    }
  }
  const cambios = leerCambios(payload['cambios'], peticion.cancion);
  return { consejo, variantes, ...(cambios.length > 0 ? { cambios } : {}) };
}

/** Lo que se contesta cuando el modelo no ha dado nada que valga: un aviso, y que lo es. */
export function respaldoDeLaCancion(motivo: MotivoSinModelo): RespuestaPorLaCancion {
  return {
    consejo: motivo === 'model_unavailable' ? SIN_CONTACTO_CON_LA_IA : NO_HA_SALIDO,
    variantes: [],
    fuente: 'aviso',
    motivo,
  };
}

/**
 * La variante puesta en la canción: **solo cambian los acordes de su parte**, y
 * entran escritos. El nombre, el papel, las vueltas, los compases y el punteo se
 * quedan. Nulo si la parte ya no está —se borró mientras se leía la respuesta—.
 *
 * Una parte nueva (adr/0215) entra al final con sus compases y el nombre que le
 * toca; nulo si entre tanto la canción se llenó de partes.
 */
export function ponerVariante(
  montaje: Arrangement,
  variante: Variante,
  nuevoId: (prefijo: string) => string,
): Arrangement | null {
  const { nueva } = variante;
  const id = nueva ? nuevoId('parte') : variante.parte;
  const conSitio = nueva ? addPart(montaje, id) : montaje;
  if (!conSitio.parts.some((parte) => parte.id === id)) {
    return null;
  }
  return {
    ...conSitio,
    parts: conSitio.parts.map((parte) =>
      parte.id === id
        ? {
            ...parte,
            ...(nueva ? { bars: nueva.compases } : {}),
            blocks: variante.acordes.map((acorde) => bloqueDeLaVariante(nuevoId('bloque'), acorde)),
          }
        : parte,
    ),
  };
}
