'use client';

import Link from 'next/link';
import { useEffect, useRef, type ReactNode } from 'react';

import { cifraCorta } from '@core/cifras';
import {
  enNotacion,
  findUnit,
  keyName,
  type NotaDelSimulacro,
  type Notacion,
  type Simulacro,
} from '@core/music';
import { Disclosure } from '@ui/Disclosure';

import { laBuena, tituloDelPaso } from './pasos/respuesta';

/**
 * El final del simulacro: la nota de cada parte, qué falló y a qué unidades
 * volver (adr/0167).
 *
 * **Sin escena, sin XP y sin medalla**: es una práctica, y celebrarlo como una
 * lección lo haría pasar por otra cosa. Tampoco dice «aprobado» ni «suspenso»: la
 * nota es la de la prueba —de 0 a 10, con su decimal— y al lado va lo que pide la
 * de verdad, que se aprueba con un cinco. Lo que importa está debajo: **por dónde
 * flojeas y a qué unidad del camino ir**.
 */
export function FinDelSimulacro({
  simulacro,
  nota,
  notacion,
  acciones,
}: {
  readonly simulacro: Simulacro;
  readonly nota: NotaDelSimulacro;
  readonly notacion: Notacion;
  /** «Otro simulacro» y la vuelta al camino, ya montados. */
  readonly acciones: ReactNode;
}) {
  const en = (texto: string) => enNotacion(texto, notacion);
  const tituloRef = useRef<HTMLHeadingElement>(null);
  // Lo último pulsado ya no está: el foco va a la nota, que es lo que ha pasado.
  useEffect(() => {
    tituloRef.current?.focus();
  }, []);

  return (
    <div className="mx-auto my-auto flex w-full max-w-160 flex-col gap-8 px-4 py-8">
      <div className="flex flex-col gap-2">
        <p className="text-text-muted">
          Simulacro en {en(keyName(simulacro.tonic, simulacro.mode))}
        </p>
        <h2
          ref={tituloRef}
          tabIndex={-1}
          className="titular text-fluid-title text-text outline-none"
        >
          {nota.media === null ? (
            'Sin nota'
          ) : (
            <>
              Un <span className="tabular-nums">{cifraCorta(nota.media)}</span> de media
            </>
          )}
        </h2>
        <p className="text-text-muted max-w-prose">
          {nota.media === null
            ? 'No has contestado nada: lo saltado no se puntúa.'
            : 'Cada parte pesa lo mismo y ninguna anula a las demás. En la prueba, la parte de Lenguaje se aprueba con un 5. Esto no te coloca ni cierra nada.'}
        </p>
      </div>

      <ol className="flex flex-col gap-6">
        {nota.partes.map((parte, numero) => {
          return (
            <li key={parte.destreza} className="superficie flex flex-col gap-3 p-4">
              <div className="flex items-baseline justify-between gap-4">
                <h3 className="titulo-apartado">
                  <span className="text-text-muted">{numero + 1}. </span>
                  {parte.nombre}
                </h3>
                <p
                  className={`shrink-0 text-2xl font-semibold tabular-nums ${
                    parte.nota === null
                      ? 'text-text-muted'
                      : parte.nota >= 5
                        ? 'text-tube-bright'
                        : 'text-oxblood-bright'
                  }`}
                >
                  {parte.nota === null ? '—' : cifraCorta(parte.nota)}
                </p>
              </div>
              <p className="text-text-muted">
                {parte.contestados === 0
                  ? 'Sin hacer: la saltaste.'
                  : `${parte.aciertos} de ${parte.contestados} bien${
                      parte.contestados < parte.total
                        ? `; ${parte.total - parte.contestados} sin hacer`
                        : ''
                    }.`}
              </p>

              {parte.fallados.length > 0 && (
                <Disclosure
                  summary={
                    parte.fallados.length === 1
                      ? 'Lo que falló: 1'
                      : `Lo que falló: ${parte.fallados.length}`
                  }
                >
                  <ul className="mt-2 flex flex-col gap-3">
                    {parte.fallados.map((paso) => (
                      <li key={paso.id}>
                        <p className="text-text">{en(tituloDelPaso(paso))}</p>
                        <p className="text-text-muted">
                          La buena: {laBuena(paso.ejercicio, notacion)}
                        </p>
                      </li>
                    ))}
                  </ul>
                </Disclosure>
              )}

              {parte.unidades.length > 0 && (
                <div className="flex flex-col gap-1">
                  <p className="text-text">Para mejorarla, vuelve a</p>
                  <ul className="flex flex-col">
                    {parte.unidades.map((unitId) => (
                      <li key={unitId}>
                        <Link
                          href={`/aprender/${unitId}`}
                          className="enlace min-h-tap inline-flex items-center"
                        >
                          {en(findUnit(unitId)!.unit.title)}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </li>
          );
        })}
      </ol>

      <div className="flex flex-wrap gap-3">{acciones}</div>
    </div>
  );
}
