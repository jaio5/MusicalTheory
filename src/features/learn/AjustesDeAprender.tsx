'use client';

import type { PlanId } from '@core/billing';
import {
  A4_MIDI,
  NOTACIONES,
  NUMERACIONES,
  conOctava,
  midiToOctave,
  nombreDeNota,
  type Notacion,
  type Numeracion,
  type Progress,
} from '@core/music';
import { useAvisosSonoros } from '@state/avisos-sonoros';
import { elegirNotacion, useNotacion } from '@state/notacion';
import { elegirNumeracion, useNumeracion } from '@state/numeracion';
import { volverAVerElRecorrido } from '@state/recorrido';
import { Segmentado } from '@ui/Segmentado';

import { StartPicker } from './StartPicker';

/**
 * **Los ajustes de aprender, aparte del día** (adr/0203).
 *
 * Iban en la hoja del día, entre la meta y las medallas, y en un portátil la
 * hoja era una columna siempre abierta: siete mandos a la vista para cosas que
 * se eligen una vez. Ahora se abren desde su botón, «Ajustes», junto a la
 * píldora del día: por dónde se empieza, cómo se escriben las notas, cómo se
 * numeran las octavas, si la lección suena y volver a ver el recorrido.
 */
export function AjustesDeAprender({
  progress,
  plan,
  onChooseStart,
}: {
  readonly progress: Progress;
  readonly plan: PlanId;
  readonly onChooseStart: (courseId: string | null) => void;
}) {
  const notacion = useNotacion();
  const numeracion = useNumeracion();
  const avisos = useAvisosSonoros();

  return (
    <div className="flex flex-col gap-6 px-3 py-4">
      <StartPicker progress={progress} plan={plan} onChange={onChooseStart} />

      {/* **Lo que se ajusta una vez**: cómo se escriben las notas (adr/0163),
          cómo se numeran las octavas (adr/0177) y si la lección suena
          (adr/0159). Los tres son de este aparato, no de la cuenta, y se aplican
          en toda la aplicación. Las octavas se preguntan al empezar, en la
          bienvenida, y la bienvenida dice que se cambian aquí. */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <p className="text-text">Las notas</p>
          <Segmentado<Notacion>
            etiqueta="Cómo se escriben las notas"
            valor={notacion}
            onCambiar={elegirNotacion}
            opciones={NOTACIONES.map((una) => ({ valor: una.id, texto: una.nombre }))}
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <p className="text-text">Las octavas</p>
          <Segmentado<Numeracion>
            etiqueta="Cómo se numeran las octavas"
            valor={numeracion}
            onCambiar={elegirNumeracion}
            opciones={NUMERACIONES.map((una) => ({
              valor: una.id,
              // El ejemplo es el La de 440 Hz, escrito como lo escribe cada una.
              texto: `${una.nombre} (${conOctava(nombreDeNota('A', notacion), midiToOctave(A4_MIDI), una.id)})`,
              title: una.paraQuien,
            }))}
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <p className="text-text">Sonidos de la lección</p>
          <Segmentado<'si' | 'no'>
            etiqueta="Sonidos de la lección"
            valor={avisos.encendidos ? 'si' : 'no'}
            onCambiar={(valor) => avisos.cambiar(valor === 'si')}
            opciones={[
              { valor: 'si', texto: 'Con sonido' },
              { valor: 'no', texto: 'Sin sonido' },
            ]}
          />
        </div>
      </div>

      {/* **El recorrido se vuelve a ver desde aquí**, como enlace de texto al pie:
          se usa una vez, y con forma de botón competía con la acción. Lleva
          `data-recorrido` para que el foco vuelva aquí al acabar. */}
      <button
        type="button"
        onClick={volverAVerElRecorrido}
        data-recorrido="volver"
        className="text-text-muted hover:text-brass-bright decoration-border-strong hover:decoration-brass-bright min-h-tap self-start underline underline-offset-4 transition-colors"
      >
        Ver otra vez el recorrido
      </button>
    </div>
  );
}
