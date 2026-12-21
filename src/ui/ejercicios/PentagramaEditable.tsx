'use client';

import { useId, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';

import {
  lugarDelPaso,
  notaDelPaso,
  pasoEnElPentagrama,
  type Clave,
  type KeySignature,
  type Letter,
  type NotaEscrita,
} from '@core/music';

import { Button } from '../Button';
import { alterDeLaArmadura, geometriaDelPentagrama, Pentagrama } from '../Pentagrama';

/** Lo que se ve de arriba abajo: dos líneas adicionales por cada lado, y no salta. */
const RANGO = { abajo: -5, arriba: 13 } as const;
/** Cada casilla, a lo ancho: con 44 px de dedo y algo de aire. */
const ANCHO_CASILLA = 48;
const LETRAS: readonly Letter[] = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];

/**
 * Un pentagrama en el que **se escribe**: el dictado melódico.
 *
 * Cada nota es una casilla, y cada casilla es un `spinbutton`: subir y bajar con
 * las flechas es justo lo que es mover una nota por las líneas y los espacios, y
 * así el lector de pantalla dice «Nota 2 de 5, Mi4, en la primera línea» sin
 * inventar nada. Izquierda y derecha cambian de casilla, una letra de la A a la G
 * pone esa nota cerca de la anterior, `+` y `-` la alteran, `0` le quita la
 * alteración y Borrar la quita.
 *
 * Con el dedo, se pulsa la casilla a la altura de la nota, y los botones de
 * debajo —subir, bajar, las alteraciones, borrar— afinan sin tener que acertar a
 * seis píxeles. **Una letra se escribe con lo que dice la armadura**: en Sol
 * mayor, la F es Fa sostenido, y el becuadro la deshace.
 *
 * El nombre de cada nota sí se dice: es lo que has escrito tú, no la respuesta.
 * Corregido, cada casilla lleva su marca con forma —círculo bien, rombo mal— y
 * ya no se puede cambiar.
 */
export function PentagramaEditable({
  clave,
  armadura,
  notas,
  fijas = 0,
  onCambiar,
  nombreDe,
  corregida = null,
  etiquetadaPor,
}: {
  readonly clave: Clave;
  readonly armadura?: KeySignature | undefined;
  /** Una por casilla, o nulo si está vacía. */
  readonly notas: readonly (NotaEscrita | null)[];
  /** Cuántas del principio vienen dadas y no se cambian. */
  readonly fijas?: number;
  readonly onCambiar: (notas: readonly (NotaEscrita | null)[]) => void;
  /** Cómo se dice una nota, en la notación de quien estudia: «Mi4». */
  readonly nombreDe: (nota: NotaEscrita) => string;
  /** Ya comprobada: si cada casilla está bien. */
  readonly corregida?: { readonly buenas: readonly boolean[] } | null;
  readonly etiquetadaPor?: string;
}) {
  const [activa, setActiva] = useState(Math.min(fijas, notas.length - 1));
  const [aviso, setAviso] = useState('');
  const casillas = useRef<(HTMLDivElement | null)[]>([]);
  const idAyuda = useId();
  const cerrada = corregida !== null;
  const pasos = notas.map((nota) => (nota === null ? null : pasoEnElPentagrama(nota, clave)));
  const medidas = geometriaDelPentagrama({
    clave,
    armadura,
    pasos,
    rango: RANGO,
    anchoNota: ANCHO_CASILLA,
  });

  const dicha = (indice: number) => {
    const nota = notas[indice]!;
    return nota === null
      ? 'vacía'
      : `${nombreDe(nota)}, ${lugarDelPaso(pasoEnElPentagrama(nota, clave))}`;
  };

  /** Escribe en una casilla; desde un botón o el dedo, además se dice. */
  const escribir = (indice: number, nota: NotaEscrita | null, decirlo: boolean) => {
    if (cerrada || indice < fijas) {
      return;
    }
    const nuevas = notas.map((otra, sitio) => (sitio === indice ? nota : otra));
    onCambiar(nuevas);
    if (decirlo) {
      setAviso(
        `Nota ${indice + 1}: ${nota === null ? 'borrada' : `${nombreDe(nota)}, ${lugarDelPaso(pasoEnElPentagrama(nota, clave))}`}.`,
      );
    }
  };

  /** La nota natural de un paso, con lo que dice la armadura. */
  const enElPaso = (paso: number): NotaEscrita => {
    const acotado = Math.min(RANGO.arriba - 2, Math.max(RANGO.abajo + 2, paso));
    const natural = notaDelPaso(acotado, clave);
    return { ...natural, alter: alterDeLaArmadura(natural.letter, armadura) };
  };

  /** De dónde sale una nota nueva: la de la casilla, la de antes o el centro. */
  const pasoDeReferencia = (indice: number): number => {
    for (let sitio = indice; sitio >= 0; sitio -= 1) {
      if (pasos[sitio] != null) {
        return pasos[sitio]!;
      }
    }
    return 4;
  };

  const mover = (indice: number, cuanto: number, decirlo: boolean) => {
    const actual = pasos[indice];
    escribir(
      indice,
      enElPaso(actual == null ? pasoDeReferencia(indice) : actual + cuanto),
      decirlo,
    );
  };

  const alterar = (indice: number, alter: number, decirlo: boolean) => {
    const nota = notas[indice];
    if (nota != null) {
      escribir(indice, { ...nota, alter }, decirlo);
    }
  };

  const ponerLetra = (indice: number, letra: Letter) => {
    const desde = pasoDeReferencia(indice);
    // Siete pasos seguidos tienen las siete letras: la más cercana está a tres o menos.
    const paso = [0, -1, 1, -2, 2, -3, 3]
      .map((salto) => desde + salto)
      .find((cerca) => notaDelPaso(cerca, clave).letter === letra)!;
    escribir(indice, enElPaso(paso), false);
  };

  const ir = (indice: number) => {
    const destino = Math.max(0, Math.min(notas.length - 1, indice));
    setActiva(destino);
    casillas.current[destino]?.focus();
  };

  const teclas = (evento: KeyboardEvent<HTMLDivElement>, indice: number) => {
    const tecla = evento.key;
    const acciones: Record<string, () => void> = {
      ArrowUp: () => mover(indice, 1, false),
      ArrowDown: () => mover(indice, -1, false),
      ArrowLeft: () => ir(indice - 1),
      ArrowRight: () => ir(indice + 1),
      Home: () => ir(0),
      End: () => ir(notas.length - 1),
      Backspace: () => escribir(indice, null, false),
      Delete: () => escribir(indice, null, false),
      '+': () => alterar(indice, 1, false),
      '#': () => alterar(indice, 1, false),
      '-': () => alterar(indice, -1, false),
      '0': () => alterar(indice, 0, false),
    };
    const letra = tecla.toUpperCase() as Letter;
    const accion =
      acciones[tecla] ??
      (tecla.length === 1 && LETRAS.includes(letra) ? () => ponerLetra(indice, letra) : undefined);
    if (accion === undefined || evento.altKey || evento.ctrlKey || evento.metaKey) {
      return;
    }
    evento.preventDefault();
    accion();
  };

  const alPulsar = (evento: PointerEvent<HTMLDivElement>, indice: number) => {
    setActiva(indice);
    const caja = evento.currentTarget.getBoundingClientRect();
    if (caja.height > 0) {
      const enY = ((evento.clientY - caja.top) / caja.height) * medidas.altoPentagrama;
      escribir(indice, enElPaso(medidas.pasoEnY(enY)), true);
    }
  };

  const nota = notas[activa];
  const editable = !cerrada && activa >= fijas;

  return (
    <div className="flex flex-col gap-4">
      <div
        className="hueco relative mx-auto w-full rounded-lg px-2 py-3"
        // Hasta casi el doble de su tamaño en una pantalla ancha: a tamaño natural, una
        // cabeza de nota mide doce píxeles.
        style={{ maxWidth: medidas.ancho * 1.8 + 16 }}
      >
        <div className="relative">
          <Pentagrama
            pentagrama={{ clave, notas: [], ...(armadura === undefined ? {} : { armadura }) }}
            huecos={notas}
            seleccion={cerrada ? undefined : activa}
            rango={RANGO}
            anchoNota={ANCHO_CASILLA}
            decorativo
            className="block w-full"
            {...(corregida === null
              ? {}
              : {
                  marcas: notas.map((_, sitio) =>
                    sitio < fijas ? null : corregida.buenas[sitio] === true ? 'bien' : 'mal',
                  ),
                })}
          />
          <div role="group" aria-labelledby={etiquetadaPor} aria-describedby={idAyuda}>
            {notas.map((_, indice) => (
              <div
                key={indice}
                ref={(elemento) => {
                  casillas.current[indice] = elemento;
                }}
                role="spinbutton"
                tabIndex={indice === activa ? 0 : -1}
                aria-label={`Nota ${indice + 1} de ${notas.length}${indice < fijas ? ', dada' : ''}`}
                aria-valuetext={dicha(indice)}
                {...(pasos[indice] == null ? {} : { 'aria-valuenow': pasos[indice] })}
                aria-valuemin={RANGO.abajo + 2}
                aria-valuemax={RANGO.arriba - 2}
                aria-readonly={cerrada || indice < fijas}
                data-casilla={indice}
                className="absolute top-0 cursor-pointer rounded-md -outline-offset-3"
                style={{
                  left: `${((medidas.xNota(indice) - ANCHO_CASILLA / 2) / medidas.ancho) * 100}%`,
                  width: `${(ANCHO_CASILLA / medidas.ancho) * 100}%`,
                  height: `${(medidas.altoPentagrama / medidas.alto) * 100}%`,
                }}
                onFocus={() => setActiva(indice)}
                onKeyDown={(evento) => teclas(evento, indice)}
                onPointerDown={(evento) => alPulsar(evento, indice)}
              />
            ))}
          </div>
        </div>
      </div>

      {!cerrada && (
        <div className="flex flex-wrap justify-center gap-2" aria-label="Escribir la nota">
          <Button variant="quiet" tamano="compacto" onClick={() => ir(activa - 1)}>
            Anterior
          </Button>
          <Button
            variant="quiet"
            tamano="compacto"
            disabled={!editable}
            onClick={() => mover(activa, 1, true)}
          >
            Subir
          </Button>
          <Button
            variant="quiet"
            tamano="compacto"
            disabled={!editable}
            onClick={() => mover(activa, -1, true)}
          >
            Bajar
          </Button>
          {(
            [
              [1, '♯', 'Sostenido'],
              // Solo donde hace falta: con cinco sostenidos o más en la armadura, la
              // sensible del menor ya es un doble sostenido (Fa𝄪 en Sol♯ menor).
              ...(armadura?.accidental === 'sharp' && armadura.letters.length >= 5
                ? ([[2, '𝄪', 'Doble sostenido']] as const)
                : []),
              [-1, '♭', 'Bemol'],
              [0, '♮', 'Becuadro'],
            ] as const
          ).map(([alter, signo, nombre]) => (
            <Button
              key={nombre}
              variant="quiet"
              tamano="compacto"
              disabled={!editable || nota == null}
              aria-label={`${signo}, ${nombre}`}
              onClick={() => alterar(activa, alter, true)}
            >
              <span className="text-xl leading-none">{signo}</span>
            </Button>
          ))}
          <Button
            variant="quiet"
            tamano="compacto"
            disabled={!editable || nota == null}
            onClick={() => escribir(activa, null, true)}
          >
            Borrar
          </Button>
          <Button variant="quiet" tamano="compacto" onClick={() => ir(activa + 1)}>
            Siguiente
          </Button>
        </div>
      )}

      <p id={idAyuda} className="text-text-muted text-center">
        Pulsa en la altura de cada nota, o escribe su letra; con las flechas se sube, se baja y se
        cambia de nota.
      </p>
      <p role="status" className="sr-only">
        {aviso}
      </p>
    </div>
  );
}
