'use client';

/**
 * Montar una canción para seguir: la tablatura, la pista y el vídeo.
 *
 * Tres cosas y en ese orden, porque cada una rellena la siguiente: el fichero
 * trae el título y las pistas, y con eso solo queda pegar el enlace. Hacer que
 * coincidan no se hace aquí sino ya con la canción delante, que es donde se oye.
 *
 * Quien no tiene tablatura puede sacarla de un vídeo o un sonido suyo (adr/0242):
 * los acordes se leen aquí, se escriben como una hoja y se toca con ese mismo
 * fichero, que ya coincide con ella.
 */

import { useId, useState } from 'react';

import {
  idDeYouTube,
  MAX_TITULO,
  TEMPO_MAXIMO,
  TEMPO_MINIMO,
  type CompasDeLaHoja,
} from '@core/tutorial';
import { mirarElFichero, type LoQueTraeElFichero } from '@media/hoja-importada';
import { Aviso } from '@ui/Aviso';
import { Button } from '@ui/Button';
import { Segmentado } from '@ui/Segmentado';
import { TextField } from '@ui/TextField';

import { ElegirPropio } from './ElegirPropio';
import type { HojaEscrita, QueSuena } from './hoja-de-un-audio';

/** Diez megas: ningún Guitar Pro pesa eso, y un vídeo arrastrado por error sí. */
const MAX_FICHERO_ELEGIDO = 10 * 1024 * 1024;

/** Los compases en que se escribe una hoja sacada de un sonido, en pulsos: dos es el seis por ocho (adr/0306). */
const COMPASES_DE_LA_HOJA: readonly CompasDeLaHoja[] = [4, 3, 2];
const ESCRIBIRLA_A: Record<CompasDeLaHoja, string> = {
  4: 'Escribirla a cuatro',
  3: 'Escribirla a tres',
  2: 'Escribirla a seis por ocho',
};
/** Cómo lo dice la frase: el de cuatro no se nombra, que es el de casi todas. */
const A_QUE_COMPAS: Record<CompasDeLaHoja, string> = {
  4: '',
  3: ', a tres por cuatro',
  2: ', a seis por ocho, con el pulso en la negra con puntillo',
};

export interface CancionMontada {
  readonly titulo: string;
  /** El identificador de YouTube. Vacío si suena un fichero propio. */
  readonly video: string;
  /** Un vídeo o un sonido del equipo: se toca desde aquí y no sube (adr/0219). */
  readonly propio?: File;
  readonly fichero: Uint8Array;
  readonly pista: number;
  /**
   * En qué milisegundo del medio empieza la tablatura, si se sabe: la hoja sacada
   * de un sonido empieza donde entra su primer acorde (adr/0246).
   */
  readonly inicioMs?: number;
}

function tituloDe(trae: LoQueTraeElFichero, nombreDelFichero: string): string {
  const titulo = trae.titulo.trim() || nombreDelFichero.replace(/\.[^.]+$/, '');
  const artista = trae.artista.trim();
  return (artista === '' ? titulo : `${titulo} · ${artista}`).slice(0, MAX_TITULO);
}

/** Lo que se cuenta de una hoja sacada de un audio. */
interface DeUnAudio {
  readonly nombre: string;
  /** La hoja escrita, con lo oído: para volver a escribirla a otro tempo sin oír otra vez. */
  readonly hoja: HojaEscrita;
}

export function MontarCancion({
  alMontar,
  alCancelar,
}: {
  readonly alMontar: (cancion: CancionMontada) => void;
  readonly alCancelar: () => void;
}) {
  const idDelFichero = useId();
  const idDelAudio = useId();
  const [queSuena, setQueSuena] = useState<QueSuena>('guitarra');
  const [deUnAudio, setDeUnAudio] = useState<DeUnAudio | null>(null);
  // Quien pide la barra en el primer acorde la conserva al cambiar de tempo (adr/0289).
  const [barraEnElPrimero, setBarraEnElPrimero] = useState(false);
  const [oyendo, setOyendo] = useState(false);
  const [fichero, setFichero] = useState<Uint8Array | null>(null);
  const [trae, setTrae] = useState<LoQueTraeElFichero | null>(null);
  const [pista, setPista] = useState(0);
  const [titulo, setTitulo] = useState('');
  const [enlace, setEnlace] = useState('');
  const [propio, setPropio] = useState<File | null>(null);
  const [fallo, setFallo] = useState<string | null>(null);
  const [leyendo, setLeyendo] = useState(false);

  const video = idDeYouTube(enlace);
  const enlaceMalo = enlace.trim() !== '' && video === null;

  /** Otro fichero es otra canción: lo que se montó con el anterior no vale. */
  function empezarDeNuevo(): void {
    setFallo(null);
    setTrae(null);
    setFichero(null);
    setDeUnAudio(null);
    setBarraEnElPrimero(false);
    setPropio(null);
  }

  async function oir(elegido: File | undefined): Promise<void> {
    if (elegido === undefined) {
      return;
    }
    empezarDeNuevo();
    setOyendo(true);
    try {
      // En diferido: el motor que oye una grabación pesa, y solo lo paga quien lo pide.
      const { sacarLaHoja } = await import('./hoja-de-un-audio');
      const hoja = await sacarLaHoja(elegido, queSuena);
      if (!hoja.ok) {
        setFallo(hoja.porQue);
        return;
      }
      setFichero(hoja.fichero);
      setTrae({ titulo: hoja.titulo, artista: '', pistas: [{ indice: 0, nombre: 'Acordes' }] });
      setPista(0);
      setTitulo(hoja.titulo);
      setPropio(elegido);
      setDeUnAudio({ nombre: elegido.name, hoja });
    } finally {
      setOyendo(false);
    }
  }

  /**
   * La misma hoja a otro tempo (adr/0245) —el que sale del audio es a veces la
   * mitad o el doble del de la canción— o con la barra en el primer acorde
   * (adr/0289), que una vez pedida se queda así, o a tres por cuatro (adr/0302) o
   * a seis por ocho (adr/0306), que también se quedan. No se vuelve a oír, solo a escribir.
   */
  async function aOtroTempo(
    bpm: number,
    enElPrimero = barraEnElPrimero,
    porCompas: CompasDeLaHoja | undefined = deUnAudio?.hoja.pulsosPorCompas,
  ): Promise<void> {
    /* v8 ignore next 3 -- los botones solo existen con una hoja sacada de un audio */
    if (deUnAudio === null) {
      return;
    }
    const { escribirLaHoja } = await import('./hoja-de-un-audio');
    const hoja = await escribirLaHoja(
      deUnAudio.hoja.oido,
      deUnAudio.hoja.titulo,
      bpm,
      undefined,
      enElPrimero ? 'primer-acorde' : 'leida',
      porCompas,
    );
    /* v8 ignore next 3 -- lo oído ya dio una hoja: a otro tempo también la da */
    if (hoja === null) {
      return;
    }
    setFichero(hoja.fichero);
    setDeUnAudio({ nombre: deUnAudio.nombre, hoja });
    setBarraEnElPrimero(enElPrimero);
  }

  async function elegir(elegido: File | undefined): Promise<void> {
    if (elegido === undefined) {
      return;
    }
    empezarDeNuevo();
    if (elegido.size > MAX_FICHERO_ELEGIDO) {
      setFallo('Ese fichero pesa demasiado para ser una tablatura.');
      return;
    }
    setLeyendo(true);
    try {
      const bytes = new Uint8Array(await elegido.arrayBuffer());
      const dentro = await mirarElFichero(bytes);
      setFichero(bytes);
      setTrae(dentro);
      setPista(0);
      setTitulo(tituloDe(dentro, elegido.name));
    } catch {
      setFallo(
        'Este fichero no se deja leer como tablatura. Prueba con un Guitar Pro (.gp, .gp5, .gpx) o un MusicXML.',
      );
    } finally {
      setLeyendo(false);
    }
  }

  // Con un fichero propio elegido, el enlace no cuenta: suena el fichero.
  const medio = propio !== null ? { video: '', propio } : video !== null ? { video } : null;
  const listo = fichero !== null && medio !== null && titulo.trim() !== '';

  return (
    <form
      className="mx-auto flex w-full max-w-xl flex-col gap-6"
      onSubmit={(e) => {
        e.preventDefault();
        if (fichero !== null && medio !== null && titulo.trim() !== '') {
          alMontar({
            titulo: titulo.trim(),
            ...medio,
            fichero,
            pista,
            ...(deUnAudio !== null && { inicioMs: deUnAudio.hoja.empiezaEnMs }),
          });
        }
      }}
    >
      <div className="flex flex-col gap-2">
        <label htmlFor={idDelFichero} className="font-display">
          1. La tablatura
        </label>
        <input
          id={idDelFichero}
          type="file"
          accept=".gp,.gp3,.gp4,.gp5,.gpx,.xml,.musicxml,.mxl"
          className="file:bg-brass file:text-background file:h-tap file:mr-3 file:cursor-pointer file:rounded-md file:border-0 file:px-5 file:font-semibold"
          onChange={(e) => void elegir(e.target.files?.[0])}
        />
        <p className="text-text-muted">Un Guitar Pro (.gp, .gp5, .gpx) o un MusicXML.</p>
        {leyendo && <p role="status">Leyendo el fichero…</p>}
      </div>

      <div className="border-border flex flex-col gap-3 border-t pt-5">
        <label htmlFor={idDelAudio} className="font-display">
          ¿No tienes tablatura? Saca los acordes de un vídeo o un sonido tuyo
        </label>
        <Segmentado
          etiqueta="Qué suena en el fichero"
          valor={queSuena}
          onCambiar={setQueSuena}
          opciones={[
            { valor: 'guitarra', texto: 'Una guitarra sola' },
            {
              valor: 'cancion',
              texto: 'Una canción entera',
              title: 'Con voz, banda u otros instrumentos',
            },
          ]}
        />
        <input
          id={idDelAudio}
          type="file"
          accept="video/*,audio/*"
          disabled={oyendo}
          className="file:bg-surface-raised file:text-text file:border-border file:h-tap file:mr-3 file:cursor-pointer file:rounded-md file:border file:px-5 file:font-semibold"
          onChange={(e) => void oir(e.target.files?.[0])}
        />
        <p className="text-text-muted">
          Hasta 5 minutos y 50 MB. Se lee en tu navegador y no sube a ningún sitio. Es una lectura
          automática y se equivoca, más con una canción entera que con una guitarra sola.
        </p>
        {oyendo && <p role="status">Leyendo los acordes… Puede tardar un rato.</p>}
        {deUnAudio !== null && (
          <>
            <p role="status">
              {deUnAudio.hoja.acordes === 1
                ? 'He escrito 1 acorde'
                : `He escrito ${deUnAudio.hoja.acordes} acordes`}{' '}
              a {deUnAudio.hoja.bpm} pulsos por minuto
              {A_QUE_COMPAS[deUnAudio.hoja.pulsosPorCompas]}. Los que oí con duda llevan «?».{' '}
              {deUnAudio.hoja.anacrusa === 0
                ? 'El primer compás empieza donde entra el primer acorde: si la canción no entra ahí, muévelo después en «Que coincidan».'
                : `Por dónde cambian los acordes, entra a mitad de compás: la hoja abre con un compás corto de ${
                    deUnAudio.hoja.anacrusa === 1 ? '1 pulso' : `${deUnAudio.hoja.anacrusa} pulsos`
                  }.`}{' '}
              Se toca con «{deUnAudio.nombre}».
            </p>
            {deUnAudio.hoja.anacrusa > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-text-muted">¿No entra a mitad de compás?</span>
                <Button
                  type="button"
                  variant="quiet"
                  tamano="compacto"
                  onClick={() => void aOtroTempo(deUnAudio.hoja.bpm, true)}
                >
                  Empezar el compás en el primer acorde
                </Button>
              </div>
            )}
            {/* El tempo leído es a veces la mitad o el doble: se cambia a un toque. */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-text-muted">¿Va a otro tempo?</span>
              <Button
                type="button"
                variant="quiet"
                tamano="compacto"
                disabled={deUnAudio.hoja.bpm / 2 < TEMPO_MINIMO}
                onClick={() => void aOtroTempo(Math.round(deUnAudio.hoja.bpm / 2))}
              >
                La mitad
              </Button>
              <Button
                type="button"
                variant="quiet"
                tamano="compacto"
                disabled={deUnAudio.hoja.bpm * 2 > TEMPO_MAXIMO}
                onClick={() => void aOtroTempo(deUnAudio.hoja.bpm * 2)}
              >
                El doble
              </Button>
              {/* A tres y a seis por ocho, el tempo leído sale también en tresillo: solo ahí se ofrecen (adr/0303, adr/0306). */}
              {deUnAudio.hoja.pulsosPorCompas !== 4 && (
                <>
                  <Button
                    type="button"
                    variant="quiet"
                    tamano="compacto"
                    disabled={(deUnAudio.hoja.bpm * 2) / 3 < TEMPO_MINIMO}
                    onClick={() => void aOtroTempo(Math.round((deUnAudio.hoja.bpm * 2) / 3))}
                  >
                    Dos tercios
                  </Button>
                  <Button
                    type="button"
                    variant="quiet"
                    tamano="compacto"
                    disabled={deUnAudio.hoja.bpm * 1.5 > TEMPO_MAXIMO}
                    onClick={() => void aOtroTempo(Math.round(deUnAudio.hoja.bpm * 1.5))}
                  >
                    Una vez y media
                  </Button>
                </>
              )}
            </div>
            {/* El compás no se lee del sonido: lo pone quien lo sabe (adr/0302, adr/0306). */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-text-muted">¿Va a otro compás?</span>
              {COMPASES_DE_LA_HOJA.filter(
                (compas) => compas !== deUnAudio.hoja.pulsosPorCompas,
              ).map((compas) => (
                <Button
                  key={compas}
                  type="button"
                  variant="quiet"
                  tamano="compacto"
                  onClick={() => void aOtroTempo(deUnAudio.hoja.bpm, barraEnElPrimero, compas)}
                >
                  {ESCRIBIRLA_A[compas]}
                </Button>
              ))}
            </div>
          </>
        )}
        {fallo !== null && <Aviso mensaje={fallo} />}
      </div>

      {trae !== null && (
        <>
          {trae.pistas.length > 1 && (
            <fieldset className="flex flex-col gap-2">
              <legend className="font-display pb-1">¿Qué pista vas a tocar?</legend>
              {trae.pistas.map((una) => (
                <label
                  key={una.indice}
                  className="min-h-tap flex cursor-pointer items-center gap-3"
                >
                  <input
                    type="radio"
                    name="pista"
                    className="accent-brass h-5 w-5"
                    checked={pista === una.indice}
                    onChange={() => setPista(una.indice)}
                  />
                  {una.nombre.trim() || `Pista ${una.indice + 1}`}
                </label>
              ))}
            </fieldset>
          )}
          <TextField
            label="Título"
            value={titulo}
            maxLength={MAX_TITULO}
            onChange={(e) => setTitulo(e.target.value)}
          />
          {deUnAudio === null && (
            <>
              <TextField
                label="2. El vídeo de YouTube"
                hint="Pega el enlace del vídeo con el que quieres tocarla."
                inputMode="url"
                value={enlace}
                onChange={(e) => setEnlace(e.target.value)}
                {...(enlaceMalo && propio === null
                  ? { error: 'Eso no parece un enlace de YouTube.' }
                  : {})}
              />
              <ElegirPropio rotulo="O un vídeo o un sonido tuyo" alElegir={setPropio} />
            </>
          )}
        </>
      )}

      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={!listo}>
          Abrirla
        </Button>
        <Button type="button" variant="quiet" onClick={alCancelar}>
          Cancelar
        </Button>
      </div>
    </form>
  );
}
