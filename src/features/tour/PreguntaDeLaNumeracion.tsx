'use client';

import { A4_MIDI, conOctava, midiToOctave, NUMERACIONES, nombreDeNota } from '@core/music';
import { useNotacion } from '@state/notacion';
import { elegirNumeracion, useNumeracion } from '@state/numeracion';
import { Chip } from '@ui/Chip';

/** La octava del La del diapasón, en la de dentro: la científica. */
const OCTAVA_DEL_DIAPASON = midiToOctave(A4_MIDI);

/**
 * Lo que se pregunta al empezar: cómo se numeran las octavas
 * ([adr/0177](../../../docs/adr/0177-la-octava-se-escribe-como-elija-quien-toca.md)).
 *
 * Va dentro de la tarjeta de bienvenida y **no bloquea**: la de conservatorio sale
 * marcada desde el principio, así que «Siguiente» o «Saltar el recorrido» la dejan
 * puesta sin haber pulsado nada. Elegir se guarda al momento; no hay «Aceptar».
 *
 * Cada opción lleva su ejemplo —el mismo La, escrito como lo escribe esa
 * numeración y en la notación elegida— y para quién es, que es lo que hace falta
 * para elegir sin saber de qué va: quien viene del conservatorio reconoce el La3, y
 * quien aprendió con libros en inglés, el La4. Son `Chip` de respuesta, como las
 * opciones de una pregunta: se eligen a un metro.
 */
export function PreguntaDeLaNumeracion() {
  const numeracion = useNumeracion();
  const notacion = useNotacion();
  const la = nombreDeNota('A', notacion);

  return (
    <div role="group" aria-label="Cómo se numeran las octavas" className="mt-3 flex flex-col gap-2">
      {NUMERACIONES.map((opcion) => (
        <Chip
          key={opcion.id}
          tone="opcion"
          tamano="grande"
          pressed={numeracion === opcion.id}
          onClick={() => elegirNumeracion(opcion.id)}
          className="w-full"
        >
          <span className="flex w-full flex-col items-start gap-0.5 text-left">
            <span className="font-semibold">
              {opcion.nombre}: el La de 440 Hz es{' '}
              <span className="font-mono">{conOctava(la, OCTAVA_DEL_DIAPASON, opcion.id)}</span>
            </span>
            <span className="text-text-muted font-normal">{opcion.paraQuien}</span>
          </span>
        </Chip>
      ))}
    </div>
  );
}
