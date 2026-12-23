'use client';

import { useState } from 'react';

import {
  blockChord,
  capoDe,
  keyName,
  MAX_PARTS,
  normalizePitchClass,
  repeatsOf,
  roleInfo,
  nombreConPapel,
  roleOf,
  writtenBlock,
  type DegreeSymbol,
  type EspecieDeBloque,
} from '@core/music';
import { nuevoId, useArrangementStore } from '@state/arrangement-store';
import { selectActiveKey, useSessionStore } from '@state/session-store';
import { Button } from '@ui/Button';

import {
  acordesQueToca,
  hacerCambio,
  ordenaEstasPartes,
  type Cambio,
} from './pregunta-por-la-cancion';

export interface CambiosEnLaCancionProps {
  readonly cambios: readonly Cambio[];
}

/**
 * **Las correcciones a toda la canción que ha entendido la IA** (adr/0209): la
 * cejilla, transportarla, cambiar un acorde en todas partes, escribir uno dudoso y,
 * de la forma (adr/0216), ordenar las partes y cambiar sus vueltas.
 *
 * El modelo dice cuál; **la frase la escribe la aplicación** mirando la canción de
 * ahora —cuántos acordes toca, de qué tonalidad a cuál—, y nada cambia hasta que
 * se pulsa «Hacerlo». Cada una es un paso del deshacer, y «Deshacer» solo quita la
 * última si la canción sigue como la dejó.
 */
export function CambiosEnLaCancion({ cambios }: CambiosEnLaCancionProps) {
  const activeKey = useSessionStore(selectActiveKey);
  const montaje = useArrangementStore((state) => state.arrangement);
  const acciones = useArrangementStore((state) => state.actions);
  const pilaDeAhora = useArrangementStore((state) => state.past);
  const [hechos, setHechos] = useState<readonly Cambio[]>([]);
  const [dichos, setDichos] = useState<ReadonlyMap<Cambio, string>>(new Map());
  /** La pila del deshacer tal como quedó tras el último cambio hecho desde aquí. */
  const [pila, setPila] = useState<unknown>(null);

  /* v8 ignore next 3 -- sin tonalidad no hay canción que mandar, ni respuesta que pintar */
  if (activeKey === null) {
    return null;
  }
  const { tonic, mode } = activeKey;

  const cifrar = (grado: DegreeSymbol, especie?: EspecieDeBloque) =>
    blockChord(tonic, mode, writtenBlock('', grado, 1, especie)).symbol;
  // Con su papel delante, que aquí no hay selector que lo diga (adr/0296).
  const nombreDe = (id: string) => {
    const parte = montaje.parts.find((una) => una.id === id);
    return parte === undefined ? undefined : nombreConPapel(parte);
  };

  /** Lo que haría ese cambio ahora, o por qué ya no se puede hacer. */
  function leer(cambio: Cambio): {
    readonly frase: string;
    readonly sePuede: boolean;
    /** Por qué no, si no es que ya esté hecho. */
    readonly porQueNo?: string;
  } {
    switch (cambio.tipo) {
      case 'cejilla': {
        const frase =
          cambio.traste === 0
            ? 'Quitar la cejilla'
            : `Poner la cejilla en el traste ${cambio.traste}`;
        return { frase, sePuede: capoDe(montaje) !== cambio.traste };
      }
      case 'transportar': {
        const destino = normalizePitchClass(tonic + cambio.semitonos);
        const cuanto = Math.abs(cambio.semitonos);
        return {
          frase: `${cambio.semitonos > 0 ? 'Subir' : 'Bajar'} toda la canción ${cuanto} ${
            cuanto === 1 ? 'semitono' : 'semitonos'
          }: de ${keyName(tonic, mode)} a ${keyName(destino, mode)}`,
          sePuede: true,
        };
      }
      case 'sustituir': {
        const cuantos = acordesQueToca(montaje, cambio);
        const donde =
          cambio.parte === undefined
            ? 'en toda la canción'
            : `en «${nombreDe(cambio.parte) ?? ''}»`;
        return {
          frase: `Cambiar ${cifrar(cambio.de)} por ${cifrar(cambio.a, cambio.especie)} ${donde}: ${cuantos} ${
            cuantos === 1 ? 'acorde' : 'acordes'
          }`,
          sePuede: cuantos > 0,
        };
      }
      case 'corregir': {
        const bloque = montaje.parts
          .flatMap((parte) => parte.blocks)
          .find((suyo) => suyo.id === cambio.acorde);
        return bloque === undefined
          ? { frase: 'Corregir un acorde que ya no está', sePuede: false }
          : {
              frase: `Escribir ${cifrar(cambio.grado)} donde se oyó ${cifrar(bloque.degree, bloque.especie)} con duda`,
              sePuede: bloque.source === 'heard',
            };
      }
      case 'ordenar': {
        const nombres = cambio.orden.flatMap((id) => nombreDe(id) ?? []);
        const copias = cambio.orden.length - new Set(cambio.orden).size;
        return ordenaEstasPartes(montaje, cambio.orden)
          ? {
              frase:
                `Poner las partes en este orden: ${nombres.join(', ')}` +
                (copias === 0
                  ? ''
                  : `. ${copias === 1 ? 'La que vuelve se copia como una parte más' : 'Las que vuelven se copian como partes nuevas'}`),
              sePuede: copias > 0 || montaje.parts.some((parte, i) => parte.id !== cambio.orden[i]),
            }
          : { frase: 'Ordenar unas partes que ya no son las de tu canción', sePuede: false };
      }
      case 'vueltas': {
        const parte = montaje.parts.find((suya) => suya.id === cambio.parte);
        return parte === undefined
          ? { frase: 'Cambiar las vueltas de una parte que ya no está', sePuede: false }
          : {
              frase:
                cambio.veces === 1
                  ? `Tocar «${nombreConPapel(parte)}» una sola vez`
                  : `Tocar «${nombreConPapel(parte)}» ${cambio.veces} veces seguidas`,
              sePuede: repeatsOf(parte) !== cambio.veces,
            };
      }
      case 'papel': {
        const parte = montaje.parts.find((suya) => suya.id === cambio.parte);
        return parte === undefined
          ? { frase: 'Cambiar el papel de una parte que ya no está', sePuede: false }
          : {
              frase: `Que «${parte.name}» haga de ${roleInfo(cambio.papel).name.toLowerCase()}`,
              sePuede: roleOf(parte) !== cambio.papel,
            };
      }
      case 'repetir': {
        const parte = nombreDe(cambio.parte);
        const tras = nombreDe(cambio.tras);
        if (parte === undefined || tras === undefined) {
          return { frase: 'Repetir una parte que ya no está', sePuede: false };
        }
        return montaje.parts.length >= MAX_PARTS
          ? {
              frase: `Repetir «${parte}» detrás de «${tras}»`,
              sePuede: false,
              porQueNo: 'No cabe otra parte.',
            }
          : { frase: `Repetir «${parte}» detrás de «${tras}», como una parte más`, sePuede: true };
      }
      case 'quitar': {
        const parte = montaje.parts.find((suya) => suya.id === cambio.parte);
        if (parte === undefined) {
          return {
            frase: 'Quitar una parte que ya no está',
            sePuede: false,
            porQueNo: 'Ya no está.',
          };
        }
        // Lo que se lleva, dicho antes de pulsar: quitar una parte borra lo
        // que tiene escrito, y eso se sabe aquí y no después (adr/0270).
        const lleva = [
          parte.blocks.length === 1 ? 'su acorde' : `sus ${parte.blocks.length} acordes`,
          ...(parte.notes.length === 0
            ? []
            : [parte.notes.length === 1 ? 'su nota' : `sus ${parte.notes.length} notas`]),
        ].join(' y ');
        const frase =
          parte.blocks.length + parte.notes.length === 0
            ? `Quitar «${nombreConPapel(parte)}», que está vacía`
            : `Quitar «${nombreConPapel(parte)}» con ${lleva}`;
        return montaje.parts.length > 1
          ? { frase, sePuede: true }
          : { frase, sePuede: false, porQueNo: 'Es la única parte.' };
      }
    }
  }

  function hacer(cambio: Cambio) {
    if (cambio.tipo === 'transportar') {
      acciones.cambiarTonalidad({ tonic: normalizePitchClass(tonic + cambio.semitonos), mode });
    } else {
      acciones.replace(hacerCambio(useArrangementStore.getState().arrangement, cambio, nuevoId));
    }
    setPila(useArrangementStore.getState().past);
    setHechos([...hechos, cambio]);
  }

  /**
   * Lo que decía cada cambio **cuando se hizo**. Una parte quitada ya no está
   * para decir cómo se llamaba, y la fila de lo hecho leería «una parte que ya
   * no está» justo encima de «Hecho» (adr/0270).
   */
  function hacerDiciendo(cambio: Cambio, frase: string) {
    setDichos(new Map(dichos).set(cambio, frase));
    hacer(cambio);
  }

  function deshacer() {
    acciones.undo();
    setPila(useArrangementStore.getState().past);
    setHechos(hechos.slice(0, -1));
  }

  const ultimo = hechos.at(-1);

  return (
    <ul className="flex flex-col gap-3" aria-label="Cambios en toda la canción">
      {cambios.map((cambio, i) => {
        const hecho = hechos.includes(cambio);
        const { frase: deAhora, sePuede, porQueNo } = leer(cambio);
        const frase = (hecho ? dichos.get(cambio) : undefined) ?? deAhora;
        return (
          <li key={i} className="border-border flex flex-wrap items-center gap-3 border-t pt-3">
            <p className="text-text min-w-0 flex-1">{frase}.</p>
            {hecho ? (
              <>
                <p className="text-text-muted">Hecho.</p>
                {cambio === ultimo && pila === pilaDeAhora && (
                  <Button variant="quiet" tamano="compacto" onClick={deshacer}>
                    Deshacer
                  </Button>
                )}
              </>
            ) : sePuede ? (
              <Button variant="quiet" onClick={() => hacerDiciendo(cambio, frase)}>
                Hacerlo
              </Button>
            ) : (
              <p className="text-text-muted">{porQueNo ?? 'Ya está así.'}</p>
            )}
          </li>
        );
      })}
    </ul>
  );
}
