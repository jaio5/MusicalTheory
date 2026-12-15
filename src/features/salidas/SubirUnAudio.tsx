'use client';

import { useId, useRef, useState, type ChangeEvent } from 'react';

import { analyzeRecording } from '@audio/analyze-recording';
import { leerUnAudio, type Decodificador } from '@audio/leer-un-audio';
import { selectActiveKey, useSessionStore } from '@state/session-store';
import { Aviso } from '@ui/Aviso';
import { Button } from '@ui/Button';
import { Segmentado } from '@ui/Segmentado';

import {
  NO_SE_LEYO,
  oirLaGrabacion,
  porQueNoSeLee,
  type LoOido,
  type QueSuena,
} from './cancion-de-un-audio';
import type { CancionAnalizada } from './Ideas';
import { RevisarLaCancion } from './RevisarLaCancion';

export interface SubirUnAudioProps {
  readonly onLista: (cancion: CancionAnalizada | null) => void;
  /** Se inyectan en los tests: jsdom no tiene Web Audio. */
  readonly crearDecodificador?: () => Decodificador;
  readonly analizar?: typeof analyzeRecording;
}

/**
 * **Subir un audio**: un origen de Ideas (adr/0154). Se elige un fichero, se lee
 * en el navegador y se revisa antes de pedir.
 *
 * **El fichero no se manda a ningún sitio.** Lo decodifica el propio navegador
 * (`leerUnAudio`), se mezcla a un canal y lo analiza el worker de siempre
 * (`analyzeRecording`). Ni el fichero ni su nombre viajan: a Ideas llegan los
 * acordes revisados, y a la IA, sus grados.
 *
 * Los topes —cinco minutos y 50 MB— se dicen antes de elegir, y si se pasan, el
 * porqué y qué hacer.
 *
 * **Qué suena se dice antes de elegir el fichero**, porque el análisis empieza al
 * elegirlo: una guitarra sola va con el motor de siempre y una canción entera con
 * el ajuste para mezclas (`QueSuena`). De partida, la guitarra: es lo que este
 * origen leía y lo que el motor tiene medido con más tomas.
 */
export function SubirUnAudio({
  onLista,
  crearDecodificador,
  analizar = analyzeRecording,
}: SubirUnAudioProps) {
  const activeKey = useSessionStore(selectActiveKey);
  const campo = useRef<HTMLInputElement>(null);
  const explicacion = useId();
  const [leyendo, setLeyendo] = useState(false);
  const [queSuena, setQueSuena] = useState<QueSuena>('guitarra');
  const [error, setError] = useState<string | null>(null);
  const [subido, setSubido] = useState<{
    readonly nombre: string;
    readonly oido: LoOido;
    readonly queSuena: QueSuena;
  } | null>(null);

  async function elegir(evento: ChangeEvent<HTMLInputElement>): Promise<void> {
    const fichero = evento.target.files?.[0];
    // Se vacía para que elegir otra vez el mismo fichero vuelva a avisar.
    evento.target.value = '';
    /* v8 ignore next 3 -- sin tonalidad Ideas no pinta ningún origen; cancelar el diálogo no cambia nada */
    if (fichero === undefined || activeKey === null) {
      return;
    }
    setError(null);
    setSubido(null);
    onLista(null);
    setLeyendo(true);
    try {
      // Sin decodificador inyectado va `undefined`, y entonces el de casa.
      const leido = await leerUnAudio(fichero, crearDecodificador);
      if (!leido.ok) {
        setError(porQueNoSeLee(leido.fallo));
        return;
      }
      const oido = await oirLaGrabacion(
        leido.recording,
        { tonic: activeKey.tonic, mode: activeKey.mode },
        analizar,
        queSuena,
      );
      if (oido === 'no-se-leyo') {
        setError(NO_SE_LEYO);
        return;
      }
      if (oido.acordes.length === 0) {
        setError(`No he oído ningún acorde en «${fichero.name}».`);
        return;
      }
      setSubido({ nombre: fichero.name, oido, queSuena });
    } finally {
      setLeyendo(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      {subido === null && (
        <p id={explicacion} className="text-text-muted">
          Un MP3, un WAV o un M4A de hasta 5 minutos y 50 MB. Se lee en tu navegador: el fichero no
          se sube a ningún sitio.
        </p>
      )}
      <Segmentado
        etiqueta="Qué suena en el audio"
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
      <div>
        <Button
          variant={subido === null ? 'primary' : 'quiet'}
          tamano={subido === null ? 'normal' : 'compacto'}
          cargando={leyendo}
          aria-describedby={subido === null ? explicacion : undefined}
          onClick={() => campo.current?.click()}
          className={subido === null ? 'max-sm:w-full' : ''}
        >
          {leyendo ? 'Leyendo los acordes…' : subido === null ? 'Elegir un audio' : 'Elegir otro'}
        </Button>
        {/* El campo de fichero va escondido y lo abre el botón, como en
            `EnEsteNavegador`: el del navegador no se deja dar estilo. */}
        <input
          ref={campo}
          type="file"
          accept="audio/*"
          tabIndex={-1}
          aria-hidden="true"
          className="sr-only"
          onChange={(evento) => void elegir(evento)}
        />
      </div>
      <Aviso mensaje={error} />
      {subido !== null && (
        <RevisarLaCancion
          // Otro fichero, otra revisión.
          key={`${subido.nombre}-${subido.oido.acabaEn}`}
          oido={subido.oido}
          nombre={subido.nombre}
          // Como se leyó, no como esté ahora el mando: se puede haber movido después.
          cancionEntera={subido.queSuena === 'cancion'}
          onLista={onLista}
        />
      )}
    </div>
  );
}
