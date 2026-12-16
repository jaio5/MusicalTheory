'use client';

/**
 * Montar una canción para seguir: la tablatura, la pista y el vídeo.
 *
 * Tres cosas y en ese orden, porque cada una rellena la siguiente: el fichero
 * trae el título y las pistas, y con eso solo queda pegar el enlace. Hacer que
 * coincidan no se hace aquí sino ya con la canción delante, que es donde se oye.
 */

import { useId, useState } from 'react';

import { idDeYouTube, MAX_TITULO } from '@core/tutorial';
import { mirarElFichero, type LoQueTraeElFichero } from '@media/hoja-importada';
import { Aviso } from '@ui/Aviso';
import { Button } from '@ui/Button';
import { TextField } from '@ui/TextField';

/** Diez megas: ningún Guitar Pro pesa eso, y un vídeo arrastrado por error sí. */
const MAX_FICHERO_ELEGIDO = 10 * 1024 * 1024;

/** Medio giga: una canción grabada en vídeo cabe, y una película no. */
const MAX_PROPIO = 512 * 1024 * 1024;

export interface CancionMontada {
  readonly titulo: string;
  /** El identificador de YouTube. Vacío si suena un fichero propio. */
  readonly video: string;
  /** Un vídeo o un sonido del equipo: se toca desde aquí y no sube (adr/0219). */
  readonly propio?: File;
  readonly fichero: Uint8Array;
  readonly pista: number;
}

function tituloDe(trae: LoQueTraeElFichero, nombreDelFichero: string): string {
  const titulo = trae.titulo.trim() || nombreDelFichero.replace(/\.[^.]+$/, '');
  const artista = trae.artista.trim();
  return (artista === '' ? titulo : `${titulo} · ${artista}`).slice(0, MAX_TITULO);
}

export function MontarCancion({
  alMontar,
  alCancelar,
}: {
  readonly alMontar: (cancion: CancionMontada) => void;
  readonly alCancelar: () => void;
}) {
  const idDelFichero = useId();
  const idDelPropio = useId();
  const [fichero, setFichero] = useState<Uint8Array | null>(null);
  const [trae, setTrae] = useState<LoQueTraeElFichero | null>(null);
  const [pista, setPista] = useState(0);
  const [titulo, setTitulo] = useState('');
  const [enlace, setEnlace] = useState('');
  const [propio, setPropio] = useState<File | null>(null);
  const [propioMalo, setPropioMalo] = useState<string | null>(null);
  const [fallo, setFallo] = useState<string | null>(null);
  const [leyendo, setLeyendo] = useState(false);

  const video = idDeYouTube(enlace);
  const enlaceMalo = enlace.trim() !== '' && video === null;

  async function elegir(elegido: File | undefined): Promise<void> {
    if (elegido === undefined) {
      return;
    }
    setFallo(null);
    setTrae(null);
    setFichero(null);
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

  function elegirPropio(elegido: File | undefined): void {
    setPropioMalo(null);
    if (elegido === undefined) {
      setPropio(null);
      return;
    }
    if (elegido.size > MAX_PROPIO) {
      setPropio(null);
      setPropioMalo('Ese fichero pesa demasiado para tocar con él.');
      return;
    }
    setPropio(elegido);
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
          alMontar({ titulo: titulo.trim(), ...medio, fichero, pista });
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
          <div className="flex flex-col gap-2">
            <label htmlFor={idDelPropio} className="font-display">
              O un vídeo o un sonido tuyo
            </label>
            <input
              id={idDelPropio}
              type="file"
              accept="video/*,audio/*"
              className="file:bg-surface-raised file:text-text file:border-border file:h-tap file:mr-3 file:cursor-pointer file:rounded-md file:border file:px-5 file:font-semibold"
              onChange={(e) => elegirPropio(e.target.files?.[0])}
            />
            <p className="text-text-muted">
              Suena desde este aparato y no sube a ningún sitio. Por eso una canción así no se
              guarda en la cuenta.
            </p>
            {propioMalo !== null && <Aviso mensaje={propioMalo} />}
          </div>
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
