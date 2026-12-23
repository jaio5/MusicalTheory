'use client';

import { useMemo, useState, type KeyboardEvent } from 'react';

import {
  bajoQueEs,
  blockChord,
  comoBloque,
  keyName,
  partirElBajoEscrito,
  suggestChordSymbols,
  writtenBlock,
  type BajoDelBloque,
  type DegreeSymbol,
  type EspecieDeBloque,
  type KeyMode,
  type PitchClass,
} from '@core/music';
import { TextField } from '@ui/TextField';

/**
 * Escribir un acorde en vez de buscarlo en una lista.
 *
 * Es la otra mitad de poner acordes, y hace falta desde que existe la partitura:
 * quien lee una partitura sabe cómo se llama el acorde que quiere y teclearlo es
 * más corto que buscarlo entre las propuestas. Quien no lo sabe sigue teniendo la
 * lista de al lado, con su porqué en una línea.
 *
 * **Lo que se escribe se convierte en un grado, y si no cabe no entra.** El
 * montaje guarda grados —igual que `song.ts`, y por lo mismo: un `Sol` solo
 * significa algo en su tonalidad— así que un acorde que no es ninguno de los
 * grados del modo no se puede poner. Se dice en vez de callarlo: dejarlo escrito
 * en un campo que no hace nada es peor que un «ese no cabe aquí».
 *
 * El buscador es el del dominio, el mismo que usa la pantalla de acordes: se
 * teclea la fundamental y salen las especies.
 */
export interface ChordEntryProps {
  readonly tonic: PitchClass;
  readonly mode: KeyMode;
  readonly onPick: (degree: DegreeSymbol, especie?: EspecieDeBloque, bajo?: BajoDelBloque) => void;
  /**
   * El nombre del campo. Lo cambia «Cambiar por…», que usa este mismo buscador
   * para sustituir el acorde elegido en vez de meter uno detrás.
   */
  readonly etiqueta?: string;
}

/** Cuántos candidatos se enseñan. Con la fundamental escrita salen de sobra. */
const CUANTOS = 6;

export function ChordEntry({
  tonic,
  mode,
  onPick,
  etiqueta = 'Escribe un acorde',
}: ChordEntryProps) {
  const [texto, setTexto] = useState('');

  /**
   * Los candidatos, cada uno con el grado que sería aquí.
   *
   * El grado se calcula sobre la **tríada** que hay debajo: un Cmaj7 y un C son
   * el mismo grado, y es esa tríada la que sabe localizarlo, como ya hacía la
   * pantalla de acordes.
   */
  /**
   * Lo escrito, partido por la barra: «C/E» es el acorde `C` con Mi abajo
   * (adr/0281). El buscador busca el acorde, y el bajo se le pone al que lo lleva.
   */
  const escrito = useMemo(() => partirElBajoEscrito(texto), [texto]);

  const candidatos = useMemo(() => {
    if (escrito.acorde.trim() === '') {
      return [];
    }
    /**
     * Uno por grado, y no uno por especie.
     *
     * Al escribir «G» el buscador ofrece G, G7, Gmaj7 y G9, y antes de que el
     * bloque supiera guardar su especie las cuatro entraban como el mismo grado:
     * salían **cuatro botones que ponían «G»**, con la misma pinta y el mismo
     * efecto. Se queda el primero de cada grado **y especie**, que por el orden
     * del catálogo es el más usado: hoy solo se juntan los que el bloque no
     * distingue, como G y G9. Los que no caben se agrupan por su cifrado, que es
     * lo único que los distingue.
     */
    const vistos = new Set<string>();

    return suggestChordSymbols(escrito.acorde, CUANTOS * 3)
      .map((chord) => {
        // La traducción la hace el dominio, en un solo sitio: el grado sale de
        // la tríada, y si no la hay —un `C5`— de la fundamental. Aquí se hacía a
        // mano, así que el buscador ofrecía `C5` **apagado** mientras la lista de
        // al lado ya lo escribía
        // ([adr/0035](../../../docs/adr/0035-un-bloque-sabe-que-no-lleva-tercera.md)).
        const puesto = comoBloque(tonic, mode, chord.root, chord.notes);
        const degree = puesto?.degree ?? null;
        const especie = puesto?.especie ?? null;
        // El bajo solo se pone si es una nota del acorde **que va a quedar**: lo
        // demás —un `C/D`— no es una inversión, y ese candidato no se ofrece. Del
        // que queda y no del tecleado: un `C9` entra como `C`, que no lleva el Si
        // bemol, y ofrecería un «C» que se pondría sin el bajo pedido.
        const queda =
          degree === null
            ? chord
            : blockChord(tonic, mode, writtenBlock('x', degree, 4, especie ?? undefined));
        const bajo =
          escrito.bajo === null ? null : bajoQueEs(queda.root, queda.notes, escrito.bajo);
        return {
          escrito: chord.symbol,
          especie,
          bajo,
          cabeElBajo: escrito.bajo === null || escrito.bajo === chord.root || bajo !== null,
          /*
            La clave de deduplicado: el grado **y su séptima**.

            Solo con el grado, escribir `E7` ofrecía un único botón que ponía
            «E»: las cuatro especies de la misma fundamental se agrupaban en una
            y la séptima se perdía por el camino sin avisar. Ahora un `E` y un
            `E7` son dos cosas que se pueden poner, porque el bloque sabe
            guardar las dos.
          */
          clave: degree === null ? chord.symbol : `${degree}|${especie ?? ''}|${bajo ?? ''}`,
          // **Lo que se va a poner de verdad.** El montaje guarda grados y un grado
          // es una tríada, así que un `Am7` entra como `Am`. Se enseña el que va a
          // quedar, no el que se ha escrito: enterarse después, con el acorde ya
          // puesto, es peor que verlo antes.
          // El acorde ya resuelto sabe escribir su fundamental en esta tonalidad
          // —un bIII de Do es «Eb» y no «D#»—, así que la especie se escribe
          // sobre esa y no sobre la que se tecleó. Lo hace `blockChord`, que es
          // el único sitio que traduce un bloque en acorde.
          symbol:
            degree === null
              ? chord.symbol
              : bajo === null
                ? queda.symbol
                : blockChord(tonic, mode, {
                    ...writtenBlock('x', degree, 4, especie ?? undefined),
                    bajo,
                  }).symbol,
          degree,
        };
      })
      .filter((candidato) => {
        if (!candidato.cabeElBajo) {
          return false;
        }
        if (vistos.has(candidato.clave)) {
          return false;
        }
        vistos.add(candidato.clave);
        return true;
      })
      .slice(0, CUANTOS);
  }, [escrito, mode, tonic]);

  /** Se pidió un bajo y ningún acorde de los escritos lo lleva. */
  const elBajoNoEsSuyo = escrito.bajo !== null && candidatos.length === 0;

  const ningunoCabe = candidatos.length > 0 && candidatos.every((c) => c.degree === null);

  /**
   * Cuáles de los que se ofrecen no caben, para poder decirlo **en pantalla**.
   *
   * El motivo estaba solo en el `title` de cada botón, o sea **solo con ratón**:
   * en un teléfono se veían tres cifrados apagados y no había manera de saber por
   * qué. Lo apagado sin explicación se lee como que la aplicación está rota.
   */
  const noCaben = candidatos.filter((c) => c.degree === null).map((c) => c.escrito);

  /**
   * Poner un candidato y dejar el campo listo para el siguiente.
   *
   * Lo comparten el botón y `Intro`: escribir «Am» y pulsar Intro no hacía
   * nada, y es lo primero que prueba quien teclea un acorde —el campo parecía
   * roto, y había que soltar el teclado para ir a por el botón de debajo—.
   */
  function poner(
    degree: DegreeSymbol,
    especie: EspecieDeBloque | null,
    bajo: BajoDelBloque | null,
  ): void {
    onPick(degree, especie ?? undefined, bajo ?? undefined);
    setTexto('');
  }

  /**
   * `Intro` pone **el primero que cabe**, que es el que el buscador da por más
   * probable y el primero de la fila. Si no cabe ninguno no pone nada: el campo
   * se queda como estaba y el aviso de debajo ya dice por qué.
   */
  function alPulsarTecla(event: KeyboardEvent<HTMLInputElement>): void {
    if (event.key !== 'Enter') {
      return;
    }
    event.preventDefault();
    const primero = candidatos.find((candidato) => candidato.degree !== null);
    if (primero?.degree != null) {
      poner(primero.degree, primero.especie, primero.bajo);
    }
  }

  return (
    <div>
      <TextField
        label={etiqueta}
        compact
        ancho="completo"
        placeholder="Am7, F#, C/E…"
        value={texto}
        onChange={(event) => setTexto(event.target.value)}
        onKeyDown={alPulsarTecla}
        enterKeyHint="done"
      />

      {candidatos.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-1">
          {candidatos.map((candidato) => (
            <li key={`${candidato.escrito}|${candidato.bajo ?? ''}`}>
              <button
                type="button"
                disabled={candidato.degree === null}
                onClick={() => {
                  /* v8 ignore next 3 -- el boton va desactivado cuando no hay grado, asi que no se pulsa */
                  if (candidato.degree !== null) {
                    poner(candidato.degree, candidato.especie, candidato.bajo);
                  }
                }}
                title={
                  candidato.degree === null
                    ? `${candidato.escrito} no es un grado de ${keyName(tonic, mode)}`
                    : candidato.symbol === candidato.escrito
                      ? `${candidato.symbol}, grado ${candidato.degree}`
                      : `${candidato.escrito} entra como ${candidato.symbol}, grado ${candidato.degree}`
                }
                className="border-border text-text hover:border-brass-dim hover:bg-surface-raised min-h-tap inline-flex cursor-pointer items-center rounded-md border px-3 text-sm font-medium disabled:opacity-35"
              >
                {candidato.symbol}
              </button>
            </li>
          ))}
        </ul>
      )}

      {elBajoNoEsSuyo && (
        <p className="text-text-muted mt-2">
          Ese bajo no es una nota del acorde. Detrás de la barra va su tercera, su quinta o su
          séptima: C/E, C/G.
        </p>
      )}

      {ningunoCabe && (
        <p className="text-text-muted mt-2">
          Ninguno de esos es un grado de {keyName(tonic, mode)}.
        </p>
      )}

      {!ningunoCabe && noCaben.length > 0 && (
        /*
          Sin concordancia de número a propósito.

          Decía «está apagado» o «están apagados» según cuántos fueran, y la
          rama del singular **no se alcanza**: los que quedan fuera son sextas y
          novenas, y de una misma fundamental salen siempre en pareja —`Cm6` y
          `Cm9`—. Una rama que no se puede dar es una rama que nadie prueba.
        */
        <p className="text-text-muted mt-2">
          Sin grado en {keyName(tonic, mode)}, así que no se pueden poner: {noCaben.join(', ')}.
        </p>
      )}
    </div>
  );
}
