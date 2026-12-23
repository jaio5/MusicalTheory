'use client';

import { useId, useRef, useState, type FormEvent } from 'react';

import type { ProgressionPlayer } from '@audio/progression-player';
import {
  arranquesDeUnaIdea,
  blockChord,
  INSPIRACION_IDS,
  INSPIRACIONES,
  inspiracionDeTexto,
  keyName,
  scheduleProgression,
  tieneFormaDeOrden,
  writtenBlock,
  type Arranque,
  type InspiracionId,
} from '@core/music';
import { empezarConUnArranque } from '@state/empezar-con-un-arranque';
import { useProgressionPlayer } from '@state/use-progression-player';
import { Aviso } from '@ui/Aviso';
import { Button } from '@ui/Button';
import { Chip } from '@ui/Chip';
import { IconoParar, IconoSalidas, IconoSonar } from '@ui/icons';
import { TextField } from '@ui/TextField';

const SENSACIONES = INSPIRACION_IDS.filter((id) => INSPIRACIONES[id].clase === 'sensacion');
const ESTILOS = INSPIRACION_IDS.filter((id) => INSPIRACIONES[id].clase === 'estilo');

/** Lo que cabe en una frase de «cómo quieres que suene»: no es una carta. */
const MAX_TEXTO = 80;

const NO_LEIDO = 'No he sabido leerlo como una de estas. Elige la que más se le parezca.';

/** Los acordes de un arranque con su nombre: «Am G F E». */
function cifrado(arranque: Arranque): readonly string[] {
  return arranque.pasos.map(
    (paso) =>
      blockChord(
        arranque.tonic,
        arranque.mode,
        writtenBlock('', paso.degree, paso.beats, paso.especie),
      ).symbol,
  );
}

/**
 * Empezar la canción **de una idea**: se dice cómo tiene que sonar, se escuchan
 * tres arranques y se elige uno (adr/0231).
 *
 * Vive junto a «Tocar» y «Subir una grabación» porque es lo mismo que ellas: una
 * manera de dejar de tener la hoja en blanco. Lo que se dice con palabras lo lee
 * el dominio (`inspiracionDeTexto`), aquí y sin red; lo que no entiende lo dice y
 * deja elegir de la lista, que es la misma de Ideas.
 *
 * **Cada arranque suena en su tonalidad y a su tempo antes de escribirse**: tres
 * cifrados no se comparan leyéndolos, y menos quien empieza de una idea porque
 * todavía no sabe qué acordes quiere.
 */
export function EmpezarDeUnaIdea({
  onEmpezado,
  createPlayer,
  leerConIA,
}: {
  /**
   * Leer la frase con la IA cuando la lista no la entiende. Lo pone la pantalla y
   * solo a quien puede pedir ideas; sin esto, la frase la lee la lista y nada más.
   */
  readonly leerConIA?: ((texto: string) => Promise<InspiracionId | null>) | undefined;
  /** Llevar a ver lo escrito: cambiar de espacio es cosa de la pantalla. */
  readonly onEmpezado?: (() => void) | undefined;
  /** Para los tests: el reproductor de verdad abre un `AudioContext`. */
  readonly createPlayer?: (() => ProgressionPlayer) | undefined;
}) {
  const [abierto, setAbierto] = useState(false);
  const [idea, setIdea] = useState<InspiracionId | null>(null);
  const [texto, setTexto] = useState('');
  const [aviso, setAviso] = useState<string | null>(null);
  const [sonando, setSonando] = useState<string | null>(null);
  const [leyendo, setLeyendo] = useState(false);
  const { pedir: player, parar } = useProgressionPlayer(createPlayer);
  const titulo = useId();
  const idSensacion = useId();
  const idEstilo = useId();
  const lista = useRef<HTMLHeadingElement>(null);

  function elegir(elegida: InspiracionId) {
    parar();
    setSonando(null);
    setAviso(null);
    setIdea(elegida);
    // El foco baja a los arranques: en un teléfono quedan debajo de la lista, y
    // sin esto pulsar «Flamenco» no parecía hacer nada.
    requestAnimationFrame(() => lista.current?.focus());
  }

  async function leerElTexto(evento: FormEvent) {
    evento.preventDefault();
    let leida = inspiracionDeTexto(texto);
    // Lo que la lista no entiende —«como una canción de verano»— lo lee la IA, si
    // quien escribe puede pedir ideas. Lo que tiene forma de orden no se manda.
    if (leida === null && leerConIA !== undefined && !tieneFormaDeOrden(texto)) {
      setLeyendo(true);
      leida = await leerConIA(texto.trim());
      setLeyendo(false);
    }
    if (leida === null) {
      setAviso(NO_LEIDO);
      return;
    }
    elegir(leida);
  }

  /** Suena ese, o se calla si ya sonaba: el mismo botón, como en Ideas. */
  async function escuchar(arranque: Arranque) {
    if (sonando === arranque.id) {
      parar();
      setSonando(null);
      return;
    }
    const programa = scheduleProgression(
      arranque.pasos.map((paso) => {
        const acorde = blockChord(
          arranque.tonic,
          arranque.mode,
          writtenBlock('', paso.degree, paso.beats, paso.especie),
        );
        return { root: acorde.root, notes: acorde.notes, beats: paso.beats };
      }),
      arranque.bpm,
    );
    setSonando(arranque.id);
    await player().play(programa, (paso) => {
      if (paso === null) {
        setSonando((actual) => (actual === arranque.id ? null : actual));
      }
    });
  }

  function empezar(arranque: Arranque) {
    parar();
    setSonando(null);
    if (empezarConUnArranque(arranque) === null) {
      setAviso('La canción ya tiene todas las partes que caben.');
      return;
    }
    onEmpezado?.();
  }

  if (!abierto) {
    return (
      <Button
        variant="quiet"
        tamano="compacto"
        onClick={() => setAbierto(true)}
        title="Dices cómo tiene que sonar, escuchas tres arranques y eliges uno."
      >
        <IconoSalidas />
        Empezar de una idea
      </Button>
    );
  }

  return (
    // En una fila ancha el tope de ancho la dejaba al lado de «Subir una grabación»,
    // que se quedaba colgado a su izquierda: el margen automático le da el renglón
    // entero y la centra.
    <section
      aria-labelledby={titulo}
      className="mx-[max(0px,calc((100%-42rem)/2))] flex w-full max-w-2xl flex-col gap-4 text-left"
    >
      <div className="flex items-center justify-between gap-3">
        <h2 id={titulo} className="titulo-apartado">
          ¿Cómo quieres que suene?
        </h2>
        <Button
          variant="quiet"
          tamano="compacto"
          onClick={() => {
            parar();
            setSonando(null);
            setAbierto(false);
          }}
        >
          Cerrar
        </Button>
      </div>

      <form
        onSubmit={(evento) => void leerElTexto(evento)}
        className="flex flex-wrap items-end gap-2"
      >
        <div className="min-w-0 flex-1">
          <TextField
            label="Dilo con tus palabras"
            type="text"
            value={texto}
            maxLength={MAX_TEXTO}
            onChange={(evento) => {
              setTexto(evento.target.value);
              setAviso(null);
            }}
            placeholder="Algo triste, un rock, a lo flamenco"
            {...(leerConIA === undefined
              ? {}
              : { hint: 'Lo que no entienda la lista lo lee la IA, y gasta una petición.' })}
          />
        </div>
        <Button type="submit" variant="quiet" disabled={texto.trim() === ''} cargando={leyendo}>
          {leyendo ? 'Leyéndolo…' : 'Buscar'}
        </Button>
      </form>
      <Aviso mensaje={aviso} />

      {(
        [
          ['O elige una sensación', SENSACIONES, idSensacion],
          ['O un estilo', ESTILOS, idEstilo],
        ] as const
      ).map(([rotulo, ids, idDelRotulo]) => (
        <div key={rotulo} className="flex flex-col gap-2">
          <span id={idDelRotulo} className="rotulo">
            {rotulo}
          </span>
          <div role="group" aria-labelledby={idDelRotulo} className="flex flex-wrap gap-2">
            {ids.map((id) => (
              <Chip
                key={id}
                tone="opcion"
                pressed={idea === id}
                title={INSPIRACIONES[id].queEs}
                onClick={() => elegir(id)}
              >
                {INSPIRACIONES[id].nombre}
              </Chip>
            ))}
          </div>
        </div>
      ))}

      {idea !== null && (
        <div className="flex flex-col gap-3">
          <h3 ref={lista} tabIndex={-1} className="titulo-apartado outline-none">
            Tres maneras de empezar: {INSPIRACIONES[idea].nombre.toLowerCase()}
          </h3>
          <ul className="flex flex-col gap-3">
            {arranquesDeUnaIdea(idea).map((arranque) => (
              <li
                key={arranque.id}
                className="border-border flex flex-col gap-3 rounded-md border p-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 flex-col gap-1">
                  <p className="font-medium">{arranque.nombre}</p>
                  <p className="font-display flex flex-wrap gap-x-3 gap-y-1 text-lg">
                    {cifrado(arranque).map((simbolo, indice) => (
                      <span key={indice}>{simbolo}</span>
                    ))}
                  </p>
                  <p className="text-text-muted">
                    En {keyName(arranque.tonic, arranque.mode)}, a {arranque.bpm} pulsos por minuto
                    {arranque.pulsosPorCompas === 3 ? ', a tres por cuatro' : ''}.
                  </p>
                </div>
                <div className="flex shrink-0 flex-wrap gap-2">
                  <Button
                    variant="quiet"
                    tamano="compacto"
                    onClick={() => void escuchar(arranque)}
                    aria-label={`${sonando === arranque.id ? 'Parar' : 'Escuchar'}: ${arranque.nombre}`}
                  >
                    {sonando === arranque.id ? <IconoParar /> : <IconoSonar />}
                    {sonando === arranque.id ? 'Parar' : 'Escuchar'}
                  </Button>
                  <Button
                    tamano="compacto"
                    onClick={() => empezar(arranque)}
                    aria-label={`Empezar con esta: ${arranque.nombre}`}
                  >
                    Empezar con esta
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
