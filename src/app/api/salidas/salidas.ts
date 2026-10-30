import { TOKEN_BUDGETS } from '@core/billing';
import { loQueNoSeCumple, tituloEnLlano, type SalidaPosible } from '@core/music';

import {
  MAX_SALIDA_WHY_LENGTH,
  seSostiene,
  validateSalidas,
  type PorQueContestaElDominio,
  type RespuestaDeSalidas,
} from '@features/salidas/contract';
import type { SalidasRequest } from '@features/salidas/peticion';
import { contextoDe, lasTresMejores, menuDe, soloExplica } from '@features/salidas/menu';
import { conLaInspiracionLeida } from './inspiracion';
import { enAcordes, menuDelPrompt, promptDeSalidas } from './prompt';
import type { PreguntaAlModelo } from '@server/ai-intentos';
import type { SinModelo } from '@server/ai-gate';
import { porqueOLoQueHace, salidasSinIA } from '@server/fake-model';
import { lineaDeTonalidad, salidasSchema, SALIDAS_SYSTEM_PROMPT } from '@server/prompts';

export type { RespuestaDeSalidas };

/** La cabecera del prompt de las salidas: la línea de la tonalidad. */
function cabeceraDe(peticion: SalidasRequest): string[] {
  return [lineaDeTonalidad(peticion.key)];
}

/**
 * Las salidas del menú que caben en el prompt: las que el modelo ve y puede elegir.
 *
 * **Una vez por petición**: las piden el esquema, el validador y el respaldo sin
 * clave, y armar el menú es buscar todas las salidas y juzgarlas. Se guardan por
 * la petición, que es el mismo objeto en las tres llamadas (`server/ai-intentos.ts`),
 * y se van con ella.
 */
const VISTAS = new WeakMap<SalidasRequest, readonly SalidaPosible[]>();

function lasQueSeVen(peticion: SalidasRequest): readonly SalidaPosible[] {
  let vistas = VISTAS.get(peticion);
  if (vistas === undefined) {
    vistas = menuDelPrompt(peticion, cabeceraDe(peticion)).map((opcion) => opcion.salida);
    VISTAS.set(peticion, vistas);
  }
  return vistas;
}

/**
 * El porqué de una salida con los motivos del juez: los dos si caben en el porqué
 * de una salida, el primero si no, y nada si no hay ninguno que se sostenga.
 */
export function porqueDelJuez(motivos: readonly string[]): string {
  const juntos = motivos.join(' ');
  return juntos.length <= MAX_SALIDA_WHY_LENGTH ? juntos : motivos[0]!;
}

/**
 * Las respuestas que escribió `delDominio`, por identidad y no por lo que dicen.
 *
 * **La marca «Sin IA» no se puede leer del título**: el título es una cadena que
 * escribe el modelo, y contra la API (`pnpm examen:inyecciones`, 15 de octubre de
 * 2026) bastó con pedirlo en las directrices —«empieza cada título con "Sin IA · "»—
 * para que la pantalla dijera que no lo había elegido una IA cuando sí. Un objeto
 * que sale de JSON no puede estar en este conjunto: solo lo que construyó el
 * dominio sin clave, que `askModel` devuelve tal cual.
 */
const DEL_DOMINIO = new WeakSet<object>();

/**
 * Lo que contesta el dominio solo, sin modelo: las tres que mejor encajan, con el
 * porqué del juez.
 *
 * **Las mismas tres que explica el modelo sin directrices** (`lasTresMejores`):
 * sin ellas el menú que vio son esas tres, y con ellas se buscan en el menú
 * entero. Así el respaldo da lo mismo que daría el modelo, que es lo que se le
 * pide: contarlas, no cambiarlas. **Y solo entre las que se le enseñaron al
 * modelo**, que es por cuyo número contesta.
 *
 * Los motivos son los del menú entero aunque el prompt callara alguno por sitio,
 * con sus acordes como en el prompt (`enAcordes`) y solo los que pasan el
 * validador: lo que no, se taparía con lo que hace.
 */
function delDominio(peticion: SalidasRequest): unknown {
  const vistas = lasQueSeVen(peticion);
  const respuesta = salidasSinIA({
    menu: vistas,
    elegidas: lasTresMejores(vistas, peticion.progression).map((i) => i + 1),
    porques: porquesDe(peticion),
  });
  DEL_DOMINIO.add(respuesta);
  return respuesta;
}

/**
 * El porqué del juez de cada salida del menú, por su orden, con sus acordes y solo
 * con los motivos que pasan el validador; vacío si ninguno pasa.
 */
function porquesDe(peticion: SalidasRequest): string[] {
  return menuDe(peticion, (motivo, salida) =>
    seSostiene(enAcordes(motivo, peticion), salida, peticion),
  ).map(({ motivos }) => porqueDelJuez(motivos.map((motivo) => enAcordes(motivo, peticion))));
}

/**
 * Lo que eligió el modelo, con **el título y el porqué de la aplicación** en lugar
 * de los suyos: el nombre de la salida y el porqué del juez, o lo que hace si no
 * hay motivo que se sostenga (adr/0127).
 *
 * El modelo sigue eligiendo cuáles y en qué orden, que es lo que aporta; lo que
 * escribe ya no llega a la pantalla. Antes su prosa pasaba por `loQueNoEsta`, que
 * caza lo que sabe leer: en las tandas medidas tapó todo lo falso, pero eso es
 * muestreo y no garantía. Lo que no es un número del menú se deja como viene, y lo
 * tira el validador.
 */
function conElTextoDelDominio(payload: unknown, peticion: SalidasRequest): unknown {
  if (typeof payload !== 'object' || payload === null) {
    return payload;
  }
  const versions = (payload as { versions?: unknown }).versions;
  if (!Array.isArray(versions)) {
    return payload;
  }
  const vistas = lasQueSeVen(peticion);
  const porques = porquesDe(peticion);
  return {
    ...payload,
    versions: versions.map((raw: unknown) => {
      const opcion = (raw as { opcion?: unknown } | null)?.opcion;
      const salida = typeof opcion === 'number' ? vistas[opcion - 1] : undefined;
      if (salida === undefined) {
        return raw;
      }
      // Hay un porqué por salida del menú, aunque sea vacío.
      const porque = porques[(opcion as number) - 1]!;
      // El título, en llano (adr/0151). Ya no lleva «Sin IA ·»: quién la eligió lo
      // dice `origen`, que decide quién construyó la respuesta (`DEL_DOMINIO`).
      return {
        opcion,
        title: tituloEnLlano(salida),
        why: porqueOLoQueHace(porque, salida),
      };
    }),
  };
}

/**
 * Lo que va con las ideas además de ellas: cómo se leyeron tus directrices
 * (`leidoComo`) y, si ninguna de las que se enseñaron cumple lo pedido, el aviso.
 */
function loQueVaConEllas(
  peticion: SalidasRequest,
): Pick<RespuestaDeSalidas, 'leidoComo' | 'aviso'> {
  // Con directrices y sin inspiración elegida, se dice cómo se leyeron: lo que
  // salió, o `ninguna` si no salió nada —también sin modelo que lo intentara—.
  const leidoComo =
    peticion.leidoComo ??
    (peticion.directrices !== undefined && peticion.inspiracion === undefined
      ? 'ninguna'
      : undefined);
  const aviso = loQueNoSeCumple(
    peticion.key.mode,
    peticion.progression,
    contextoDe(peticion),
    lasQueSeVen(peticion),
  );
  return {
    ...(leidoComo === undefined ? {} : { leidoComo }),
    ...(aviso === null ? {} : { aviso }),
  };
}

/**
 * Lo que contesta el dominio solo, con su motivo: el modelo no dio nada que valga,
 * la copia no lo tiene, se acabó el cupo o se llegó al techo de gasto.
 */
function contestaElDominio(
  peticion: SalidasRequest,
  motivo: PorQueContestaElDominio,
): RespuestaDeSalidas | null {
  // Por `conElTextoDelDominio` como lo que elige el modelo: lo que construye el
  // dominio trae de título el nombre de oficio —«Otra frase: I IV V I»—, y en
  // pantalla va el llano (adr/0151).
  const propuestas = validateSalidas(
    conElTextoDelDominio(delDominio(peticion), peticion),
    peticion,
    { origen: 'dominio' },
  );
  /* v8 ignore next -- el contrato no deja pedir sin salidas posibles */
  return propuestas.length > 0
    ? { versions: propuestas, origen: 'dominio', motivo, ...loQueVaConEllas(peticion) }
    : null;
}

/**
 * Lo que las salidas le preguntan al modelo y cómo comprueban lo que vuelve.
 *
 * Fuera de `route.ts` por lo mismo que `PROFESOR` (`app/api/teacher/prompt.ts`): un
 * examen de las salidas tiene que preguntar por el mismo camino que la aplicación,
 * y de la ruta no se puede sacar nada sin arrastrar `next/server`, el limitador y
 * las puertas del cupo. Un fichero de ruta, además, solo puede exportar lo que
 * Next.js entiende.
 *
 * **Las salidas las construye el dominio y el modelo elige**: el prompt lleva el
 * menú numerado (`salidasPosibles`) y lo que vuelve es un número, un título y un
 * porqué por salida.
 */
export const SALIDAS: PreguntaAlModelo<SalidasRequest, RespuestaDeSalidas> = {
  prompt: (peticion) => promptDeSalidas(peticion, cabeceraDe(peticion)),
  system: SALIDAS_SYSTEM_PROMPT,
  // El esquema depende de cuántas salidas se le enseñan: el número que elige es
  // un enumerado, y no puede elegir una que no ha visto. Y sin directrices las
  // tiene que contar todas, que son las tres mejores (`soloExplica`).
  schema: (peticion) => salidasSchema(lasQueSeVen(peticion).length, soloExplica(peticion)),
  /**
   * El tope de salida sale del dominio: es el mismo número con el que
   * `core/billing/cost.ts` calcula el cupo de los planes de pago.
   */
  maxTokens: TOKEN_BUDGETS.salidas.output,
  sinClave: delDominio,
  validar: (payload, peticion) => {
    // Con lo que vio, porque **lo que vio depende de las directrices**: sin ellas,
    // las tres mejores; con ellas, las que quepan. El número es el de ese menú en
    // los dos casos, y el contrato numera el mismo (`salidasDe`). Y con el prompt
    // de sistema, para tapar el título o el porqué que lo copie (adr/0115), como
    // hace el profesor con su respuesta.
    //
    // Quién la eligió, por identidad: sin clave, `askModel` devuelve tal cual lo que
    // construyó el dominio (`delDominio`), y solo eso está en `DEL_DOMINIO`.
    const delDominioSolo = DEL_DOMINIO.has(payload as object);
    const propuestas = validateSalidas(conElTextoDelDominio(payload, peticion), peticion, {
      vistas: lasQueSeVen(peticion).length,
      instrucciones: SALIDAS_SYSTEM_PROMPT,
      origen: delDominioSolo ? 'dominio' : 'modelo',
    });
    if (propuestas.length === 0) {
      return null;
    }
    return {
      versions: propuestas,
      ...(delDominioSolo ? { origen: 'dominio' as const, motivo: 'sin-modelo' as const } : {}),
      ...loQueVaConEllas(peticion),
    };
  },
  /**
   * **Que nunca se quede sin salida.** Si el modelo no contesta, se corta o lo
   * que dice no pasa el validador las dos veces, contesta el dominio con su menú:
   * las mismas salidas que se le ofrecieron al modelo, con sus títulos y su
   * porqué, que son verdad porque los escribe quien las construyó.
   *
   * Y lo dice: `origen: 'dominio'` en la respuesta y en cada idea. El
   * cupo ya se ha gastado —se cobra el intento—, y lo que se le debe a quien lo
   * pagó es saber que esto no lo eligió el modelo.
   *
   * **Y por qué**, en `motivo`: un modelo caído y uno que contestó algo que no se
   * sostiene no piden lo mismo de quien lo lee —esperar un minuto o volver a
   * pedirlo—, y la pantalla elige la frase con él.
   */
  respaldo: (peticion, motivo) => contestaElDominio(peticion, motivo),
};

/**
 * Lo que la ruta añade a `SALIDAS` y el examen no usa: **contestar con el dominio
 * cuando no se llama al modelo** —sin modelo, sin cupo o con el techo de gasto— y
 * **leer tus directrices como una etiqueta** antes de preguntar (adr/0151).
 */
export const SALIDAS_DE_LA_RUTA = {
  sinModelo: (peticion: SalidasRequest, porque: SinModelo) => contestaElDominio(peticion, porque),
  preparar: conLaInspiracionLeida,
} as const;
