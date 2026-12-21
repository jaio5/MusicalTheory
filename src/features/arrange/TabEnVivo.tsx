'use client';

import { memo, useMemo } from 'react';

import { digitarAcordes, tabDelPunteo, type AcordeATocar } from '@core/instrument';
import { capoDe } from '@core/music';
import { useArrangementStore } from '@state/arrangement-store';
import { useCuerdas } from '@state/nota-elegida';
import { useSessionStore } from '@state/session-store';

import { ALTO_DE_LA_TAB, BandaDeTab } from './TabDelPunteo';

/**
 * **La tab que se va rellenando mientras tocas** (adr/0193).
 *
 * Es lo que hace un editor de tablaturas al grabar: cada cosa que entra aparece
 * a la derecha, y se ve que te está escribiendo antes de parar. En rítmica entra
 * cada acorde apuntado con su forma; en punteo, cada nota oída en su cuerda.
 *
 * **Va en orden, no a tiempo.** El compás de cada cosa se decide al parar
 * (`apuntarLoTocado`), con la toma entera delante; pintarla a tiempo aquí sería
 * adelantar una cuenta que luego puede salir distinta. Al parar, la hoja de
 * Escribir la enseña ya en su compás.
 *
 * Se queda con lo último que cabe: es un vistazo de que entra, no la hoja.
 *
 * **Es decoración para el lector de pantalla**: lo que entra ya se cuenta al lado
 * («3 acordes apuntados»), y leer cada número en voz alta saldría por el altavoz
 * y el micro lo apuntaría, que es por lo que la toma no anuncia los acordes.
 */
export interface TabEnVivoProps {
  readonly papel: 'ritmica' | 'punteo';
}

/** Lo que se enseña como mucho: lo último, que es lo que se acaba de tocar. */
export const LO_QUE_CABE = 10;
/** El hueco de cada cosa que entra: lo que ocupa un número de dos cifras y su aire. */
const PASO = 30;
const DESDE = 4;
const MARGEN = 40;
const ANCHO = MARGEN + LO_QUE_CABE * PASO;

export const TabEnVivo = memo(function TabEnVivo({ papel }: TabEnVivoProps) {
  const captured = useSessionStore((state) => state.captured);
  const historial = useSessionStore((state) => state.noteHistory);
  const desde = useSessionStore((state) => state.captureStartedAt);
  const capo = useArrangementStore((state) => capoDe(state.arrangement));
  const afinacion = useCuerdas();

  const acordes = useMemo(() => {
    if (papel !== 'ritmica') {
      return [];
    }
    // El cifrado no se pinta: la forma sale de la fundamental y las notas, y así
    // entra también la quinta sola («C5»), que no tiene tríada.
    const aTocar = captured.slice(-LO_QUE_CABE).map((acorde): AcordeATocar => ({
      cifrado: '',
      root: acorde.root,
      notes: acorde.notes,
      pulsos: 1,
    }));
    // Uno sin forma con este capo sale con su hueco y su «?», como en la hoja.
    return digitarAcordes(aTocar, { capo, afinacion }).acordes.map((acorde, indice) => ({
      id: String(indice),
      x: MARGEN + indice * PASO + PASO / 2,
      trastes: acorde.trastes,
      dudoso: false,
    }));
  }, [afinacion, capo, captured, papel]);

  const notas = useMemo(() => {
    if (papel !== 'punteo') {
      return [];
    }
    const oidas = historial.filter((nota) => nota.at >= desde).slice(-LO_QUE_CABE);
    const tab = tabDelPunteo(
      oidas.map((nota, indice) => ({
        id: String(indice),
        midi: nota.midi,
        start: indice,
        length: 1,
      })),
      { capo, afinacion },
    );
    return tab.notas.map((nota) => ({
      id: nota.id,
      x: MARGEN + nota.start * PASO + PASO / 2,
      cuerda: nota.cuerda,
      traste: nota.traste,
      ancho: PASO,
    }));
  }, [afinacion, capo, desde, historial, papel]);

  return (
    <svg
      viewBox={`0 0 ${ANCHO} ${ALTO_DE_LA_TAB}`}
      width="100%"
      className="text-text block max-w-md"
      aria-hidden="true"
      data-tab-en-vivo
    >
      <BandaDeTab
        y={0}
        desde={DESDE}
        hasta={ANCHO - 4}
        barras={[]}
        ultimo={false}
        capo={capo > 0 ? capo : null}
        notas={notas}
        fuera={[]}
        elegida={null}
        acordes={acordes}
      />
    </svg>
  );
});
