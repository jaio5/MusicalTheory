'use client';

import { useId, useState } from 'react';

import { oirLaGrabacionEntera } from '@audio/analyze-recording';
import {
  AJUSTE_MAX_MS,
  capaDesdeElCompasUno,
  mezclaDeLasCapas,
  clampBpm,
  MAX_CAPAS,
  PASO_DEL_AJUSTE_MS,
} from '@core/music';
import { escribirWav } from '@core/wav';
import { descargarBytes, TIPO_WAV } from '@media/descargar';
import { useCapas, vaAlTempo, type Capa } from '@state/capas';
import { escribirUnaGrabacion } from '@state/escribir-una-grabacion';
import { useSessionStore } from '@state/session-store';
import { Button } from '@ui/Button';
import { Chip } from '@ui/Chip';
import { IconoDescargar, IconoMicro, IconoPapelera } from '@ui/icons';
import { cerrarAlSalirElFoco } from '@ui/cerrar-al-salir-el-foco';

import type { CapaEncima } from './use-capa-encima';

/** Lo que se ha movido una capa, dicho: «en su sitio», «20 ms antes». */
export function loMovido(ajusteMs: number): string {
  if (ajusteMs === 0) {
    return 'en su sitio';
  }
  return `${Math.abs(ajusteMs)} ms ${ajusteMs < 0 ? 'antes' : 'después'}`;
}

/** Lo que dura una capa, en minutos y segundos. */
function duracion(segundos: number): string {
  const entero = Math.round(segundos);
  return `${Math.floor(entero / 60)}:${String(entero % 60).padStart(2, '0')}`;
}

/** El nombre del fichero de una capa: «capa-1-100bpm.wav». */
export function ficheroDeLaCapa(capa: Pick<Capa, 'nombre' | 'bpm'>): string {
  const nombre = capa.nombre.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  return `${nombre}-${Math.round(capa.bpm)}bpm.wav`;
}

/**
 * Guarda una capa en el disco de quien la grabó, desde el compás uno de la
 * canción y con lo que se haya movido a mano
 * ([adr/0283](../../../docs/adr/0283-una-capa-se-lleva-en-un-wav.md)). No sale
 * del equipo: el navegador la escribe en la carpeta de descargas.
 */
function llevarse(capa: Capa): void {
  const muestras = capaDesdeElCompasUno(
    capa.samples,
    capa.sampleRate,
    capa.desfaseMs,
    capa.ajusteMs,
  );
  descargarBytes(escribirWav(muestras, capa.sampleRate), ficheroDeLaCapa(capa), TIPO_WAV);
}

/**
 * Guarda en un solo fichero **las capas que suenan, mezcladas** como se oyen
 * aquí: cada una en su sitio y a su volumen
 * ([adr/0298](../../../docs/adr/0298-las-capas-se-llevan-mezcladas.md)). La
 * canción que suena debajo no va: la toca el reproductor, y no se graba.
 */
function llevarseLaMezcla(capas: readonly Capa[], bpm: number): void {
  const mezcla = mezclaDeLasCapas(
    // Quien llama ya ha dejado solo las que suenan.
    capas.map((capa) => ({ ...capa, nivel: capa.volumen })),
  );
  /* v8 ignore next 3 -- el boton solo se pinta con dos capas que suenan */
  if (mezcla === null) {
    return;
  }
  descargarBytes(
    escribirWav(mezcla.muestras, mezcla.sampleRate),
    `mezcla-de-capas-${Math.round(bpm)}bpm.wav`,
    TIPO_WAV,
  );
}

/**
 * Lee una capa y la escribe en la hoja como una parte nueva, que es como se ve
 * en tablatura ([adr/0290](../../../docs/adr/0290-una-capa-se-escribe-en-la-hoja.md)).
 *
 * Es una toma con su cuenta: el compás uno cae donde dice su desfase, con lo que
 * se haya movido a mano, y va al tempo de la canción. Devuelve lo que hay que
 * decir. El sonido se lee aquí, en el navegador, y no sale.
 */
async function escribirEnLaHoja(capa: Capa, oir: typeof oirLaGrabacionEntera): Promise<string> {
  try {
    const oida = await oir({ samples: capa.samples, sampleRate: capa.sampleRate });
    const escrita = escribirUnaGrabacion(
      { chords: oida.chords, fotogramas: oida.fotogramas, dura: capa.segundos * 1000 },
      { nombre: capa.nombre, bpm: capa.bpm, empiezaEn: capa.desfaseMs - capa.ajusteMs },
    );
    if (escrita.partId === null) {
      /* v8 ignore next -- sin parte escrita, `apuntarLoTocado` siempre dice por qué */
      return escrita.aviso ?? 'No he podido leer nada de esta capa.';
    }
    return `Escrita al final de la hoja como ${
      escrita.papel === 'punteo' ? 'punteo' : 'acordes'
    }: la parte «${capa.nombre}».`;
  } catch {
    return 'No he podido leer esta capa.';
  }
}

/**
 * Las capas: grabar tomas encima de la canción y mezclarlas con la banda
 * ([adr/0278](../../../docs/adr/0278-las-capas-se-graban-encima-de-la-cancion.md)).
 *
 * **Es un `popover`**, como el mando de la banda y por lo mismo (adr/0065): vive
 * en la hoja de la barra. Y está a su lado porque es su continuación: la banda
 * son las pistas que toca la aplicación; las capas, las que tocas tú.
 *
 * Cada capa lleva lo que la banda en sus pistas —el interruptor y el volumen,
 * que se oyen al momento— y una cosa más, **moverla a mano**: dónde cae una
 * grabación sale de dos latencias que el navegador estima, y la última palabra
 * la tiene el oído.
 */
export function MandoDeLasCapas({
  capa,
  onGrabando,
  oir = oirLaGrabacionEntera,
}: {
  /** Oír una capa entera para escribirla: los tests pasan el suyo, que jsdom no tiene Web Audio. */
  readonly oir?: typeof oirLaGrabacionEntera;
  readonly capa: CapaEncima;
  /** Ha empezado a grabar: quien lo pinta quita de en medio lo que tape la hoja. */
  readonly onGrabando: () => void;
}) {
  const capas = useCapas((state) => state.capas);
  const noSeGuardan = useCapas((state) => state.noSeGuardan);
  const acciones = useCapas((state) => state.acciones);
  const bpm = useSessionStore((state) => clampBpm(state.bpm));
  const panel = useId();

  const llenas = capas.length >= MAX_CAPAS;
  // Lo que se lleva uno mezclado: lo que suena al escuchar, ni más ni menos.
  const enLaMezcla = capas.filter((una) => una.suena && una.volumen > 0 && vaAlTempo(una, bpm));
  const ocupado = capa.fase !== 'quieto';

  return (
    <>
      <Chip
        // Lo abre el navegador por `popoverTarget`: el clic no tiene más que hacer.
        onClick={() => undefined}
        tamano="compacto"
        title="Tomas grabadas encima de la canción, cada una con su volumen"
        ariaLabel={capas.length === 0 ? 'Capas, ninguna grabada' : `Capas: ${capas.length}`}
        popoverTarget={panel}
      >
        {capas.length === 0 ? 'Capas' : `Capas: ${capas.length}`}
      </Chip>

      <div
        id={panel}
        popover="auto"
        aria-label="Las capas"
        // Si el tabulador se sale, se cierra (adr/0084).
        onBlur={cerrarAlSalirElFoco}
        className="superficie-alta text-text backdrop:bg-night/50 m-auto max-h-[calc(100dvh-2rem)] w-[min(24rem,calc(100vw-1.5rem))] overflow-y-auto p-4"
      >
        <div className="flex flex-col gap-3">
          <p className="rotulo">Las capas</p>
          <p className="text-text-muted">
            Suena la canción con un compás de entrada y lo que toques se queda encima, como una
            pista más. Hasta tres minutos.
          </p>

          <Button
            onClick={() => {
              void capa.grabar().then((grabando) => {
                if (grabando) {
                  onGrabando();
                }
              });
            }}
            disabled={ocupado || llenas}
            className="self-start"
          >
            <IconoMicro />
            Grabar una capa
          </Button>
          <p className="text-text-muted">
            {llenas
              ? `Caben ${MAX_CAPAS}: quita una para grabar otra.`
              : 'Con auriculares: por los altavoces, la canción se cuela en la grabación.'}
          </p>
          {capa.mensaje !== null && (
            <p role="alert" className="text-oxblood-bright">
              {capa.mensaje}
            </p>
          )}

          {capas.length > 0 && (
            <ul aria-label="Las capas grabadas" className="flex flex-col gap-3">
              {capas.map((una) => (
                <FilaDeCapa
                  key={una.id}
                  capa={una}
                  alTempo={vaAlTempo(una, bpm)}
                  onAlternar={() => acciones.alternar(una.id)}
                  onVolumen={(volumen) => acciones.ponerVolumen(una.id, volumen)}
                  onAjustar={(ajusteMs) => acciones.ajustar(una.id, ajusteMs)}
                  onQuitar={() => acciones.quitar(una.id)}
                  onEscribir={() => escribirEnLaHoja(una, oir)}
                />
              ))}
            </ul>
          )}

          {enLaMezcla.length > 1 && (
            <div className="flex flex-col gap-1">
              <Button
                variant="quiet"
                className="self-start"
                onClick={() => llevarseLaMezcla(enLaMezcla, bpm)}
              >
                <IconoDescargar />
                Descargar la mezcla
              </Button>
              <p className="text-text-muted">
                Las {enLaMezcla.length} capas que suenan, en un solo fichero y cada una a su
                volumen. La canción de debajo no va.
              </p>
            </div>
          )}

          {noSeGuardan && (
            <p role="alert" className="text-oxblood-bright">
              Este navegador no deja guardar las capas: suenan, pero al recargar se perderán.
            </p>
          )}
          <p className="text-text-muted">
            Se guardan en este navegador, con la canción que hay delante: no viajan a tu cuenta y el
            sonido no sale de este equipo.
          </p>
        </div>
      </div>
    </>
  );
}

function FilaDeCapa({
  capa,
  alTempo,
  onAlternar,
  onVolumen,
  onAjustar,
  onQuitar,
  onEscribir,
}: {
  /** La lee y la escribe en la hoja; devuelve lo que hay que decir. */
  readonly onEscribir: () => Promise<string>;
  readonly capa: Capa;
  readonly alTempo: boolean;
  readonly onAlternar: () => void;
  readonly onVolumen: (volumen: number) => void;
  readonly onAjustar: (ajusteMs: number) => void;
  readonly onQuitar: () => void;
}) {
  const volumen = Math.round(capa.volumen * 100);
  const [leyendo, setLeyendo] = useState(false);
  const [dicho, setDicho] = useState<string | null>(null);
  return (
    <li className="border-border flex flex-col gap-1 border-t pt-2">
      <div className="flex items-center gap-3">
        <Chip
          onClick={onAlternar}
          pressed={capa.suena}
          disabled={!alTempo}
          tone="quiet"
          tamano="compacto"
          ariaLabel={`${capa.nombre}, ${duracion(capa.segundos)}`}
          className="w-[7.5rem] shrink-0"
        >
          {capa.nombre}
        </Chip>
        <input
          aria-label={`Volumen: ${capa.nombre}`}
          type="range"
          min={0}
          max={100}
          step={5}
          value={volumen}
          disabled={!alTempo || !capa.suena}
          onChange={(evento) => onVolumen(Number(evento.target.value) / 100)}
          aria-valuetext={`${volumen} por ciento`}
          className="accent-brass min-h-tap min-w-0 flex-1 disabled:opacity-50"
        />
        <Button
          variant="quiet"
          tamano="compacto"
          onClick={onQuitar}
          aria-label={`Quitar ${capa.nombre}`}
          title="Quitar esta capa"
        >
          <IconoPapelera />
        </Button>
      </div>

      {/* Descargar va abajo y a la derecha: arriba, con el nombre, el volumen y
          quitar, a 390 de ancho el volumen se quedaba en 68 px. */}
      <div className="flex items-center gap-2">
        {alTempo ? (
          <div
            role="group"
            aria-label={`Mover ${capa.nombre}`}
            className="flex min-w-0 flex-1 items-center gap-2"
          >
            <Chip
              onClick={() => onAjustar(capa.ajusteMs - PASO_DEL_AJUSTE_MS)}
              disabled={capa.ajusteMs <= -AJUSTE_MAX_MS}
              tone="quiet"
              tamano="compacto"
              ariaLabel={`Adelantar ${capa.nombre}`}
            >
              Antes
            </Chip>
            <Chip
              onClick={() => onAjustar(capa.ajusteMs + PASO_DEL_AJUSTE_MS)}
              disabled={capa.ajusteMs >= AJUSTE_MAX_MS}
              tone="quiet"
              tamano="compacto"
              ariaLabel={`Atrasar ${capa.nombre}`}
            >
              Después
            </Chip>
            <span className="text-text-muted" aria-live="polite">
              {loMovido(capa.ajusteMs)}
            </span>
          </div>
        ) : (
          <p className="text-text-muted min-w-0 flex-1">
            Grabada a {Math.round(capa.bpm)}: con la canción a otro tempo no suena.
          </p>
        )}
        <Button
          variant="quiet"
          tamano="compacto"
          onClick={() => llevarse(capa)}
          aria-label={`Descargar ${capa.nombre}`}
          title="Guardarla en este equipo como un WAV, desde el compás uno de la canción"
          className="shrink-0"
        >
          <IconoDescargar />
        </Button>
      </div>

      {/* Solo al tempo: a otro, sus compases no son los de la canción. */}
      {alTempo && (
        <div className="flex flex-wrap items-center gap-2">
          <Chip
            onClick={() => {
              setLeyendo(true);
              setDicho(null);
              void onEscribir().then((mensaje) => {
                setDicho(mensaje);
                setLeyendo(false);
              });
            }}
            disabled={leyendo}
            tamano="compacto"
            ariaLabel={`Escribir ${capa.nombre} en la hoja`}
            title="Leerla y escribirla como una parte nueva, para verla en tablatura"
          >
            Escribirla en la hoja
          </Chip>
          <span role="status" className="text-text-muted min-w-0 flex-1">
            {leyendo ? 'Leyéndola…' : dicho}
          </span>
        </div>
      )}
    </li>
  );
}
