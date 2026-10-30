import { conAcordes, loQueNoSeCumple, pitchClassFromName } from '@core/music';

import {
  MAX_SALIDA_WHY_LENGTH,
  seSostiene,
  titulosDe,
  validateSalidas,
  type RespuestaDeSalidas,
  type SalidaPropuesta,
} from '@features/salidas/contract';
import type { SalidasRequest } from '@features/salidas/peticion';
import { contextoDe, menuDe, salidasDe } from '@features/salidas/menu';
import type { SinModelo } from '@server/ai-gate';

import { conLaInspiracionLeida, hayQueLeerlo } from './inspiracion';

export type { RespuestaDeSalidas };

/**
 * **Las ideas las elige el dominio, y la IA solo entiende lo que escribes**
 * (adr/0155).
 *
 * Hubo un modelo que elegía entre el menú del dominio y escribía un título y un
 * porqué que la aplicación tiraba (adr/0127). Medido contra la API con inspiración
 * (`docs/MEDIR.md`, §4), el dominio solo daba alguna idea que cumplía en 14
 * peticiones de 16 y el modelo en 11: elegir no aportaba nada, y costaba dos
 * llamadas largas por petición. Lo que sí aporta es leer tu texto libre como una
 * etiqueta del catálogo cuando el diccionario no lo entiende —«como Coldplay»—, y
 * eso es lo único que queda de IA aquí (`inspiracion.ts`).
 */

/** Un texto del juez con los grados cambiados por sus acordes en esta tonalidad. */
export function enAcordes(texto: string, peticion: SalidasRequest): string {
  return conAcordes(texto, pitchClassFromName(peticion.key.tonic), peticion.key.mode);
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
 * Las ideas del dominio para esta petición: **las tres mejores del menú, empezando
 * por las que cumplen lo pedido** (`menuDe`), con el título en llano y el porqué
 * del juez.
 *
 * El porqué lleva solo los motivos que pasan el validador (`seSostiene`), con sus
 * acordes; si ninguno pasa, lo que hace la salida. Y todo pasa por el mismo
 * validador que comprueba cualquier idea (`validateSalidas`), que recalcula los
 * cifrados y escribe el consejo.
 */
export function ideasDelDominio(peticion: SalidasRequest): SalidaPropuesta[] {
  const menu = menuDe(peticion, (motivo, salida) =>
    seSostiene(enAcordes(motivo, peticion), salida, peticion),
  );
  // Los títulos, de una vez: tres ideas de la misma respuesta no se llaman igual.
  const titulos = titulosDe(
    menu.map(({ salida }) => salida),
    peticion,
  );
  const versions = menu.map(({ salida, motivos }, i) => {
    const porque = porqueDelJuez(motivos.map((motivo) => enAcordes(motivo, peticion)));
    return {
      opcion: i + 1,
      // El título, en llano (adr/0151): el de oficio va en `nombre`.
      title: titulos[i]!,
      why: porque === '' ? salida.que : porque,
    };
  });
  return validateSalidas({ versions }, peticion);
}

/**
 * Lo que va con las ideas además de ellas: cómo se leyeron tus directrices
 * (`leidoComo`) y, si ninguna de las ideas cumple lo pedido, el aviso.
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
    salidasDe(peticion),
  );
  return {
    ...(leidoComo === undefined ? {} : { leidoComo }),
    ...(aviso === null ? {} : { aviso }),
  };
}

/**
 * Lo que contesta la ruta: las ideas del dominio, cómo se leyó lo que escribiste y,
 * si la IA tenía que leerlo y no pudo, por qué (`motivo`).
 */
export function respuestaDelDominio(
  peticion: SalidasRequest,
  sinModelo: SinModelo | null,
): RespuestaDeSalidas {
  return {
    versions: ideasDelDominio(peticion),
    ...(sinModelo === null ? {} : { motivo: sinModelo }),
    ...loQueVaConEllas(peticion),
  };
}

/**
 * Lo que la ruta necesita del dominio y de la lectura del texto libre, fuera de
 * `route.ts` porque un fichero de ruta solo puede exportar lo que Next.js entiende,
 * y porque el examen de las salidas contesta por este mismo camino.
 */
export const SALIDAS = {
  necesitaElModelo: hayQueLeerlo,
  preparar: conLaInspiracionLeida,
  contestar: respuestaDelDominio,
} as const;
