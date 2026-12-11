'use client';

/**
 * «No lo oí claro. ¿Era esto?»: la cola de acordes que hay que preguntar.
 *
 * **Dice de cuál habla.** «Apunté Em» no bastaba con cuatro `Em` en la canción:
 * la tarjeta nombra la parte y el compás, y el lienzo recuadra ese acorde en las
 * dos vistas.
 *
 * Lo que decide es de qué acorde se pregunta y en qué orden, y eso vive en el
 * dominio (`bloquesEnDuda`). Aquí solo se pinta.
 *
 * Vive en `ui/` y no en el lienzo porque **la usan dos sitios**: el lienzo, con
 * lo que oye el micro al tocar, e Ideas, con lo que se lee de un audio grabado o
 * subido antes de pedir nada (adr/0154). Por eso pide lo justo de un acorde —su
 * identificador, su grado y lo que también pudo ser— y no un bloque entero, y por
 * eso deja sitio debajo (`children`) para lo que cada uno añade.
 */

import type { ReactNode } from 'react';

import { resolveDegree, type DegreeSymbol, type KeyMode, type PitchClass } from '@core/music';

/** Lo que hace falta saber del acorde que se pregunta. */
export interface AcordeEnDuda {
  readonly id: string;
  readonly degree: DegreeSymbol;
  readonly alternatives: readonly DegreeSymbol[];
}

export interface CorregirAcordeProps {
  /** El acorde del que se pregunta, o nulo si no hay ninguno que preguntar. */
  readonly enDuda: AcordeEnDuda | null;
  /** Cuántos quedan por resolver, contando este. */
  readonly cuantos: number;
  /** Dónde está, dicho como se busca: «Estrofa, compás 3». */
  readonly donde: string;
  readonly tonic: PitchClass;
  readonly mode: KeyMode;
  /** Cambiarlo por otro de los que el motor consideró. */
  readonly onCorregir: (id: string, degree: DegreeSymbol) => void;
  /**
   * Darlo por bueno: deja de preguntar y pasa a valer como escrito.
   *
   * Sin esto no se ofrece: un acorde que no estaba en duda se puede cambiar, pero
   * no hay nada que confirmar.
   */
  readonly onConfirmar?: (id: string) => void;
  /**
   * La pregunta, si no es la de siempre. Revisando lo leído de un audio también
   * se corrige lo que se oyó claro, y ahí «no lo oí claro» sería mentira.
   */
  readonly pregunta?: string;
  /** Lo que va debajo de las opciones: otro acorde de la lista, quitarlo… */
  readonly children?: ReactNode;
}

export function CorregirAcorde({
  enDuda,
  cuantos,
  donde,
  tonic,
  mode,
  onCorregir,
  onConfirmar,
  pregunta = 'No lo oí claro. ¿Era esto?',
  children,
}: CorregirAcordeProps) {
  if (enDuda === null) {
    return null;
  }

  return (
    <section
      aria-label="Corregir el acorde"
      className="border-brass-dim mb-4 rounded-md border border-dashed p-3"
    >
      <h3 className="rotulo">
        {pregunta}
        {cuantos > 1 && (
          // Cuántas quedan, para que se vea que esto se acaba. Sin el número,
          // arreglar uno y ver aparecer otro parece que no avanza.
          <span className="text-text-muted ml-2 text-xs font-normal">quedan {cuantos}</span>
        )}
      </h3>
      <p className="text-text-muted mt-1">
        {/* «Apunté» solo de lo que se oyó y se dudó: lo que no dudaba puede haberlo
            escrito la persona a mano, y la aplicación no lo apuntó (adr/0191). Lo
            que no dudaba es justo lo que no trae «Estaba bien». */}
        {onConfirmar === undefined ? 'Está' : 'Apunté'}{' '}
        {resolveDegree(tonic, mode, enDuda.degree).symbol} en {donde}, el recuadrado.
      </p>
      <ul className="mt-2 flex flex-wrap gap-1">
        {enDuda.alternatives.map((otro) => (
          <li key={otro}>
            <button
              type="button"
              onClick={() => onCorregir(enDuda.id, otro)}
              className="border-border text-text hover:border-brass-dim hover:bg-surface-raised min-h-tap inline-flex cursor-pointer items-center gap-2 rounded-md border px-3 text-sm font-medium"
            >
              {resolveDegree(tonic, mode, otro).symbol}
              <span className="text-text-muted text-xs">{otro}</span>
            </button>
          </li>
        ))}
        {onConfirmar !== undefined && (
          <li>
            {/* Dar por bueno lo que se oyó también es corregir: deja de preguntar y
                el acorde pasa a valer como escrito. */}
            <button
              type="button"
              onClick={() => onConfirmar(enDuda.id)}
              className="border-border text-text-muted hover:border-brass-dim hover:text-text min-h-tap inline-flex items-center rounded-md border px-3 text-sm"
            >
              Estaba bien
            </button>
          </li>
        )}
      </ul>
      {children}
    </section>
  );
}
