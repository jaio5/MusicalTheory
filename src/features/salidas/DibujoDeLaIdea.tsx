'use client';

import { useMemo } from 'react';

import { acordeDeGrado, digitarAcordes, patronDelEstilo } from '@core/instrument';
import type { KeyMode, PitchClass, StyleId } from '@core/music';
import { PartituraDeAcordes } from '@ui/PartituraDeAcordes';
import { Tablatura } from '@ui/Tablatura';

import type { SalidaStepOut } from './contract';

/**
 * Una idea en tablatura o en partitura: **los acordes con el rasgueo del estilo**.
 *
 * Va en su propio trozo y se pide al elegir la vista: digitar, el rasgueo y los dos
 * dibujos solo los quiere quien los mira, y Ideas entra en cifrados (adr/0153).
 * Las formas las elige `digitarAcordes`, cerca de la anterior para que la mano se
 * mueva poco.
 */
export function DibujoDeLaIdea({
  steps,
  tonic,
  mode,
  pulsosPorCompas,
  estilo,
  vista,
}: {
  readonly steps: readonly SalidaStepOut[];
  readonly tonic: PitchClass;
  readonly mode: KeyMode;
  readonly pulsosPorCompas: number;
  readonly estilo: StyleId;
  readonly vista: 'tablatura' | 'partitura';
}) {
  const tablatura = useMemo(
    () =>
      digitarAcordes(
        steps.map((step) => acordeDeGrado(tonic, mode, step)),
        { pulsosPorCompas },
      ),
    [steps, tonic, mode, pulsosPorCompas],
  );
  const patron = patronDelEstilo(estilo);

  return (
    <div className="flex flex-col gap-1">
      {/* El nombre y nada más: los golpes los cuenta el propio dibujo a quien no
          lo ve, y escritos aquí eran una frase de treinta palabras por idea. */}
      <p className="text-text-muted">
        Rasgueo: {patron.nombre}
        {patron.swing ? ', con swing' : ''}.
      </p>
      {vista === 'tablatura' ? (
        <Tablatura tablatura={tablatura} patron={patron} />
      ) : (
        <PartituraDeAcordes tablatura={tablatura} patron={patron} />
      )}
    </div>
  );
}
