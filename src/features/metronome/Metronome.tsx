'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { Chip } from '@ui/Chip';
import { IconoParar, IconoSonar } from '@ui/icons';
import { Field } from '@ui/Field';
import { TextField } from '@ui/TextField';
import { cerrarAlSalirElFoco } from '@ui/cerrar-al-salir-el-foco';

import { WebAudioMetronome, type Metronome as MetronomeEngine } from '@audio/metronome';
import { BEATS_PER_BAR, clampBpm, MAX_BPM, MIN_BPM } from '@core/music';
import { useClaqueta } from '@state/claqueta';
import { selectActions, useSessionStore } from '@state/session-store';

export interface MetronomeProps {
  /** Para poder probarlo sin audio de verdad. */
  readonly createMetronome?: () => MetronomeEngine;
}

/**
 * El metrónomo: pulso a la velocidad que elijas.
 *
 * El tempo se puede escribir o ajustar de dos en dos.
 *
 * **En la barra va una pastilla y nada más**, con dos mitades: el triángulo, que
 * lo pone y lo para, y «100 bpm», que abre el resto —el tempo, el compás y la luz del pulso—. Entero
 * en la cabecera eran un círculo, un campo, «−», «+», el compás y las luces, y
 * en un teléfono partía la barra de componer en dos filas: ciento treinta y tres
 * píxeles de mandos antes de la canción. Lo que se toca mientras suena es el
 * clic; el tempo se pone una vez y se vuelve poco.
 */
export function Metronome({ createMetronome }: MetronomeProps = {}) {
  // El tempo vive en el store y no aquí dentro. Lo necesita también la captura
  // —para medir cuántos pulsos dura cada acorde que se toca— y un feature no
  // importa de otro, así que sube a `state/`. De paso deja de perderse al
  // cambiar de pantalla.
  const bpm = useSessionStore((state) => state.bpm);
  const beatsPerBar = useSessionStore((state) => state.beatsPerBar);
  const actions = useSessionStore(selectActions);
  const [running, setRunning] = useState(false);
  const [beat, setBeat] = useState(0);
  /**
   * Lo que hay escrito en el campo mientras se escribe, que **no siempre es un
   * tempo**.
   *
   * Sin esto el campo no se podía teclear. Iba pegado al store y cada pulsación
   * pasaba por `clampBpm`: al borrarlo saltaba a 30 —el mínimo—, y el siguiente
   * dígito se escribía detrás, así que «130» se tecleaba como «301» y quedaba en
   * 300. Cualquier tempo que no salga de los botones era inalcanzable.
   *
   * Un «1» a medio escribir no es un tempo de 1: es un tempo sin terminar. Así
   * que mientras se escribe manda el texto, al store solo sube lo que ya cabe en
   * el rango, y al salir del campo se acota y se normaliza. Nulo quiere decir
   * «nadie está escribiendo»: entonces lo que se ve es el tempo de verdad, y por
   * eso `change` lo devuelve a nulo —si no, pulsar «+» no movería el número.
   */
  const [escrito, setEscrito] = useState<string | null>(null);
  /**
   * Si hay una toma con su propio clic sonando.
   *
   * **Mientras la hay, este se aparta**: dos metrónomos a la vez son dos pulsos
   * que no coinciden, y el de la toma es el que manda porque es contra el que se
   * mide lo tocado. Y el tempo no se deja cambiar, que dejaría la rejilla de la
   * toma en un tempo y lo que se toca en otro.
   */
  const enLaToma = useClaqueta((estado) => estado.enLaToma);

  const engineRef = useRef<MetronomeEngine | null>(null);
  const panel = useId();
  const factoryRef = useRef(createMetronome);
  useEffect(() => {
    factoryRef.current = createMetronome;
  });

  // Al salir de la pantalla se calla. Sin esto seguiría sonando en una pestaña
  // que ya no estás mirando.
  useEffect(() => {
    return () => {
      void engineRef.current?.dispose();
      engineRef.current = null;
    };
  }, []);

  // Al empezar una toma, el de la barra se calla. No vuelve solo al acabar: lo
  // que se quería oír era la toma, y volver a sonar sin pedirlo sorprende. Se
  // escucha al almacén y no a `enLaToma` en un efecto: es un aviso de fuera, y
  // pintar desde un efecto encadenaría renders.
  useEffect(
    () =>
      useClaqueta.subscribe((estado, previo) => {
        if (estado.enLaToma && !previo.enLaToma) {
          engineRef.current?.stop();
          setRunning(false);
          setBeat(0);
        }
      }),
    [],
  );

  function engine(): MetronomeEngine {
    /* v8 ignore next -- sin fabrica se usa el metronomo de verdad, que es el de la aplicacion */
    engineRef.current ??= factoryRef.current?.() ?? new WebAudioMetronome();
    return engineRef.current;
  }

  async function toggle(): Promise<void> {
    if (running) {
      engine().stop();
      setRunning(false);
      setBeat(0);
      return;
    }
    await engine().start({ bpm, beatsPerBar, onBeat: setBeat });
    setRunning(true);
  }

  function change(next: number): void {
    const value = clampBpm(next);
    setEscrito(null);
    actions.setTempo(value, beatsPerBar);
    engineRef.current?.setBpm(value);
  }

  /** Lo que se teclea: al store solo sube lo que ya es un tempo. */
  function tecleando(texto: string): void {
    setEscrito(texto);
    const numero = Number(texto);
    if (texto.trim() !== '' && Number.isFinite(numero) && numero === clampBpm(numero)) {
      actions.setTempo(numero, beatsPerBar);
      engineRef.current?.setBpm(numero);
    }
  }

  /** Al salir del campo se acota lo que quedara a medias, o se deja como estaba. */
  function terminarDeEscribir(): void {
    const numero = Number(escrito);
    if (escrito !== null && escrito.trim() !== '' && Number.isFinite(numero)) {
      change(numero);
      return;
    }
    setEscrito(null);
  }

  return (
    <div className="flex items-center">
      {/*
        **Una sola pastilla: el aparato y su tempo** (adr/0150). Eran dos —«▶
        Metrónomo» y «100 bpm»— con su hueco entre medias, ciento noventa píxeles
        de la fila de arriba para un mando que se toca poco. Juntos, el triángulo
        ya no se confunde con el de «Ensayar», que es lo que obligó a ponerle el
        nombre a la vista: va pegado a un tempo, y un triángulo al lado de «100
        bpm» solo puede ser el metrónomo. El nombre sigue en el `aria-label`, y
        empieza por «Metrónomo» para quien lo pide con la voz.

        Dos botones dentro y no uno: poner el clic y cambiar el tempo son dos
        cosas, y cada mitad mide sus cuarenta y cuatro.
      */}
      <span
        role="group"
        aria-label="Metrónomo y tempo"
        className="border-border inline-flex items-stretch rounded-md border"
      >
        {/*
          Es un `Chip` y no un botón escrito a mano: lo puesto lleva su piloto,
          como cualquier pastilla marcada de la fila.
        */}
        <Chip
          onClick={() => void toggle()}
          disabled={enLaToma}
          pressed={running}
          tone="quiet"
          tamano="compacto"
          ariaLabel="Metrónomo"
          title={
            enLaToma
              ? 'La toma lleva su propio clic'
              : running
                ? 'Parar el metrónomo'
                : 'Poner el metrónomo'
          }
          className="rounded-r-none"
        >
          {/* El cuadrado y el triángulo son los de cualquier aparato desde hace
              cincuenta años, pero dibujados: escritos como caracteres, `■` y `▶`
              los pinta cada sistema a su manera y a su tamaño, que es lo mismo
              que ya se dijo de los emoji. */}
          {running ? <IconoParar /> : <IconoSonar />}
        </Chip>
        <span aria-hidden="true" className="bg-border my-2 w-px" />

        {/*
          El resto, **en un panel que flota por encima de todo** (`popover`).

          Un `Disclosure` que flota no sirve aquí: su panel se ancla dentro de la
          barra, y la barra de componer se desplaza de lado en un teléfono, así que
          lo recortaría. El `popover` del navegador sale en la capa de arriba, no
          lo recorta nadie, se cierra con Escape o tocando fuera, y el botón que lo
          abre dice solo si está abierto.
        */}
        <button
          type="button"
          popoverTarget={panel}
          disabled={enLaToma}
          title={enLaToma ? 'El tempo no se cambia a mitad de una toma' : undefined}
          className="text-text-muted enabled:hover:bg-surface-raised enabled:hover:text-text min-h-tap flex shrink-0 cursor-pointer items-center gap-2 rounded-r-md px-3 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-60"
          // **Empieza por lo que se ve**, «100 bpm» (WCAG 2.5.3): quien lo usa
          // con la voz dice lo que lee en el botón, y el nombre era «Tempo: 100
          // pulsos por minuto», que no contiene «100 bpm». Detrás va lo que abre.
          aria-label={`${bpm} bpm, tempo y compás`}
        >
          <span className="font-mono tabular-nums">
            {bpm}
            {/* En un teléfono, en el transporte de componer, las unidades no caben
                y el número al lado del triángulo se sigue leyendo (adr/0202). */}
            <span className="max-sm:sr-only"> bpm</span>
          </span>
          {/* La luz del pulso, a la vista y no dentro del panel: quien toca con
              auriculares puestos o con el ampli alto necesita verlo además de
              oírlo, y el panel está cerrado mientras se toca. */}
          {running && (
            <span aria-hidden="true" className="flex gap-1">
              {Array.from({ length: beatsPerBar }, (_, index) => (
                <span
                  key={index}
                  className={`block h-2 w-2 rounded-full ${
                    index === beat
                      ? index === 0
                        ? 'bg-brass-bright'
                        : 'bg-text-muted'
                      : 'bg-border'
                  }`}
                />
              ))}
            </span>
          )}
        </button>
      </span>
      <span className="sr-only" aria-live="off">
        {running ? `Metrónomo a ${bpm} pulsos por minuto` : 'Metrónomo parado'}
      </span>

      <div
        id={panel}
        popover="auto"
        // Lleva velo y parece modal: si el tabulador se sale, se cierra, en vez
        // de seguir por los controles que tapa.
        onBlur={cerrarAlSalirElFoco}
        aria-label="Tempo y compás"
        // El navegador lo centra con `margin: auto`, y la hoja base de Tailwind
        // pone todos los márgenes a cero: sin `m-auto` sale pegado a la esquina.
        className="superficie-alta text-text backdrop:bg-night/50 m-auto p-4"
      >
        <div className="flex flex-col gap-3">
          <p className="rotulo">Tempo</p>
          <div className="flex items-center gap-2">
            <Chip onClick={() => change(bpm - 2)} ariaLabel="Dos pulsos menos" tone="quiet">
              −
            </Chip>
            {/* `ui/TextField` y no un `<input>` a mano: el de aquí tenía su
                propio borde, a 1,3:1 sobre el panel, y era el único campo de
                escribir de la aplicación fuera del molde. Va en una caja de
                cinco rem porque el campo pide su ancho por nombre —`completo`
                o `crece`— y aquí lo que hace falta es el de tres dígitos. */}
            <div className="w-20">
              <TextField
                label="Pulsos por minuto"
                compact
                type="number"
                inputMode="numeric"
                min={MIN_BPM}
                max={MAX_BPM}
                value={escrito ?? bpm}
                onChange={(event) => tecleando(event.target.value)}
                onBlur={terminarDeEscribir}
                // Enter cierra lo escrito sin tener que salir del campo, que es lo
                // que hace cualquiera al terminar de poner un tempo.
                onKeyDown={(event) => event.key === 'Enter' && terminarDeEscribir()}
                className="text-center font-mono tabular-nums"
              />
            </div>
            <span className="text-text-muted font-mono text-xs">bpm</span>
            <Chip onClick={() => change(bpm + 2)} ariaLabel="Dos pulsos más" tone="quiet">
              +
            </Chip>
          </div>

          {/*
            El compás, **también en un teléfono**.

            Estaba escondido por debajo de 640, y no porque sobrara: en la
            cabecera ganaba una fila de cuarenta y pico píxeles y el panel de la
            rueda dejaba de caber. En un panel aparte no le quita sitio a nadie, y
            en un teléfono vuelve a haber manera de salir del 4/4.
          */}
          <Field
            label="Compás"
            ancho="auto"
            className="pr-8 pl-2 font-mono"
            value={beatsPerBar}
            onChange={(event) => {
              const value = Number(event.target.value);
              actions.setTempo(bpm, value);
              if (running) {
                void engine().start({ bpm, beatsPerBar: value, onBeat: setBeat });
              }
            }}
          >
            {BEATS_PER_BAR.map((beats) => (
              <option key={beats} value={beats}>
                {beats}
              </option>
            ))}
          </Field>
        </div>
      </div>
    </div>
  );
}
