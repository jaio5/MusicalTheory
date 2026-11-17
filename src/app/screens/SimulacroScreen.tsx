'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

import {
  enNotacion,
  keyName,
  PARTES_DEL_SIMULACRO,
  puntuarSimulacro,
  simulacroDeAcceso,
  type Simulacro,
} from '@core/music';
import { FinDelSimulacro } from '@features/learn/FinDelSimulacro';
import { SesionDePasos } from '@features/learn/SesionDePasos';
import { today } from '@state/hoy';
import { useNotacion } from '@state/notacion';
import { Button } from '@ui/Button';
import { WorkHeader } from '@ui/Screen';

/** Dónde se está: la portada, una de las cuatro partes, o el final. */
type Momento =
  | { readonly en: 'portada' }
  | {
      readonly en: 'parte';
      readonly simulacro: Simulacro;
      readonly parte: number;
      readonly fallados: readonly string[];
      readonly saltados: readonly string[];
    }
  | {
      readonly en: 'final';
      readonly simulacro: Simulacro;
      readonly fallados: readonly string[];
      readonly saltados: readonly string[];
    };

/**
 * El simulacro de la prueba de acceso a 1.º de Profesional, **como práctica**
 * (adr/0167): puntúa de 0 a 10 como la prueba de Elche (adr/0175) y no coloca de
 * nivel, no cierra nada, no suma XP ni toca el avance. Gratis, como la práctica
 * del día, y sin cuenta.
 *
 * Tres momentos. **La portada** dice cómo es la prueba de verdad y cómo se hace
 * aquí cada parte, sacado del registro (`PARTES_DEL_SIMULACRO`): cuando una parte
 * cambie de tipo de paso, la portada lo dice sola. **Las cuatro partes, seguidas**,
 * cada una con el motor de la lección en modo `sinVolver`: en un examen no se
 * repite lo fallado. **El final**, con la nota de cada parte, lo que diría la
 * prueba y adónde volver.
 *
 * El simulacro se construye al pulsar «Empezar», con el día y cuántos se han
 * hecho hoy en esta pestaña: así el servidor no tiene que saber la fecha del
 * navegador, y «Otro simulacro» da otro. El porqué de que no lleve `loading`
 * propio, en adr/0120.
 */
export function SimulacroScreen() {
  const router = useRouter();
  const notacion = useNotacion();
  const [momento, setMomento] = useState<Momento>({ en: 'portada' });
  const [hechos, setHechos] = useState(0);
  const volver = () => router.push('/aprender');

  function empezar(): void {
    setMomento({
      en: 'parte',
      simulacro: simulacroDeAcceso(`${today()}|${hechos}`),
      parte: 0,
      fallados: [],
      saltados: [],
    });
    setHechos(hechos + 1);
  }

  if (momento.en === 'final') {
    return (
      <div className="flex h-full min-h-0 flex-col overflow-y-auto">
        <FinDelSimulacro
          simulacro={momento.simulacro}
          nota={puntuarSimulacro(momento.simulacro, momento)}
          notacion={notacion}
          acciones={
            <>
              <Button onClick={empezar}>Otro simulacro</Button>
              <Button variant="quiet" onClick={volver}>
                Volver al camino
              </Button>
            </>
          }
        />
      </div>
    );
  }

  if (momento.en === 'parte') {
    const { simulacro, parte } = momento;
    const deAhora = simulacro.partes[parte]!;
    const nombre = PARTES_DEL_SIMULACRO.find((una) => una.destreza === deAhora.destreza)!.nombre;
    return (
      <div className="flex h-full min-h-0 flex-col">
        {/* Qué parte es y en qué tonalidad: la sesión no lo dice, y en un
            examen es lo primero que se mira. */}
        <div className="border-border bg-surface shrink-0 border-b py-2">
          <p className="text-text mx-auto w-full max-w-160 px-4">
            <span className="text-text-muted tabular-nums">
              Parte {parte + 1} de {simulacro.partes.length} ·{' '}
            </span>
            {nombre}
            <span className="text-text-muted">
              {' '}
              · {enNotacion(keyName(simulacro.tonic, simulacro.mode), notacion)}
            </span>
          </p>
        </div>
        <div className="min-h-0 grow">
          <SesionDePasos
            key={deAhora.destreza}
            pasos={deAhora.pasos}
            tonic={simulacro.tonic}
            mode={simulacro.mode}
            sinVolver
            alDejar="El simulacro no se guarda: al volver empieza otro."
            onTerminar={(fin) => {
              const fallados = [...momento.fallados, ...fin.idsFallados];
              const saltados = [...momento.saltados, ...fin.idsSaltados];
              setMomento(
                parte + 1 < simulacro.partes.length
                  ? { en: 'parte', simulacro, parte: parte + 1, fallados, saltados }
                  : { en: 'final', simulacro, fallados, saltados },
              );
            }}
            onSalir={() => setMomento({ en: 'portada' })}
          />
        </div>
      </div>
    );
  }

  const total = PARTES_DEL_SIMULACRO.length;
  return (
    <div className="flex h-full min-h-0 flex-col">
      <WorkHeader
        title="Simulacro de acceso"
        lead="La prueba de Lenguaje Musical para entrar en Profesional."
        back={{ href: '/aprender', label: 'Camino' }}
      />
      <div className="flex min-h-0 grow overflow-y-auto">
        <div className="mx-auto my-auto flex w-full max-w-160 flex-col gap-8 p-4 lg:py-10">
          <div className="flex flex-col gap-3">
            <h2 className="titular text-fluid-title text-text">
              Así es la prueba de acceso a 1.º de Profesional
            </h2>
            <p className="text-fluid-subtitle text-text">
              Esto es una práctica: no te coloca ni cierra nada.
            </p>
            <p className="text-text-muted max-w-prose">
              Son {total} ejercicios, como en los conservatorios de Elche y Elda, y cada uno se
              puntúa de 0 a 10 como en Elche: en el test cada error resta, y la parte de Lenguaje
              Musical se aprueba con un 5 de media y ninguna parte por debajo de 4. Aquí no hay
              reloj, y cada pregunta se contesta una vez: lo fallado no vuelve, como en un examen.
              Al final ves tu nota, lo que diría la prueba y a qué unidades del camino volver.
            </p>
          </div>

          <ol className="flex flex-col gap-5">
            {PARTES_DEL_SIMULACRO.map((parte, numero) => (
              <li key={parte.destreza} className="grid grid-cols-[2rem_minmax(0,1fr)] gap-x-2">
                <span
                  aria-hidden="true"
                  className="text-brass-bright font-mono text-lg tabular-nums"
                >
                  {numero + 1}
                </span>
                <div className="flex flex-col gap-1">
                  <h3 className="titulo-apartado">{parte.nombre}</h3>
                  <p className="text-text-muted">En la prueba: {parte.enLaPrueba}</p>
                  <p className="text-text">Aquí: {parte.aqui}</p>
                </div>
              </li>
            ))}
          </ol>

          <div className="flex flex-col items-start gap-3">
            <p className="text-text-muted max-w-prose">
              La tonalidad la pone la prueba: sale al empezar. Unos veinte minutos; cantar pide
              micro, y si ahora no puedes, se salta y no cuenta.
            </p>
            <Button className="w-full sm:w-auto sm:min-w-48" onClick={empezar}>
              Empezar
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
