'use client';

import { Button } from '../Button';
import { Marca, type MarcaTono } from '../Marca';
import { PentagramaDeRitmo, type CeldaDeRitmo } from '../Pentagrama';

/** Por dónde va la toma: antes, en el compás de entrada, pulsando, o acabada. */
export type FaseDelRitmo = 'quieto' | 'entrada' | 'tomando' | 'hecho';

/** Cómo entró un golpe, ya juzgado por quien la monta. */
export interface GolpeCorregido {
  readonly juicio: 'a-tiempo' | 'pronto' | 'tarde' | 'falta';
  /** Cuánto se apartó, en ms; nulo si no se pulsó. */
  readonly desvio: number | null;
}

const COMO_ENTRO: Readonly<
  Record<GolpeCorregido['juicio'], { readonly texto: string; readonly tono: MarcaTono }>
> = {
  'a-tiempo': { texto: 'a tiempo', tono: 'entra' },
  pronto: { texto: 'pronto', tono: 'color' },
  tarde: { texto: 'tarde', tono: 'color' },
  falta: { texto: 'no entró', tono: 'fuera' },
};

/**
 * Leer un ritmo pulsándolo: el ritmo escrito arriba, las luces del pulso y una
 * tecla grande para pulsar.
 *
 * **Pulsar es al bajar el dedo**, no al soltarlo: un clic se dispara al levantar,
 * y entre bajar y levantar van cien milisegundos que desplazarían toda la toma.
 * Por eso la tecla avisa en `pointerdown`, y la barra espaciadora la escucha
 * quien la monta, en la ventana, con `keydown`.
 *
 * Corregida, cada golpe dice cómo entró —a tiempo, pronto, tarde o que no entró—
 * con su marca de forma y su texto, que el color solo no basta. La región que
 * avisa calla durante la toma: hablar encima del metrónomo estorbaría más que
 * ayudar, y lo que hay que oír es el clic.
 */
export function PulsarElRitmo({
  celdas,
  pulsosPorCompas,
  negrasPorCompas,
  cambios,
  compuestos,
  compases,
  fase,
  pulso,
  pulsadas,
  onEmpezar,
  onPulsar,
  onOtraVez,
  golpes = null,
}: {
  readonly celdas: readonly CeldaDeRitmo[];
  /** Los que cuenta el metrónomo: las luces. */
  readonly pulsosPorCompas: number;
  /** Lo que mide el compás escrito, en negras: tres en un seis por ocho. */
  readonly negrasPorCompas: number;
  /** Si cambia de compás, las negras de cada uno: el dibujo pone la cifra donde cambia. */
  readonly cambios?: readonly number[] | undefined;
  /** De esos compases, cuáles son compuestos: su cifra va sobre 8. */
  readonly compuestos?: readonly boolean[] | undefined;
  readonly compases: number;
  readonly fase: FaseDelRitmo;
  /** El pulso que suena ahora dentro del compás, de 0 en adelante, o nulo. */
  readonly pulso: number | null;
  readonly pulsadas: number;
  readonly onEmpezar: () => void;
  readonly onPulsar: () => void;
  /** Volver a hacerla antes de comprobar; sin él, ya no se repite. */
  readonly onOtraVez?: (() => void) | undefined;
  /** Corregida: cómo entró cada golpe. */
  readonly golpes?: readonly GolpeCorregido[] | null;
}) {
  const sonando = fase === 'entrada' || fase === 'tomando';
  return (
    <div className="flex flex-col gap-5">
      <div className="hueco flex flex-col items-center gap-3 rounded-lg px-3 py-4">
        <PentagramaDeRitmo
          celdas={celdas}
          pulsos={negrasPorCompas}
          cambios={cambios}
          compuestos={compuestos}
          compases={compases}
          className="w-full"
        />
        <div aria-hidden className="flex items-center gap-3">
          <span className="rotulo w-20 text-right">
            {fase === 'entrada' ? 'Entrada' : fase === 'tomando' ? 'Ahora' : ''}
          </span>
          {Array.from({ length: pulsosPorCompas }, (_, indice) => (
            <span
              key={indice}
              data-pulso={indice}
              className={`size-3 rounded-full ${
                sonando && pulso === indice
                  ? indice === 0
                    ? 'bg-brass-bright'
                    : 'bg-tube-bright'
                  : 'bg-border'
              }`}
            />
          ))}
          <span className="w-20" />
        </div>
      </div>

      {fase === 'quieto' ? (
        <Button className="self-center" onClick={onEmpezar}>
          Empezar
        </Button>
      ) : sonando ? (
        <button
          type="button"
          className="superficie-alta text-text min-h-32 w-full cursor-pointer touch-manipulation rounded-md text-lg font-semibold select-none active:translate-y-px"
          onPointerDown={(evento) => {
            evento.preventDefault();
            onPulsar();
          }}
        >
          Pulsa aquí o la barra espaciadora
        </button>
      ) : null}

      {golpes !== null && (
        <ol aria-label="Cómo entró cada golpe" className="flex flex-wrap justify-center gap-2">
          {golpes.map((golpe, indice) => (
            <li
              key={indice}
              className="superficie text-text flex items-center gap-2 rounded-md px-3 py-2"
            >
              <Marca tono={COMO_ENTRO[golpe.juicio].tono} />
              <span>
                {indice + 1}: {COMO_ENTRO[golpe.juicio].texto}
                {golpe.desvio !== null && golpe.juicio !== 'a-tiempo' && (
                  <span className="text-text-muted tabular-nums">
                    {' '}
                    ({golpe.desvio > 0 ? '+' : '−'}
                    {Math.abs(Math.round(golpe.desvio))} ms)
                  </span>
                )}
              </span>
            </li>
          ))}
        </ol>
      )}

      {fase === 'hecho' && onOtraVez !== undefined && (
        <Button variant="quiet" className="self-center" onClick={onOtraVez}>
          Otra vez
        </Button>
      )}

      <p
        role="status"
        aria-live={sonando ? 'off' : 'polite'}
        className="text-text-muted text-center"
      >
        {fase === 'quieto'
          ? 'Suena un compás de entrada y luego pulsas cada nota del ritmo.'
          : fase === 'hecho'
            ? `Hecho: ${pulsadas} ${pulsadas === 1 ? 'pulsación' : 'pulsaciones'}.`
            : ''}
      </p>
    </div>
  );
}
