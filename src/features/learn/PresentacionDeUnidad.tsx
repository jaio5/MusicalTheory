'use client';

import type { Presentacion } from '@core/music';
import { Button } from '@ui/Button';

/**
 * Lo primero que se ve de una unidad: de qué va y qué va a entrar.
 *
 * Se entraba directo a la teoría con las preguntas debajo, sin saber hacia dónde
 * iba nada. Una clase no empieza así: el profesor dice primero qué se va a ver
 * hoy, y así cada explicación cae en un sitio que ya estaba preparado. Y la
 * lista no es decorativa: `contenidos` es lo que luego se pregunta
 * (`core/music/presentaciones.ts`), así que leerla es saber de antemano qué se va a
 * poner a prueba.
 *
 * **Sin tarjeta, sin título y sin rótulo** (adr/0142, adr/0146). La tarjeta
 * enmarcaba un texto que no se compara con nada; el título repetía el de la
 * cabecera, a dos dedos; y «En esta unidad» encima de una lista que no puede ser
 * otra cosa. Queda lo que se lee, en ancho de lectura, y el botón.
 *
 * **No pide tonalidad.** Lo que dice es texto fijo del temario, y lo de después
 * se escribe con los acordes de la tuya o, si no hay, de Do mayor: obligar a
 * elegir una antes de saber de qué va la unidad era pedir una decisión a ciegas
 * a quien venía a aprender qué es una nota
 * ([adr/0109](../../../docs/adr/0109-lo-que-se-da-por-hecho-al-empezar.md)).
 */
export function PresentacionDeUnidad({
  presentacion,
  queViene,
  onEmpezar,
  atajo,
}: {
  readonly presentacion: Presentacion;
  /**
   * Qué pasa después de leer esto, en una frase, **solo si no se ve venir**: que
   * va a sonar, o que se abre el micrófono. Que a la teoría le siguen preguntas
   * lo dice ya la fila de momentos.
   */
  readonly queViene?: string;
  readonly onEmpezar: () => void;
  /** La segunda salida, para quien ya la conoce. */
  readonly atajo?: { readonly etiqueta: string; readonly onClick: () => void };
}) {
  return (
    <div className="max-w-prose">
      <p className="text-text text-base leading-relaxed">{presentacion.resumen}</p>

      <ul className="marker:text-text-muted mt-4 list-disc space-y-1.5 pl-5">
        {presentacion.contenidos.map((contenido) => (
          <li key={contenido} className="text-text text-base leading-snug">
            {contenido}
          </li>
        ))}
      </ul>
      {queViene !== undefined && (
        <p className="text-text-muted mt-4 text-base leading-relaxed">{queViene}</p>
      )}

      <div className="mt-6 flex flex-wrap items-center gap-2">
        <Button onClick={onEmpezar}>Empezar</Button>
        {atajo !== undefined && (
          <Button variant="quiet" onClick={atajo.onClick}>
            {atajo.etiqueta}
          </Button>
        )}
      </div>
    </div>
  );
}
