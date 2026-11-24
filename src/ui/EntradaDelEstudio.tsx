import { useId } from 'react';

import { Chevron } from './Chevron';
import { Chip } from './Chip';
import { IconoCerrar } from './icons';

/**
 * **La entrada del estudio**: la guitarra por cable a una tarjeta de sonido con
 * entrada de instrumento, y de ahí al ordenador.
 *
 * Es la recomendación de la casa y no una condición
 * ([adr/0188](../../docs/adr/0188-la-entrada-del-estudio-es-la-guitarra-por-cable.md)):
 * con el micro todo funciona, pero la pastilla oye solo la guitarra, y medido
 * en GuitarSet acierta más la tríada que el micro (62 % contra 54 %, en el
 * conjunto ciego, [adr/0152](../../docs/adr/0152-los-acordes-se-miden-con-guitarras-reales-y-el-motor-se-queda.md)).
 *
 * **La cadena se dibuja como lo que es, una cadena**: cuatro piezas en orden y
 * una flecha entre ellas, que se lee de un vistazo como se lee un esquema de
 * conexiones en un estudio. Sin marcas ni precios: la tarjeta que vale es
 * cualquiera con una entrada de instrumento, y un modelo nombrado aquí envejece
 * y parece publicidad.
 *
 * **Una `section` con nombre y no un `aside`.** El `aside` es una región
 * complementaria: dice «esto va aparte del contenido», y aquí no lo va —es parte
 * de preparar la toma—. Además, dentro del contenido y dentro de la lista del
 * micro salían como dos regiones complementarias iguales en la misma página.
 *
 * Pieza sin estado: quien la monta decide si se sabe que suena por la entrada
 * del propio ordenador y si se puede ocultar.
 */
export function EntradaDelEstudio({
  enElPropioEquipo = false,
  onOcultar,
  centrada = false,
  className = '',
}: {
  /**
   * Si la entrada en uso **se sabe** que es la del ordenador. Solo entonces se
   * dice; si no se sabe, no se supone (`core/entrada-del-estudio.ts`).
   */
  readonly enElPropioEquipo?: boolean;
  /** Sin esto no se ofrece ocultarla: donde se elige la entrada, se queda. */
  readonly onOcultar?: () => void;
  /** En la toma todo va al centro; en la lista del micro, a la izquierda. */
  readonly centrada?: boolean;
  readonly className?: string;
}) {
  const titulo = useId();

  return (
    <section
      aria-labelledby={titulo}
      className={`flex flex-col gap-2 ${centrada ? 'items-center text-center' : 'items-start'} ${className}`}
    >
      <p id={titulo} className="rotulo">
        La entrada del estudio
      </p>
      {enElPropioEquipo && (
        <p className="text-text max-w-prose">Ahora suena por la entrada del propio ordenador.</p>
      )}
      <ol
        aria-label="De la guitarra al ordenador"
        className={`flex flex-wrap items-center gap-x-1.5 gap-y-2 ${centrada ? 'justify-center' : ''}`}
      >
        {PIEZAS.map((pieza, indice) => (
          <li key={pieza} className="flex items-center gap-1.5">
            {indice > 0 && <Chevron className="text-text-muted size-3 -rotate-90" />}
            <span className="border-border text-text rounded-md border px-2 py-0.5 whitespace-nowrap">
              {pieza}
            </span>
          </li>
        ))}
      </ol>
      <p className="text-text-muted max-w-prose">
        Por cable se oye solo la guitarra, sin la sala, y lo que se escribe acierta más. Basta una
        tarjeta con una entrada de instrumento (Hi-Z), que suele costar bastante menos que un
        aparato dedicado. Con el micro también funciona.
      </p>
      {onOcultar !== undefined && (
        <Chip
          tone="quiet"
          tamano="compacto"
          onClick={onOcultar}
          ariaLabel="Ocultar la entrada del estudio"
        >
          <IconoCerrar />
          Ocultar
        </Chip>
      )}
    </section>
  );
}

/**
 * De dónde sale el sonido a dónde llega, en el orden en que se enchufa.
 *
 * **Cada pieza, en pocas palabras y sin partirse.** La tarjeta llevaba aquí su
 * «con entrada de instrumento (Hi-Z)», y en un teléfono de 390 la pieza se
 * partía en dos renglones con su flecha sola a la izquierda: dejaba de leerse
 * como cadena. Lo de la entrada de instrumento va en la frase de debajo.
 */
const PIEZAS = ['Guitarra', 'Cable de jack', 'Tarjeta de sonido USB', 'Ordenador'] as const;
