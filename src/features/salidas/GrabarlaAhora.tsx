'use client';

import { useEffect, useRef, useState } from 'react';

import { analyzeRecording } from '@audio/analyze-recording';
import { canRecord, MAX_RECORDING_SECONDS, type AudioRecorder } from '@audio/recorder';
import { selectActiveKey, useSessionStore } from '@state/session-store';
import {
  entradaActiva,
  sujetarLaEntrada,
  useListening,
  type ListeningDeps,
} from '@state/use-listening';
import { Aviso } from '@ui/Aviso';
import { Button } from '@ui/Button';
import { IconoMicro, IconoParar } from '@ui/icons';

import { NO_SE_LEYO, oirLaGrabacion, type LoOido } from './cancion-de-un-audio';
import type { CancionAnalizada } from './Ideas';
import { RevisarLaCancion } from './RevisarLaCancion';

export interface GrabarlaAhoraProps {
  readonly onLista: (cancion: CancionAnalizada | null) => void;
  /** Se inyectan en los tests: jsdom no tiene micrófono ni Web Audio. */
  readonly escucha?: ListeningDeps;
  /** La entrada abierta. Por defecto, la del micro único (`entradaActiva`). */
  readonly getInput?: () => unknown;
  readonly analizar?: typeof analyzeRecording;
}

type Fase = 'quieto' | 'abriendo' | 'grabando' | 'leyendo';

/** «0:07» */
function reloj(segundos: number): string {
  return `${Math.floor(segundos / 60)}:${String(segundos % 60).padStart(2, '0')}`;
}

/**
 * **Grabarla ahora**: un origen de Ideas (adr/0154). Se toca la canción, se para,
 * se lee en el equipo y se revisa antes de pedir.
 *
 * **El micrófono es uno** (adr/0079): si la barra ya lo tiene abierto, se graba
 * de ése; si no, se abre por el mismo sitio que todos (`useListening`) y se
 * cierra al acabar, que es lo que se abrió aquí. Mientras graba **sujeta la
 * entrada**, como la toma de Tocando: cambiar de micro a mitad espera a que pare.
 *
 * Graba con el grabador de la entrada (`AudioRecorder`), que guarda el sonido en
 * memoria y lo devuelve en un canal; lo lee el mismo diferido que reanaliza las
 * tomas (`analyzeRecording`, en el worker). **El sonido no sale de aquí**: se
 * analiza y se suelta, y a Ideas solo llegan acordes revisados.
 *
 * No cuenta ni pone clic: no se escribe en la rejilla de la canción, se lee para
 * pedir ideas, y la cuenta sería esperar por esperar.
 */
export function GrabarlaAhora({
  onLista,
  escucha: deps = {},
  getInput = entradaActiva,
  analizar = analyzeRecording,
}: GrabarlaAhoraProps) {
  const activeKey = useSessionStore(selectActiveKey);
  const { start: abrir, stop: cerrar } = useListening(deps);

  const [fase, setFase] = useState<Fase>('quieto');
  const [segundos, setSegundos] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [nota, setNota] = useState<string | null>(null);
  const [oido, setOido] = useState<LoOido | null>(null);

  /** Lo que hay que soltar al parar, y al irse a mitad. */
  const grabando = useRef<{
    readonly entrada: AudioRecorder;
    readonly soltar: () => void;
    /** Si el micro lo abrió esto: entonces lo cierra esto. */
    readonly abierto: boolean;
  } | null>(null);
  const cerrarRef = useRef(cerrar);
  useEffect(() => {
    cerrarRef.current = cerrar;
  });

  // El reloj, solo mientras graba.
  useEffect(() => {
    if (fase !== 'grabando') {
      return;
    }
    const desde = Date.now();
    const tic = setInterval(() => setSegundos(Math.floor((Date.now() - desde) / 1000)), 500);
    return () => clearInterval(tic);
  }, [fase]);

  // **Al tope se para sola**, y se lee lo grabado. El grabador de la entrada ya
  // corta a los tres minutos (`MAX_RECORDING_SECONDS`); sin esto, la pantalla
  // seguiría diciendo «grabando» sobre un grabador parado.
  const alTope = useRef<() => void>(null!);
  useEffect(() => {
    alTope.current = () => void parar(true);
  });
  useEffect(() => {
    if (fase === 'grabando' && segundos >= MAX_RECORDING_SECONDS) {
      alTope.current();
    }
  }, [fase, segundos]);

  // Irse a mitad no deja el micro abierto ni la entrada sujeta.
  useEffect(
    () => () => {
      const actual = grabando.current;
      grabando.current = null;
      if (actual !== null) {
        void actual.entrada.stopRecording();
        actual.soltar();
        if (actual.abierto) {
          void cerrarRef.current();
        }
      }
    },
    [],
  );

  async function grabar(): Promise<void> {
    setError(null);
    setNota(null);
    setOido(null);
    onLista(null);
    setFase('abriendo');

    const abierto = getInput() === null;
    if (abierto) {
      await abrir();
    }
    const entrada = getInput();
    if (!canRecord(entrada) || !entrada.startRecording()) {
      if (abierto && entrada !== null) {
        await cerrar();
      }
      setError(
        entrada === null
          ? (useSessionStore.getState().message ??
              'No se ha podido abrir el micrófono. Vuelve a pulsar.')
          : 'Este navegador no sabe grabar el sonido. Prueba a subir un audio.',
      );
      setFase('quieto');
      return;
    }
    grabando.current = { entrada, soltar: sujetarLaEntrada(), abierto };
    setSegundos(0);
    setFase('grabando');
  }

  async function parar(porTope = false): Promise<void> {
    const actual = grabando.current;
    /* v8 ignore next 3 -- «Parar» solo se pinta grabando, y el tope solo salta grabando */
    if (actual === null) {
      return;
    }
    grabando.current = null;
    setFase('leyendo');
    const grabacion = await actual.entrada.stopRecording();
    actual.soltar();
    if (actual.abierto) {
      await cerrar();
    }
    /* v8 ignore next 5 -- sin tonalidad Ideas no pinta ningún origen */
    if (activeKey === null) {
      setFase('quieto');
      return;
    }
    const leido =
      grabacion === null
        ? null
        : await oirLaGrabacion(
            grabacion,
            { tonic: activeKey.tonic, mode: activeKey.mode },
            analizar,
          );
    setFase('quieto');
    if (leido === 'no-se-leyo') {
      setError(NO_SE_LEYO);
      return;
    }
    if (leido === null || leido.acordes.length === 0) {
      setError('No he oído ningún acorde. Acércate al micro y vuelve a grabarla.');
      return;
    }
    setOido(leido);
    if (porTope) {
      setNota(`Ha llegado a los ${MAX_RECORDING_SECONDS / 60} minutos y se ha parado sola.`);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      {fase === 'grabando' ? (
        <div className="flex flex-wrap items-center gap-3">
          <Button onClick={() => void parar()} className="max-sm:w-full">
            <IconoParar />
            Parar
          </Button>
          <p className="text-text tabular-nums" role="status">
            Grabando · {reloj(segundos)} de {reloj(MAX_RECORDING_SECONDS)}
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {oido === null && (
            <p className="text-text-muted">
              Toca la canción entera o el trozo que quieras seguir, y para. Se lee en tu navegador:
              el sonido no sale de él.
            </p>
          )}
          <div>
            <Button
              variant={oido === null ? 'primary' : 'quiet'}
              tamano={oido === null ? 'normal' : 'compacto'}
              cargando={fase !== 'quieto'}
              onClick={() => void grabar()}
              className={oido === null ? 'max-sm:w-full' : ''}
            >
              <IconoMicro />
              {fase === 'leyendo'
                ? 'Leyendo los acordes…'
                : oido === null
                  ? 'Grabar'
                  : 'Grabarla otra vez'}
            </Button>
          </div>
        </div>
      )}
      <Aviso mensaje={error} />
      {nota !== null && <p className="text-text-muted">{nota}</p>}
      {oido !== null && <RevisarLaCancion oido={oido} nombre="Lo grabado" onLista={onLista} />}
    </div>
  );
}
