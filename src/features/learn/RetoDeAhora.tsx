'use client';

import Link from 'next/link';
import { useEffect, useMemo } from 'react';

import { RETOS, retoDeAhora, retosCumplidos, type RetoId } from '@core/music';
import { useArrangementStore } from '@state/arrangement-store';
import { useClaqueta } from '@state/claqueta';
import {
  apuntarConseguidos,
  olvidarElRecien,
  useRetosRecien,
  useRetosGuardados,
} from '@state/retos';
import { Chip } from '@ui/Chip';
import { Aviso } from '@ui/Aviso';
import { Disclosure } from '@ui/Disclosure';

/**
 * **El reto de ahora**, en una línea encima de la canción (adr/0195).
 *
 * Quien abre componer sin saber música ve qué hacer ahora y nada más: el título
 * del reto, y al abrirlo qué hacer, una pista y los ocho en orden. Se supera
 * haciéndolo —la condición la mira el dominio con la canción (`retosCumplidos`)—
 * y al superarlo se dice, en verde, y se pasa al siguiente.
 *
 * **Una línea y flotando**, que el banco ya tiene bastantes mandos: lo que se
 * abre va encima de la canción sin empujarla (`Disclosure flotante`, adr/0065).
 * Con los ocho conseguidos la franja se va y queda solo el aviso del último.
 *
 * Lo conseguido se apunta al conseguirlo (`state/retos`), y por eso no se pierde
 * al borrar la canción. **Lo que llega cumplido con la canción guardada se apunta
 * callado**: quien tenía una canción de antes de los retos no tiene que oír seis
 * enhorabuenas seguidas por cosas que hizo hace un mes. La señal es `llegada`, la
 * canción que llegó entera —cargada, abierta de la lista, una copia, la de otra
 * pestaña—: mientras lo que se ve sea esa misma, no se ha hecho nada aquí. Los
 * logros —afinar, tocarla entera— se dicen siempre: llegan de algo que se acaba
 * de hacer.
 */
export function RetoDeAhora() {
  const arrangement = useArrangementStore((state) => state.arrangement);
  const guardado = useRetosGuardados();
  const enLaToma = useClaqueta((estado) => estado.enLaToma);
  const llegada = useArrangementStore((state) => state.llegada);
  const cumplidos = useMemo(
    () => retosCumplidos(arrangement, guardado.logros, guardado.conseguidos),
    [arrangement, guardado],
  );
  const recien = useRetosRecien();
  const aviso = recien === null ? null : fraseDeLoConseguido(recien);

  useEffect(() => {
    const nuevos = [...cumplidos].filter((id) => !guardado.conseguidos.has(id));
    if (nuevos.length === 0) {
      return;
    }
    apuntarConseguidos(
      nuevos,
      arrangement !== llegada || nuevos.every((id) => POR_UN_LOGRO.has(id)),
    );
  }, [arrangement, cumplidos, guardado, llegada]);

  // La enhorabuena es de cuando pasa: al salir de componer se olvida, y no
  // reaparece al volver horas después en la misma pestaña.
  useEffect(() => olvidarElRecien, []);

  const ahora = retoDeAhora(cumplidos);
  const numero = ahora === null ? RETOS.length : RETOS.indexOf(ahora) + 1;

  return (
    <div
      className={
        ahora === null && aviso === null
          ? ''
          : 'border-border flex shrink-0 flex-wrap items-center gap-x-4 border-b px-3'
      }
    >
      {ahora !== null && (
        <section
          aria-label="El reto de ahora"
          className="min-w-0 grow basis-64"
          data-reto={ahora.id}
        >
          <Disclosure
            flotante
            summary={
              <>
                <span className="text-brass-bright">
                  Reto {numero} de {RETOS.length}:
                </span>{' '}
                <span className="text-text">{ahora.titulo}</span>
              </>
            }
          >
            <div className="grid gap-x-10 gap-y-3 p-3 md:grid-cols-[minmax(0,30rem)_auto]">
              <div className="flex flex-col gap-3">
                <p className="text-text">{ahora.que}</p>
                <p className="text-text-muted">{ahora.pista}</p>
                {ahora.id === 'afinar' && (
                  <Link href="/afinar" className="enlace min-h-tap inline-flex items-center">
                    Ir a afinar
                  </Link>
                )}
              </div>
              <ol aria-label="Los retos" className="flex flex-col gap-1">
                {RETOS.map((reto, indice) => (
                  <LineaDelReto
                    key={reto.id}
                    numero={indice + 1}
                    titulo={reto.titulo}
                    estado={estadoDe(reto.id, cumplidos, ahora.id)}
                  />
                ))}
              </ol>
            </div>
          </Disclosure>
        </section>
      )}
      {/* Durante una toma se calla, como los demás avisos de componer: la voz del
          lector sale por el mismo altavoz que el clic, con el micro abierto. */}
      <Aviso mensaje={enLaToma ? null : aviso} tono="hecho" className="py-2" />
      {aviso !== null && !enLaToma && (
        <Chip onClick={olvidarElRecien} tone="quiet" tamano="compacto">
          Vale
        </Chip>
      )}
    </div>
  );
}

const EN_LISTA = new Intl.ListFormat('es', { type: 'conjunction' });

function fraseDeLoConseguido(ids: readonly RetoId[]): string {
  const titulos = RETOS.filter((reto) => ids.includes(reto.id)).map((reto) => reto.titulo);
  return titulos.length === 1
    ? `Reto conseguido: ${titulos[0]}.`
    : `Retos conseguidos: ${EN_LISTA.format(titulos)}.`;
}

/** Los retos que no se ven en la canción: llegan de algo que se acaba de hacer. */
const POR_UN_LOGRO: ReadonlySet<RetoId> = new Set(['afinar', 'tocarla-entera']);

type EstadoDelReto = 'hecho' | 'ahora' | 'luego';

function estadoDe(id: RetoId, cumplidos: ReadonlySet<RetoId>, ahora: RetoId): EstadoDelReto {
  if (cumplidos.has(id)) {
    return 'hecho';
  }
  return id === ahora ? 'ahora' : 'luego';
}

function LineaDelReto({
  numero,
  titulo,
  estado,
}: {
  readonly numero: number;
  readonly titulo: string;
  readonly estado: EstadoDelReto;
}) {
  return (
    <li
      aria-current={estado === 'ahora' ? 'step' : undefined}
      className={`flex items-baseline gap-2 ${
        estado === 'hecho'
          ? 'text-tube-bright'
          : estado === 'ahora'
            ? 'text-text font-medium'
            : 'text-text-muted'
      }`}
    >
      <span aria-hidden="true" className="w-5 shrink-0 text-right tabular-nums">
        {estado === 'hecho' ? '✓' : numero}
      </span>
      <span>
        {titulo}
        {estado === 'hecho' && <span className="sr-only">, conseguido</span>}
      </span>
    </li>
  );
}
