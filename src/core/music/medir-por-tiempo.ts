/**
 * Medir un motor de acordes **por tiempo** y resumir un banco entero.
 *
 * `medir-tomas.ts` empareja lo tocado y lo escrito por orden, porque las tomas
 * propias no traen cuándo cae cada acorde. Los bancos anotados por otros
 * —GuitarSet (`guitarset.ts`)— sí lo traen, y entonces se puede contar lo que
 * cuentan los estudios de reconocimiento de acordes: **de los segundos en que
 * sonaba un acorde, en cuántos estaba escrito el bueno** (el WCSR, *weighted chord
 * symbol recall*). Por orden, un acorde de medio segundo y uno de ocho pesan lo
 * mismo; por tiempo, no.
 *
 * Aquí está también **el contrato que cumple cualquier motor** que se quiera pasar
 * por el banco (`MotorDeAcordes`), para que el de serie y los que se prueben al
 * lado se midan con la misma regla y en el mismo script (`scripts/medir-tomas.ts`).
 *
 * Como en `medir-tomas.ts`, la duda es la de la aplicación —`confianzaDe` por
 * debajo de `DUDOSO`—: medir con otra regla sería medir otro programa.
 */

import { DUDOSO } from './arrangement';
import { confianzaDe, type CapturedChord } from './capture';
import type { KeyMode } from './keys';
import {
  mismoAcordeCon,
  porcentaje,
  type MedidaDeUnaToma,
  type TomaEtiquetada,
} from './medir-tomas';
import type { PitchClass } from './notes';

// --- El contrato de un motor -------------------------------------------------------

/**
 * Un acorde escrito por un motor: lo mismo que acumula la aplicación
 * (`CapturedChord`, con `at` en milisegundos desde el principio de la grabación)
 * y, si el motor lo sabe, **cuándo acaba**.
 *
 * Sin `hasta`, se entiende que dura hasta que empieza el siguiente, o hasta el
 * final de la grabación: es lo que hace el motor de serie, que no dice cuándo se
 * calla. Un motor que sí lo sepa debe darlo, porque los silencios que se rellenan
 * con el acorde de antes cuentan como escritos.
 *
 * `score` y `margin` deciden la duda igual que en la aplicación; sin ellos, el
 * acorde cuenta como seguro.
 */
export interface SegmentoDeAcorde extends CapturedChord {
  /** Milisegundos desde el principio de la grabación. */
  readonly hasta?: number;
}

/** Lo que el banco sabe de una toma y puede contarle al motor, si lo quiere. */
export interface PistasDelMotor {
  /** La tonalidad anotada, que la aplicación también pasa cuando la sabe. */
  readonly tonalidad?: { readonly tonic: PitchClass; readonly mode: KeyMode };
  /**
   * El fichero de la toma. Para el motor que no escucha: el que lee los acordes
   * que otro programa escribió para esa misma grabación.
   */
  readonly ruta?: string;
}

/**
 * Cualquier motor que se pase por el banco: muestras mono en `-1..1` y su
 * frecuencia de muestreo, y los acordes que escribe.
 *
 * Asíncrono para que quepa un motor que cargue un modelo o lo pida a otro
 * proceso; el de serie, que es síncrono, se envuelve en una promesa. Las pistas
 * son opcionales: un motor que no las mire cumple el contrato igual.
 */
export type MotorDeAcordes = (
  samples: Float32Array,
  sampleRate: number,
  pistas?: PistasDelMotor,
) => Promise<readonly SegmentoDeAcorde[]>;

// --- Una toma, por tiempo ----------------------------------------------------------

interface Acorde {
  readonly root: PitchClass;
  readonly notes: readonly PitchClass[];
}

/** Un acorde con su principio y su final, en segundos. */
export interface TramoDeAcorde {
  readonly acorde: Acorde;
  readonly desde: number;
  readonly hasta: number;
}

export interface TramoEscrito extends TramoDeAcorde {
  readonly dudoso: boolean;
}

/** Lo tocado con sus tiempos, o nulo si la toma no los trae. */
export function tramosTocados(toma: TomaEtiquetada): TramoDeAcorde[] | null {
  const tramos = toma.tramos;
  if (tramos === undefined) {
    return null;
  }
  return toma.acordes.map(({ root, notes }, i) => ({ acorde: { root, notes }, ...tramos[i]! }));
}

/**
 * Lo escrito por el motor, con su final puesto y recortado a la grabación.
 *
 * Se ordena antes: el contrato no obliga a que lleguen en orden, y un final
 * deducido del siguiente solo tiene sentido si el siguiente es el de después.
 */
export function tramosEscritos(
  segmentos: readonly SegmentoDeAcorde[],
  duracion: number,
): TramoEscrito[] {
  const ordenados = [...segmentos].sort((a, b) => a.at - b.at);
  const tramos: TramoEscrito[] = [];
  for (const [i, segmento] of ordenados.entries()) {
    const siguiente = ordenados[i + 1];
    const desde = Math.max(0, segmento.at / 1000);
    const hasta = Math.min(duracion, (segmento.hasta ?? siguiente?.at ?? duracion * 1000) / 1000);
    if (hasta > desde) {
      tramos.push({
        acorde: { root: segmento.root, notes: segmento.notes },
        desde,
        hasta,
        dudoso: confianzaDe(segmento) < DUDOSO,
      });
    }
  }
  return tramos;
}

function solape(a: TramoDeAcorde, b: TramoDeAcorde): number {
  return Math.max(0, Math.min(a.hasta, b.hasta) - Math.max(a.desde, b.desde));
}

export interface MedidaPorTiempo {
  /** Segundos de grabación. */
  readonly duracion: number;
  /** Segundos en que sonaba un acorde anotado. */
  readonly conAcorde: number;
  /** De esos, en cuántos estaba escrito el mismo acorde, nota a nota. */
  readonly bienExacto: number;
  /** Y en cuántos, con la misma fundamental y la misma tríada. */
  readonly bienTriada: number;
  readonly escritos: number;
  readonly conDuda: number;
  /**
   * Con «?» y mal: la duda sirvió. **Un tramo escrito está mal** si en menos de
   * la mitad de lo que dura coincide —por tríada— con lo tocado, y por tanto
   * también si cae donde no sonaba ningún acorde.
   */
  readonly dudasBienPuestas: number;
  /** Sin «?» y mal. El fallo caro (adr/0043). */
  readonly segurosYFalsos: number;
}

/**
 * Coteja por tiempo lo tocado con lo escrito.
 *
 * Lo bien escrito se mide en segundos sobre lo tocado; lo que se escribe mal, en
 * tramos sobre lo escrito. Son dos preguntas distintas —cuánto de la canción
 * queda bien, y cuántas veces hay que ir a corregir algo— y se cuentan cada una
 * en su unidad.
 */
export function medirPorTiempo(
  tocados: readonly TramoDeAcorde[],
  escritos: readonly TramoEscrito[],
  duracion: number,
): MedidaPorTiempo {
  let conAcorde = 0;
  let bienExacto = 0;
  let bienTriada = 0;
  for (const tocado of tocados) {
    conAcorde += Math.max(0, Math.min(tocado.hasta, duracion) - tocado.desde);
    for (const escrito of escritos) {
      const comun = solape(tocado, escrito);
      if (comun === 0) {
        continue;
      }
      if (mismoAcordeCon('exacto', tocado.acorde, escrito.acorde)) {
        bienExacto += comun;
      }
      if (mismoAcordeCon('triada', tocado.acorde, escrito.acorde)) {
        bienTriada += comun;
      }
    }
  }

  let dudasBienPuestas = 0;
  let segurosYFalsos = 0;
  for (const escrito of escritos) {
    const acuerdo = tocados
      .filter((tocado) => mismoAcordeCon('triada', tocado.acorde, escrito.acorde))
      .reduce((suma, tocado) => suma + solape(tocado, escrito), 0);
    const mal = acuerdo < (escrito.hasta - escrito.desde) / 2;
    if (mal && escrito.dudoso) {
      dudasBienPuestas += 1;
    } else if (mal) {
      segurosYFalsos += 1;
    }
  }

  return {
    duracion,
    conAcorde,
    bienExacto,
    bienTriada,
    escritos: escritos.length,
    conDuda: escritos.filter((e) => e.dudoso).length,
    dudasBienPuestas,
    segurosYFalsos,
  };
}

// --- El banco ------------------------------------------------------------------------

/** Una toma pasada por un motor, con todo lo que se ha medido de ella. */
export interface TomaDelBanco {
  readonly toma: TomaEtiquetada;
  /** Segundos de grabación. */
  readonly duracion: number;
  /** Lo que tardó el motor, en milisegundos de reloj. */
  readonly msDeAnalisis: number;
  /** Por orden, nota a nota (`medirToma` con `exacto`). */
  readonly exacto: MedidaDeUnaToma;
  /** Por orden, por tríada (`medirToma` con `triada`). */
  readonly triada: MedidaDeUnaToma;
  /** Por tiempo, si la toma trae tiempos. */
  readonly porTiempo: MedidaPorTiempo | null;
}

/**
 * Un grupo del banco resumido. Las proporciones van de 0 a 1, y son nulas
 * cuando no hay de qué —un grupo sin acompañamientos no tiene acierto, uno sin
 * punteos no tiene inventados—: un cero ahí se leería como un motor que falla.
 */
export interface ResumenDelBanco {
  readonly grupo: string;
  readonly tomas: number;
  readonly minutos: number;
  /** Por orden: de lo tocado, lo escrito tal cual. */
  readonly aciertoExacto: number | null;
  /** Por orden: misma fundamental y misma tríada. */
  readonly aciertoTriada: number | null;
  /** Por tiempo (WCSR), nota a nota. */
  readonly porTiempoExacto: number | null;
  /** Por tiempo (WCSR), por tríada. */
  readonly porTiempoTriada: number | null;
  readonly escritos: number;
  /** De lo escrito, cuánto con «?». */
  readonly conDuda: number | null;
  /** De lo escrito mal, cuánto con «?». */
  readonly fallosConDuda: number | null;
  /** Escritos sin «?» y mal, por minuto de toma con acordes. */
  readonly segurosYFalsosPorMinuto: number | null;
  /**
   * En los punteos, lo escrito sin «?» por minuto. **En un punteo no se toca
   * ningún acorde**: todo lo que se escribe seguro es inventado.
   */
  readonly inventadosPorMinuto: number | null;
  /** Lo mismo con «?» incluido. */
  readonly escritosEnPunteoPorMinuto: number | null;
  /** Milisegundos de análisis por segundo de grabación. */
  readonly msPorSegundo: number | null;
}

function proporcion(parte: number, total: number): number | null {
  return total === 0 ? null : parte / total;
}

function suma<T>(lista: readonly T[], cuanto: (elemento: T) => number): number {
  return lista.reduce((total, elemento) => total + cuanto(elemento), 0);
}

/**
 * Resume un grupo de tomas.
 *
 * **Los punteos van aparte**: en ellos no se tocó ningún acorde —es una melodía
 * con la armonía detrás—, así que no entran en el acierto ni en «seguro y falso»,
 * y lo que se mide es cuánto se inventa. Lo demás —rasgueos, arpegios,
 * acompañamientos— es lo que se mide como acordes.
 *
 * «Seguro y falso» y «fallos con ?» se cuentan por tiempo en las tomas que traen
 * tiempos y por orden en las que no, que es lo único que se puede contar en ellas.
 */
export function resumirBanco(grupo: string, tomas: readonly TomaDelBanco[]): ResumenDelBanco {
  const deAcordes = tomas.filter((t) => t.toma.forma !== 'punteo');
  const punteos = tomas.filter((t) => t.toma.forma === 'punteo');
  const conTiempo = deAcordes.flatMap((t) => (t.porTiempo === null ? [] : [t.porTiempo]));
  const sinTiempo = deAcordes.filter((t) => t.porTiempo === null).map((t) => t.exacto);

  const segurosYFalsos =
    suma(conTiempo, (m) => m.segurosYFalsos) + suma(sinTiempo, (m) => m.seguroYFalso);
  const dudasBienPuestas =
    suma(conTiempo, (m) => m.dudasBienPuestas) + suma(sinTiempo, (m) => m.dudasBienPuestas);
  const escritosDeAcordes = suma(deAcordes, (t) => t.porTiempo?.escritos ?? t.exacto.escritos);
  const conDuda = suma(deAcordes, (t) => t.porTiempo?.conDuda ?? t.exacto.dudas);
  const minutosDeAcordes = suma(deAcordes, (t) => t.duracion) / 60;
  const minutosDePunteo = suma(punteos, (t) => t.duracion) / 60;
  const conAcorde = suma(conTiempo, (m) => m.conAcorde);
  const segundos = suma(tomas, (t) => t.duracion);

  return {
    grupo,
    tomas: tomas.length,
    minutos: segundos / 60,
    aciertoExacto: proporcion(
      suma(deAcordes, (t) => t.exacto.acertados),
      suma(deAcordes, (t) => t.exacto.tocados),
    ),
    aciertoTriada: proporcion(
      suma(deAcordes, (t) => t.triada.acertados),
      suma(deAcordes, (t) => t.triada.tocados),
    ),
    porTiempoExacto: proporcion(
      suma(conTiempo, (m) => m.bienExacto),
      conAcorde,
    ),
    porTiempoTriada: proporcion(
      suma(conTiempo, (m) => m.bienTriada),
      conAcorde,
    ),
    escritos: escritosDeAcordes,
    conDuda: proporcion(conDuda, escritosDeAcordes),
    fallosConDuda: proporcion(dudasBienPuestas, dudasBienPuestas + segurosYFalsos),
    segurosYFalsosPorMinuto: proporcion(segurosYFalsos, minutosDeAcordes),
    inventadosPorMinuto: proporcion(
      suma(punteos, (t) => t.exacto.escritos - t.exacto.dudas),
      minutosDePunteo,
    ),
    escritosEnPunteoPorMinuto: proporcion(
      suma(punteos, (t) => t.exacto.escritos),
      minutosDePunteo,
    ),
    msPorSegundo: proporcion(
      suma(tomas, (t) => t.msDeAnalisis),
      segundos,
    ),
  };
}

/** Un resumen por cada valor de `clave`, en orden alfabético. */
export function resumenPor(
  tomas: readonly TomaDelBanco[],
  clave: (toma: TomaEtiquetada) => string,
): ResumenDelBanco[] {
  const grupos = new Map<string, TomaDelBanco[]>();
  for (const toma of tomas) {
    const nombre = clave(toma.toma);
    grupos.set(nombre, [...(grupos.get(nombre) ?? []), toma]);
  }
  return [...grupos.entries()]
    .sort(([a], [b]) => a.localeCompare(b, 'es'))
    .map(([nombre, delGrupo]) => resumirBanco(nombre, delGrupo));
}

/** Una proporción del resumen como se lee aquí, o una raya. */
function enPorcentaje(valor: number | null): string {
  return valor === null ? '—' : porcentaje(valor, 1);
}

/** Un número por minuto o por segundo, con un decimal, o una raya. */
function conUnDecimal(valor: number | null): string {
  return valor === null ? '—' : valor.toFixed(1).replace('.', ',');
}

/** Los resúmenes como tabla de texto, con las columnas alineadas. */
export function tablaDelBanco(titulo: string, resumenes: readonly ResumenDelBanco[]): string {
  const cabecera = [
    titulo,
    'tomas',
    'min',
    'exacto',
    'tríada',
    'tiempo exacto',
    'tiempo tríada',
    'con ?',
    'fallos con ?',
    'seguro y falso/min',
    'inventados/min',
    'ms/s',
  ];
  const filas = resumenes.map((r) => [
    r.grupo,
    String(r.tomas),
    conUnDecimal(r.minutos),
    enPorcentaje(r.aciertoExacto),
    enPorcentaje(r.aciertoTriada),
    enPorcentaje(r.porTiempoExacto),
    enPorcentaje(r.porTiempoTriada),
    enPorcentaje(r.conDuda),
    enPorcentaje(r.fallosConDuda),
    conUnDecimal(r.segurosYFalsosPorMinuto),
    conUnDecimal(r.inventadosPorMinuto),
    conUnDecimal(r.msPorSegundo),
  ]);
  const anchos = cabecera.map((_, c) => Math.max(...[cabecera, ...filas].map((f) => f[c]!.length)));
  const linea = (celdas: readonly string[]) =>
    celdas
      .map((celda, c) => celda.padEnd(anchos[c]!))
      .join('  ')
      .trimEnd();
  return [linea(cabecera), linea(anchos.map((a) => '-'.repeat(a))), ...filas.map(linea)].join('\n');
}
