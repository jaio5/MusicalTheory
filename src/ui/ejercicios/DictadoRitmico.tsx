'use client';

import type { Golpe } from '@core/music';
import { useState } from 'react';

import { Button } from '../Button';
import { Ficha } from '../Ficha';
import { IconoSonar } from '../icons';
import { FiguraRitmica, PentagramaDeRitmo } from '../Pentagrama';

/** Una celda que se puede poner: sus golpes y cómo se llama («dos corcheas»). */
export interface CeldaDeDictado {
  readonly id: string;
  readonly golpes: readonly Golpe[];
  readonly nombre: string;
}

const duracion = (golpes: readonly Golpe[]) =>
  golpes.reduce((suma, golpe) => suma + golpe.negras, 0);

/** Lo que queda, dicho como lo diría un profesor y no como un número con decimales. */
export function cuantoQueda(negras: number): string {
  const enteras = Math.floor(negras + 1e-6);
  const media = negras - enteras > 0.25;
  if (enteras === 0) {
    return media ? 'media negra' : 'menos de media negra';
  }
  const parte = enteras === 1 ? 'una negra' : `${enteras} negras`;
  return media ? `${parte} y media` : parte;
}

/**
 * El dictado rítmico construido: oír un ritmo y **escribirlo con fichas**.
 *
 * Elegir entre cuatro ritmos escritos es reconocer; escribirlo es dictado, que
 * es lo que se pide en el conservatorio. Cada ficha es una celda —una negra, dos
 * corcheas, un tresillo— con su dibujo (`FiguraRitmica`), y lo que se pone se
 * escribe en la línea de arriba (`PentagramaDeRitmo`) con el hueco de lo que
 * falta punteado hasta llenar el compás.
 *
 * Una celda que no cabe en lo que queda **no se apaga**: se pulsa y dice cuánto
 * queda, a la vista y en voz baja, que es lo que hace falta saber para elegir
 * otra. «Borrar la última» sale en cuanto hay algo que borrar.
 *
 * Quien la monta pone el sonido (`onOir`) y corrige: pasa, por celda escrita, si
 * va bien, y cada una lleva debajo su marca con forma.
 */
export function DictadoRitmico({
  celdas,
  escritas,
  onCambiar,
  pulsos,
  compases = 1,
  onOir,
  corregida = null,
}: {
  /** Las fichas que se ofrecen. */
  readonly celdas: readonly CeldaDeDictado[];
  /** Los ids de lo escrito, en orden; una celda puede ir varias veces. */
  readonly escritas: readonly string[];
  readonly onCambiar: (escritas: readonly string[]) => void;
  /** Negras por compás. */
  readonly pulsos: number;
  readonly compases?: number;
  /** Vuelve a sonar el ritmo. */
  readonly onOir?: () => void;
  readonly corregida?: { readonly buenas: readonly boolean[] } | null;
}) {
  const [aviso, setAviso] = useState('');
  const porId = new Map(celdas.map((celda) => [celda.id, celda]));
  const puestas = escritas.map((id) => porId.get(id)!);
  const capacidad = pulsos * compases;
  const llevas = puestas.reduce((suma, celda) => suma + duracion(celda.golpes), 0);
  const queda = capacidad - llevas;
  const cerrada = corregida !== null;

  const poner = (celda: CeldaDeDictado) => {
    if (duracion(celda.golpes) > queda + 1e-6) {
      setAviso(
        queda <= 1e-6
          ? 'El compás está lleno: borra la última para cambiarla.'
          : `No cabe: queda ${cuantoQueda(queda)}.`,
      );
      return;
    }
    onCambiar([...escritas, celda.id]);
    const ahora = queda - duracion(celda.golpes);
    setAviso(
      ahora <= 1e-6
        ? `${celda.nombre}. Compás lleno.`
        : `${celda.nombre}. Queda ${cuantoQueda(ahora)}.`,
    );
  };

  const borrar = () => {
    const ultima = porId.get(escritas.at(-1)!)!;
    onCambiar(escritas.slice(0, -1));
    setAviso(`Borrada: ${ultima.nombre}.`);
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="hueco flex flex-col items-center gap-3 rounded-lg px-3 py-4">
        <PentagramaDeRitmo
          pulsos={pulsos}
          compases={compases}
          className="w-full"
          celdas={puestas.map((celda, indice) => ({
            golpes: celda.golpes,
            nombre: celda.nombre,
            ...(corregida === null
              ? {}
              : {
                  marca: corregida.buenas[indice] === true ? ('bien' as const) : ('mal' as const),
                }),
          }))}
        />
        {(onOir || (escritas.length > 0 && !cerrada)) && (
          <div className="flex flex-wrap justify-center gap-2">
            {onOir && (
              <Button variant="quiet" tamano="compacto" onClick={onOir}>
                <IconoSonar />
                Oír otra vez
              </Button>
            )}
            {escritas.length > 0 && !cerrada && (
              <Button variant="quiet" tamano="compacto" onClick={borrar}>
                Borrar la última
              </Button>
            )}
          </div>
        )}
      </div>

      <ul aria-label="Figuras" className="flex flex-wrap justify-center gap-2">
        {celdas.map((celda) => (
          <li key={celda.id}>
            <Ficha
              nombre={celda.nombre}
              disabled={cerrada}
              onClick={() => poner(celda)}
              className="text-text min-w-16"
            >
              <FiguraRitmica golpes={celda.golpes} className="h-12 w-auto" />
            </Ficha>
          </li>
        ))}
      </ul>

      <p role="status" className="text-text-muted text-center">
        {cerrada ? '' : aviso}
      </p>
    </div>
  );
}
