'use client';

import { useState } from 'react';

import {
  MAX_PARTS,
  blockChord,
  keyName,
  modulaciones,
  nombreConPapel,
  ponerParteEnLaVecina,
  subeDe,
  tonalidadDeLlegada,
  tonicaDe,
  type Arrangement,
  type KeyMode,
  type Modulacion,
  type PitchClass,
} from '@core/music';
import { nuevoId, useArrangementStore } from '@state/arrangement-store';
import { Button } from '@ui/Button';

export interface ParteEnLaVecinaProps {
  /** La parte de la que se pidieron ideas: el puente va detrás. */
  readonly partId: string;
  readonly tonalidad: { readonly tonic: PitchClass; readonly mode: KeyMode };
  readonly pulsosPorCompas: number;
  /** Cuál de las dos está sonando, si suena alguna. */
  readonly suena: Modulacion['a'] | null;
  readonly onEscuchar: (modulacion: Modulacion) => void;
}

/**
 * **Un puente en una tonalidad vecina**, con su acorde pivote
 * ([adr/0259](../../../docs/adr/0259-una-parte-nueva-en-la-tonalidad-vecina.md)).
 *
 * Tres caminos, a la tonalidad de la dominante, a la de la subdominante y a la
 * relativa (adr/0261): cada
 * uno enseña los cuatro acordes de la parte nueva, dice cuál es el pivote y qué
 * es en cada tonalidad y cuál trae de vuelta (adr/0260), y se escucha detrás de
 * lo tuyo antes de ponerlo. Como
 * «Otra vez, un tono arriba», lo propone el dominio y no pasa por el menú de
 * salidas: no gasta preguntas y se pone sin esperar.
 */
export function ParteEnLaVecina({
  partId,
  tonalidad,
  pulsosPorCompas,
  suena,
  onEscuchar,
}: ParteEnLaVecinaProps) {
  const arrangement = useArrangementStore((state) => state.arrangement);
  const acciones = useArrangementStore((state) => state.actions);
  /** Lo puesto: a dónde, y la canción antes y después, para deshacer solo lo propio. */
  const [hecha, setHecha] = useState<{
    a: Modulacion['a'];
    antes: Arrangement;
    despues: Arrangement;
  } | null>(null);

  const parte = (hecha?.antes ?? arrangement).parts.find((una) => una.id === partId);
  // El pivote se cuenta desde la tonalidad de la canción: una parte que ya sube
  // está en otra, y sin acordes no hay de dónde salir.
  if (parte === undefined || parte.blocks.length === 0 || subeDe(parte) !== 0) {
    return null;
  }
  const { tonic, mode } = tonalidad;
  const noCabe = hecha === null && arrangement.parts.length >= MAX_PARTS;

  function poner(modulacion: Modulacion) {
    const antes = useArrangementStore.getState().arrangement;
    acciones.replace(ponerParteEnLaVecina(antes, partId, modulacion, nuevoId, pulsosPorCompas));
    setHecha({ a: modulacion.a, antes, despues: useArrangementStore.getState().arrangement });
  }

  function deshacer() {
    // Solo si la canción sigue como la dejó esto: no se deshace nada ajeno.
    if (useArrangementStore.getState().arrangement === hecha?.despues) {
      acciones.undo();
    }
    setHecha(null);
  }

  return (
    <section aria-labelledby="ideas-a-la-vecina" className="superficie flex flex-col gap-4 p-4">
      <div className="flex flex-col gap-2">
        <h3 id="ideas-a-la-vecina" className="titular text-text text-lg">
          Un puente en otra tonalidad
        </h3>
        <p className="text-text">
          Va detrás de «{nombreConPapel(parte)}» y entra por un acorde que está en las dos
          tonalidades.
        </p>
      </div>

      <ul className="flex flex-col gap-4">
        {modulaciones(mode).map((modulacion) => {
          const llegada = tonalidadDeLlegada(tonic, mode, modulacion);
          const nombre = keyName(llegada.tonic, llegada.mode);
          // Los grados van en el tono de la parte: la vecina, o el de la canción
          // si el puente va a la relativa (adr/0261).
          const acordes = modulacion.degrees.map(
            (degree) => blockChord(tonicaDe(tonic, modulacion), mode, { degree }).symbol,
          );
          return (
            <li key={modulacion.a} className="flex flex-col gap-2">
              <p className="text-text font-medium">
                A {nombre}, la {modulacion.a === 'relativa' ? '' : 'de la '}
                {modulacion.a}
              </p>
              <ol aria-label={`El puente en ${nombre}`} className="flex flex-wrap gap-1.5">
                {acordes.map((acorde, indice) => (
                  <li
                    key={indice}
                    className={`font-display rounded-md px-2 py-1 text-lg ${
                      indice === 0 ? 'bg-brass/20 text-text' : 'text-text-muted'
                    }`}
                  >
                    {acorde}
                  </li>
                ))}
              </ol>
              <p className="text-text-muted">
                {acordes[0]} es el pivote: el {modulacion.pivote.antes} de {keyName(tonic, mode)} y
                el {modulacion.pivote.despues} de {nombre}.
              </p>
              <p className="text-text-muted">
                {acordes.at(-1)} trae de vuelta: es la dominante de {keyName(tonic, mode)}.
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <Button variant="quiet" tamano="compacto" onClick={() => onEscuchar(modulacion)}>
                  {suena === modulacion.a ? 'Parar' : 'Escuchar'}
                </Button>
                {hecha?.a === modulacion.a ? (
                  <p className="text-tube-bright flex flex-wrap items-center gap-2 font-medium">
                    Puesto en tu canción.
                    <Button variant="quiet" tamano="compacto" onClick={deshacer}>
                      Deshacer
                    </Button>
                  </p>
                ) : (
                  hecha === null &&
                  !noCabe && (
                    <Button variant="quiet" tamano="compacto" onClick={() => poner(modulacion)}>
                      Poner el puente
                    </Button>
                  )
                )}
              </div>
            </li>
          );
        })}
      </ul>
      {noCabe && <p className="text-text-muted">No cabe otra parte en la canción.</p>}
    </section>
  );
}
