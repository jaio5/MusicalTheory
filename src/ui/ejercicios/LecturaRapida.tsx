'use client';

import { useEffect, useState } from 'react';

import {
  lugarDelPaso,
  pasoEnElPentagrama,
  type Clave,
  type Letter,
  type NotaEscrita,
} from '@core/music';

import { Button } from '../Button';
import { Chip } from '../Chip';
import { Pentagrama } from '../Pentagrama';
import { useAtajosNumericos } from './use-atajos';

const LETRAS: readonly Letter[] = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];

/** Fuera del componente: una flecha nueva en cada render rehacía el reloj. */
const relojDeVerdad = () => performance.now();

/** Los segundos como se dicen: «18,4 s». */
function enSegundos(ms: number): string {
  return `${(ms / 1000).toLocaleString('es', { maximumFractionDigits: 1, minimumFractionDigits: 1 })} s`;
}

/**
 * Leer deprisa: las notas salen una tras otra y se nombran entre las siete.
 *
 * **Sin vidas**: una mal no corta nada; se dice cuál era y sale la siguiente. Al
 * acabar se da **la marca** —cuántas bien y en cuánto— junto al objetivo, y se ven
 * todas en el pentagrama con su marca. El reloj empieza al pulsar «Empezar» y no
 * antes, que leer las instrucciones no es leer notas.
 *
 * Del 1 al 7 en el teclado, en el orden de la escala. Quien no ve el dibujo oye
 * el sitio de cada nota al salir, en la región que avisa, y lo contesta igual que
 * quien mira: contando desde la línea de la clave.
 */
export function LecturaRapida({
  clave,
  notas,
  segundos,
  nombreDe,
  onTerminar,
  onOtraVez,
  corregida = false,
  ahora = relojDeVerdad,
}: {
  readonly clave: Clave;
  readonly notas: readonly NotaEscrita[];
  /** El tiempo del objetivo. */
  readonly segundos: number;
  /** Cómo se dice una letra en la notación elegida: «Do» o «C». */
  readonly nombreDe: (letra: Letter) => string;
  /** Al nombrar la última: lo elegido y lo que se tardó. */
  readonly onTerminar: (letras: readonly Letter[], ms: number) => void;
  /** Para volver a empezar antes de comprobar. */
  readonly onOtraVez: () => void;
  /** Ya comprobada: no se repite. */
  readonly corregida?: boolean;
  readonly ahora?: () => number;
}) {
  const [inicio, setInicio] = useState<number | null>(null);
  const [letras, setLetras] = useState<readonly Letter[]>([]);
  const [tardado, setTardado] = useState<number | null>(null);
  const [reloj, setReloj] = useState(0);
  const [aviso, setAviso] = useState('');
  const leyendo = inicio !== null && tardado === null;
  const actual = letras.length;

  useEffect(() => {
    if (!leyendo) {
      return;
    }
    const tic = setInterval(() => setReloj(ahora() - inicio), 100);
    return () => clearInterval(tic);
  }, [leyendo, inicio, ahora]);

  const lugar = (indice: number) => lugarDelPaso(pasoEnElPentagrama(notas[indice]!, clave));

  const empezar = () => {
    setInicio(ahora());
    setLetras([]);
    setTardado(null);
    setReloj(0);
    setAviso(`Nota 1 de ${notas.length}: ${lugar(0)}.`);
  };

  const nombrar = (letra: Letter) => {
    const nuevas = [...letras, letra];
    setLetras(nuevas);
    const buena = notas[actual]!.letter;
    const dicho = letra === buena ? 'Bien.' : `Era ${nombreDe(buena)}.`;
    if (nuevas.length === notas.length) {
      const ms = ahora() - inicio!;
      setTardado(ms);
      setAviso(`${dicho} Hecho.`);
      onTerminar(nuevas, ms);
      return;
    }
    setAviso(`${dicho} Nota ${nuevas.length + 1} de ${notas.length}: ${lugar(nuevas.length)}.`);
  };

  useAtajosNumericos(LETRAS.length, leyendo, (indice) => nombrar(LETRAS[indice]!));

  const aciertos = letras.filter((letra, sitio) => letra === notas[sitio]!.letter).length;

  return (
    <div className="flex flex-col gap-5">
      <div className="hueco flex flex-col items-center gap-3 rounded-lg px-3 py-4">
        <div className="flex w-full items-baseline justify-between gap-3">
          <span className="rotulo tabular-nums">
            {tardado === null
              ? `${Math.min(actual + 1, notas.length)} de ${notas.length}`
              : 'Marca'}
          </span>
          <span className="rotulo tabular-nums" aria-hidden>
            {enSegundos(tardado ?? reloj)} de {segundos} s
          </span>
        </div>
        {tardado === null ? (
          <Pentagrama
            pentagrama={{ clave, notas: inicio === null ? [] : [notas[actual]!] }}
            className="w-56"
          />
        ) : (
          <Pentagrama
            pentagrama={{ clave, notas }}
            marcas={notas.map((nota, sitio) => (letras[sitio] === nota.letter ? 'bien' : 'mal'))}
            className="w-full"
          />
        )}
        {tardado !== null && (
          <p className="text-text text-center">
            {aciertos} de {notas.length} bien, en {enSegundos(tardado)}. El objetivo: {notas.length}{' '}
            en {segundos} s.
          </p>
        )}
      </div>

      {inicio === null ? (
        <Button className="self-center" onClick={empezar}>
          Empezar
        </Button>
      ) : leyendo ? (
        <div
          role="group"
          aria-label="Qué nota es"
          className="grid grid-cols-4 gap-2 sm:grid-cols-7"
        >
          {LETRAS.map((letra, indice) => (
            <Chip
              key={letra}
              tone="opcion"
              tamano="grande"
              atajo={String(indice + 1)}
              onClick={() => nombrar(letra)}
              className="w-full"
            >
              {nombreDe(letra)}
            </Chip>
          ))}
        </div>
      ) : (
        !corregida && (
          <Button
            variant="quiet"
            className="self-center"
            onClick={() => {
              setInicio(null);
              setLetras([]);
              setTardado(null);
              setAviso('');
              onOtraVez();
            }}
          >
            Otra vez
          </Button>
        )
      )}

      <p role="status" className="sr-only">
        {aviso}
      </p>
    </div>
  );
}
