/**
 * Tu canción, para el profesor (adr/0271).
 *
 * El profesor no escribe: elige de un menú de piezas que escribe la aplicación
 * (adr/0127). Para que pueda contestar «¿cómo acaba mi estribillo?» hace falta
 * una pieza más en ese menú, **escrita aquí con lo que llevas en componer**: qué
 * acordes tiene cada parte y en qué acaba. El modelo sigue sin escribir nada.
 *
 * Viaja lo mínimo: el papel de cada parte, sus acordes en grados y lo que sube.
 * **Sin nombres**: el nombre de una parte es texto libre, y este camino no abre
 * un canal más de texto libre al profesor. Las partes se dicen por su papel.
 *
 * Y cabe en lo que ya se paga: la pieza no pasa de
 * `MAX_LETRAS_DE_LA_CANCION_DEL_PROFESOR`, que es el sitio que le queda al peor
 * prompt del profesor dentro de su presupuesto (`app/api/teacher/prompt.test.ts`).
 */
import {
  blockChord,
  MAX_PARTS,
  subeDe,
  textoDeLaSubida,
  tonicaDe,
  type Arrangement,
} from './arrangement';
import { esEspecieDeBloque, type EspecieDeBloque } from './chords';
import { cadenciaDe, type CadenciaReconocida } from './glossary';
import { HARMONIC_ROLES, roleOfDegreeSymbol } from './harmonic-function';
import { keyName, type KeyMode } from './keys';
import type { PitchClass } from './notes';
import { degreesFor, type DegreeSymbol } from './progressions';
import {
  DEFAULT_ROLE,
  esSubida,
  isSectionRole,
  roleInfo,
  roleOf,
  type SectionRole,
  type Subida,
} from './song';

/** Cuántos acordes de una parte viajan, como mucho. Los demás no cabrían en la pieza. */
export const MAX_ACORDES_PARA_EL_PROFESOR = 16;

/**
 * Lo más que ocupa la pieza de la canción en el menú del profesor, en letras.
 *
 * Doscientas ochenta: con ella en el menú, el peor prompt del profesor sigue
 * dentro de `TOKEN_BUDGETS.profesor.input`, y los cupos no se mueven.
 */
export const MAX_LETRAS_DE_LA_CANCION_DEL_PROFESOR = 280;

export interface AcordeParaElProfesor {
  readonly grado: DegreeSymbol;
  readonly especie?: EspecieDeBloque;
}

export interface ParteParaElProfesor {
  readonly papel: SectionRole;
  readonly acordes: readonly AcordeParaElProfesor[];
  readonly sube?: Subida;
}

export type CancionParaElProfesor = readonly ParteParaElProfesor[];

/**
 * Lo que viaja de tu canción: las partes que tienen acordes, con su papel.
 *
 * El mismo acorde dos veces seguidas se dice una: aquí se cuenta qué acordes
 * lleva la parte, no cuánto dura cada uno.
 */
export function cancionParaElProfesor(arrangement: Arrangement): CancionParaElProfesor {
  return arrangement.parts
    .filter((part) => part.blocks.length > 0)
    .slice(0, MAX_PARTS)
    .map((part) => {
      const acordes: AcordeParaElProfesor[] = [];
      for (const block of part.blocks) {
        const anterior = acordes.at(-1);
        if (anterior?.grado === block.degree && anterior.especie === block.especie) {
          continue;
        }
        acordes.push({
          grado: block.degree,
          ...(block.especie === undefined ? {} : { especie: block.especie }),
        });
      }
      const sube = subeDe(part);
      return {
        papel: roleOf(part),
        acordes: acordes.slice(0, MAX_ACORDES_PARA_EL_PROFESOR),
        ...(esSubida(sube) ? { sube } : {}),
      };
    });
}

/**
 * La canción que manda el cliente, comprobada campo a campo, o nulo si algo no
 * es lo que tiene que ser. **Entera o nada**: una canción a medias daría una
 * pieza que dice de tu canción algo que no es.
 */
export function leerCancionParaElProfesor(
  crudo: unknown,
  mode: KeyMode,
): CancionParaElProfesor | null {
  if (!Array.isArray(crudo) || crudo.length === 0 || crudo.length > MAX_PARTS) {
    return null;
  }
  const grados = degreesFor(mode) as readonly string[];
  const partes: ParteParaElProfesor[] = [];
  for (const una of crudo as readonly unknown[]) {
    if (typeof una !== 'object' || una === null) {
      return null;
    }
    const { papel, acordes, sube } = una as Record<string, unknown>;
    if (
      !isSectionRole(papel) ||
      !Array.isArray(acordes) ||
      acordes.length === 0 ||
      acordes.length > MAX_ACORDES_PARA_EL_PROFESOR ||
      (sube !== undefined && !esSubida(sube))
    ) {
      return null;
    }
    const leidos: AcordeParaElProfesor[] = [];
    for (const uno of acordes as readonly unknown[]) {
      if (typeof uno !== 'object' || uno === null) {
        return null;
      }
      const { grado, especie } = uno as Record<string, unknown>;
      if (
        typeof grado !== 'string' ||
        !grados.includes(grado) ||
        (especie !== undefined && !esEspecieDeBloque(especie))
      ) {
        return null;
      }
      leidos.push({
        grado: grado as DegreeSymbol,
        ...(especie === undefined ? {} : { especie }),
      });
    }
    partes.push({ papel, acordes: leidos, ...(sube === undefined ? {} : { sube }) });
  }
  return partes;
}

/** Sin tildes y en minúscula, para leer la pregunta. */
function llano(texto: string): string {
  return texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

/** Cómo se nombra cada papel en una pregunta. */
const PALABRAS_DEL_PAPEL: Readonly<Record<Exclude<SectionRole, 'idea'>, string>> = {
  intro: 'intro(?:duccion)?',
  estrofa: 'estrofas?',
  pre: 'pre-?estribillo',
  estribillo: 'estribillos?',
  puente: 'puente',
  solo: 'solo',
  final: 'final',
};

/** «mi canción», «lo que llevo», «mis acordes»: se pregunta por lo que hay escrito. */
const HABLA_DE_SU_CANCION =
  /\b(?:mi|esta|la) (?:cancion|composicion)\b|\bmi (?:tema|progresion)\b|\bmis (?:acordes|partes)\b|\blo que (?:llevo|tengo|he escrito|he compuesto)\b/u;

/** «mi puente», «mis estrofas»: un papel dicho como suyo, lo tenga la canción o no. */
const UN_PAPEL_SUYO = new RegExp(
  `\\bmis? (?:${Object.values(PALABRAS_DEL_PAPEL).join('|')})\\b`,
  'u',
);

/** El plural de un papel: «estrofas», «finales». */
function enPlural(nombre: string): string {
  return /[aeiou]$/u.test(nombre) ? `${nombre}s` : `${nombre}es`;
}

/** Los papeles por los que pregunta, en el orden de la tabla: «mi estribillo», «el puente». */
function papelesPreguntados(pregunta: string): Exclude<SectionRole, 'idea'>[] {
  return Object.entries(PALABRAS_DEL_PAPEL)
    .filter(([, palabra]) =>
      new RegExp(`\\b(?:mi|mis|el|la|los|las|del|al|este|esta) ${palabra}\\b`, 'u').test(pregunta),
    )
    .map(([papel]) => papel as Exclude<SectionRole, 'idea'>);
}

interface Tonalidad {
  readonly tonic: PitchClass;
  readonly mode: KeyMode;
}

/** Un acorde como se dice aquí: su cifrado y su grado, «Am (vi)». */
function dicho(acorde: AcordeParaElProfesor, parte: ParteParaElProfesor, key: Tonalidad): string {
  const { symbol } = blockChord(tonicaDe(key.tonic, parte), key.mode, {
    degree: acorde.grado,
    ...(acorde.especie === undefined ? {} : { especie: acorde.especie }),
  });
  return `${symbol} (${acorde.grado})`;
}

/**
 * Cómo se llama cada parte: por su papel, numerada si hay más de una con el
 * mismo, y «Parte 3» la que no tiene papel, por su sitio en la canción.
 */
function nombres(cancion: CancionParaElProfesor): string[] {
  return cancion.map((parte, i) => {
    if (parte.papel === DEFAULT_ROLE) {
      return `Parte ${i + 1}`;
    }
    const iguales = cancion.filter((otra) => otra.papel === parte.papel);
    const nombre = roleInfo(parte.papel).name;
    return iguales.length === 1 ? nombre : `${nombre} ${iguales.indexOf(parte) + 1}`;
  });
}

/** Los acordes que caben en ese sitio, enteros, y «…» si se queda alguno fuera. */
function acordesQueCaben(textos: readonly string[], sitio: number): string {
  let lista = '';
  for (const [i, texto] of textos.entries()) {
    const con = lista === '' ? texto : `${lista}, ${texto}`;
    // El sitio del «, …» se guarda mientras queden acordes detrás.
    // El primero va siempre: el sitio es de más de cien letras y un acorde no llega a veinte.
    if (lista !== '' && con.length + (i < textos.length - 1 ? 3 : 0) > sitio) {
      return `${lista}, …`;
    }
    lista = con;
  }
  return lista;
}

/** Una parte en una línea: «Estribillo, un tono arriba: F (IV), G (V), C (I).» */
function linea(nombre: string, parte: ParteParaElProfesor, key: Tonalidad, sitio: number): string {
  const arriba = textoDeLaSubida(subeDe(parte));
  const cabeza = `${nombre}${arriba === null ? '' : `, ${arriba}`}: `;
  const acordes = parte.acordes.map((acorde) => dicho(acorde, parte, key));
  return `${cabeza}${acordesQueCaben(acordes, sitio - cabeza.length - 1)}.`;
}

/** Varias partes, las que quepan, y cuántas se quedan fuera. */
function variasPartes(cabeza: string, partes: readonly ParteConNombre[], key: Tonalidad): string {
  let texto = cabeza;
  for (const [i, { nombre, parte }] of partes.entries()) {
    const quedan = partes.length - i - 1;
    // Lo que hay que guardar para decir cuántas faltan, si esta no fuera la última.
    const reserva = quedan === 0 ? 0 : ' Y 9 partes más.'.length;
    const sitio = MAX_LETRAS_DE_LA_CANCION_DEL_PROFESOR - texto.length - 1 - reserva;
    // La primera va siempre, recortada si hace falta; las demás, solo enteras.
    const suya = linea(nombre, parte, key, i === 0 ? sitio : Number.POSITIVE_INFINITY);
    if (suya.length > sitio) {
      const fuera = quedan + 1;
      return `${texto} Y ${fuera === 1 ? '1 parte' : `${fuera} partes`} más.`;
    }
    texto = `${texto} ${suya}`;
  }
  return texto;
}

/** Lo que se dice de cada cadencia: su nombre y lo que hace, con las palabras del glosario. */
const DICHO_DE_LA_CADENCIA: Readonly<Record<CadenciaReconocida, string>> = {
  autentica: 'una cadencia auténtica: cierra la frase',
  plagal: 'una cadencia plagal: un cierre suave, sin tensión',
  rota: 'una cadencia rota: la dominante cae en el sexto grado en vez de en la tónica',
  semicadencia: 'una semicadencia: deja la frase abierta, pidiendo seguir',
};

/**
 * La cadencia con la que acaba una parte, si sus dos últimos acordes hacen una
 * (adr/0272). Solo con acordes sin especie escrita —o el V con su séptima de
 * dominante, que sigue siendo el V—: con otra encima ya no son los de la tabla.
 */
function cadenciaFinal(parte: ParteParaElProfesor, key: Tonalidad): string | null {
  const [penultimo, ultimo] = parte.acordes.slice(-2);
  if (
    penultimo === undefined ||
    ultimo === undefined ||
    ultimo.especie !== undefined ||
    (penultimo.especie !== undefined &&
      !(penultimo.especie === 'dominant7' && penultimo.grado === 'V'))
  ) {
    return null;
  }
  const cadencia = cadenciaDe(key.mode, penultimo.grado, ultimo.grado);
  return cadencia === null
    ? null
    : `Acaba con ${dicho(penultimo, parte, key)} → ${dicho(ultimo, parte, key)}, ${DICHO_DE_LA_CADENCIA[cadencia]}.`;
}

/**
 * En qué acaba una parte: la cadencia, si la hay; si no, su último acorde y el
 * papel que hace, que es lo que deja abierta o cerrada la frase.
 */
function comoAcaba(parte: ParteParaElProfesor, key: Tonalidad): string {
  const cadencia = cadenciaFinal(parte, key);
  if (cadencia !== null) {
    return cadencia;
  }
  const ultimo = parte.acordes.at(-1)!;
  const cabeza = `Acaba en ${dicho(ultimo, parte, key)}`;
  // Con una especie escrita encima no se dice el papel: un I con séptima de
  // dominante ya no es el reposo que dice la tabla, y aquí no cabe una media verdad.
  if (ultimo.especie !== undefined) {
    return `${cabeza}.`;
  }
  const [, destino] = ultimo.grado.split('/');
  if (destino !== undefined) {
    return `${cabeza}, el V del ${destino}: lo prepara.`;
  }
  const papel = HARMONIC_ROLES[roleOfDegreeSymbol(ultimo.grado)];
  // Solo la palabra del papel, como en la pieza de un acorde (adr/0127).
  return `${cabeza}, que hace de ${papel.name.toLowerCase()}: ${papel.what.split('.')[0]!.toLowerCase()}.`;
}

interface ParteConNombre {
  readonly nombre: string;
  readonly parte: ParteParaElProfesor;
}

/** «C, G y F»: una lista dicha como se dice. */
function enumerar(cosas: readonly string[]): string {
  return cosas.length === 1 ? cosas[0]! : `${cosas.slice(0, -1).join(', ')} y ${cosas.at(-1)!}`;
}

/**
 * Dos partes a la vez (adr/0272): lo que lleva cada una y qué acordes comparten.
 *
 * Se comparan **por el acorde que suena y no por el grado**: con una de las dos
 * subida de tono, el mismo grado ya no es el mismo acorde.
 */
function dosPartes(
  una: ParteConNombre,
  otra: ParteConNombre,
  key: Tonalidad,
): { readonly titulo: string; readonly texto: string } {
  const suena = (parte: ParteParaElProfesor) =>
    parte.acordes.map(
      (acorde) =>
        blockChord(tonicaDe(key.tonic, parte), key.mode, {
          degree: acorde.grado,
          ...(acorde.especie === undefined ? {} : { especie: acorde.especie }),
        }).symbol,
    );
  const deLaOtra = new Set(suena(otra.parte));
  const comunes = [...new Set(suena(una.parte).filter((simbolo) => deLaOtra.has(simbolo)))];
  const final =
    comunes.length === 0 ? 'No comparten ningún acorde.' : `Comparten ${enumerar(comunes)}.`;
  const [suya, deOtra] = [una, otra].map(({ nombre }) => `tu ${nombre.toLowerCase()}`);
  const cabeza = `T${suya!.slice(1)} lleva `;
  const medio = ` y ${deOtra!}, `;
  // El sitio que queda, a medias entre las dos listas.
  const sitio = Math.floor(
    (MAX_LETRAS_DE_LA_CANCION_DEL_PROFESOR - cabeza.length - medio.length - final.length - 2) / 2,
  );
  const lista = ({ parte }: ParteConNombre) =>
    acordesQueCaben(
      parte.acordes.map((acorde) => dicho(acorde, parte, key)),
      sitio,
    );
  return {
    titulo: `T${suya!.slice(1)} y ${deOtra!}`,
    texto: `${cabeza}${lista(una)}${medio}${lista(otra)}. ${final}`,
  };
}

/**
 * La pieza del menú que habla de tu canción, o nulo si la pregunta no va de ella.
 *
 * Si nombra un papel que tu canción tiene —«mi estribillo»—, esa parte con sus
 * acordes y en qué acaba; si nombra dos, las dos y lo que comparten (adr/0272). Si pregunta por la canción —«lo que llevo»—, todas las
 * partes que quepan. Todo sale de los grados que viajaron: no hay una palabra
 * que no haya escrito la aplicación.
 */
export function piezaDeLaCancion(
  cancion: CancionParaElProfesor,
  key: Tonalidad,
  pregunta: string,
): { readonly titulo: string; readonly texto: string } | null {
  const leida = llano(pregunta);
  const todas = nombres(cancion).map((nombre, i) => ({ nombre, parte: cancion[i]! }));
  const papeles = papelesPreguntados(leida);
  // Dos papeles que la canción tiene: se pregunta por las dos partes a la vez.
  const [una, otra] = papeles.flatMap(
    (papel) => todas.find(({ parte }) => parte.papel === papel) ?? [],
  );
  if (una !== undefined && otra !== undefined) {
    return dosPartes(una, otra, key);
  }
  const suyas = todas.filter(({ parte }) => parte.papel === papeles[0]);

  if (suyas.length === 1) {
    const { nombre, parte } = suyas[0]!;
    const final = comoAcaba(parte, key);
    const arriba = textoDeLaSubida(subeDe(parte));
    const cabeza = `Tu ${nombre.toLowerCase()}${
      arriba === null ? '' : `, ${arriba} (${keyName(tonicaDe(key.tonic, parte), key.mode)}),`
    } lleva `;
    const sitio = MAX_LETRAS_DE_LA_CANCION_DEL_PROFESOR - cabeza.length - final.length - 2;
    const acordes = acordesQueCaben(
      parte.acordes.map((acorde) => dicho(acorde, parte, key)),
      sitio,
    );
    return { titulo: `Tu ${nombre.toLowerCase()}`, texto: `${cabeza}${acordes}. ${final}` };
  }
  if (suyas.length > 1) {
    const plural = enPlural(roleInfo(suyas[0]!.parte.papel).name.toLowerCase());
    return {
      titulo: `Tus ${plural}`,
      texto: variasPartes(`Tus ${plural}, en ${keyName(key.tonic, key.mode)}.`, suyas, key),
    };
  }
  // Un papel que la canción no tiene, dicho sin más —«¿qué escala va en el
  // solo?»—, no es preguntar por ella.
  if (!HABLA_DE_SU_CANCION.test(leida) && !UN_PAPEL_SUYO.test(leida)) {
    return null;
  }
  return {
    titulo: 'Tu canción',
    texto: variasPartes(`Tu canción, en ${keyName(key.tonic, key.mode)}.`, todas, key),
  };
}
