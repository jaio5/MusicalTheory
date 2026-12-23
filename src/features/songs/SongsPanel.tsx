'use client';

import { useCallback, useEffect, useId, useRef, useState } from 'react';

import { can, cheapestPlanWith } from '@core/billing';
import { TUNINGS } from '@core/instrument';
import {
  arrangementFromSong,
  afinacionDe,
  capoDe,
  defaultSectionName,
  degreesFromPath,
  sectionsFromArrangement,
  describeSong,
  keyName,
  MAX_PARTS,
  MAX_SECTIONS,
  MAX_SONG_NAME,
  parseSong,
  sortSongs,
  tieneAlgo,
  type Song,
  type SongSection,
} from '@core/music';
import { apiErrorFrom } from '@state/api-error';
import { useAccount } from '@state/account';
import { cancionConPunteo, descargarLaTabDe } from '@state/descargar-la-cancion';
import { apuntarHecho } from '@state/hechos-de-componer';
import { useArrangementStore } from '@state/arrangement-store';
import { selectActiveKey, useSessionStore } from '@state/session-store';
import { Button } from '@ui/Button';
import { TextField } from '@ui/TextField';
import { PlanLock } from '@ui/PlanLock';

import { useAntesDeBorrarLasCapas } from './antes-de-borrar-las-capas';
import { EnEsteNavegador } from './EnEsteNavegador';

export interface SongsPanelProps {
  /** Se inyecta en los tests para no llamar al servidor de verdad. */
  readonly request?: (init: RequestInit & { method: string }) => Promise<Response>;
}

async function defaultRequest(init: RequestInit & { method: string }): Promise<Response> {
  return fetch('/api/canciones', {
    ...init,
    headers: { 'Content-Type': 'application/json' },
    cache: 'no-store',
  });
}

/**
 * Pide la lista y la interpreta, sin tocar el estado de React.
 *
 * Cada canción pasa por `parseSong` aunque venga del propio servidor: es la
 * misma regla que sigue el avance, y aquí además protege de una fila con el
 * documento a medias, que se cae de la lista en vez de tumbarla entera.
 */
async function leerCanciones(
  request: (init: RequestInit & { method: string }) => Promise<Response>,
): Promise<{ readonly songs: readonly Song[]; readonly error: string | null }> {
  try {
    const response = await request({ method: 'GET' });
    if (!response.ok) {
      return {
        songs: [],
        error: (await apiErrorFrom(response, 'No hemos podido leer tus canciones.')).message,
      };
    }
    const body = (await response.json()) as { songs?: unknown };
    const list = Array.isArray(body.songs) ? body.songs : [];

    return {
      songs: sortSongs(
        list
          .map((raw: unknown) =>
            parseSong(raw, typeof (raw as Song).id === 'string' ? (raw as Song).id : ''),
          )
          .filter((song): song is Song => song !== null),
      ),
      error: null,
    };
  } catch {
    return { songs: [], error: 'No hemos podido leer tus canciones. Comprueba la conexión.' };
  }
}

/**
 * Tus canciones: guardar la progresión que llevas y volver a ella.
 *
 * Guardar y abrir son las dos únicas cosas que hace, y las dos pasan por el
 * mismo permiso que comprueba la ruta: preguntando los dos a `core/billing` no
 * puede pasar que aquí salga un botón que el servidor va a rechazar.
 *
 * Lo que sube son **grados**, no cifrados, así que abrir una canción en otra
 * tonalidad la transporta sola. Y lo que no es un grado del modo —un dominante
 * secundario, que se escribe con barra— no se puede guardar todavía: se dice
 * cuántos se han quedado fuera en vez de perderlos en silencio.
 */
export function SongsPanel({ request = defaultRequest }: SongsPanelProps = {}) {
  const { account, signedIn } = useAccount();
  const activeKey = useSessionStore(selectActiveKey);
  const path = useSessionStore((state) => state.path);
  // El tempo del metrónomo entra en la canción: es lo que hace que al abrirla
  // mañana suene a la velocidad a la que la escribiste.
  const bpm = useSessionStore((state) => state.bpm);
  const beatsPerBar = useSessionStore((state) => state.beatsPerBar);
  /**
   * El montaje manda sobre el camino cuando tiene algo dentro.
   *
   * Son las dos caras de componer y las dos hacen canciones, pero no dicen lo
   * mismo: el camino es la progresión que llevas encadenada de una tirada y el
   * montaje son partes con nombre, con lo que dura cada acorde y con el punteo.
   * Si hay montaje, guardar el camino sería guardar la mitad pequeña.
   */
  const arrangement = useArrangementStore((state) => state.arrangement);
  const accionesMontaje = useArrangementStore((state) => state.actions);

  const puedeGuardar = can(account.plan, 'canciones');
  const idEnLaCuenta = useId();

  const [songs, setSongs] = useState<readonly Song[]>([]);
  const [name, setName] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  /** Qué canción se está renombrando, y con qué nombre. Nulo: ninguna. */
  const [renombrando, setRenombrando] = useState<{ id: string; nombre: string } | null>(null);

  // Leer va aparte y **devuelve** lo leído en vez de escribirlo en el estado.
  // Así el único `setState` de este componente que sale de un efecto ocurre
  // detrás de un `await`, que es lo que distingue sincronizar con el servidor de
  // encadenar repintados.
  // La forma de pedir se guarda en una `ref`, como hace `SessionsPanel` con su
  // almacén. No es ceremonia: colgando `refresh` directamente del prop, el
  // efecto que lista al montar vuelve a dispararse en cada repintado del padre
  // —cada nota que suena repinta componer— y la lista se pediría veinte veces
  // por segundo. Con la `ref`, `refresh` es estable y el efecto corre una vez.
  const requestRef = useRef(request);
  useEffect(() => {
    requestRef.current = request;
  });

  // Leer va aparte y **devuelve** lo leído en vez de escribirlo en el estado.
  const refresh = useCallback(async () => {
    const leido = await leerCanciones(requestRef.current);
    setSongs(leido.songs);
    setMessage(leido.error);
  }, []);

  useEffect(() => {
    if (puedeGuardar) {
      void refresh();
    }
  }, [puedeGuardar, refresh]);

  async function save() {
    if (activeKey === null) {
      setMessage(
        'Elige una tonalidad antes de guardar: una canción sin tonalidad no se puede abrir.',
      );
      return;
    }

    const delMontaje = sectionsFromArrangement(arrangement, beatsPerBar);
    const { degrees, dropped } = degreesFromPath(
      path.map((chord) => chord.label),
      activeKey.mode,
    );

    const sections =
      delMontaje.length > 0 ? delMontaje : [{ name: defaultSectionName(0), degrees }];

    // Un acorde **o una nota**: una canción que es solo un riff es una canción.
    // Mirando solo los grados, guardarla decía que faltaba un acorde con el
    // punteo delante (`tieneAlgo`).
    if (!sections.some(tieneAlgo)) {
      setMessage(
        'Escribe algún acorde o alguna nota antes de guardar: una canción necesita algo dentro.',
      );
      return;
    }

    setBusy(true);
    setMessage(null);
    setNote(null);

    try {
      const response = await request({
        method: 'POST',
        body: JSON.stringify({
          name,
          tonic: activeKey.tonic,
          mode: activeKey.mode,
          bpm,
          // El capo viaja con la canción: sin él, al abrirla en otro aparato la
          // tablatura saldría con otros números.
          capo: capoDe(arrangement),
          // Y la afinación, por lo mismo (adr/0256).
          afinacion: afinacionDe(arrangement),
          sections,
        }),
      });

      if (!response.ok) {
        setMessage((await apiErrorFrom(response, 'No hemos podido guardar la canción.')).message);
        return;
      }

      setName('');
      // Guardar una canción cuenta como practicar: suma a la meta del día y
      // mantiene la racha. Se apunta aquí y no antes de la petición porque una
      // canción que no llegó a guardarse no es una canción compuesta.
      apuntarHecho('cancion');
      // Lo que se ha quedado fuera se dice **después** de guardar y como aviso,
      // no como error: la canción está guardada, y callarlo haría que al abrirla
      // apareciera una progresión más corta sin explicación.
      //
      // Solo pasa guardando el camino: los acordes del montaje ya son grados, así
      // que de allí no se cae ninguno.
      if (delMontaje.length === 0 && dropped > 0) {
        setNote(
          dropped === 1
            ? 'Un acorde no es un grado de esta tonalidad y no se ha guardado.'
            : `${dropped} acordes no son grados de esta tonalidad y no se han guardado.`,
        );
      }
      await refresh();
    } catch {
      setMessage('No hemos podido guardar la canción. Comprueba la conexión.');
    } finally {
      setBusy(false);
    }
  }

  /**
   * Escribe encima de una canción que ya existe.
   *
   * Manda la canción entera y no solo lo que cambia: el contrato la interpreta
   * con la misma función con la que interpreta lo que llega de Postgres, y una
   * canción a medias no pasaría esa comprobación. Es una petición más grande y
   * una regla menos que mantener.
   */
  async function guardarEncima(song: Song, cambios: Partial<Song>): Promise<boolean> {
    setBusy(true);
    setMessage(null);
    try {
      const response = await request({
        method: 'PUT',
        body: JSON.stringify({ ...song, ...cambios }),
      });
      if (!response.ok) {
        setMessage((await apiErrorFrom(response, 'No hemos podido guardar el cambio.')).message);
        return false;
      }
      await refresh();
      return true;
    } catch {
      setMessage('No hemos podido guardar el cambio. Comprueba la conexión.');
      return false;
    } finally {
      setBusy(false);
    }
  }

  /**
   * Añade lo que llevas encadenado como una parte más de esa canción.
   *
   * Es lo que da sentido a que una canción tenga secciones: hasta ahora se
   * guardaba siempre una sola, así que «estrofa» y «estribillo» eran dos
   * canciones distintas con el mismo nombre y un número detrás.
   *
   * Solo se puede si la tonalidad coincide. Meter en una canción en Do una parte
   * que tocaste en Sol guardaría los grados de Sol dentro de una canción de Do, y
   * al abrirla sonaría otra cosa sin que nadie hubiera hecho nada mal.
   */
  async function anadirParte(song: Song) {
    if (activeKey === null) {
      setMessage('Elige una tonalidad antes de añadir una parte.');
      return;
    }
    if (activeKey.tonic !== song.tonic || activeKey.mode !== song.mode) {
      setMessage(
        `«${song.name}» está en ${keyName(song.tonic, song.mode)} y tú estás en ${keyName(
          activeKey.tonic,
          activeKey.mode,
        )}. Cambia de tonalidad o abre la canción antes de añadirle una parte.`,
      );
      return;
    }
    if (song.sections.length >= MAX_SECTIONS) {
      setMessage(`«${song.name}» ya tiene ${MAX_SECTIONS} partes, que es el tope.`);
      return;
    }

    // De la canción que tienes escrita, y del camino solo si no hay ninguna:
    // el camino dejó de ser donde se escribe, y con él como única fuente esto
    // decía «encadena algún acorde» con la canción delante
    // ([adr/0032](../../../docs/adr/0032-la-progresion-y-el-montaje-son-lo-mismo.md)).
    //
    // **Cada parte del lienzo, entera y como se guardaría**: con su punteo, sus
    // cuerdas fijadas, sus séptimas y lo que dura cada acorde. Antes se juntaban
    // los grados de todas en una sola y el punteo no viajaba, así que un riff sin
    // acordes no se podía añadir y uno con acordes llegaba sin sus notas. Juntar
    // dos partes en una tampoco vale para el punteo: cada una cuenta sus pulsos
    // desde su principio, y pegadas las notas de la segunda caerían encima de
    // las de la primera.
    //
    // Parte a parte para no perder **su posición en el lienzo**:
    // `sectionsFromArrangement` deja fuera las vacías, y con una vacía delante la
    // «Parte 2» quedaba primera y no se reconocía como nombre de fábrica.
    const delMontaje = arrangement.parts
      .slice(0, MAX_PARTS)
      .flatMap((parte, posicion) =>
        sectionsFromArrangement({ ...arrangement, parts: [parte] }, beatsPerBar).map((seccion) => ({
          seccion,
          posicion,
        })),
      )
      .map(({ seccion, posicion }, i) =>
        // «Parte 1» es el nombre que pone el lienzo por estar primera; en la
        // canción va detrás de las que ya tiene, y se renumera para no repetir.
        seccion.name === defaultSectionName(posicion)
          ? { ...seccion, name: defaultSectionName(song.sections.length + i) }
          : seccion,
      );
    const { degrees: delCamino, dropped } = degreesFromPath(
      path.map((chord) => chord.label),
      activeKey.mode,
    );
    const nuevas =
      delMontaje.length > 0
        ? delMontaje
        : delCamino.length > 0
          ? [{ name: defaultSectionName(song.sections.length), degrees: delCamino }]
          : [];
    if (nuevas.length === 0) {
      setMessage('Escribe algún acorde o alguna nota antes de añadirlo como parte.');
      return;
    }
    if (song.sections.length + nuevas.length > MAX_SECTIONS) {
      setMessage(
        `«${song.name}» tiene ${song.sections.length} partes y con las ${nuevas.length} de tu canción pasaría de ${MAX_SECTIONS}, que es el tope.`,
      );
      return;
    }

    const [primera] = nuevas as [SongSection];
    const dichas =
      nuevas.length === 1
        ? `«${primera.name}» añadida a «${song.name}»`
        : `${nuevas.length} partes añadidas a «${song.name}»`;
    // **El capo es de la canción**, y manda el de la guardada: lo que se añade
    // suena igual, pero sus números se cuentan desde otro traste. Se dice para
    // que la tab que se ve al abrirla no sorprenda.
    const capoDeLaGuardada = song.capo ?? 0;
    // Y la afinación, por lo mismo (adr/0256).
    const afinacionDeLaGuardada = song.afinacion ?? 'standard';
    const loQueCambia = [
      ...(capoDeLaGuardada === capoDe(arrangement)
        ? []
        : [capoDeLaGuardada === 0 ? 'va sin capo' : `lleva capo en el ${capoDeLaGuardada}`]),
      ...(afinacionDeLaGuardada === afinacionDe(arrangement)
        ? []
        : [`va en afinación ${TUNINGS[afinacionDeLaGuardada].name}`]),
    ];
    const otroCapo =
      loQueCambia.length === 0
        ? ''
        : `, que ${loQueCambia.join(' y ')}: cambian los trastes de la tab y las formas de los acordes`;
    if (await guardarEncima(song, { sections: [...song.sections, ...nuevas] })) {
      setNote(
        dropped > 0 && delMontaje.length === 0
          ? `${dichas}${otroCapo}, sin ${dropped} ${
              dropped === 1 ? 'acorde que no es un grado' : 'acordes que no son grados'
            } de esta tonalidad.`
          : `${dichas}${otroCapo}.`,
      );
    }
  }

  /**
   * Deja la canción puesta en el modo componer.
   *
   * Fija la tonalidad y deja el montaje, con sus partes, su punteo y de dónde
   * salió cada acorde. El porqué de cada acorde **no se guarda**: sale del
   * dominio cada vez que se pinta, así que si mañana se escribe mejor el papel
   * del cuarto grado, las canciones viejas lo aprovechan sin migrar nada.
   *
   * **Y no se rehace el camino.** Se rehacía, y era la segunda canción paralela
   * que el ADR 0032 se propuso retirar: con las especies guardadas además
   * mentía, porque el camino se llenaba con la tríada de cada grado y una
   * canción de quintas volvía como una de tríadas. Lo que se abre es la canción.
   */
  const capas = useAntesDeBorrarLasCapas();

  function open(song: Song) {
    const { actions } = useSessionStore.getState();
    actions.pinKey({ tonic: song.tonic, mode: song.mode });
    actions.clearPath();
    // Nulo si la canción es solo punteo: guardar ya no pide un acorde.
    actions.setCurrentDegree(song.sections.flatMap((section) => section.degrees).at(-1) ?? null);

    const montaje = arrangementFromSong(song, beatsPerBar);
    accionesMontaje.replace(montaje, true);
    // Con el primer acorde elegido: es de lo que habla la columna de al lado, y
    // abrir una canción y no tener nada elegido deja esa columna pidiendo que
    // elijas un acorde con la canción entera delante.
    // Una canción que es solo punteo no tiene ninguno, y entonces no queda nada
    // elegido: lo de antes era de la canción que se ha cerrado, y su id ya no
    // está en el montaje. La nota también se suelta, por lo mismo.
    accionesMontaje.elegirNota(null);
    accionesMontaje.elegirBloque(montaje.parts[0]?.blocks[0]?.id ?? null);

    setNote(`«${song.name}» puesta en ${keyName(song.tonic, song.mode)}.`);
  }

  async function remove(song: Song) {
    setBusy(true);
    try {
      const response = await request({ method: 'DELETE', body: JSON.stringify({ id: song.id }) });
      if (!response.ok) {
        setMessage((await apiErrorFrom(response, 'No hemos podido borrar la canción.')).message);
        return;
      }
      await refresh();
    } catch {
      setMessage('No hemos podido borrar la canción. Comprueba la conexión.');
    } finally {
      setBusy(false);
    }
  }

  if (!puedeGuardar) {
    return (
      <div className="flex flex-col gap-4">
        <EnEsteNavegador />
        {/* El plan, **después y como lo que es**: no guardar, que ya se guarda,
            sino guardarla también en la cuenta. Decía «Guardar tus canciones
            entra en el plan Básico» y era lo primero del panel (adr/0118). */}
        <PlanLock
          needed={cheapestPlanWith('canciones')}
          what="Guardarla también en tu cuenta, con nombre, y abrirla desde otro aparato"
          signedIn={signedIn}
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <EnEsteNavegador />
      <section aria-labelledby={idEnLaCuenta}>
        <h3 id={idEnLaCuenta} className="titulo-apartado mb-2">
          En tu cuenta
        </h3>
        <div className="flex flex-wrap items-end gap-2">
          {/* Un `<input>` y no `ui/Field`: Field es el desplegable de elegir una
            opción, y aquí se escribe un nombre. El patrón es el mismo que el de
            los formularios de la cuenta. */}
          <TextField
            label="Nombre"
            ancho="crece"
            type="text"
            maxLength={MAX_SONG_NAME}
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Sin título"
          />
          {/* El botón dice qué se va a guardar, porque no siempre es lo mismo: el
            montaje si lo hay y el camino si no. Enterarse después, con la
            canción guardada a medias, sería peor. */}
          <Button onClick={() => void save()} disabled={busy}>
            {arrangement.parts.length > 0 ? 'Guardar el montaje' : 'Guardar esta progresión'}
          </Button>
        </div>

        <p className="text-text-muted mt-2">
          Con nombre, y se abren desde cualquier aparato con tu cuenta: la tonalidad y los grados,
          no los cifrados. Por eso una canción guardada se puede abrir en otro tono. Con el montaje
          van también sus partes, el punteo y de dónde salió cada acorde. Nada de audio, aquí
          tampoco.
        </p>

        {message !== null && (
          <p role="alert" className="text-oxblood-bright mt-4">
            {message}
          </p>
        )}

        {note !== null && (
          <p role="status" className="text-text-muted mt-4">
            {note}
          </p>
        )}

        {capas.pregunta}

        {songs.length === 0 ? (
          <p className="text-text-muted mt-6">Todavía no has guardado ninguna.</p>
        ) : (
          <ul className="mt-6 space-y-2">
            {songs.map((song) => (
              <Fila
                key={song.id}
                song={song}
                busy={busy}
                renombrandoA={renombrando?.id === song.id ? renombrando.nombre : null}
                onRenombrar={(nombre) => setRenombrando({ id: song.id, nombre })}
                onDejarlo={() => setRenombrando(null)}
                onGuardarNombre={(nombre) => {
                  void guardarEncima(song, { name: nombre }).then((ok) => {
                    if (ok) {
                      setRenombrando(null);
                    }
                  });
                }}
                onAbrir={() => capas.pedir(() => open(song))}
                onAnadirParte={() => void anadirParte(song)}
                onBorrar={() => void remove(song)}
                // La tab, solo si tiene punteo: sin él no hay nada que escribir
                // en seis cuerdas, y el botón no prometería nada (adr/0145).
                onTab={cancionConPunteo(song) ? () => descargarLaTabDe(song) : null}
              />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

/**
 * Una canción de la lista.
 *
 * Aparte del panel porque tiene **dos modos** —mirándola y renombrándola— y
 * dentro del `.map` eso eran noventa líneas con tres niveles de anidamiento: el
 * bloque de renombrar quedaba tan adentro que había que contar llaves para saber
 * de qué era el `else`.
 *
 * No sabe nada del servidor ni de la sesión: recibe la canción y qué hacer con
 * cada botón. Todo lo que decide sigue decidiéndose en el panel.
 */
function Fila({
  song,
  busy,
  renombrandoA,
  onRenombrar,
  onDejarlo,
  onGuardarNombre,
  onAbrir,
  onAnadirParte,
  onBorrar,
  onTab,
}: {
  readonly song: Song;
  readonly busy: boolean;
  /** El nombre que se está escribiendo, o nulo si no se está renombrando. */
  readonly renombrandoA: string | null;
  readonly onRenombrar: (nombre: string) => void;
  readonly onDejarlo: () => void;
  readonly onGuardarNombre: (nombre: string) => void;
  readonly onAbrir: () => void;
  readonly onAnadirParte: () => void;
  readonly onBorrar: () => void;
  /** Baja su tablatura en texto, o nulo si no tiene punteo. */
  readonly onTab: (() => void) | null;
}) {
  return (
    <li className="border-border border-b pb-2">
      {renombrandoA === null ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="min-w-0">
            <span className="text-text block truncate">{song.name}</span>
            <span className="text-text-muted block font-mono text-xs">
              {keyName(song.tonic, song.mode)} · {describeSong(song)}
            </span>
          </span>
          <span className="flex flex-wrap gap-2">
            <Button variant="quiet" onClick={onAbrir}>
              Abrir
            </Button>
            <Button
              variant="quiet"
              onClick={onAnadirParte}
              disabled={busy}
              title="Añade las partes de tu canción, con su punteo, detrás de las de esta"
            >
              Añadir parte
            </Button>
            {onTab !== null && (
              <Button
                variant="quiet"
                onClick={onTab}
                title="Bajar la tablatura del punteo como texto"
              >
                Tab
              </Button>
            )}
            <Button variant="quiet" onClick={() => onRenombrar(song.name)}>
              Renombrar
            </Button>
            <Button variant="quiet" onClick={onBorrar} disabled={busy}>
              Borrar
            </Button>
          </span>
        </div>
      ) : (
        // Renombrar sustituye la fila en vez de abrir otra cosa: el nombre se
        // cambia mirándolo, y sacarlo a un sitio aparte obliga a recordar cuál
        // era el de antes.
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            onGuardarNombre(renombrandoA);
          }}
        >
          {/* «Nombre nuevo» y no «Nombre»: el de guardar una canción está a la
              vista al mismo tiempo, y dos campos con la misma etiqueta no los
              distingue ni un lector de pantalla. */}
          <TextField
            label="Nombre nuevo"
            ancho="crece"
            type="text"
            autoFocus
            maxLength={MAX_SONG_NAME}
            value={renombrandoA}
            onChange={(event) => onRenombrar(event.target.value)}
          />
          <Button type="submit" disabled={busy}>
            Guardar
          </Button>
          <Button variant="quiet" onClick={onDejarlo}>
            Dejarlo
          </Button>
        </form>
      )}

      {/* Las partes, cuando hay más de una. Con una sola no aportan nada: la
          canción **es** esa parte. */}
      {song.sections.length > 1 && (
        <ol className="text-text-muted mt-1 flex flex-wrap gap-x-3 gap-y-1 font-mono text-xs">
          {song.sections.map((section, index) => (
            <li key={`${song.id}-${index}`}>
              <span className="text-text">{section.name}:</span> {section.degrees.join(' ')}
            </li>
          ))}
        </ol>
      )}
    </li>
  );
}
