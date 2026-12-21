'use client';

import { useMemo } from 'react';

import {
  acordeDeGrado,
  alteracionBajoElCapo,
  digitarAcordes,
  patronDelEstilo,
} from '@core/instrument';
import type { KeyMode, PitchClass, StyleId } from '@core/music';
import { useCapo, useCuerdas } from '@state/nota-elegida';
import { useNumeracion } from '@state/numeracion';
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
 *
 * **Con el capo de la canción, las formas se cuentan desde él**: la idea se toca
 * con la guitarra que tienes puesta. El capo no viaja a la IA ni al servidor: la
 * idea llega en grados y se digita aquí. Las formas se nombran en la tonalidad
 * que queda debajo del capo —D mayor con capo en el 2 se toca con las de C
 * mayor—, que es como las piensa quien lo pone.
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
  const capo = useCapo();
  const afinacion = useCuerdas();
  // La partitura dice sus notas con la octava como la cuente cada uno (adr/0177).
  const numeracion = useNumeracion();
  const tablatura = useMemo(
    () =>
      digitarAcordes(
        steps.map((step) => acordeDeGrado(tonic, mode, step)),
        {
          pulsosPorCompas,
          capo,
          afinacion,
          alteracionDeLasFormas: alteracionBajoElCapo(tonic, mode, capo),
        },
      ),
    [steps, tonic, mode, pulsosPorCompas, capo, afinacion],
  );
  const patron = patronDelEstilo(estilo);

  return (
    <div className="flex flex-col gap-1">
      {/* El nombre y nada más: los golpes los cuenta el propio dibujo a quien no
          lo ve, y escritos aquí eran una frase de treinta palabras por idea. */}
      <p className="text-text-muted">
        Rasgueo: {patron.nombre}
        {patron.swing ? ', con swing' : ''}.
        {/* Solo en la tablatura: la partitura escribe lo que suena, y ahí el
            capo no cambia nada. */}
        {capo > 0 && vista === 'tablatura' && (
          <> Capo en el {capo}: los trastes se cuentan desde él y la forma va entre paréntesis.</>
        )}
      </p>
      {vista === 'tablatura' ? (
        <Tablatura tablatura={tablatura} patron={patron} />
      ) : (
        <PartituraDeAcordes tablatura={tablatura} patron={patron} numeracion={numeracion} />
      )}
    </div>
  );
}
