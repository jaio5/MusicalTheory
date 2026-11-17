'use client';

import {
  describirPatron,
  describirTablatura,
  golpesDeLaTablatura,
  type GolpeEnLaTab,
  type PatronDeRasgueo,
  type Tablatura as TablaturaDibujada,
} from '@core/instrument';
import { useMemo } from 'react';

import { useAncho } from './use-medida';

/** Lo que hay entre dos cuerdas. */
const CUERDA = 15;
/** Los números de traste: el cuerpo de la mono, que es lo que se alinea en columna. */
const CUERPO_TRASTE = 13;
/**
 * Lo menos que se encoge el dibujo para que el número de traste no baje de los
 * doce píxeles de todo lo que se lee (`docs/ESTILO.md`): 13 × 0,93 son 12,1.
 */
const ESCALA_MINIMA = 12 / CUERPO_TRASTE + 0.005;
/** Lo más que crece: a más, una tablatura corta se lee como un cartel. */
const ESCALA_MAXIMA = 1.6;
/** El hueco de la izquierda para el «TAB» de cada línea. */
const IZQUIERDA = 30;
/** El aire de cada compás antes del primer golpe y después del último. */
const RELLENO = 10;
const BANDA_CIFRADO = 24;
/**
 * Con capo, una línea más debajo del cifrado para la forma (`cifradoDeLaForma`).
 * En la misma línea, «Bm (Am)» y «G (F)» se tocaban con dos acordes por compás, y
 * con cifrados largos se montaban.
 */
const BANDA_FORMA = 14;
const BANDA_FLECHAS = 26;
/**
 * Con swing, una banda encima de todo para decirlo, como en la partitura: arriba
 * a la izquierda, sobre el primer compás. Iba en la banda del cifrado, alineado a
 * la derecha, y con dos acordes por compás quedaba pegado al último de la línea:
 * «A Con swing» se leía como un acorde con apellido.
 */
const BANDA_SWING = 16;
/** La cejilla debajo: su corchete y su rótulo, que baja hasta 28. */
const BANDA_CEJILLA = 32;
const ENTRE_LINEAS = 14;
const ALTO_LINEA = BANDA_CIFRADO + BANDA_FLECHAS + CUERDA * 5 + BANDA_CEJILLA + ENTRE_LINEAS;
/** Cuántos compases por línea si aún no se ha medido: los dos de un teléfono. */
const COMPASES_SIN_MEDIR = 2;

/**
 * Lo que mide un pulso, y depende del patrón: dieciséis unidades por golpe, lo
 * justo para que dos números de traste seguidos no se toquen. Un rasgueo en
 * corcheas pide treinta y dos por pulso, y así caben dos compases en un teléfono
 * de 390; uno de funk, en semicorcheas, pide el doble y va de uno en uno. Por
 * debajo de veinticuatro, un compás en negras parecería apretado sin motivo.
 */
export function anchoDelPulso(golpes: readonly GolpeEnLaTab[]): number {
  let menor = 1;
  for (let i = 1; i < golpes.length; i += 1) {
    const hueco = golpes[i]!.inicio - golpes[i - 1]!.inicio;
    if (hueco > 0 && hueco < menor) {
      menor = hueco;
    }
  }
  return Math.max(24, 16 / menor);
}

/**
 * Cuántos compases caben en una línea con la letra a doce píxeles o más.
 *
 * A 390 de ancho caben dos de un rasgueo en corcheas y uno de funk; en un
 * escritorio, cuatro o más. Sin medida (el primer pintado), dos.
 */
export function compasesPorLinea(ancho: number, anchoCompas: number, compases: number): number {
  if (ancho <= 0) {
    return Math.min(COMPASES_SIN_MEDIR, compases);
  }
  const caben = Math.floor((ancho / ESCALA_MINIMA - IZQUIERDA - 4) / anchoCompas);
  return Math.max(1, Math.min(compases, caben));
}

/** Las cuerdas, de la primera (arriba) a la sexta (abajo): la `y` de una por su índice. */
function yDeCuerda(indice: number, cuerdas: number): number {
  return BANDA_CIFRADO + BANDA_FLECHAS + (cuerdas - 1 - indice) * CUERDA;
}

/** Lo que ocupa a lo ancho un número de traste, para cortar la cuerda detrás. */
function anchoDeLaMarca(texto: string): number {
  return texto.length * 8 + 4;
}

/**
 * Una tablatura de guitarra, con el rasgueo encima: los números de traste sobre
 * las seis cuerdas, una flecha por golpe, el cifrado de cada acorde y la cejilla
 * debajo.
 *
 * **No sabe de dónde salen los acordes**: recibe la tablatura ya digitada
 * (`digitarAcordes`, de `@core/instrument`) y el patrón, y la pinta. Es un SVG
 * por props, como `ui/Pentagrama`, y no lee estado: lo único que mide es su
 * propio ancho, para decidir cuántos compases van por línea.
 *
 * La primera cuerda va arriba, como en cualquier tablatura impresa. Las cuerdas
 * **se cortan detrás de cada número** en vez de taparlas con un fondo: así vale
 * igual sobre una tarjeta que sobre la página, en los dos temas.
 *
 * Quien no ve el dibujo tiene lo mismo en texto: cada compás con su acorde, su
 * digitación y su cejilla, y el rasgueo contado como se cuenta en clase.
 */
export function Tablatura({
  tablatura,
  patron,
  className = '',
}: {
  readonly tablatura: TablaturaDibujada;
  /** Sin patrón, un golpe por acorde. */
  readonly patron: PatronDeRasgueo | null;
  readonly className?: string;
}) {
  const golpes = useMemo(() => golpesDeLaTablatura(tablatura, patron), [tablatura, patron]);
  const { ref, ancho } = useAncho<HTMLDivElement>();

  const { pulsosPorCompas, compases } = tablatura;
  const cuerdas = tablatura.afinacion.length;
  const pulso = anchoDelPulso(golpes);
  const anchoCompas = pulsosPorCompas * pulso + 2 * RELLENO;
  const porLinea = compasesPorLinea(ancho, anchoCompas, compases);
  const lineas = Math.ceil(compases / porLinea);
  const anchoTotal = IZQUIERDA + porLinea * anchoCompas + 4;
  // Con capo, cada línea lleva debajo del cifrado la forma: todo lo demás baja.
  const forma = tablatura.capo > 0 ? BANDA_FORMA : 0;
  const altoLinea = ALTO_LINEA + forma;
  const swing = patron?.swing ? BANDA_SWING : 0;
  const altoTotal = swing + lineas * altoLinea - ENTRE_LINEAS;
  const anchoEnPantalla = ancho > 0 ? Math.min(ancho, anchoTotal * ESCALA_MAXIMA) : anchoTotal;

  /** Dónde cae un pulso: en qué línea y a qué `x`. */
  const sitio = (pulsoAbsoluto: number) => {
    const compas = Math.floor(pulsoAbsoluto / pulsosPorCompas);
    const linea = Math.floor(compas / porLinea);
    const enLaLinea = compas - linea * porLinea;
    const x =
      IZQUIERDA +
      enLaLinea * anchoCompas +
      RELLENO +
      (pulsoAbsoluto - compas * pulsosPorCompas) * pulso +
      8;
    return { linea, x };
  };

  const descripcion = [
    describirTablatura(tablatura, patron?.nombre),
    patron ? describirPatron(patron) : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div ref={ref} className={`w-full ${className}`}>
      <svg
        viewBox={`0 0 ${anchoTotal} ${altoTotal}`}
        width={anchoEnPantalla}
        className="text-text h-auto max-w-full"
        role="img"
        aria-label={descripcion}
      >
        {swing > 0 && (
          // A la altura del primer cifrado, que empieza en el primer golpe.
          <text
            x={IZQUIERDA + RELLENO + 2}
            y={12}
            fontSize={12}
            fill="currentColor"
            className="text-text-muted"
            data-swing
          >
            Con swing
          </text>
        )}
        {Array.from({ length: lineas }, (_, linea) => {
          const compasesAqui = Math.min(porLinea, compases - linea * porLinea);
          const fin = IZQUIERDA + compasesAqui * anchoCompas;
          const golpesAqui = golpes.filter((golpe) => sitio(golpe.inicio).linea === linea);
          const acordesAqui = tablatura.acordes.flatMap((acorde, indice) => {
            const suyos = golpesAqui.filter((golpe) => golpe.acorde === indice);
            return suyos.length === 0 ? [] : [{ acorde, indice, suyos }];
          });
          return (
            // La línea entera baja `forma`; el cifrado, que va en la banda de
            // arriba, la resta para quedarse donde estaba. Y todas bajan lo que
            // ocupa el swing, que va encima de la primera.
            <g
              key={linea}
              data-linea={linea}
              transform={`translate(0 ${swing + linea * altoLinea + forma})`}
            >
              <g className="text-text-muted" fill="currentColor" aria-hidden>
                {['T', 'A', 'B'].map((letra, i) => (
                  <text
                    key={letra}
                    x={IZQUIERDA / 2 - 2}
                    // Entre la primera y la segunda, la tercera y la cuarta, y la
                    // quinta y la sexta: como va impreso.
                    y={BANDA_CIFRADO + BANDA_FLECHAS + (i * 2 + 0.5) * CUERDA + 4.5}
                    fontSize={12}
                    textAnchor="middle"
                    className="font-mono"
                  >
                    {letra}
                  </text>
                ))}
              </g>

              {/* Las cuerdas, cortadas detrás de cada número. */}
              {Array.from({ length: cuerdas }, (_, cuerda) => {
                const y = yDeCuerda(cuerda, cuerdas);
                const huecos = golpesAqui
                  .filter((golpe) => golpe.trastes[cuerda] !== null)
                  .map((golpe) => {
                    const { x } = sitio(golpe.inicio);
                    const media =
                      anchoDeLaMarca(
                        golpe.mano === 'apagado' ? 'x' : String(golpe.trastes[cuerda]),
                      ) / 2;
                    return [x - media, x + media] as const;
                  });
                const tramos: (readonly [number, number])[] = [];
                let desde = IZQUIERDA;
                for (const [a, b] of huecos) {
                  tramos.push([desde, a]);
                  desde = b;
                }
                tramos.push([desde, fin]);
                return (
                  <g key={cuerda} data-cuerda={cuerdas - cuerda}>
                    {tramos
                      .filter(([a, b]) => b > a)
                      .map(([a, b]) => (
                        <line
                          key={a}
                          x1={a}
                          x2={b}
                          y1={y}
                          y2={y}
                          stroke="currentColor"
                          strokeOpacity={0.45}
                          strokeWidth={1}
                        />
                      ))}
                  </g>
                );
              })}

              {/* Las barras: la de entrada, una por compás y la doble del final. */}
              {Array.from({ length: compasesAqui + 1 }, (_, i) => {
                const x = IZQUIERDA + i * anchoCompas;
                const ultima = linea === lineas - 1 && i === compasesAqui;
                return (
                  <g key={i}>
                    <line
                      x1={x}
                      x2={x}
                      y1={yDeCuerda(cuerdas - 1, cuerdas)}
                      y2={yDeCuerda(0, cuerdas)}
                      stroke="currentColor"
                      strokeOpacity={0.7}
                      strokeWidth={ultima ? 3 : 1}
                    />
                    {ultima && (
                      <line
                        x1={x - 5}
                        x2={x - 5}
                        y1={yDeCuerda(cuerdas - 1, cuerdas)}
                        y2={yDeCuerda(0, cuerdas)}
                        stroke="currentColor"
                        strokeOpacity={0.7}
                        strokeWidth={1}
                      />
                    )}
                  </g>
                );
              })}

              {acordesAqui.map(({ acorde, indice, suyos }) => {
                const primero = sitio(suyos[0]!.inicio).x;
                const ultimo = sitio(suyos.at(-1)!.inicio).x;
                return (
                  <g key={indice} data-acorde={indice}>
                    <text
                      x={primero - 6}
                      y={17 - forma}
                      fontSize={16}
                      fill="currentColor"
                      className="font-display"
                    >
                      {acorde.cifrado}
                    </text>
                    {/* Con capo, la forma que coge la mano, debajo, en pequeño y
                        en gris: el cifrado que suena manda, y la forma es la ayuda
                        para cogerlo. Entre paréntesis, como en los cancioneros. */}
                    {acorde.cifradoDeLaForma && (
                      <text
                        data-forma
                        x={primero - 6}
                        y={17}
                        fontSize={12}
                        className="fill-text-muted"
                      >
                        ({acorde.cifradoDeLaForma})
                      </text>
                    )}
                    {acorde.cejilla && (
                      <g data-cejilla={acorde.cejilla.traste} className="text-text-muted">
                        <path
                          d={`M ${primero - 6} ${yDeCuerda(0, cuerdas) + 8} v 5 H ${Math.max(ultimo + 6, primero + 40)} v -5`}
                          fill="none"
                          stroke="currentColor"
                          strokeWidth={1.2}
                        />
                        <text
                          x={primero - 6}
                          y={yDeCuerda(0, cuerdas) + 26}
                          fontSize={12}
                          fill="currentColor"
                        >
                          Cejilla {acorde.cejilla.traste}
                        </text>
                      </g>
                    )}
                  </g>
                );
              })}

              {golpesAqui.map((golpe) => {
                const { x } = sitio(golpe.inicio);
                return (
                  <g key={golpe.inicio} data-golpe={golpe.mano} data-inicio={golpe.inicio}>
                    <Flecha golpe={golpe} x={x} />
                    {golpe.trastes.map((traste, cuerda) =>
                      traste === null ? null : (
                        <text
                          key={cuerda}
                          x={x}
                          y={yDeCuerda(cuerda, cuerdas) + 4.5}
                          fontSize={CUERPO_TRASTE}
                          textAnchor="middle"
                          fill="currentColor"
                          className="font-mono"
                          fontWeight={golpe.acento ? 700 : 400}
                        >
                          {golpe.mano === 'apagado' ? 'x' : traste}
                        </text>
                      ),
                    )}
                  </g>
                );
              })}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

/**
 * La flecha del golpe, encima de las cuerdas: hacia abajo es hacia el suelo, de
 * las graves a las agudas, que es como lo dice cualquier método de rasgueo. Un
 * arpegio no lleva flecha: se lee en qué cuerda va el número. El acento la hace
 * más gruesa y un golpe corto lleva su punto, como el picado de la partitura.
 */
function Flecha({ golpe, x }: { readonly golpe: GolpeEnLaTab; readonly x: number }) {
  if (golpe.mano === 'arpegio') {
    return null;
  }
  const arriba = BANDA_CIFRADO + 4;
  const abajo = BANDA_CIFRADO + BANDA_FLECHAS - 6;
  const haciaAbajo = golpe.mano !== 'arriba';
  const punta = haciaAbajo ? abajo : arriba;
  const cola = haciaAbajo ? arriba : abajo;
  const lado = haciaAbajo ? -5 : 5;
  return (
    <g aria-hidden>
      <line
        x1={x}
        x2={x}
        y1={cola}
        y2={punta}
        stroke="currentColor"
        strokeWidth={golpe.acento ? 2.4 : 1.4}
      />
      <path
        d={`M ${x - 4} ${punta + lado} L ${x} ${punta} L ${x + 4} ${punta + lado}`}
        fill="none"
        stroke="currentColor"
        strokeWidth={golpe.acento ? 2.4 : 1.4}
        strokeLinejoin="round"
      />
      {golpe.corto && <circle cx={x + 5} cy={cola} r={1.6} fill="currentColor" data-corto />}
    </g>
  );
}
