/**
 * Todo lo que la base guarda de una cuenta, para dárselo a quien la tiene.
 *
 * Es el derecho de acceso y el de portabilidad del RGPD (artículos 15 y 20): quien
 * lo pide tiene que recibir **todo** lo que hay suyo, en un formato que otro
 * programa pueda leer. JSON, porque es lo que la base ya guarda dentro de
 * `progress` y `songs`, y convertirlo a otra cosa perdería estructura.
 *
 * **Lo difícil no es leer, es no dejarse nada.** Por eso cada tabla del esquema
 * tiene aquí su entrada —se exporta, o no es de nadie y se dice por qué—, y
 * `mis-datos.test.ts` recorre `db/schema.ts` y falla si aparece una tabla que esta
 * lista no nombra. Una tabla nueva no se puede olvidar: rompe el test hasta que
 * alguien decide qué se hace con ella.
 *
 * **Y no se dan los secretos, ni siquiera cifrados.** La contraseña cifrada y la
 * huella de un vale no le sirven de nada a quien los pide, y en un fichero que se
 * descarga, se adjunta y se olvida en una carpeta son material para probar
 * contraseñas sin límite de intentos. Las columnas que se quitan están nombradas
 * en `sin`, y el test exige que toda columna con pinta de secreto esté ahí.
 */

import { eq, like } from 'drizzle-orm';

import { huellaDelCorreo } from './ai-usage';
import { db, type Database } from './db/client';
import {
  aiUsage,
  aiUsoHeredado,
  metricasDias,
  metricasVisitantes,
  passwordResets,
  progress,
  rateLimits,
  songs,
  users,
} from './db/schema';
import { seudonimo } from './metricas';
import { claveDeCuenta } from './rate-limit';

/** De quién se piden los datos: la fila y el correo, que algunas tablas guardan por su huella. */
interface Quien {
  readonly userId: string;
  readonly email: string;
}

type Fila = Record<string, unknown>;

/** Una tabla que guarda algo de la persona: cómo se leen sus filas y qué columnas no salen. */
interface SeExporta {
  readonly se: 'exporta';
  /** El nombre con el que sale en el fichero. En español, que es lo que lee quien lo baja. */
  readonly como: string;
  /** Qué es, en una frase: el artículo 15 pide decir para qué se guarda. */
  readonly queEs: string;
  /** Las columnas que no salen nunca. Las de secretos, sobre todo. */
  readonly sin: readonly string[];
  readonly leer: (base: Database, quien: Quien) => Promise<Fila[]>;
}

/** Una tabla que no guarda nada de nadie, con el porqué escrito. */
interface NoEsDeNadie {
  readonly se: 'no-es-de-nadie';
  readonly porque: string;
}

export type LoQueSeHace = SeExporta | NoEsDeNadie;

/**
 * Qué se hace con cada tabla, **por el nombre con que la exporta `schema.ts`**.
 *
 * Por ese nombre y no por el de Postgres para que el test los cruce sin
 * traducir: lo que importa es que no haya una exportación del esquema sin su
 * entrada aquí.
 */
export const CADA_TABLA = {
  users: {
    se: 'exporta',
    como: 'cuenta',
    queEs:
      'Tu cuenta: correo, nombre, plan, cuándo declaraste tener 14 años o más, cuándo confirmaste el correo y los identificadores de la pasarela de pago, si has pagado.',
    // `sessionVersion` sí sale: es un número que sube al cambiar la contraseña, y
    // no abre nada. La contraseña cifrada no.
    sin: ['passwordHash'],
    leer: (base, { userId }) => base.select().from(users).where(eq(users.id, userId)),
  },
  progress: {
    se: 'exporta',
    como: 'avance',
    queEs: 'Tu avance en Aprender: unidades superadas, XP, racha, medallas y preguntas falladas.',
    sin: [],
    leer: (base, { userId }) => base.select().from(progress).where(eq(progress.userId, userId)),
  },
  songs: {
    se: 'exporta',
    como: 'canciones',
    queEs: 'Tus canciones guardadas en la cuenta: grados, tempo y nombres de sección.',
    sin: [],
    // Todas, también las de quien bajó de plan y ya no las ve: siguen guardadas,
    // y lo guardado es lo que hay que dar.
    leer: (base, { userId }) =>
      base.select().from(songs).where(eq(songs.userId, userId)).orderBy(songs.createdAt),
  },
  aiUsage: {
    se: 'exporta',
    como: 'usoDeLaIa',
    queEs: 'Cuántas preguntas a la IA llevas cada mes y el último día, para descontarlas del cupo.',
    sin: [],
    leer: (base, { userId }) =>
      base.select().from(aiUsage).where(eq(aiUsage.userId, userId)).orderBy(aiUsage.month),
  },
  aiUsoHeredado: {
    se: 'exporta',
    como: 'usoDeLaIaDeUnaCuentaBorrada',
    queEs:
      'Lo que gastó este mes una cuenta anterior con tu mismo correo, si la borraste: impide recuperar el cupo borrándose.',
    // La huella es la clave con la que se encontró; no dice nada que el correo,
    // que ya va en «cuenta», no diga.
    sin: ['huella'],
    leer: (base, { email }) =>
      base
        .select()
        .from(aiUsoHeredado)
        .where(eq(aiUsoHeredado.huella, huellaDelCorreo(email))),
  },
  passwordResets: {
    se: 'exporta',
    como: 'valesPorCorreo',
    queEs:
      'Los enlaces que te mandamos por correo —recuperar la contraseña o confirmar la dirección—: cuándo, hasta cuándo valían y si se usaron. El vale no.',
    sin: ['tokenHash'],
    leer: (base, { userId }) =>
      base
        .select()
        .from(passwordResets)
        .where(eq(passwordResets.userId, userId))
        .orderBy(passwordResets.createdAt),
  },
  rateLimits: {
    se: 'exporta',
    como: 'topesDeFrecuencia',
    queEs:
      'Los contadores que frenan a quien guarda, sube, pregunta a la IA o pide enlaces de confirmación demasiado deprisa con tu cuenta.',
    // La clave lleva el identificador de la cuenta, que ya va en «cuenta»; sale
    // `para`, que es lo que se entiende. **Todos los topes por cuenta escriben
    // `claveDeCuenta`** (`para:cuenta:userId`), y se busca por ese final y no por el
    // identificador suelto: con `%userId%`, una clave de otro que lo contenga
    // —o una dirección escrita a propósito— saldría aquí. El `like` no tiene
    // comodines que escapar porque el identificador es un UUID. **Los de entrar no salen**: van por la
    // huella del correo **y la dirección de quien lo intentó**, que puede ser otra
    // persona probando tu cuenta, y su dirección no es tuya (art. 15.4).
    sin: ['key'],
    leer: async (base, { userId }) => {
      const filas = await base
        .select()
        .from(rateLimits)
        .where(like(rateLimits.key, claveDeCuenta('%', userId)));
      return filas.map((fila) => ({ para: fila.key.split(':cuenta:')[0], ...fila }));
    },
  },
  metricasVisitantes: {
    se: 'exporta',
    como: 'visitas',
    queEs:
      'El primer y el último día que entraste, guardados con un seudónimo de tu cuenta y no con ella. Se borran a los trece meses.',
    sin: ['visitante'],
    leer: (base, { userId }) =>
      base
        .select()
        .from(metricasVisitantes)
        .where(eq(metricasVisitantes.visitante, seudonimo('cuenta', userId))),
  },
  metricasDias: {
    se: 'exporta',
    como: 'diasQueEntraste',
    queEs: 'Los días en que entraste, con el mismo seudónimo. Se borran a los trece meses.',
    sin: ['visitante'],
    leer: (base, { userId }) =>
      base
        .select()
        .from(metricasDias)
        .where(eq(metricasDias.visitante, seudonimo('cuenta', userId)))
        .orderBy(metricasDias.dia),
  },
  aiGasto: {
    se: 'no-es-de-nadie',
    porque:
      'Es lo gastado en el modelo entre todas las cuentas, sumado por mes y día: no tiene a nadie dentro.',
  },
  metricasConteo: {
    se: 'no-es-de-nadie',
    porque:
      'Son cuentas por día, evento y ruta, sumadas y sin identificador: no se puede volver de ellas a nadie.',
  },
} as const satisfies Record<string, LoQueSeHace>;

/** La fila sin las columnas que no salen. */
function sinLasColumnas(fila: Fila, sin: readonly string[]): Fila {
  return Object.fromEntries(Object.entries(fila).filter(([columna]) => !sin.includes(columna)));
}

export interface MisDatos {
  /** Cuándo se sacó, en ISO: lo de la base cambia, y un fichero sin fecha no dice de cuándo es. */
  readonly sacadoEl: string;
  readonly queEs: string;
  /** Por sección, lo que es y sus filas. */
  readonly datos: Record<string, { readonly queEs: string; readonly filas: Fila[] }>;
  /** Lo que no se incluye, dicho, para que no parezca un olvido. */
  readonly loQueNoVa: readonly string[];
}

/**
 * Lo que no viaja en el fichero porque no está en la base, o porque no es suyo.
 *
 * Decirlo es parte del derecho de acceso: quien lo pide tiene que poder saber
 * que la falta de audio no es un olvido.
 */
export const LO_QUE_NO_VA = [
  'Ni una muestra de audio: no sale de tu equipo y no está aquí.',
  'Lo que guarda tu navegador (el lienzo de componer, las sesiones, el avance sin cuenta) no está en el servidor: se borra desde el propio navegador.',
  'Tu contraseña y los vales para recuperarla no van ni cifrados.',
  'Lo que preguntas a la IA no se guarda en esta base: va al modelo y vuelve.',
  'Las facturas y la tarjeta las tiene la pasarela de pago; se ven desde «Tarjeta y facturas».',
] as const;

/**
 * Todo lo de una cuenta, o nulo si esta copia no tiene base de datos.
 *
 * Lanza si la base falla a mitad: un fichero con media cuenta dentro diría que
 * no hay más, y eso sería mentir. Quien llama contesta un error y se vuelve a
 * pedir.
 */
export async function misDatos(quien: Quien, ahora: Date = new Date()): Promise<MisDatos | null> {
  const base = db();
  if (base === null) {
    return null;
  }
  const datos: Record<string, { queEs: string; filas: Fila[] }> = {};
  for (const tabla of Object.values(CADA_TABLA) as LoQueSeHace[]) {
    if (tabla.se === 'no-es-de-nadie') {
      continue;
    }
    const filas = await tabla.leer(base, quien);
    datos[tabla.como] = {
      queEs: tabla.queEs,
      filas: filas.map((fila) => sinLasColumnas(fila, tabla.sin)),
    };
  }
  return {
    sacadoEl: ahora.toISOString(),
    queEs:
      'Todo lo que Caos ordenado guarda de tu cuenta en su base de datos, para que puedas verlo o llevártelo (RGPD, artículos 15 y 20).',
    datos,
    loQueNoVa: LO_QUE_NO_VA,
  };
}
