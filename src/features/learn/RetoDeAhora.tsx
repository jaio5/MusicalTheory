'use client';

import Link from 'next/link';
import { useEffect, useId, useMemo } from 'react';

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
import { cerrarAlSalirElFoco } from '@ui/cerrar-al-salir-el-foco';

/**
 * **El reto de ahora**, en una píldora de la barra de componer (adr/0195,
 * adr/0202).
 *
 * Quien abre componer sin saber música ve qué hacer ahora y nada más: el título
 * del reto, y al abrirlo qué hacer, una pista y los ocho en orden. Se supera
 * haciéndolo —la condición la mira el dominio con la canción (`retosCumplidos`)—
 * y al superarlo se dice, en verde, y se pasa al siguiente.
 *
 * **Una píldora y no una franja**: era una línea entera encima de la canción, y
 * la hoja la quiere para compases. Dice cuántos van, con su anillo, y lo que se
 * abre es un `popover` (adr/0065). La enhorabuena flota debajo sin empujar nada.
 * Con los ocho conseguidos la píldora se va y queda solo el aviso del último.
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
  const idPanel = useId();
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
    <div className={ahora === null && aviso === null ? '' : 'relative flex shrink-0 items-center'}>
      {ahora !== null && (
        <section aria-label="El reto de ahora" className="flex" data-reto={ahora.id}>
          <button
            type="button"
            popoverTarget={idPanel}
            aria-label={`Reto ${numero} de ${RETOS.length}: ${ahora.titulo}`}
            className="border-border bg-surface-raised text-text canto hover:text-brass-bright min-h-tap inline-flex cursor-pointer items-center gap-2 rounded-md border px-3 text-sm font-semibold whitespace-nowrap transition-colors active:translate-y-[2px]"
          >
            <AnilloDeRetos hechos={numero - 1} />
            {/* En un teléfono la píldora comparte fila con las cuatro pestañas:
                se queda en el anillo y la cuenta. El nombre entero —«Reto 1 de 8:
                Afina la guitarra»— va en el `aria-label`, que empieza por lo que
                se ve (WCAG 2.5.3). */}
            <span className="max-sm:hidden">
              Reto {numero} de {RETOS.length}
            </span>
            <span className="sm:hidden">
              {numero}/{RETOS.length}
            </span>
          </button>
          <div
            id={idPanel}
            popover="auto"
            // Lleva velo y parece modal: si el tabulador se sale, se cierra.
            onBlur={cerrarAlSalirElFoco}
            className="superficie-alta text-text backdrop:bg-night/50 m-auto max-h-[calc(100dvh-2rem)] w-[min(44rem,calc(100vw-2rem))] overflow-y-auto p-4"
          >
            <div className="barra-arriba:grid-cols-[minmax(0,1fr)_auto] grid gap-x-10 gap-y-4">
              <div className="flex flex-col gap-3">
                <h2 className="titulo-apartado">{ahora.titulo}</h2>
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
          </div>
        </section>
      )}
      {/* **La enhorabuena flota debajo de la píldora**, como el aviso de un logro
          en un juego: no empuja la hoja ni ocupa una franja. En un teléfono va
          de lado a lado bajo las dos barras: anclada a la píldora, que allí
          queda en medio de la fila, se salía por la izquierda. Durante una toma
          se calla, que ahí lo que importa es el compás. */}
      {aviso !== null && !enLaToma && (
        <div className="superficie-alta z-20 flex items-center gap-3 py-1 pr-2 pl-3 max-sm:fixed max-sm:inset-x-3 max-sm:top-32 max-sm:justify-between sm:absolute sm:top-full sm:right-0 sm:mt-2 sm:w-max sm:max-w-[26rem]">
          <Aviso mensaje={aviso} tono="hecho" className="py-2" />
          <Chip onClick={olvidarElRecien} tone="quiet" tamano="compacto">
            Vale
          </Chip>
        </div>
      )}
    </div>
  );
}

/**
 * Cuántos van, dibujado: el anillo que se llena. Es adorno —el número lo dice
 * el texto de al lado—, y por eso va callado.
 */
function AnilloDeRetos({ hechos }: { readonly hechos: number }) {
  const vuelta = 2 * Math.PI * 8;
  return (
    <svg viewBox="0 0 22 22" aria-hidden="true" className="size-5 shrink-0 -rotate-90">
      <circle cx="11" cy="11" r="8" fill="none" strokeWidth="4" className="stroke-border" />
      <circle
        cx="11"
        cy="11"
        r="8"
        fill="none"
        strokeWidth="4"
        strokeLinecap="round"
        strokeDasharray={`${(hechos / RETOS.length) * vuelta} ${vuelta}`}
        className="stroke-brass"
      />
    </svg>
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
