'use client';

/**
 * Tocar canciones: seguir una canción con su tablatura pasando a la vez que el
 * vídeo (adr/0207).
 *
 * Tres vistas y una sola a la vez —la lista, montar una, tocarla—, porque cada
 * una tiene una sola cosa que hacer. No son tres direcciones: una canción recién
 * montada vive aquí, en memoria, hasta que se guarda, y una dirección no tendría
 * de dónde sacarla al recargar.
 *
 * **Sin cuenta se puede montar y tocar**; lo que no se puede es guardar. La
 * tablatura de una canción montada sin guardar no sale de este navegador.
 */

import { useCallback, useEffect, useState } from 'react';

import { can } from '@core/billing';
import {
  aBase64,
  deBase64,
  MAX_FICHERO,
  SIN_AJUSTAR,
  SIN_VIDEO,
  type ResumenDeTutorial,
  type Sincronia,
} from '@core/tutorial';
import {
  ElegirPropio,
  ListaDeCanciones,
  MontarCancion,
  Reproductor,
  type CancionMontada,
} from '@features/tocar';
import { quedarseConUnaPista } from '@media/hoja-importada';
import { useAccount } from '@state/account';
import {
  borrarTutorial,
  crearTutorial,
  retocarTutorial,
  traerTutorial,
  traerTutoriales,
} from '@state/tutoriales';
import { Aviso } from '@ui/Aviso';
import { Button } from '@ui/Button';
import { WorkHeader } from '@ui/Screen';
import { Vacio } from '@ui/Vacio';

interface Abierta extends Sincronia {
  /** Nulo mientras no se ha guardado nunca. */
  readonly id: string | null;
  readonly titulo: string;
  readonly video: string;
  /** El vídeo o el sonido del equipo con el que se toca: no se guarda (adr/0219). */
  readonly propio?: File;
  readonly fichero: Uint8Array;
  readonly pista: number;
  readonly sinGuardar: boolean;
}

type Vista = 'lista' | 'montar';

export function TocarScreen() {
  const { account, signedIn } = useAccount();
  const guarda = signedIn && can(account.plan, 'canciones');

  const [vista, setVista] = useState<Vista>('lista');
  const [canciones, setCanciones] = useState<readonly ResumenDeTutorial[]>([]);
  const [abierta, setAbierta] = useState<Abierta | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [ocupada, setOcupada] = useState(false);

  useEffect(() => {
    if (!guarda) {
      return;
    }
    let vigente = true;
    void traerTutoriales().then((traidas) => {
      if (!vigente) {
        return;
      }
      if (traidas.ok) {
        setCanciones(traidas.valor);
      } else {
        setAviso(traidas.message);
      }
    });
    return () => {
      vigente = false;
    };
  }, [guarda]);

  const abrir = useCallback(async (cancion: ResumenDeTutorial) => {
    setAviso(null);
    setOcupada(true);
    const traida = await traerTutorial(cancion.id);
    setOcupada(false);
    const fichero = traida.ok ? deBase64(traida.valor.fichero) : null;
    if (!traida.ok || fichero === null) {
      setAviso(traida.ok ? 'La tablatura guardada no se deja leer.' : traida.message);
      return;
    }
    setAbierta({ ...traida.valor, fichero, pista: 0, sinGuardar: false });
  }, []);

  const borrar = useCallback(async (cancion: ResumenDeTutorial) => {
    const borrada = await borrarTutorial(cancion.id);
    if (borrada.ok) {
      setAviso(null);
      setCanciones((antes) => antes.filter((una) => una.id !== cancion.id));
    } else {
      setAviso(borrada.message);
    }
  }, []);

  const montar = useCallback((cancion: CancionMontada) => {
    setAviso(null);
    setVista('lista');
    setAbierta({ ...cancion, ...SIN_AJUSTAR, id: null, sinGuardar: true });
  }, []);

  const guardar = useCallback(async (cancion: Abierta) => {
    setAviso(null);
    setOcupada(true);
    const resumen = {
      titulo: cancion.titulo,
      video: cancion.video,
      inicioMs: cancion.inicioMs,
      ritmo: cancion.ritmo,
      ...(cancion.puntos !== undefined && cancion.puntos.length > 0 && { puntos: cancion.puntos }),
    };
    try {
      let guardada;
      if (cancion.id === null) {
        // A la cuenta sube solo la pista que se toca: es lo que cabe y lo que hace falta.
        const fichero = aBase64(await quedarseConUnaPista(cancion.fichero, cancion.pista));
        if (fichero.length > MAX_FICHERO) {
          setAviso('Esta pista pesa demasiado para guardarla en la cuenta. Puedes tocarla igual.');
          return;
        }
        guardada = await crearTutorial({ ...resumen, fichero });
      } else {
        guardada = await retocarTutorial({ ...resumen, id: cancion.id, updatedAt: 0 });
      }
      if (!guardada.ok) {
        setAviso(guardada.message);
        return;
      }
      const nueva = guardada.valor;
      setCanciones((antes) => [nueva, ...antes.filter((una) => una.id !== nueva.id)]);
      setAbierta((antes) =>
        antes === null ? null : { ...antes, id: nueva.id, sinGuardar: false },
      );
    } catch {
      setAviso('No hemos podido preparar la tablatura para guardarla.');
    } finally {
      setOcupada(false);
    }
  }, []);

  // Una guardada sin vídeo se toca con un fichero del equipo, que no se guardó
  // con ella: antes de sonar hay que volver a elegirlo (adr/0220).
  if (abierta !== null && abierta.video === SIN_VIDEO && abierta.propio === undefined) {
    return (
      <div className="flex h-full min-h-0 flex-col">
        <WorkHeader title={abierta.titulo} />
        <div className="px-margen flex grow flex-col gap-4 overflow-y-auto py-6">
          <div className="mx-auto flex w-full max-w-xl flex-col gap-6">
            <ElegirPropio
              rotulo="El vídeo o el sonido de esta canción"
              alElegir={(propio) => {
                if (propio !== null) {
                  setAbierta({ ...abierta, propio });
                }
              }}
            />
            <div>
              <Button variant="quiet" onClick={() => setAbierta(null)}>
                Canciones
              </Button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (abierta !== null) {
    return (
      <div className="flex h-full min-h-0 flex-col">
        {aviso !== null && (
          <div className="px-margen shrink-0 pt-3">
            <Aviso mensaje={aviso} />
          </div>
        )}
        <div className="min-h-0 flex-1">
          <Reproductor
            // Otra canción es otro reproductor: no se recicla el de la anterior.
            key={abierta.id ?? 'sin-guardar'}
            titulo={abierta.titulo}
            video={abierta.video}
            {...(abierta.propio === undefined ? {} : { propio: abierta.propio })}
            fichero={abierta.fichero}
            pista={abierta.pista}
            sincronia={abierta}
            alAjustar={(sincronia) => setAbierta({ ...abierta, ...sincronia, sinGuardar: true })}
            acciones={
              <>
                {abierta.sinGuardar && (
                  <Button cargando={ocupada} onClick={() => void guardar(abierta)}>
                    Guardar
                  </Button>
                )}
                <Button
                  variant="quiet"
                  onClick={() => {
                    setAviso(null);
                    setAbierta(null);
                  }}
                >
                  Canciones
                </Button>
              </>
            }
          />
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <WorkHeader
        title={vista === 'montar' ? 'Canción nueva' : 'Tocar canciones'}
        {...(vista === 'lista' && canciones.length > 0
          ? { actions: <Button onClick={() => setVista('montar')}>Montar una canción</Button> }
          : {})}
      />
      <div className="px-margen flex grow flex-col gap-4 overflow-y-auto py-6">
        {aviso !== null && <Aviso mensaje={aviso} />}
        {vista === 'montar' ? (
          <MontarCancion alMontar={montar} alCancelar={() => setVista('lista')} />
        ) : canciones.length === 0 ? (
          <div className="my-auto">
            <Vacio
              titulo="Toca una canción con su tablatura"
              accion={<Button onClick={() => setVista('montar')}>Montar una canción</Button>}
            >
              Elige un Guitar Pro y el vídeo de YouTube de la canción: la tablatura pasa a la vez
              que suena.{' '}
              {guarda
                ? 'Las que montes se guardan en tu cuenta.'
                : 'Sin cuenta puedes montarla y tocarla; guardarla pide una cuenta con un plan que guarde canciones.'}
            </Vacio>
          </div>
        ) : (
          <div className="mx-auto w-full max-w-2xl" aria-busy={ocupada}>
            <ListaDeCanciones
              canciones={canciones}
              alAbrir={(cancion) => void abrir(cancion)}
              alBorrar={(cancion) => void borrar(cancion)}
            />
          </div>
        )}
      </div>
    </div>
  );
}
