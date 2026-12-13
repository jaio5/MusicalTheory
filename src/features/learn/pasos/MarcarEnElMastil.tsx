'use client';

import { useRef, useState, type KeyboardEvent } from 'react';

import { STANDARD_TUNING, fretMidi } from '@core/instrument';
import {
  enNotacion,
  midiToPitchClass,
  noteName,
  type MarcarMastil,
  type PitchClass,
} from '@core/music';
import { Ficha } from '@ui/Ficha';

import type { PropsDelPaso } from './tipos';

/**
 * Hasta qué traste se enseña: la primera posición, del aire al cuarto.
 *
 * **Ahí están las doce notas**, cada una al menos una vez —de la sexta al aire a
 * la segunda en el cuarto—, así que cualquier escala o arpegio se puede marcar
 * entero sin salir de ella. Y caben en un teléfono de 390 con dianas de 44 px:
 * cinco columnas son 236 px, y el mástil de doce trastes eran 600.
 */
const ULTIMO_TRASTE = 4;
const TRASTES = Array.from({ length: ULTIMO_TRASTE + 1 }, (_, traste) => traste);

/** De la primera cuerda arriba a la sexta abajo, como en una tablatura. */
const CUERDAS = [...STANDARD_TUNING].reverse();

const clave = (cuerda: number, traste: number) => `${cuerda}-${traste}`;

/**
 * Marcar en el mástil dónde están las notas de lo que se va a tocar.
 *
 * **Sin el nombre de ninguna casilla**, ni a la vista ni para el lector de
 * pantalla —«2.ª cuerda, traste 1»—, porque el nombre es justo la respuesta.
 * Vale cualquier sitio donde suene la nota: se comprueban las notas marcadas, no
 * las casillas. Al comprobar, cada casilla marcada dice su nota y lleva la marca
 * de bien o mal.
 *
 * **Una parada del tabulador y las flechas** (ESTILO, «Un mando se tabula una
 * vez»): treinta casillas eran treinta paradas.
 */
export function MarcarEnElMastil({
  ejercicio,
  corregido,
  onResponder,
  notacion,
  etiquetadaPor,
}: PropsDelPaso<MarcarMastil>) {
  const [marcadas, setMarcadas] = useState<ReadonlySet<string>>(new Set());
  const [foco, setFoco] = useState({ fila: 0, traste: 0 });
  const rejilla = useRef<HTMLDivElement>(null);

  const notaDe = (cuerda: (typeof CUERDAS)[number], traste: number): PitchClass =>
    midiToPitchClass(fretMidi(cuerda, traste));

  function alternar(fila: number, traste: number): void {
    const cuerda = CUERDAS[fila]!;
    const llave = clave(cuerda.number, traste);
    const nuevas = new Set(marcadas);
    if (nuevas.has(llave)) {
      nuevas.delete(llave);
    } else {
      nuevas.add(llave);
    }
    setMarcadas(nuevas);
    setFoco({ fila, traste });
    const notas = CUERDAS.flatMap((otra) =>
      TRASTES.filter((t) => nuevas.has(clave(otra.number, t))).map((t) => notaDe(otra, t)),
    );
    onResponder(notas.length === 0 ? null : { tipo: 'mastil', notas: [...new Set(notas)] });
  }

  function mover(evento: KeyboardEvent<HTMLButtonElement>): void {
    const pasos: Readonly<Record<string, readonly [number, number]>> = {
      ArrowUp: [-1, 0],
      ArrowDown: [1, 0],
      ArrowLeft: [0, -1],
      ArrowRight: [0, 1],
    };
    const paso = pasos[evento.key];
    if (paso === undefined) {
      return;
    }
    evento.preventDefault();
    const fila = Math.min(CUERDAS.length - 1, Math.max(0, foco.fila + paso[0]));
    const traste = Math.min(ULTIMO_TRASTE, Math.max(0, foco.traste + paso[1]));
    setFoco({ fila, traste });
    rejilla.current
      ?.querySelector<HTMLButtonElement>(`[data-traste="${fila}-${traste}"] button`)
      ?.focus();
  }

  return (
    <div
      ref={rejilla}
      role="group"
      aria-labelledby={etiquetadaPor}
      className="hueco mx-auto grid w-fit grid-cols-[auto_repeat(5,minmax(2.75rem,1fr))] items-center gap-1 rounded-lg p-3"
    >
      <span aria-hidden />
      {TRASTES.map((traste) => (
        <span key={traste} aria-hidden className="rotulo text-text-muted text-center">
          {traste === 0 ? 'aire' : traste}
        </span>
      ))}
      {CUERDAS.map((cuerda, fila) => (
        <Fila key={cuerda.number} numero={cuerda.number}>
          {TRASTES.map((traste) => {
            const llave = clave(cuerda.number, traste);
            const marcada = marcadas.has(llave);
            const nota = notaDe(cuerda, traste);
            const bien = ejercicio.notas.includes(nota);
            // Corregida, la casilla dice qué nota era: la de la escala con su letra,
            // y la que sobra con la de siempre, que también se aprende de ella.
            const escrita = enNotacion(
              bien ? ejercicio.nombres[ejercicio.notas.indexOf(nota)]! : noteName(nota),
              notacion,
            );
            const dice = corregido && marcada;
            return (
              <span key={traste} data-traste={`${fila}-${traste}`} className="flex">
                <Ficha
                  nombre={`${cuerda.number}.ª cuerda, ${traste === 0 ? 'al aire' : `traste ${traste}`}${
                    dice ? `: ${escrita}` : ''
                  }`}
                  onClick={() => alternar(fila, traste)}
                  pulsada={marcada}
                  disabled={corregido}
                  estado={marcada ? (corregido ? (bien ? 'bien' : 'mal') : 'marcada') : 'normal'}
                  tabIndex={foco.fila === fila && foco.traste === traste ? 0 : -1}
                  onKeyDown={mover}
                  className="w-full px-1 font-mono"
                >
                  {dice ? (
                    escrita
                  ) : (
                    <span
                      aria-hidden
                      className={`size-3 rounded-full ${marcada ? 'bg-brass-bright' : ''}`}
                    />
                  )}
                </Ficha>
              </span>
            );
          })}
        </Fila>
      ))}
    </div>
  );
}

/** Una cuerda: su número a la izquierda y sus casillas. */
function Fila({
  numero,
  children,
}: {
  readonly numero: number;
  readonly children: React.ReactNode;
}) {
  return (
    <>
      <span aria-hidden className="rotulo text-text-muted pr-1 text-right">
        {numero}.ª
      </span>
      {children}
    </>
  );
}
