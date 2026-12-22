'use client';

import { useEffect, useRef, useState } from 'react';

import { WebAudioMetronome, type Metronome } from '@audio/metronome';
import {
  CELDAS,
  juzgarLosPulsos,
  msPorPulso,
  negrasPorPulso,
  type LeerRitmo as LeerRitmoDef,
} from '@core/music';
import { PulsarElRitmo, type FaseDelRitmo } from '@ui/ejercicios/PulsarElRitmo';
import { useFuncionEstable } from '@ui/use-funcion-estable';

import { negrasDe } from './respuesta';
import type { PropsDelPaso } from './tipos';

/** Fuera del componente: una flecha nueva en cada render rehacía la escucha. */
const relojDeVerdad = () => performance.now();

/* v8 ignore start -- el metrónomo de verdad necesita un contexto de audio, que en un test no hay */
const metronomoDeVerdad = (): Metronome => new WebAudioMetronome();
/* v8 ignore stop */

/**
 * Leer un ritmo pulsándolo, con el metrónomo de la toma (`audio/metronome`).
 *
 * Suena un compás de entrada y después los del ritmo, con el clic debajo; se
 * para un pulso después del último, que es donde aún cabe un golpe tarde. **El
 * reloj de cada pulsación es el de `performance.now`**, y la rejilla sale del
 * instante del primer clic que da el metrónomo, que ya trae lo que tarda el
 * altavoz: quien pulsa, pulsa cuando lo oye.
 *
 * Lo pulsado no se juzga aquí: se pasa como respuesta (`pulsos`) y lo juzga el
 * dominio al comprobar (`juzgarLosPulsos`). Corregido, cada golpe dice cómo
 * entró. **Solo pulsando**: las palmas por el micro piden un detector de ataques
 * que no hay, y el de tono no sirve —una palmada no tiene altura— (adr/0168).
 */
export function LeerUnRitmo({
  ejercicio,
  corregido,
  onResponder,
  crearMetronomo = metronomoDeVerdad,
  ahora = relojDeVerdad,
}: PropsDelPaso<LeerRitmoDef> & {
  readonly crearMetronomo?: () => Metronome;
  readonly ahora?: () => number;
}) {
  const [fase, setFase] = useState<FaseDelRitmo>('quieto');
  const [pulso, setPulso] = useState<number | null>(null);
  const [instantes, setInstantes] = useState<readonly number[]>([]);
  const metronomo = useRef<Metronome | null>(null);
  const toma = useRef<{ primero: number | null; pulsadas: number[] }>({
    primero: null,
    pulsadas: [],
  });
  const msPulso = msPorPulso(ejercicio);
  // Con equivalencia (adr/0267) los pulsos son los mismos y lo escrito no: un
  // compás compuesto mide negra y media por pulso.
  const escritos =
    ejercicio.cambios ??
    ejercicio.equivalencia?.map((compuesto) => ejercicio.pulsosPorCompas * (compuesto ? 1.5 : 1));
  const compases =
    escritos?.length ??
    Math.max(
      1,
      Math.round(negrasDe(ejercicio.ritmo) / negrasPorPulso(ejercicio) / ejercicio.pulsosPorCompas),
    );
  // Con cambios de compás (adr/0266) las luces son las del compás que suena.
  const [luces, setLuces] = useState(ejercicio.pulsosPorCompas);
  const tomando = fase === 'entrada' || fase === 'tomando';

  useEffect(() => {
    return () => {
      void metronomo.current?.dispose();
      metronomo.current = null;
    };
  }, []);

  const pulsar = useFuncionEstable(() => {
    toma.current.pulsadas.push(ahora());
  });

  // La barra espaciadora pulsa durante la toma, esté donde esté el foco.
  useEffect(() => {
    if (!tomando) {
      return;
    }
    const alTeclear = (evento: KeyboardEvent) => {
      if ((evento.key === ' ' || evento.key === 'Enter') && !evento.repeat) {
        evento.preventDefault();
        pulsar();
      }
    };
    window.addEventListener('keydown', alTeclear);
    return () => window.removeEventListener('keydown', alTeclear);
  }, [tomando, pulsar]);

  const terminar = () => {
    metronomo.current?.stop();
    const { primero, pulsadas } = toma.current;
    // El primer pulso del ritmo es el que sigue al compás de entrada.
    const cero = primero! + ejercicio.pulsosPorCompas * msPulso;
    const relativos = pulsadas.map((instante) => Math.round(instante - cero));
    setInstantes(relativos);
    setPulso(null);
    setFase('hecho');
    onResponder({ tipo: 'pulsos', instantes: relativos });
  };

  const empezar = () => {
    toma.current = { primero: null, pulsadas: [] };
    setInstantes([]);
    setFase('entrada');
    setLuces(ejercicio.pulsosPorCompas);
    onResponder(null);
    let oidos = 0;
    // La entrada y luego cada compás con lo que mide.
    const medidas = [
      ejercicio.pulsosPorCompas,
      ...(ejercicio.cambios ?? Array.from({ length: compases }, () => ejercicio.pulsosPorCompas)),
    ];
    const hasta = medidas.reduce((suma, pulsos) => suma + pulsos, 0);
    let compas = 0;
    metronomo.current ??= crearMetronomo();
    void metronomo.current.start({
      bpm: ejercicio.bpm,
      beatsPerBar: ejercicio.pulsosPorCompas,
      ...(ejercicio.cambios === undefined ? {} : { compases: medidas }),
      onBeat: (beat, instante) => {
        toma.current.primero ??= instante ?? ahora();
        oidos += 1;
        if (oidos > hasta) {
          terminar();
          return;
        }
        if (beat === 0 && oidos > 1) {
          compas += 1;
          setLuces(medidas[compas]!);
        }
        setPulso(beat);
        if (oidos === ejercicio.pulsosPorCompas + 1) {
          setFase('tomando');
        }
      },
    });
  };

  const juzgados = corregido ? juzgarLosPulsos(ejercicio, instantes) : null;

  return (
    <PulsarElRitmo
      celdas={ejercicio.ritmo.map((celda) => ({ ...CELDAS[celda] }))}
      pulsosPorCompas={luces}
      cambios={escritos}
      compuestos={ejercicio.equivalencia}
      negrasPorCompas={ejercicio.pulsosPorCompas * negrasPorPulso(ejercicio)}
      compases={compases}
      fase={fase}
      pulso={pulso}
      pulsadas={instantes.length}
      onEmpezar={empezar}
      onPulsar={pulsar}
      onOtraVez={corregido ? undefined : empezar}
      golpes={juzgados?.golpes ?? null}
    />
  );
}
