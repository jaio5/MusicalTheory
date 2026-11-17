'use client';

/**
 * La tablatura del punteo, **dentro del mismo dibujo que la partitura**.
 *
 * Va debajo del pentagrama, con un tramo de seis líneas por sistema, y cada
 * número cae en la misma `x` que la cabeza de su nota, como en Guitar Pro. Para
 * eso no puede ser un dibujo aparte: la partitura se parte en sistemas, se
 * justifica a su caja y se escala, y una tab con su propia cuenta de anchos se
 * desalinearía en cuanto la partitura cambiara de reparto. Aquí solo se pinta;
 * dónde cae cada pulso lo decide `Staff`, y qué cuerda y qué traste,
 * `tabDelPunteo` en `core/instrument`.
 *
 * Por eso tampoco es `ui/Tablatura`: aquella cuenta sus compases a su manera y
 * dibuja rasgueos con flechas y cejillas. Lo que se comparte es la manera de
 * pintar —la primera cuerda arriba, las cuerdas **cortadas detrás de cada
 * número** en vez de tapadas con un fondo, la mono a trece— para que las dos
 * tablaturas de la aplicación se lean igual.
 *
 * **Es decoración para el lector de pantalla** (`aria-hidden`): cada nota del
 * pentagrama ya dice su cuerda y su traste en su etiqueta, y repetirlo aquí
 * sería oír cada nota dos veces.
 */

/** Lo que hay entre dos cuerdas: el de `ui/Tablatura`. */
export const ENTRE_CUERDAS = 15;

/** El aire entre el pentagrama y la primera cuerda: cabe «Capo N» encima. */
const ARRIBA = 30;

/** Lo que queda debajo de la sexta antes del sistema siguiente. */
const ABAJO = 18;

/** Lo que mide de alto la tab de un sistema, con su aire. */
export const ALTO_DE_LA_TAB = ARRIBA + 5 * ENTRE_CUERDAS + ABAJO;

/** El cuerpo de los números de traste: el de `ui/Tablatura`, que es lo que se alinea en columna. */
const CUERPO_TRASTE = 13;

/** Lo que se corta de la cuerda detrás de un número para que se lea. */
function anchoDeLaMarca(texto: string): number {
  return texto.length * 8 + 4;
}

/** Dónde va la marca de una nota que no cabe: lo que mide de ancho. */
const ANCHO_FUERA = 10;

/**
 * Lo que mide la zona que se pulsa de una nota de la tab: ancha como su
 * duración y, como poco, los 24 de la norma (WCAG 2.5.8). De alto, las seis
 * cuerdas: noventa y tantos píxeles.
 */
const AGARRE_MINIMO = 24;

export interface NotaDibujadaEnLaTab {
  readonly id: string;
  /** El centro de la cabeza de la nota en el pentagrama. */
  readonly x: number;
  readonly cuerda: number;
  readonly traste: number;
  /** Hasta dónde llega a lo ancho la zona de pulsar. */
  readonly ancho: number;
}

export interface NotaFueraDeLaTab {
  readonly id: string;
  readonly x: number;
  /** Más grave que lo que da la guitarra; si no, más aguda. */
  readonly grave: boolean;
}

export interface BandaDeTabProps {
  /** Dónde empieza la banda, en las coordenadas del sistema. */
  readonly y: number;
  /** Las cuerdas empiezan donde el pentagrama: el cuatro. */
  readonly desde: number;
  /** Donde acaba la música de este sistema. */
  readonly hasta: number;
  /** Las `x` de las barras entre compases. */
  readonly barras: readonly number[];
  /** Si es el último sistema: acaba en barra final. */
  readonly ultimo: boolean;
  /** «Capo N» al principio: solo en el primer sistema, y solo si hay capo. */
  readonly capo: number | null;
  readonly notas: readonly NotaDibujadaEnLaTab[];
  readonly fuera: readonly NotaFueraDeLaTab[];
  readonly elegida: string | null;
  readonly onElegir: (noteId: string) => void;
}

/** La `y` de una cuerda, con la primera —la aguda— arriba. */
function yDeCuerda(y: number, cuerda: number): number {
  return y + ARRIBA + (cuerda - 1) * ENTRE_CUERDAS;
}

export function BandaDeTab({
  y,
  desde,
  hasta,
  barras,
  ultimo,
  capo,
  notas,
  fuera,
  elegida,
  onElegir,
}: BandaDeTabProps) {
  const arriba = yDeCuerda(y, 1);
  const abajo = yDeCuerda(y, 6);

  return (
    <g aria-hidden data-tab>
      {/* «TAB» en vertical donde va la clave, que es como empieza cualquier
          tablatura impresa: dice qué se está leyendo antes del primer número. */}
      <g className="fill-text-muted font-mono" fontSize={12} fontWeight={700} textAnchor="middle">
        {['T', 'A', 'B'].map((letra, i) => (
          <text key={letra} x={19} y={yDeCuerda(y, 1 + i * 2) + ENTRE_CUERDAS / 2 + 4}>
            {letra}
          </text>
        ))}
      </g>

      {/* El capo, escrito «Capo» y no «cejilla»: en esta aplicación la cejilla
          es el barré. Va encima de la primera cuerda, que es donde lo pone
          cualquier tab con capo, y solo en el primer sistema. */}
      {capo !== null && (
        <text x={desde} y={arriba - 12} fontSize={12} fontWeight={600} className="fill-text">
          Capo {capo}
        </text>
      )}

      {/* Las seis cuerdas, cortadas detrás de cada número. */}
      {[1, 2, 3, 4, 5, 6].map((cuerda) => {
        const huecos = [
          ...notas
            .filter((nota) => nota.cuerda === cuerda)
            .map((nota) => {
              const media = anchoDeLaMarca(String(nota.traste)) / 2;
              return [nota.x - media, nota.x + media] as const;
            }),
          ...fuera.map((nota) => [nota.x - ANCHO_FUERA / 2, nota.x + ANCHO_FUERA / 2] as const),
        ].sort((a, b) => a[0] - b[0]);
        const tramos: (readonly [number, number])[] = [];
        let tramo = desde;
        for (const [a, b] of huecos) {
          tramos.push([tramo, a]);
          tramo = Math.max(tramo, b);
        }
        tramos.push([tramo, hasta]);
        return (
          <g key={cuerda} data-cuerda={cuerda}>
            {tramos
              .filter(([a, b]) => b > a)
              .map(([a, b]) => (
                <line
                  key={a}
                  x1={a}
                  x2={b}
                  y1={yDeCuerda(y, cuerda)}
                  y2={yDeCuerda(y, cuerda)}
                  stroke="currentColor"
                  strokeOpacity={0.55}
                />
              ))}
          </g>
        );
      })}

      {/* Las barras, en las mismas `x` que las del pentagrama: es lo que hace
          que la tab y la partitura se lean como una sola cosa. */}
      {barras.map((x) => (
        <line
          key={x}
          x1={x}
          x2={x}
          y1={arriba}
          y2={abajo}
          stroke="currentColor"
          strokeOpacity={0.7}
        />
      ))}
      {ultimo && (
        <g stroke="currentColor" strokeOpacity={0.85}>
          <line x1={hasta - 5} x2={hasta - 5} y1={arriba} y2={abajo} />
          <line x1={hasta - 1.5} x2={hasta - 1.5} y1={arriba} y2={abajo} strokeWidth={3} />
        </g>
      )}

      {notas.map((nota) => (
        <g key={nota.id} data-tab-nota={nota.id}>
          <text
            x={nota.x}
            y={yDeCuerda(y, nota.cuerda) + 4.5}
            fontSize={CUERPO_TRASTE}
            fontWeight={elegida === nota.id ? 700 : 500}
            textAnchor="middle"
            className={`font-mono ${elegida === nota.id ? 'fill-brass-bright' : 'fill-text'}`}
          >
            {nota.traste}
          </text>
          {/* Pulsar el número elige la nota, igual que pulsar su cabeza: quien
              lee la tab mira aquí y no arriba. Con el teclado se llega por la
              nota del pentagrama, que dice lo mismo. */}
          <rect
            x={nota.x - Math.max(AGARRE_MINIMO, nota.ancho) / 2}
            y={arriba - ENTRE_CUERDAS / 2}
            width={Math.max(AGARRE_MINIMO, nota.ancho)}
            height={abajo - arriba + ENTRE_CUERDAS}
            fill="transparent"
            className="cursor-pointer"
            onClick={(event) => {
              event.stopPropagation();
              onElegir(nota.id);
            }}
          />
        </g>
      ))}

      {/*
        Lo que no cabe en la guitarra: **un hueco con borde de trazos y una
        flecha** que dice hacia dónde se sale —abajo, más grave que la sexta al
        aire; arriba, más agudo que el último traste—, en vez de un número
        inventado. No es una «x»: en una tab la «x» es una nota apagada, que es
        otra cosa. Debajo de la partitura se dice con palabras.
      */}
      {fuera.map((nota) => (
        <g
          key={nota.id}
          data-tab-fuera={nota.id}
          className={elegida === nota.id ? 'text-brass-bright' : 'text-text-muted'}
        >
          <rect
            x={nota.x - ANCHO_FUERA / 2}
            y={arriba - 4}
            width={ANCHO_FUERA}
            height={abajo - arriba + 8}
            rx={3}
            fill="none"
            stroke="currentColor"
            strokeDasharray="3 3"
          />
          <text
            x={nota.x}
            y={(arriba + abajo) / 2 + 5}
            fontSize={14}
            fontWeight={700}
            textAnchor="middle"
            fill="currentColor"
          >
            {nota.grave ? '↓' : '↑'}
          </text>
          <rect
            x={nota.x - AGARRE_MINIMO / 2}
            y={arriba - ENTRE_CUERDAS / 2}
            width={AGARRE_MINIMO}
            height={abajo - arriba + ENTRE_CUERDAS}
            fill="transparent"
            className="cursor-pointer"
            onClick={(event) => {
              event.stopPropagation();
              onElegir(nota.id);
            }}
          />
        </g>
      ))}
    </g>
  );
}
