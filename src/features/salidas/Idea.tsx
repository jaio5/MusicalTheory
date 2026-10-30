'use client';

import Link from 'next/link';
import { lazy, Suspense } from 'react';

import type { KeyMode, PitchClass, StyleId } from '@core/music';
import { Button } from '@ui/Button';
import { Disclosure } from '@ui/Disclosure';

import type { SalidaPropuesta } from './contract';
import { cambioDe, COLORES_EN_LLANO } from './textos';
import type { VistaDeLasIdeas } from './vista';

/** La tablatura y la partitura llegan al elegirlas: pesan, y se entra en cifrados. */
const DibujoDeLaIdea = lazy(() =>
  import('./DibujoDeLaIdea').then((modulo) => ({ default: modulo.DibujoDeLaIdea })),
);

/** Un compás tuyo tal como se mandó, para compararlo con la idea. */
export interface CompasTuyo {
  readonly symbol: string;
  readonly beats: number;
}

export interface IdeaProps {
  readonly propuesta: SalidaPropuesta;
  /** Tu parte tal como se mandó: la fila «Tuya». */
  readonly tuya: readonly CompasTuyo[];
  readonly vista: VistaDeLasIdeas;
  readonly tonalidad: { readonly tonic: PitchClass; readonly mode: KeyMode };
  readonly pulsosPorCompas: number;
  /** El estilo del rasgueo de la tablatura y la partitura. */
  readonly estilo: StyleId;
  /** Si suena esta idea, y por qué compás va de la idea entera (o nulo al arrancar). */
  readonly suena: boolean;
  readonly compas: number | null;
  /** Si suena tu parte desde esta tarjeta. */
  readonly suenaLaTuya: boolean;
  /** Si esta es la que está puesta en la canción. */
  readonly puesta: boolean;
  /**
   * Si su «Usar esta» es **el latón de la pantalla**: el de la primera, que es la
   * que el dominio pone delante por lo que pides, y solo mientras no hay ninguna
   * puesta (adr/0158). Las demás lo llevan en contorno.
   */
  readonly destacada?: boolean;
  /** Lo que ha salido mal al usarla, dicho en la tarjeta. */
  readonly error: string | null;
  /**
   * Si es la idea de ejemplo de quien no tiene el plan: se escucha y se mira, pero
   * no se pone en la canción.
   */
  readonly ejemplo?: boolean;
  readonly onEscuchar: () => void;
  readonly onOirLaTuya: () => void;
  /** Sin ellos en la de ejemplo, que no se pone en la canción. */
  readonly onUsar?: () => void;
  readonly onDeshacer?: () => void;
}

/**
 * Una idea para tu canción, pintada.
 *
 * Arriba lo que se lee sin saber teoría: el título, el consejo y hacia dónde tira.
 * En medio **tu parte y la idea, compás con compás**, con lo que cambia resaltado:
 * comparar es ver las dos filas, no un modo aparte. Abajo, lo que se hace con ella.
 * La teoría no se esconde: va detrás de «Por qué funciona» (adr/0153).
 */
export function Idea({
  propuesta,
  tuya,
  vista,
  tonalidad,
  pulsosPorCompas,
  estilo,
  suena,
  compas,
  suenaLaTuya,
  puesta,
  destacada = false,
  error,
  ejemplo = false,
  onEscuchar,
  onOirLaTuya,
  onUsar,
  onDeshacer,
}: IdeaProps) {
  const { consejo } = propuesta;
  // Dónde empieza cada parte dentro de la idea entera: el compás que suena se
  // cuenta sobre la idea y cada parte numera los suyos desde cero.
  const empiezas: number[] = [];
  let contados = 0;
  for (const seccion of propuesta.sections) {
    empiezas.push(contados);
    contados += seccion.steps.length;
  }

  return (
    <li className="superficie flex flex-col gap-4 p-4">
      <div className="flex flex-col gap-2">
        <h3 className="titular text-text text-lg">{propuesta.title}</h3>
        <p className="text-text">
          {consejo.diagnostico === null ? '' : `${consejo.diagnostico} `}
          {consejo.prueba}
        </p>
        <p className="text-text-muted">{consejo.porque}</p>
        {propuesta.colores.length > 0 && (
          <ul aria-label="Cómo suena comparada con la tuya" className="flex flex-wrap gap-2">
            {propuesta.colores.map((color) => (
              <li
                key={color}
                className="border-border text-text-muted rounded-md border px-2 py-0.5"
              >
                {COLORES_EN_LLANO[color]}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span className="rotulo w-20 shrink-0">Tuya</span>
          <ol aria-label="Tu parte" className="flex flex-wrap gap-1.5">
            {tuya.map((paso, indice) => (
              <li
                key={indice}
                className={`text-text-muted font-display rounded-md px-2 py-1 text-lg ${
                  suenaLaTuya ? 'ring-border-strong ring-1' : ''
                }`}
              >
                {paso.symbol}
              </li>
            ))}
          </ol>
        </div>
        {propuesta.sections.map((seccion, parte) =>
          // Lo tuyo tal cual ya es la fila «Tuya»: repetirlo debajo era leer lo
          // mismo dos veces antes de llegar a lo nuevo.
          seccion.yours ? null : (
            // Por su sitio: el nombre de una parte se puede repetir.
            <div key={parte} className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="rotulo w-20 shrink-0">
                {propuesta.sections.length > 1 ? seccion.name : 'Idea'}
              </span>
              <ol aria-label={`${seccion.name}, en esta idea`} className="flex flex-wrap gap-1.5">
                {seccion.steps.map((step, indice) => {
                  const cambio = cambioDe(step);
                  const sonandoEste = suena && compas === empiezas[parte]! + indice;
                  return (
                    <li
                      key={indice}
                      aria-current={sonandoEste ? 'true' : undefined}
                      className={`font-display rounded-md px-2 py-1 text-lg transition-shadow ${
                        cambio === 'igual' ? 'text-text-muted' : 'bg-brass/20 text-text'
                      } ${sonandoEste ? 'ring-brass-bright ring-2' : ''}`}
                    >
                      {step.symbol}
                      {cambio !== 'igual' && (
                        <span className="sr-only">
                          {cambio === 'nuevo' ? ', nuevo' : ', cambia'}
                        </span>
                      )}
                    </li>
                  );
                })}
              </ol>
            </div>
          ),
        )}
      </div>

      {vista !== 'acordes' && (
        <Suspense
          fallback={
            <p role="status" className="text-text-muted">
              Abriendo la {vista}…
            </p>
          }
        >
          <DibujoDeLaIdea
            steps={propuesta.steps}
            tonic={tonalidad.tonic}
            mode={tonalidad.mode}
            pulsosPorCompas={pulsosPorCompas}
            estilo={estilo}
            vista={vista}
          />
        </Suspense>
      )}

      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap gap-2">
          {/* Escuchar antes que ponerla: comparar tres ideas leyéndolas cuesta, y
              para cuando has oído la tercera se te ha olvidado la primera. */}
          <Button variant="quiet" tamano="compacto" onClick={onEscuchar}>
            {suena ? 'Parar' : 'Escuchar'}
          </Button>
          <Button variant="quiet" tamano="compacto" onClick={onOirLaTuya}>
            {suenaLaTuya ? 'Parar la mía' : 'Oír la mía'}
          </Button>
        </div>
        {ejemplo ? null : puesta ? (
          <p className="text-tube-bright flex flex-wrap items-center gap-2 font-medium">
            Puesta en tu canción.
            <Button variant="quiet" tamano="compacto" onClick={onDeshacer}>
              Deshacer
            </Button>
          </p>
        ) : (
          // **Un latón por pantalla, no uno por tarjeta** (adr/0142, adr/0158): tres
          // rellenos seguidos son tres acciones principales, o sea ninguna. Lleva
          // el latón la que va delante; las demás, el mismo botón en contorno.
          <Button
            variant={destacada ? 'primary' : 'quiet'}
            tamano="compacto"
            onClick={onUsar}
            className="max-sm:w-full sm:self-start"
          >
            Usar esta
          </Button>
        )}
        {error !== null && (
          <p role="alert" className="text-oxblood-bright font-medium">
            {error}
          </p>
        )}
      </div>

      <Disclosure summary="Por qué funciona">
        <div className="flex flex-col gap-2 pt-2">
          <p className="text-text">{propuesta.nombre}.</p>
          <p className="text-text-muted">{propuesta.why}</p>
          {/* En otra pestaña: las ideas no se guardan, e ir a la unidad en esta
              tiraría las que ya están pedidas (adr/0136). */}
          {consejo.unidad !== null && (
            <p className="text-text-muted">
              Lo explica la unidad{' '}
              <Link
                href={`/aprender/${consejo.unidad.id}`}
                target="_blank"
                rel="noopener"
                className="enlace"
              >
                {consejo.unidad.title}
              </Link>
              , en otra pestaña.
            </p>
          )}
        </div>
      </Disclosure>
    </li>
  );
}
