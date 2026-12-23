/**
 * La canción que manda el navegador para la IA, leída sin creerse nada.
 *
 * El navegador la construye con `cancionParaLaIa` (`core/music`), pero lo que
 * llega es lo que alguien quiera mandar: **el cliente no es de fiar**. Esto la
 * reconstruye campo a campo contra el dominio —enumerados, rangos, la altura que
 * casa con la cuerda y el traste— y la vuelve a pasar por el tope, así que lo
 * que sale de aquí es exactamente algo que `cancionParaLaIa` pudo haber
 * construido. Las rutas que manden la canción al modelo (adr/0172) solo tienen
 * que importarlo.
 *
 * **Estricto, a propósito**: una canción con un solo campo fuera de sitio no vale
 * entera, y la ruta contesta 400. Las otras peticiones tiran lo que no
 * reconocen y siguen, pero aquí cada acorde y cada nota tienen su referencia
 * contada por posición (`referenciaDe`): quitar uno en silencio movería el pulso
 * de los de detrás y haría que `?A4` señalara otro bloque. Lo que construye el
 * cliente siempre pasa (lo comprueba el test de ida y vuelta), así que lo que no
 * pasa no lo construyó él.
 *
 * Vive en `server/` porque es la puerta de entrada de la ruta; lo que comprueba
 * lo dice `core/`, que es donde viven los topes y el formato.
 */

import { TRASTES_DE_LA_GUITARRA, TUNING_IDS, TUNINGS, type TuningId } from '@core/instrument';
import {
  ajustarAlTope,
  BEATS_PER_BAR,
  degreesFor,
  DETALLES,
  esBajoDelBloque,
  esEspecieDeBloque,
  GRID,
  isSectionRole,
  MAX_ALTERNATIVAS,
  MAX_BARS,
  MAX_BLOCK_BEATS,
  MAX_BPM,
  MAX_LEAD_NOTES,
  MAX_OFFSET,
  MAX_PART_BLOCKS,
  MAX_PARTS,
  MAX_REPEATS,
  midiOf,
  MIN_BPM,
  MIN_OFFSET,
  nombreParaLaIa,
  NOTE_LENGTHS,
  notaDudosa,
  VERSION_DE_LA_CANCION,
  type AcordeParaLaIa,
  type CancionParaLaIa,
  type DegreeSymbol,
  type DetalleDeLaParte,
  type KeyMode,
  type NotaParaLaIa,
  type ParteParaLaIa,
  type PitchClass,
  type ResumenDeLaParte,
} from '@core/music';
import { isRecord } from '@core/parse';

/**
 * Cómo es un identificador de bloque, nota o parte: el que hace `nuevoId`
 * (`parte-3f9a1c2d-17`) o el que se regenera por posición al abrir (`p0b3`).
 *
 * **No entra al prompt** —allí van las referencias cortas—, pero vuelve en la
 * respuesta para aplicar la corrección, así que tampoco es sitio para texto: solo
 * letras ASCII, cifras y guiones, y no más de cuarenta y ocho.
 */
const ID = /^[A-Za-z0-9_-]{1,48}$/u;

/** El pulso más lejano donde puede empezar una nota: la parte más larga, en el compás más largo. */
const MAX_INICIO = MAX_BARS * Math.max(...BEATS_PER_BAR);

/** Un error de lectura: corta todo, porque la canción no vale entera. */
class NoVale extends Error {}

function exigir(condicion: boolean): asserts condicion {
  if (!condicion) {
    throw new NoVale();
  }
}

function entero(valor: unknown, minimo: number, maximo: number): number {
  exigir(typeof valor === 'number' && Number.isInteger(valor));
  exigir(valor >= minimo && valor <= maximo);
  return valor;
}

/** De 0 a 1 con dos decimales como mucho, que es como lo escribe `core`. */
function fraccion(valor: unknown): number {
  exigir(typeof valor === 'number' && valor >= 0 && valor <= 1);
  exigir(Math.round(valor * 100) / 100 === valor);
  return valor;
}

function lista(valor: unknown, maximo: number): readonly unknown[] {
  exigir(Array.isArray(valor) && valor.length <= maximo);
  return valor;
}

/** Los identificadores, que además no se pueden repetir en la canción. */
function identificador(valor: unknown, vistos: Set<string>): string {
  exigir(typeof valor === 'string' && ID.test(valor) && !vistos.has(valor));
  vistos.add(valor);
  return valor;
}

function grado(valor: unknown, modo: KeyMode): DegreeSymbol {
  exigir(typeof valor === 'string' && (degreesFor(modo) as readonly string[]).includes(valor));
  return valor as DegreeSymbol;
}

function leerAcorde(crudo: unknown, modo: KeyMode, vistos: Set<string>): AcordeParaLaIa {
  exigir(isRecord(crudo));
  const especie = crudo['especie'];
  exigir(especie === undefined || esEspecieDeBloque(especie));
  const bajo = crudo['bajo'];
  exigir(bajo === undefined || esBajoDelBloque(bajo));
  const margen = crudo['margen'];
  const alternativas = crudo['alternativas'];
  return {
    id: identificador(crudo['id'], vistos),
    grado: grado(crudo['grado'], modo),
    ...(especie === undefined ? {} : { especie }),
    ...(bajo === undefined ? {} : { bajo }),
    pulsos: entero(crudo['pulsos'], 1, MAX_BLOCK_BEATS),
    ...(margen === undefined ? {} : { margen: fraccion(margen) }),
    ...(alternativas === undefined
      ? {}
      : {
          alternativas: lista(alternativas, MAX_ALTERNATIVAS).map((otro) => grado(otro, modo)),
        }),
  };
}

function leerNota(
  crudo: unknown,
  cancion: { readonly tonica: PitchClass; readonly afinacion: TuningId },
  vistos: Set<string>,
): NotaParaLaIa {
  exigir(isRecord(crudo));
  const altura = entero(crudo['altura'], MIN_OFFSET, MAX_OFFSET);
  const inicio = crudo['inicio'];
  exigir(typeof inicio === 'number' && inicio >= 0 && inicio <= MAX_INICIO);
  exigir(Number.isInteger(inicio / GRID));
  const duracion = crudo['duracion'];
  exigir(NOTE_LENGTHS.includes(duracion as number));

  // La cuerda y el traste van juntos, y **tienen que dar la altura que dice la
  // nota** con esta afinación: si no, el modelo leería una nota en el pentagrama y
  // otra en la tablatura, y la corrección se haría sobre la que no es.
  const cuerdas = TUNINGS[cancion.afinacion].strings;
  const cuerda = crudo['cuerda'];
  const traste = crudo['traste'];
  if (cuerda === null || traste === null) {
    exigir(cuerda === null && traste === null);
  } else {
    entero(cuerda, 1, cuerdas.length);
    entero(traste, 0, TRASTES_DE_LA_GUITARRA);
    const alAire = cuerdas.find((suya) => suya.number === cuerda)!.midi;
    exigir(
      alAire + (traste as number) ===
        midiOf({ id: '', offset: altura, start: 0, length: 1 }, cancion.tonica),
    );
  }
  const claridad = crudo['claridad'];
  return {
    id: identificador(crudo['id'], vistos),
    altura,
    inicio,
    duracion: duracion as number,
    cuerda: cuerda as number | null,
    traste: traste as number | null,
    ...(claridad === undefined ? {} : { claridad: fraccion(claridad) }),
  };
}

function leerResumen(crudo: unknown): ResumenDeLaParte {
  exigir(isRecord(crudo));
  const acordes = entero(crudo['acordes'], 0, MAX_PART_BLOCKS);
  const notas = entero(crudo['notas'], 0, MAX_LEAD_NOTES);
  const dudosos = entero(crudo['dudosos'], 0, acordes + notas);
  const grave = crudo['grave'];
  const aguda = crudo['aguda'];
  if (grave === null || aguda === null) {
    exigir(grave === null && aguda === null);
    return { acordes, notas, dudosos, grave: null, aguda: null };
  }
  return {
    acordes,
    notas,
    dudosos,
    grave: entero(grave, MIN_OFFSET, MAX_OFFSET),
    aguda: entero(aguda, grave as number, MAX_OFFSET),
  };
}

function leerParte(
  crudo: unknown,
  cancion: { readonly tonica: PitchClass; readonly modo: KeyMode; readonly afinacion: TuningId },
  vistos: Set<string>,
): ParteParaLaIa {
  exigir(isRecord(crudo));
  const id = identificador(crudo['id'], vistos);
  const nombre = crudo['nombre'];
  exigir(typeof nombre === 'string');
  const papel = crudo['papel'];
  exigir(isSectionRole(papel));
  const detalle = crudo['detalle'];
  exigir(DETALLES.includes(detalle as DetalleDeLaParte));
  const acordes = lista(crudo['acordes'], MAX_PART_BLOCKS).map((acorde) =>
    leerAcorde(acorde, cancion.modo, vistos),
  );
  const notas = lista(crudo['notas'], MAX_LEAD_NOTES).map((nota) =>
    leerNota(nota, cancion, vistos),
  );

  // Lo que dice el detalle se tiene que cumplir: entera sin resumen; resumida con
  // él y solo las notas dudosas; forma con él y nada más.
  const crudoDelResumen = crudo['resumen'];
  exigir((detalle === 'entera') === (crudoDelResumen === undefined));
  const resumen = crudoDelResumen === undefined ? undefined : leerResumen(crudoDelResumen);
  if (detalle === 'resumida') {
    exigir(notas.every(notaDudosa));
  }
  if (detalle === 'forma') {
    exigir(acordes.length === 0 && notas.length === 0);
  }

  return {
    id,
    // **Texto libre**: se limpia otra vez aquí, venga como venga (adr/0115).
    nombre: nombreParaLaIa(nombre),
    papel,
    vueltas: entero(crudo['vueltas'], 1, MAX_REPEATS),
    compases: entero(crudo['compases'], 1, MAX_BARS),
    detalle: detalle as DetalleDeLaParte,
    acordes,
    notas,
    ...(resumen === undefined ? {} : { resumen }),
  };
}

/**
 * La canción para la IA, comprobada y dentro de su tope, o nula si algo no vale.
 *
 * Nada se reenvía tal cual: se reconstruye desde los campos que pasan, y lo que
 * sobra en el cuerpo se ignora. Los nombres salen limpios con `nombreParaLaIa` y
 * la canción vuelve a pasar por `ajustarAlTope`, que no cambia nada si el cliente
 * ya la ajustó.
 */
export function leerCancionParaLaIa(crudo: unknown): CancionParaLaIa | null {
  try {
    exigir(isRecord(crudo));
    exigir(crudo['version'] === VERSION_DE_LA_CANCION);
    const tonica = entero(crudo['tonica'], 0, 11) as PitchClass;
    const modo = crudo['modo'];
    exigir(modo === 'major' || modo === 'minor');
    const pulsosPorCompas = crudo['pulsosPorCompas'];
    exigir(BEATS_PER_BAR.includes(pulsosPorCompas as number));
    const tempo = crudo['tempo'] === null ? null : entero(crudo['tempo'], MIN_BPM, MAX_BPM);
    const afinacion = crudo['afinacion'];
    exigir(TUNING_IDS.includes(afinacion as TuningId));

    const base = { tonica, modo: modo as KeyMode, afinacion: afinacion as TuningId };
    const vistos = new Set<string>();
    const partes = lista(crudo['partes'], MAX_PARTS).map((parte) => leerParte(parte, base, vistos));
    return ajustarAlTope({
      version: VERSION_DE_LA_CANCION,
      tonica,
      modo,
      pulsosPorCompas: pulsosPorCompas as number,
      tempo,
      afinacion: afinacion as TuningId,
      partes,
    });
  } catch {
    // Solo `exigir` lanza aquí dentro: lo demás lee datos ya comprobados.
    return null;
  }
}
