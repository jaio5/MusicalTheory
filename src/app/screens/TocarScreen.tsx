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

import { useCallback, useEffect, useRef, useState } from 'react';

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
import { quedarseConLasQueCaben } from '@media/hoja-importada';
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

/** Los bytes que, pasados a base64, llenan justo `MAX_FICHERO`. */
const MAX_BYTES_DEL_FICHERO = Math.floor(MAX_FICHERO / 4) * 3;

/** Lo que se guarda de una canción abierta además de su tablatura. */
function resumenDe(cancion: Abierta) {
  return {
    titulo: cancion.titulo,
    video: cancion.video,
    inicioMs: cancion.inicioMs,
    ritmo: cancion.ritmo,
    ...(cancion.puntos !== undefined && cancion.puntos.length > 0 && { puntos: cancion.puntos }),
  };
}

/** Cuántas pistas han cabido, dicho solo si alguna se quedó fuera. */
function loQueNoCupo(guardadas: number, total: number): string | null {
  return guardadas === total
    ? null
    : `En la cuenta ${guardadas === 1 ? 'cabe 1' : `caben ${guardadas}`} de las ${total} pistas de este fichero: aquí siguen todas hasta que cierres la canción.`;
}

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
    // Sin ajustar, salvo que la canción ya sepa dónde empieza (adr/0246).
    setAbierta({ ...SIN_AJUSTAR, ...cancion, id: null, sinGuardar: true });
  }, []);

  const guardar = useCallback(async (cancion: Abierta) => {
    setAviso(null);
    setOcupada(true);
    const resumen = resumenDe(cancion);
    try {
      let guardada;
      let noCupo: string | null = null;
      if (cancion.id === null) {
        // A la cuenta suben las pistas que caben, la que se toca delante (adr/0240).
        const cabe = await quedarseConLasQueCaben(
          cancion.fichero,
          cancion.pista,
          MAX_BYTES_DEL_FICHERO,
        );
        const fichero = aBase64(cabe.fichero);
        if (fichero.length > MAX_FICHERO) {
          setAviso('Esta pista pesa demasiado para guardarla en la cuenta. Puedes tocarla igual.');
          return;
        }
        noCupo = loQueNoCupo(cabe.guardadas, cabe.total);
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
      setAviso(noCupo);
    } catch {
      setAviso('No hemos podido preparar la tablatura para guardarla.');
    } finally {
      setOcupada(false);
    }
  }, []);

  /*
    Cambiar de pista (adr/0240). Sin guardar es solo cuál se pinta. Guardada, se
    vuelve a subir la tablatura con la nueva delante, para que al volver se abra
    por ella, y con ella va la canción como está. Van en fila: dos cambios
    seguidos no pueden llegar al revés.
  */
  const enFila = useRef<Promise<void>>(Promise.resolve());
  const cambiarDePista = useCallback((cancion: Abierta, indice: number) => {
    setAviso(null);
    setAbierta({ ...cancion, pista: indice });
    const { id } = cancion;
    if (id === null) {
      return;
    }
    enFila.current = enFila.current.then(async () => {
      try {
        const cabe = await quedarseConLasQueCaben(cancion.fichero, indice, MAX_BYTES_DEL_FICHERO);
        const fichero = aBase64(cabe.fichero);
        if (fichero.length > MAX_FICHERO) {
          setAviso(
            'Esta pista pesa demasiado para guardarla en la cuenta: se toca igual, y al volver se abrirá la de antes.',
          );
          return;
        }
        const guardada = await retocarTutorial({
          ...resumenDe(cancion),
          id,
          updatedAt: 0,
          fichero,
        });
        setAviso(guardada.ok ? loQueNoCupo(cabe.guardadas, cabe.total) : guardada.message);
      } catch {
        setAviso('No hemos podido guardar el cambio de pista. Se toca igual.');
      }
    });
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
            alCambiarDePista={(indice) => cambiarDePista(abierta, indice)}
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
              Un Guitar Pro y su vídeo de YouTube: la tablatura pasa a la vez que suena.{' '}
              {guarda ? 'Se guardan en tu cuenta.' : 'Guardarla pide cuenta y plan.'}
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
