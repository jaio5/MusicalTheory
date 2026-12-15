'use client';

import { useEffect, useId, useMemo, useRef, useState } from 'react';

import {
  blockChord,
  degreesFor,
  DUDOSO,
  keyName,
  tonalidadDeLoOido,
  writtenBlock,
  type CapturedStep,
  type DegreeSymbol,
  type KeyMode,
  type PitchClass,
} from '@core/music';
import { useArrangementStore, type PasoAtras } from '@state/arrangement-store';
import { selectActiveKey, useSessionStore } from '@state/session-store';
import { Button } from '@ui/Button';
import { CorregirAcorde } from '@ui/CorregirAcorde';
import { Field } from '@ui/Field';

import { escribirLoOido, type LoOido } from './cancion-de-un-audio';
import type { CancionAnalizada } from './Ideas';

/**
 * Lo que se dice siempre encima de los acordes leídos, porque es verdad siempre:
 * el motor acierta entre un 55 y un 66 % por tiempo con guitarras reales
 * (adr/0152), y eso con una guitarra sola.
 */
export const LO_QUE_SE_PUEDE_ESPERAR =
  'Funciona con una guitarra sola. Una canción con voz y batería se leerá mal.';

/**
 * Lo mismo, cuando quien sube el audio dice que es una canción entera (adr/0214):
 * se ha leído con el ajuste para mezclas, que solo escribe mayores y menores y
 * está medido con voz y piano, un 64 % por tiempo. Con banda no hay cifra, así
 * que no se promete ninguna.
 */
export const LO_QUE_SE_PUEDE_ESPERAR_DE_UNA_CANCION =
  'De una canción entera solo leo acordes mayores y menores, y acierto menos que con una guitarra sola.';

export interface RevisarLaCancionProps {
  readonly oido: LoOido;
  /** «Lo grabado», el nombre del fichero… No viaja. */
  readonly nombre: string;
  readonly onLista: (cancion: CancionAnalizada | null) => void;
  /** Si se leyó como una canción entera y no como una guitarra sola. */
  readonly cancionEntera?: boolean;
}

/**
 * **Revisar antes de pedir** (adr/0154): los acordes leídos de un audio,
 * compás a compás, con los dudosos marcados, para corregirlos o quitarlos.
 *
 * Es obligatorio y no un extra porque el motor se equivoca mucho con audio de
 * verdad, y pedir ideas sobre una progresión mal leída es pedirlas sobre otra
 * canción. Solo al dar los acordes por buenos se llama a `onLista`, y es entonces
 * cuando Ideas enseña el botón de pedir.
 *
 * Los acordes se escriben aquí, con la tonalidad y el tempo de la canción, y no
 * al oír: si el audio está en otra tonalidad, cambiarla los vuelve a escribir sin
 * volver a analizar nada.
 */
export function RevisarLaCancion({
  oido,
  nombre,
  onLista,
  cancionEntera = false,
}: RevisarLaCancionProps) {
  const activeKey = useSessionStore(selectActiveKey);
  const bpm = useSessionStore((state) => state.bpm);
  const beatsPerBar = useSessionStore((state) => state.beatsPerBar);

  const escrito = useMemo(() => {
    /* v8 ignore next 3 -- Ideas no pinta ningún origen sin tonalidad */
    if (activeKey === null) {
      return null;
    }
    return escribirLoOido(oido, { tonic: activeKey.tonic, mode: activeKey.mode, bpm, beatsPerBar });
  }, [oido, activeKey, bpm, beatsPerBar]);
  const sugerida = useMemo(() => tonalidadDeLoOido(oido.acordes, oido.acabaEn), [oido]);
  /**
   * El cambio de tonalidad que se acaba de hacer desde aquí, para deshacerlo: la
   * tonalidad de antes, por decirla, y el paso que dejó en la pila, para no
   * deshacer otra cosa si la canción se tocó después por otro lado.
   */
  const [cambio, setCambio] = useState<{
    readonly desde: string;
    readonly hacia: string;
    readonly paso: PasoAtras;
  } | null>(null);

  /* v8 ignore next 3 -- Ideas no pinta ningún origen sin tonalidad */
  if (activeKey === null || escrito === null) {
    return null;
  }

  /**
   * Si el audio parece estar en otra tonalidad: sus acordes suenan mejor en otra,
   * **y no es la relativa** de la de ahora —La menor y Do mayor son las mismas
   * notas, y los perfiles las confunden—. No hace falta que se caiga nada: un
   * audio en Sol leído en Do sale entero, con el D como dominante de la
   * dominante, y la idea se pediría sobre otra canción. Lo que no cabe se cuenta
   * además, si lo hay.
   */
  const fuera = escrito.unread.filter((caido) => caido.reason === 'fuera').length;
  // Lo que se lee, no lo que el motor dijo de pasada: un `C5` de un instante
  // entre G y D no es un tercer acorde.
  const raices = new Set([
    ...escrito.steps.map((paso) => paso.degree),
    ...escrito.unread.filter((caido) => caido.reason === 'fuera').map((caido) => caido.symbol),
  ]).size;
  const otraTonalidad =
    sugerida !== null && !mismasNotas(sugerida, activeKey) && raices >= RAICES_PARA_SUGERIR
      ? sugerida
      : null;

  /**
   * Pone **la canción entera** en la tonalidad del audio, también lo ya escrito
   * en el lienzo: un montaje son grados y suena en la tonalidad que haya. Por eso
   * se dice antes, y deja un paso en el deshacer y un «Deshacer» a la vista.
   */
  const desde = keyName(activeKey.tonic, activeKey.mode);
  function ponerEn(tonalidad: { readonly tonic: PitchClass; readonly mode: KeyMode }) {
    useArrangementStore.getState().actions.cambiarTonalidad(tonalidad);
    const paso = useArrangementStore.getState().past[0];
    /* v8 ignore next 3 -- cambiarTonalidad apila siempre un paso */
    if (paso === undefined) {
      return;
    }
    setCambio({ desde, hacia: keyName(tonalidad.tonic, tonalidad.mode), paso });
  }

  function deshacerElCambio(hecho: { readonly paso: PasoAtras }) {
    const { past, actions } = useArrangementStore.getState();
    // Solo si lo último sigue siendo el cambio: si no, se deshacería otra cosa.
    if (past[0] === hecho.paso) {
      actions.undo();
    }
    setCambio(null);
  }

  return (
    <div className="flex flex-col gap-3">
      {cambio !== null && (
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-text" role="status">
            La canción está en {cambio.hacia}, también lo que ya llevabas escrito.
          </p>
          <Button variant="quiet" tamano="compacto" onClick={() => deshacerElCambio(cambio)}>
            Deshacer: volver a {cambio.desde}
          </Button>
        </div>
      )}
      {otraTonalidad !== null && (
        <div className="flex flex-col gap-2">
          <p className="text-text">
            {fuera === 0
              ? ''
              : `${fuera === 1 ? 'Un acorde no cabe' : `${fuera} acordes no caben`} en ${keyName(activeKey.tonic, activeKey.mode)}. `}
            Suena más a {keyName(otraTonalidad.tonic, otraTonalidad.mode)} que a{' '}
            {keyName(activeKey.tonic, activeKey.mode)}. Ponerla en{' '}
            {keyName(otraTonalidad.tonic, otraTonalidad.mode)} cambia también lo que ya llevas
            escrito, y se puede deshacer.
          </p>
          <div>
            <Button
              variant="quiet"
              tamano="compacto"
              onClick={() => ponerEn({ tonic: otraTonalidad.tonic, mode: otraTonalidad.mode })}
            >
              Poner la canción en {keyName(otraTonalidad.tonic, otraTonalidad.mode)}
            </Button>
          </div>
        </div>
      )}
      <ListaDeAcordes
        // Otra tonalidad u otro tempo es otra lectura: lo corregido sobre la
        // anterior hablaba de otros grados, y se empieza de nuevo.
        key={`${activeKey.tonic}-${activeKey.mode}-${bpm}-${beatsPerBar}`}
        pasos={escrito.steps}
        nombre={nombre}
        cancionEntera={cancionEntera}
        tonic={activeKey.tonic}
        mode={activeKey.mode}
        beatsPerBar={beatsPerBar}
        onLista={onLista}
      />
    </div>
  );
}

/**
 * Cuántos acordes distintos hacen falta para proponer otra tonalidad.
 *
 * Con dos no se sabe: G y D son el I y el V de Sol o el IV y el I de Re, y en una
 * toma de doce segundos de GuitarSet en Sol se proponía Re. Con tres ya se decide.
 */
const RAICES_PARA_SUGERIR = 3;

/** Si dos tonalidades tienen las mismas notas: la misma, o la relativa. */
function mismasNotas(
  a: { readonly tonic: PitchClass; readonly mode: KeyMode },
  b: { readonly tonic: PitchClass; readonly mode: KeyMode },
): boolean {
  // La tónica de la relativa menor está nueve semitonos por encima de la mayor.
  const mayor = (tonalidad: typeof a) =>
    tonalidad.mode === 'major' ? tonalidad.tonic : (tonalidad.tonic + 3) % 12;
  return mayor(a) === mayor(b);
}

function esDudoso(paso: CapturedStep): boolean {
  return paso.confidence < DUDOSO;
}

/** El primer dudoso desde ese sitio, o nulo si no queda ninguno. */
function siguienteDudoso(pasos: readonly CapturedStep[], desde: number): number | null {
  const encontrado = pasos.findIndex((paso, i) => i >= desde && esDudoso(paso));
  return encontrado === -1 ? null : encontrado;
}

/** La lista con ese paso cambiado por otro. */
function cambiado(
  pasos: readonly CapturedStep[],
  indice: number,
  nuevo: CapturedStep,
): CapturedStep[] {
  return pasos.map((paso, i) => (i === indice ? nuevo : paso));
}

/** El compás en que empieza cada paso, contando desde uno. */
function compasesDe(pasos: readonly CapturedStep[], beatsPerBar: number): number[] {
  let pulso = 0;
  return pasos.map((paso) => {
    const compas = Math.floor(pulso / beatsPerBar) + 1;
    pulso += paso.beats;
    return compas;
  });
}

interface ListaDeAcordesProps {
  readonly pasos: readonly CapturedStep[];
  readonly nombre: string;
  readonly tonic: PitchClass;
  readonly mode: KeyMode;
  readonly beatsPerBar: number;
  readonly onLista: (cancion: CancionAnalizada | null) => void;
  readonly cancionEntera: boolean;
}

function ListaDeAcordes({
  pasos: leidos,
  nombre,
  tonic,
  mode,
  beatsPerBar,
  onLista,
  cancionEntera,
}: ListaDeAcordesProps) {
  const [pasos, setPasos] = useState<readonly CapturedStep[]>(leidos);
  // Se empieza por el primero que hay que mirar: es a lo que se viene.
  const [elegido, setElegido] = useState<number | null>(() => siguienteDudoso(leidos, 0));
  const [revisada, setRevisada] = useState(false);
  const titulo = useId();

  /**
   * **El foco va a lo que sustituye a lo pulsado** (adr/0084): corregir quita el
   * botón pulsado y pone otro acorde en duda, así que se lleva a ese acorde de la
   * lista, o a «Usar estos acordes» si ya no queda ninguno.
   */
  const enfocar = useRef<'elegido' | 'usar' | 'cambiar' | null>(null);
  const botones = useRef<(HTMLButtonElement | null)[]>([]);
  // Por su id y no por una referencia: `Button` no la pasa a su `<button>`.
  const usar = useId();
  const cambiar = useId();
  useEffect(() => {
    if (enfocar.current === null) {
      return;
    }
    const destino =
      enfocar.current === 'elegido'
        ? elegido === null
          ? document.getElementById(usar)
          : botones.current[elegido]
        : document.getElementById(enfocar.current === 'usar' ? usar : cambiar);
    destino?.focus();
    enfocar.current = null;
  });

  const cifrado = (degree: DegreeSymbol) =>
    blockChord(tonic, mode, writtenBlock('', degree, 4)).symbol;
  const compases = compasesDe(pasos, beatsPerBar);
  const quedan = pasos.filter(esDudoso).length;

  /** Cambia un paso y pasa al siguiente que haya que mirar. */
  function resolver(nuevos: readonly CapturedStep[], desde: number) {
    setPasos(nuevos);
    setElegido(siguienteDudoso(nuevos, desde) ?? siguienteDudoso(nuevos, 0));
    enfocar.current = 'elegido';
  }

  function corregir(indice: number, degree: DegreeSymbol) {
    const paso = pasos[indice]!;
    // Lo elegido a mano ya no es dudoso, y lo que se oyó pasa a ser otra opción.
    const corregido: CapturedStep = {
      ...paso,
      degree,
      confidence: 1,
      alternatives: [paso.degree, ...paso.alternatives.filter((otro) => otro !== degree)],
    };
    resolver(cambiado(pasos, indice, corregido), indice + 1);
  }

  function confirmar(indice: number) {
    resolver(cambiado(pasos, indice, { ...pasos[indice]!, confidence: 1 }), indice + 1);
  }

  function quitar(indice: number) {
    resolver(
      pasos.filter((_, i) => i !== indice),
      indice,
    );
  }

  if (revisada) {
    return (
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <p className="text-text">
          Acordes revisados.{' '}
          {quedan > 0 &&
            (quedan === 1
              ? 'El que dejaste con «?» viaja como dudoso.'
              : `Los ${quedan} que dejaste con «?» viajan como dudosos.`)}
        </p>
        <Button
          id={cambiar}
          variant="quiet"
          tamano="compacto"
          onClick={() => {
            setRevisada(false);
            onLista(null);
            enfocar.current = 'usar';
          }}
        >
          Cambiar los acordes
        </Button>
      </div>
    );
  }

  if (pasos.length === 0) {
    return (
      <p className="text-text">
        No queda ningún acorde que mandar. Vuelve a grabarla o sube otro audio.
      </p>
    );
  }

  const enDuda = elegido === null ? null : pasos[elegido]!;

  return (
    <section aria-labelledby={titulo} className="superficie flex flex-col gap-3 p-4">
      <h3 id={titulo} className="titulo-apartado">
        Revisa lo que he oído
      </h3>
      <p className="text-text-muted">
        {cancionEntera ? LO_QUE_SE_PUEDE_ESPERAR_DE_UNA_CANCION : LO_QUE_SE_PUEDE_ESPERAR}{' '}
        {quedan === 0
          ? 'Toca un acorde para cambiarlo o quitarlo.'
          : `Los «?» son los que no oí claros: ${quedan === 1 ? 'queda uno' : `quedan ${quedan}`}.`}
      </p>
      <ol
        aria-label={`Los acordes de «${nombre}», compás a compás`}
        className="flex flex-wrap gap-2"
      >
        {pasos.map((paso, indice) => {
          const dudoso = esDudoso(paso);
          return (
            <li key={indice}>
              <button
                ref={(boton) => {
                  botones.current[indice] = boton;
                }}
                type="button"
                aria-pressed={elegido === indice}
                aria-label={`Compás ${compases[indice]}: ${cifrado(paso.degree)}${dudoso ? ', no lo oí claro' : ''}`}
                onClick={() => setElegido(elegido === indice ? null : indice)}
                className={`min-h-tap min-w-tap bg-surface hover:bg-surface-raised inline-flex cursor-pointer flex-col items-center justify-center rounded-md border px-3 py-1 ${
                  dudoso ? 'border-brass-dim border-dashed' : 'border-border-strong'
                } ${elegido === indice ? 'piloto outline-brass-bright outline-2 outline-offset-2' : ''}`}
              >
                <span aria-hidden="true" className="rotulo">
                  {compases[indice]}
                </span>
                <span aria-hidden="true" className="font-display text-text text-lg leading-tight">
                  {cifrado(paso.degree)}
                  {dudoso && <span className="text-brass-bright">?</span>}
                </span>
              </button>
            </li>
          );
        })}
      </ol>

      <CorregirAcorde
        enDuda={enDuda === null ? null : { ...enDuda, id: String(elegido) }}
        cuantos={quedan}
        donde={`el compás ${elegido === null ? '' : compases[elegido]}`}
        tonic={tonic}
        mode={mode}
        pregunta={enDuda !== null && esDudoso(enDuda) ? undefined : '¿Era otro?'}
        onCorregir={(id, degree) => corregir(Number(id), degree)}
        onConfirmar={(id) => confirmar(Number(id))}
      >
        <div className="mt-3 flex flex-wrap items-end gap-2">
          <Field
            label="Otro acorde"
            ancho="auto"
            value={enDuda?.degree ?? ''}
            onChange={(evento) => corregir(elegido!, evento.target.value as DegreeSymbol)}
          >
            {degreesFor(mode).map((degree) => (
              <option key={degree} value={degree}>
                {cifrado(degree)}
              </option>
            ))}
          </Field>
          <Button variant="quiet" tamano="compacto" onClick={() => quitar(elegido!)}>
            Quitar este compás
          </Button>
        </div>
      </CorregirAcorde>

      <div>
        <Button
          id={usar}
          className="max-sm:w-full"
          onClick={() => {
            setRevisada(true);
            onLista({ nombre, pasos });
            enfocar.current = 'cambiar';
          }}
        >
          Usar estos acordes
        </Button>
      </div>
    </section>
  );
}
