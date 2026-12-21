'use client';

/**
 * Una canción para seguir: el vídeo arriba y la tablatura pasando por debajo de
 * una marca que no se mueve (adr/0207).
 *
 * Es «la tira que corre»: se mira siempre al mismo punto, como en un juego de
 * ritmo, y por eso la tablatura es una sola línea y no una hoja.
 *
 * Una acción a la vista —«Tocar»— y lo demás recogido en «Más»: corregir la
 * coincidencia y repetir un trozo se hacen de vez en cuando, y tocar, siempre.
 * El trozo son compases enteros (adr/0218).
 */

import { useCallback, useId, useState, type ReactNode } from 'react';

import { cifra } from '@core/cifras';
import {
  comoReloj,
  estirar,
  fijarPunto,
  MAX_PUNTOS,
  moverElInicio,
  moverPunto,
  quitarPunto,
  VELOCIDADES,
  type Sincronia,
} from '@core/tutorial';
import { direccionDelMarco } from '@media/video-de-youtube';
import { Aviso } from '@ui/Aviso';
import { Button } from '@ui/Button';
import { cerrarAlSalirElFoco } from '@ui/cerrar-al-salir-el-foco';

import { useReproductor } from './use-reproductor';

export interface ReproductorProps {
  readonly titulo: string;
  /** El identificador del vídeo en YouTube. Vacío si suena un fichero propio. */
  readonly video: string;
  /** Un vídeo o un sonido del equipo, en vez del de YouTube. No sale de aquí (adr/0219). */
  readonly propio?: Blob;
  readonly fichero: Uint8Array;
  readonly pista: number;
  readonly sincronia: Sincronia;
  readonly alAjustar: (sincronia: Sincronia) => void;
  /**
   * Cambiar de pista, si el fichero trae más de una (adr/0240). Quien lo recibe
   * cambia `pista`, y la tablatura se vuelve a abrir con ella.
   */
  readonly alCambiarDePista?: (indice: number) => void;
  /** Lo que va junto al título: volver, guardar. */
  readonly acciones?: ReactNode;
}

/** La velocidad que toca después de esta, dando la vuelta. */
function siguienteVelocidad(actual: number): number {
  const i = VELOCIDADES.findIndex((v) => v === actual);
  return VELOCIDADES[(i + 1) % VELOCIDADES.length]!;
}

/** `1:04,35`: el reloj con centésimas, para lo que se ajusta a oído. */
function conCentesimas(ms: number): string {
  return `${comoReloj(ms)},${String(Math.floor((ms % 1000) / 10)).padStart(2, '0')}`;
}

export function Reproductor({
  titulo,
  video,
  propio,
  fichero,
  pista,
  sincronia,
  alAjustar,
  alCambiarDePista,
  acciones,
}: ReproductorProps) {
  // En el estado y no en una referencia: la tablatura se abre cuando existen.
  const [lienzo, setLienzo] = useState<HTMLDivElement | null>(null);
  const [ventana, setVentana] = useState<HTMLDivElement | null>(null);
  // Suelto y no en un objeto: `alMontarElMarco` va a un `ref`, y el analizador
  // de React daría por referencia todo lo que colgase del mismo objeto.
  const {
    ahoraEnElVideo,
    alMontarElMarco,
    alMontarElPropio,
    cambiarVelocidad,
    compas,
    compases,
    duracionMs,
    fase,
    inicioDelCompas,
    irAlVideo,
    listo,
    noSuena,
    parar,
    pedido,
    pistas,
    quitarRepeticion,
    repetirCompases,
    sonando,
    tocar,
    trozo,
    velocidad,
    videoMs,
  } = useReproductor({ lienzo, ventana, fichero, pista, sincronia });
  const mas = useId();
  // El compás que se va a clavar: el que suena, hasta que se elige otro.
  const [elegido, setElegido] = useState<number | null>(null);
  const [noSeFijo, setNoSeFijo] = useState(false);
  const paraFijar = elegido ?? compas;
  const puntos = sincronia.puntos ?? [];

  function fijarElCompas(): void {
    const tabMs = inicioDelCompas(paraFijar);
    const nueva =
      tabMs === null
        ? sincronia
        : fijarPunto(sincronia, { compas: paraFijar, tabMs }, ahoraEnElVideo());
    setNoSeFijo(nueva === sincronia);
    if (nueva !== sincronia) {
      setElegido(null);
      alAjustar(nueva);
    }
  }
  /*
    La dirección del fichero se hace al montar el elemento y se suelta con él: en
    el mismo sitio, para que no quede ninguna apuntando a un fichero que ya nadie
    toca. Es un `blob:` de esta pestaña; el fichero no viaja (adr/0219).
  */
  const montarElPropio = useCallback(
    (elemento: HTMLVideoElement | null) => {
      /* v8 ignore next 3 -- con una limpieza devuelta, React 19 no llama a la referencia con nulo */
      if (elemento === null || propio === undefined) {
        return;
      }
      const direccion = URL.createObjectURL(propio);
      elemento.src = direccion;
      const dejar = alMontarElPropio(elemento);
      return () => {
        dejar?.();
        URL.revokeObjectURL(direccion);
      };
    },
    [propio, alMontarElPropio],
  );

  return (
    <section aria-label={titulo} className="flex h-full min-h-0 flex-col">
      <header className="px-margen flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2 py-3">
        <h2 className="font-display min-w-0 basis-full truncate text-xl sm:flex-1 sm:basis-0">
          {titulo}
        </h2>
        {fase === 'abierta' && (
          <p className="border-border bg-surface rounded-md border px-3 py-1 font-mono">
            Compás {compas} de {compases}
          </p>
        )}
        {acciones}
      </header>

      {/* Un sonido no tiene nada que enseñar, y un fichero que no se deja
          reproducir tampoco: el elemento sigue ahí, que es quien suena, y su
          hueco se lo queda la tablatura. */}
      <div
        className={
          noSuena || propio?.type.startsWith('audio/') === true
            ? 'hidden'
            : 'px-margen flex shrink-0 justify-center pb-3'
        }
      >
        <div className="bg-night text-bulb relative aspect-video w-full max-w-2xl overflow-hidden rounded-md">
          {propio !== undefined ? (
            <video
              ref={montarElPropio}
              aria-label={`Vídeo de ${titulo}`}
              playsInline
              preload="metadata"
              className="absolute inset-0 h-full w-full"
            />
          ) : pedido ? (
            <iframe
              ref={alMontarElMarco}
              src={direccionDelMarco(video, window.location.origin)}
              title={`Vídeo de ${titulo}`}
              allow="autoplay; encrypted-media; picture-in-picture"
              referrerPolicy="strict-origin-when-cross-origin"
              className="absolute inset-0 h-full w-full border-0"
            />
          ) : (
            <p className="absolute inset-0 grid place-items-center p-4 text-center text-balance">
              El vídeo se pide a YouTube cuando pulses «Tocar». Hasta entonces esta página no se
              conecta con nadie.
            </p>
          )}
        </div>
      </div>

      {noSuena && (
        <div className="px-margen shrink-0 pb-3">
          <Aviso mensaje="Este navegador no sabe reproducir ese fichero. Prueba con un MP4 o un MP3." />
        </div>
      )}

      <div
        ref={setVentana}
        className="tira-que-corre border-border bg-surface-raised relative min-h-40 flex-1 overflow-x-auto overflow-y-hidden border-y"
      >
        <div ref={setLienzo} />
        {fase === 'abriendo' && (
          <p role="status" className="text-text-muted absolute inset-0 grid place-items-center">
            Abriendo la tablatura…
          </p>
        )}
        {fase === 'no-se-lee' && (
          <div className="absolute inset-0 grid place-items-center p-4">
            <Aviso mensaje="Este fichero no se deja leer como tablatura. Prueba con un Guitar Pro (.gp, .gp5, .gpx) o un MusicXML." />
          </div>
        )}
      </div>

      <footer className="px-margen bg-surface flex shrink-0 flex-wrap items-center gap-3 py-3">
        <Button onClick={sonando ? parar : tocar} disabled={fase !== 'abierta'}>
          {sonando ? 'Parar' : 'Tocar'}
        </Button>
        <span className="text-text-muted font-mono">{comoReloj(videoMs)}</span>
        <input
          type="range"
          aria-label="Por dónde va el vídeo"
          aria-valuetext={`${comoReloj(videoMs)} de ${comoReloj(duracionMs)}`}
          className="h-tap accent-brass min-w-24 flex-1"
          min={0}
          max={Math.max(1, duracionMs)}
          step={1000}
          value={Math.min(videoMs, Math.max(1, duracionMs))}
          disabled={!listo}
          onChange={(e) => irAlVideo(Number(e.target.value))}
        />
        <span className="text-text-muted font-mono">{comoReloj(duracionMs)}</span>
        <Button
          variant="quiet"
          aria-label={`Velocidad: ${cifra(velocidad * 100)} %. Cambiar`}
          onClick={() => cambiarVelocidad(siguienteVelocidad(velocidad))}
        >
          {cifra(velocidad * 100)} %
        </Button>
        <Button variant="quiet" popoverTarget={mas}>
          Más
        </Button>
        {/*
          Un `popover` y no un `Disclosure`: el transporte está pegado abajo, y lo
          que se abriese hacia abajo se saldría de la pantalla (adr/0065). Se
          queda en la esquina de abajo y **sin velo**: corregir la coincidencia
          se hace mirando la tablatura, y un panel centrado la taparía.
        */}
        <div
          id={mas}
          popover="auto"
          aria-label="Más"
          onBlur={cerrarAlSalirElFoco}
          className="superficie-alta text-text mt-auto mr-3 mb-20 ml-auto max-h-[70dvh] w-[min(22rem,calc(100vw-1.5rem))] overflow-y-auto p-4"
        >
          <div className="flex flex-col gap-4">
            {alCambiarDePista !== undefined && pistas.length > 1 && (
              <fieldset className="flex flex-col gap-1">
                <legend className="font-display pb-1">La pista</legend>
                {pistas.map((una) => (
                  <label
                    key={una.indice}
                    className="min-h-tap flex cursor-pointer items-center gap-3"
                  >
                    <input
                      type="radio"
                      name={`${mas}-pista`}
                      className="accent-brass h-5 w-5"
                      checked={pista === una.indice}
                      onChange={() => {
                        // La tablatura se abre de nuevo: se para, y al tocar vuelve a su sitio.
                        parar();
                        alCambiarDePista(una.indice);
                      }}
                    />
                    {una.nombre.trim() || `Pista ${una.indice + 1}`}
                  </label>
                ))}
              </fieldset>
            )}
            <fieldset className="flex flex-col gap-2">
              <legend className="font-display pb-1">Que coincidan</legend>
              <p className="text-text-muted">
                Pon el vídeo y pulsa cuando empiece el primer compás de la tablatura.
              </p>
              <Button
                variant="quiet"
                disabled={!listo}
                onClick={() =>
                  alAjustar(fijarPunto(sincronia, { compas: 1, tabMs: 0 }, ahoraEnElVideo()))
                }
              >
                Aquí empieza
              </Button>
              <div className="grid grid-cols-2 gap-2">
                <Button variant="quiet" onClick={() => alAjustar(moverElInicio(sincronia, -1))}>
                  Un poco antes
                </Button>
                <Button variant="quiet" onClick={() => alAjustar(moverElInicio(sincronia, 1))}>
                  Un poco después
                </Button>
                <Button variant="quiet" onClick={() => alAjustar(estirar(sincronia, 1))}>
                  Tablatura más lenta
                </Button>
                <Button variant="quiet" onClick={() => alAjustar(estirar(sincronia, -1))}>
                  Tablatura más rápida
                </Button>
              </div>
              <p role="status" className="text-text-muted font-mono">
                Empieza en {conCentesimas(sincronia.inicioMs)} · va al{' '}
                {cifra(100 / sincronia.ritmo, 1)} %
              </p>
            </fieldset>
            <fieldset className="flex flex-col gap-2">
              <legend className="font-display pb-1">Si más adelante se descoloca</legend>
              <p className="text-text-muted">
                Pon el vídeo donde empiece un compás, di cuál es y púlsalo. Hasta ahí se reparte el
                tiempo.
              </p>
              <div className="grid grid-cols-[1fr_auto_auto] items-center gap-2">
                <span>Compás {paraFijar}</span>
                <Button
                  variant="quiet"
                  aria-label="Elegir el compás de antes"
                  disabled={paraFijar <= 1}
                  onClick={() => setElegido(paraFijar - 1)}
                >
                  −
                </Button>
                <Button
                  variant="quiet"
                  aria-label="Elegir el compás de después"
                  disabled={paraFijar >= compases}
                  onClick={() => setElegido(paraFijar + 1)}
                >
                  +
                </Button>
              </div>
              <Button
                variant="quiet"
                disabled={!listo || fase !== 'abierta' || puntos.length >= MAX_PUNTOS}
                onClick={fijarElCompas}
              >
                Aquí empieza el compás {paraFijar}
              </Button>
              {noSeFijo && (
                <p role="status" className="text-text-muted">
                  Ahí no se puede fijar: es antes de donde empieza la tablatura, o ese compás no
                  suena nunca.
                </p>
              )}
              {puntos.length >= MAX_PUNTOS && (
                <p className="text-text-muted">Caben {MAX_PUNTOS} puntos: quita alguno.</p>
              )}
              {puntos.map((punto) => (
                <div key={punto.compas} className="flex flex-col gap-2">
                  <p className="font-mono">
                    Compás {punto.compas} en {conCentesimas(punto.videoMs)}
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    <Button
                      variant="quiet"
                      aria-label={`El compás ${punto.compas}, un poco antes`}
                      onClick={() => alAjustar(moverPunto(sincronia, punto.compas, -1))}
                    >
                      Antes
                    </Button>
                    <Button
                      variant="quiet"
                      aria-label={`El compás ${punto.compas}, un poco después`}
                      onClick={() => alAjustar(moverPunto(sincronia, punto.compas, 1))}
                    >
                      Después
                    </Button>
                    <Button
                      variant="quiet"
                      aria-label={`Quitar el punto del compás ${punto.compas}`}
                      onClick={() => alAjustar(quitarPunto(sincronia, punto.compas))}
                    >
                      Quitar
                    </Button>
                  </div>
                </div>
              ))}
            </fieldset>
            <fieldset className="flex flex-col gap-2">
              <legend className="font-display pb-1">Repetir un trozo</legend>
              <div className="grid grid-cols-2 gap-2">
                <Button
                  variant="quiet"
                  disabled={fase !== 'abierta'}
                  onClick={() => repetirCompases(compas, Math.max(compas, trozo?.hasta ?? compas))}
                >
                  Desde este compás
                </Button>
                <Button
                  variant="quiet"
                  disabled={fase !== 'abierta'}
                  onClick={() => repetirCompases(Math.min(compas, trozo?.desde ?? compas), compas)}
                >
                  Hasta este compás
                </Button>
              </div>
              {trozo !== null && (
                <>
                  <p role="status" className="text-text-muted">
                    {trozo.desde === trozo.hasta
                      ? `Se repite el compás ${trozo.desde}.`
                      : `Se repiten los compases ${trozo.desde} a ${trozo.hasta}.`}
                  </p>
                  <div className="grid grid-cols-[1fr_auto_auto] items-center gap-2">
                    <span>Empieza en el {trozo.desde}</span>
                    <Button
                      variant="quiet"
                      aria-label="Empezar un compás antes"
                      disabled={trozo.desde <= 1}
                      onClick={() => repetirCompases(trozo.desde - 1, trozo.hasta)}
                    >
                      −
                    </Button>
                    <Button
                      variant="quiet"
                      aria-label="Empezar un compás después"
                      disabled={trozo.desde >= trozo.hasta}
                      onClick={() => repetirCompases(trozo.desde + 1, trozo.hasta)}
                    >
                      +
                    </Button>
                    <span>Acaba en el {trozo.hasta}</span>
                    <Button
                      variant="quiet"
                      aria-label="Acabar un compás antes"
                      disabled={trozo.hasta <= trozo.desde}
                      onClick={() => repetirCompases(trozo.desde, trozo.hasta - 1)}
                    >
                      −
                    </Button>
                    <Button
                      variant="quiet"
                      aria-label="Acabar un compás después"
                      disabled={trozo.hasta >= compases}
                      onClick={() => repetirCompases(trozo.desde, trozo.hasta + 1)}
                    >
                      +
                    </Button>
                  </div>
                  <Button variant="quiet" onClick={quitarRepeticion}>
                    Dejar de repetir
                  </Button>
                </>
              )}
            </fieldset>
          </div>
        </div>
      </footer>
    </section>
  );
}
