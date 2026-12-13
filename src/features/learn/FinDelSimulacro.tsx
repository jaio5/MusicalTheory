'use client';

import Link from 'next/link';
import { useEffect, useRef, type ReactNode } from 'react';

import { cifraCorta } from '@core/cifras';
import {
  findUnit,
  keyName,
  PARA_APROBAR,
  type NotaDelSimulacro,
  type Notacion,
  type Simulacro,
} from '@core/music';
import { useNumeracion } from '@state/numeracion';
import { Disclosure } from '@ui/Disclosure';

import { comoSeLee, laBuena, tituloDelPaso } from './pasos/respuesta';

/** «A, B y C»: una lista dicha, con «y» antes de la última. */
function enLista(textos: readonly string[]): string {
  return textos.length === 1 ? textos[0]! : `${textos.slice(0, -1).join(', ')} y ${textos.at(-1)!}`;
}

/**
 * Lo que diría la prueba con estas notas, con palabras: si la parte de Lenguaje
 * Musical se aprobaría y, si no, qué parte lo impide y por qué (adr/0175).
 */
function loQueDiria({ media, prueba }: NotaDelSimulacro): string {
  const { seAprobaria, porDebajo, sinNota } = prueba;
  if (seAprobaria === true) {
    return `En la prueba, con estas notas la parte de Lenguaje Musical se aprobaría: la media llega a ${PARA_APROBAR.media} y ninguna parte baja de ${PARA_APROBAR.cadaParte}.`;
  }
  if (seAprobaria === null) {
    const una = sinNota.length === 1;
    return `En la prueba cuentan las cuatro partes, y ${una ? 'una se quedó' : 'algunas se quedaron'} sin hacer: ${enLista(sinNota.map((parte) => parte.nombre))}. Sin ${una ? 'ella' : 'ellas'} no se puede decir si se aprobaría.`;
  }
  // Si no se aprobaría, alguna parte tiene nota, y con ella hay media.
  const llega = media! >= PARA_APROBAR.media;
  if (porDebajo.length === 0) {
    return `En la prueba, con estas notas la parte de Lenguaje Musical no se aprobaría: ninguna parte baja de ${PARA_APROBAR.cadaParte}, pero la media no llega a ${PARA_APROBAR.media}.`;
  }
  const bajan = `aquí ${porDebajo.length === 1 ? 'baja' : 'bajan'} ${enLista(
    porDebajo.map((parte) => `${parte.nombre} (${cifraCorta(parte.nota!)})`),
  )}`;
  return `En la prueba, con estas notas la parte de Lenguaje Musical no se aprobaría${
    llega ? `, aunque la media llegue a ${PARA_APROBAR.media}` : ''
  }: ninguna parte puede bajar de ${PARA_APROBAR.cadaParte}, y ${bajan}${
    llega ? '' : `, y la media tampoco llega a ${PARA_APROBAR.media}`
  }.`;
}

/**
 * El final del simulacro: la nota de cada parte, qué falló, a qué unidades volver
 * y lo que diría la prueba (adr/0167, adr/0175).
 *
 * **Sin escena, sin XP y sin medalla**: es una práctica, y celebrarlo como una
 * lección lo haría pasar por otra cosa. La nota es la de la prueba —de 0 a 10, con
 * su decimal, puntuada como en el CPM de Elche— y **al final se dice con palabras
 * si la parte de Lenguaje Musical se aprobaría** y, si no, qué parte lo impide y
 * por qué: una media de 5 no basta con una parte por debajo de 4. Es lo que diría
 * la prueba, no un veredicto: no se guarda ni coloca a nadie. Lo que importa está
 * en medio: **por dónde flojeas y a qué unidad del camino ir**.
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
  // Lo fallado se lee con las octavas como las cuente cada uno (adr/0177).
  const numeracion = useNumeracion();
  const en = (texto: string) => comoSeLee(texto, notacion, numeracion);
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
            : 'La media de las cuatro partes, puntuadas como en la prueba: el test resta por cada error y en la entonación los acordes pesan un 40 %.'}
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
                      : parte.nota >= PARA_APROBAR.cadaParte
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
              {parte.apartados.length > 0 && (
                <p className="text-text-muted">
                  {parte.apartados
                    .map(
                      (apartado) =>
                        `${apartado.nombre}, el ${Math.round(apartado.peso * 100)} %: ${
                          apartado.nota === null ? 'sin hacer' : cifraCorta(apartado.nota)
                        }`,
                    )
                    .join(' · ')}
                </p>
              )}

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
                          La buena: {laBuena(paso.ejercicio, notacion, numeracion)}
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

      <div className="flex flex-col gap-2">
        <p className="text-text max-w-prose">{loQueDiria(nota)}</p>
        <p className="text-text-muted max-w-prose">
          Es solo la parte de Lenguaje Musical, el 40 % de la prueba: el otro 60 % es el
          instrumento, que aquí no se mide. Esto no te coloca ni cierra nada.
        </p>
      </div>

      <div className="flex flex-wrap gap-3">{acciones}</div>
    </div>
  );
}
