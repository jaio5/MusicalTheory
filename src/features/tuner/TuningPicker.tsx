'use client';

import { useEffect, useState } from 'react';

import { noteName, midiToPitchClass } from '@core/music';
import { nearestString, semitonesFromString, TUNING_IDS, TUNINGS } from '@core/instrument';
import { apuntarLogro } from '@state/retos';
import { useSessionStore, type SessionState } from '@state/session-store';
import { Field } from '@ui/Field';
import { Marca } from '@ui/Marca';

import { tuningStatus, type TuningStatus } from './tuning';

/**
 * Con qué afinación se compara lo que suena.
 *
 * El nombre y lo que cambia; las seis cuerdas van aparte, en
 * `CuerdasDeLaAfinacion`, porque se ven también mientras se afina y esto no.
 */
export function TuningPicker() {
  const tuningId = useSessionStore((state) => state.tuningId);
  const actions = useSessionStore((state) => state.actions);
  const tuning = TUNINGS[tuningId];

  return (
    <div className="flex flex-col gap-3">
      <Field
        label="Afinación"
        value={tuningId}
        onChange={(event) => actions.setTuning(event.target.value as typeof tuningId)}
      >
        {TUNING_IDS.map((id) => (
          <option key={id} value={id}>
            {TUNINGS[id].name}
          </option>
        ))}
      </Field>

      <p className="text-text-muted">{tuning.summary}</p>
    </div>
  );
}

/**
 * Qué cuerda suena y cómo, en una cadena: `"3:afinada"`.
 *
 * Una cadena y no la lectura: la lectura cambia veinte veces por segundo y
 * repintaría las seis cuerdas; esto, al cambiar de cuerda o de estado.
 *
 * El estado se mide **contra la cuerda**, no contra la nota más cercana: una
 * sexta dos semitonos baja suena «afinada» como Re, y no lo está como Mi.
 */
function cuerdaQueSuena(state: SessionState): string | null {
  if (state.listening !== 'listening' || state.reading === null || !state.hasSignal) {
    return null;
  }
  const cuerda = nearestString(state.reading.midi, TUNINGS[state.tuningId].strings);
  const distancia = semitonesFromString(state.reading.midi, cuerda);
  const estado: TuningStatus =
    distancia === 0 ? tuningStatus(state.reading.cents) : distancia > 0 ? 'alta' : 'baja';
  return `${cuerda.number}:${estado}`;
}

/**
 * Cuánto tiene que quedarse afinada una cuerda para darla por buena en el
 * recorrido. Al girar la clavija la aguja pasa por el cero de camino, y eso no
 * es estar afinada: ocho décimas seguidas sí, y es menos de lo que se deja
 * sonar una cuerda al aire.
 */
export const AFINADA_SEGUIDA_MS = 800;

/**
 * Las seis cuerdas, grandes, con **cómo quedó cada una**.
 *
 * Es lo que se mira mientras se afina, y se mira desde donde se está con la
 * guitarra puesta. Estaba dentro del selector de afinación, y al escuchar el
 * selector se plegaba con las cuerdas dentro: justo mientras se afinaba no se
 * veía cuáles iban ya y cuáles faltaban. Ahora se queda a la vista, y cada
 * cuerda recuerda cómo sonó la última vez —afinada, alta o baja— hasta que
 * cambie la afinación, que las deja sin marcar.
 *
 * **Cada una es una pieza, y hundida** (`.hueco`): un hueco no se pulsa, y estas
 * no hacen nada al pulsarlas. **La que suena se enciende** con su piloto. En
 * `/afinar` son el aparato entero, sobre el fondo y no dentro de otra tarjeta
 * ([adr/0144](../../../docs/adr/0144-afinador-profesor-y-legales.md)): el relieve
 * se queda donde se mira.
 */
export function CuerdasDeLaAfinacion() {
  const tuningId = useSessionStore((state) => state.tuningId);
  const tuning = TUNINGS[tuningId];
  const sonando = useSessionStore(cuerdaQueSuena);

  /*
    Cómo quedó cada cuerda, apuntado **mientras se pinta** y no en un efecto:
    deriva de lo que suena, y con un efecto se pintaba una vez con la cuerda
    encendida y sin su marca. Otra afinación empieza sin marcas: las cuerdas son
    otras.
  */
  const [visto, setVisto] = useState<{
    readonly afinacion: string;
    readonly ultimo: string | null;
    readonly estados: Readonly<Record<number, TuningStatus>>;
  }>({ afinacion: tuningId, ultimo: null, estados: {} });
  if (visto.afinacion !== tuningId || sonando !== visto.ultimo) {
    const previos = visto.afinacion === tuningId ? visto.estados : {};
    const [numero, estado] = (sonando ?? ':').split(':');
    setVisto({
      afinacion: tuningId,
      ultimo: sonando,
      estados:
        sonando === null ? previos : { ...previos, [Number(numero)]: estado as TuningStatus },
    });
  }
  const suenaAhora = sonando === null ? null : Number(sonando.split(':')[0]);

  /*
    **El recorrido: una cuerda cada vez, de la sexta a la primera** (adr/0195).
    Quien no ha afinado nunca no sabe por dónde empezar ni cuándo ha acabado.
    Una cuerda cuenta como buena cuando se queda afinada `AFINADA_SEGUIDA_MS`
    seguidos; el orden se propone y no se exige, que afinar la primera antes no
    tiene nada de malo. Con todas buenas se apunta el logro, que es el primer
    reto de componer. Otra afinación empieza de cero, como las marcas.
  */
  const [buenas, setBuenas] = useState<{
    readonly afinacion: string;
    readonly cuerdas: ReadonlySet<number>;
  }>({ afinacion: tuningId, cuerdas: new Set() });
  if (buenas.afinacion !== tuningId) {
    setBuenas({ afinacion: tuningId, cuerdas: new Set() });
  }
  const buenasAhora = buenas.afinacion === tuningId ? buenas.cuerdas : SIN_CUERDAS;
  useEffect(() => {
    if (sonando === null || !sonando.endsWith(':afinada')) {
      return;
    }
    const numero = Number(sonando.split(':')[0]);
    const temporizador = setTimeout(() => {
      // Sin mirar la afinación: si cambia, el efecto se va y este temporizador con él.
      setBuenas((antes) => ({ ...antes, cuerdas: new Set([...antes.cuerdas, numero]) }));
    }, AFINADA_SEGUIDA_MS);
    return () => clearTimeout(temporizador);
  }, [sonando, tuningId]);
  const siguiente = tuning.strings.find((string) => !buenasAhora.has(string.number)) ?? null;
  useEffect(() => {
    if (siguiente === null) {
      apuntarLogro('afinado');
    }
  }, [siguiente]);

  return (
    <div className="flex flex-col gap-3">
      <ol aria-label="Cuerdas de la afinación" className="flex gap-2">
        {tuning.strings.map((string) => {
          const suena = suenaAhora === string.number;
          const toca = siguiente?.number === string.number;
          const oido = visto.afinacion === tuningId ? visto.estados[string.number] : undefined;
          // **«Afinada» solo cuando cuenta** (adr/0195): pasar por el cero no es
          // estar afinada, y la marca verde decía que sí mientras el recorrido
          // seguía pidiendo esa cuerda. En el cero sin haber llegado, que la deje
          // sonar; si se apagó antes, sin marca.
          const estado =
            oido === 'afinada' && !buenasAhora.has(string.number)
              ? suena
                ? 'déjala sonar'
                : undefined
              : oido;
          return (
            <li
              key={string.number}
              aria-current={suena ? 'true' : undefined}
              data-toca={toca ? '' : undefined}
              className={`hueco flex grow basis-0 flex-col items-center gap-0.5 px-1 pt-3 pb-3 ${
                suena ? 'piloto text-brass-bright' : 'text-text'
              } ${toca ? 'outline-brass outline-2 outline-offset-2' : ''}`}
            >
              <span className="font-mono text-2xl sm:text-3xl">
                {noteName(midiToPitchClass(string.midi), tuning.accidental)}
              </span>
              <span className="text-text-muted font-mono text-xs">{string.number}.ª</span>
              {/* El hueco está siempre, para que la fila no crezca con la primera
                marca. La marca lleva forma además de color, como todas. */}
              <span
                className={`flex min-h-4 items-center gap-1 text-xs ${
                  estado === 'afinada' ? 'text-tube-bright' : 'text-text-muted'
                }`}
              >
                {estado === 'afinada' && <Marca tono="entra" />}
                {estado}
              </span>
              {suena && <span className="sr-only">, sonando</span>}
              {buenasAhora.has(string.number) && <span className="sr-only">, ya está</span>}
            </li>
          );
        })}
      </ol>
      {/* Lo que toca ahora, dicho. Cambia una vez por cuerda: como región viva no
          molesta, y quien no ve la pantalla sabe cuándo pasar a la siguiente. */}
      <p aria-live="polite" className={siguiente === null ? 'text-tube-bright' : 'text-text'}>
        {siguiente === null
          ? `Las ${tuning.strings.length} cuerdas, afinadas. Ya puedes tocar.`
          : buenasAhora.size === 0
            ? `Empieza por la ${siguiente.number}.ª (${siguiente.label}): tócala al aire y gira la clavija hasta que diga que está afinada.`
            : `Ahora la ${siguiente.number}.ª (${siguiente.label}). Van ${buenasAhora.size} de ${tuning.strings.length}.`}
      </p>
    </div>
  );
}

const SIN_CUERDAS: ReadonlySet<number> = new Set();
