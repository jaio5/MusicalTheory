// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { Decodificador } from '@audio/leer-un-audio';
import { PARA_UNA_MEZCLA } from '@audio/offline-chords';
import { pitchClassFromName, type CapturedChord } from '@core/music';
import { useSessionStore } from '@state/session-store';

import type { CancionAnalizada } from './Ideas';
import { OIDO_EN_DO } from './oido-de-prueba';
import { LO_QUE_SE_PUEDE_ESPERAR_DE_UNA_CANCION } from './RevisarLaCancion';
import { SubirUnAudio } from './SubirUnAudio';
import { NO_SE_LEYO } from './cancion-de-un-audio';

/**
 * Subir un audio (adr/0154): se lee en el navegador, los topes se dicen, y lo
 * que llega a Ideas son los acordes revisados, nunca el fichero.
 */

function decodificador(duration = 8): () => Decodificador {
  return () => ({
    decodeAudioData: async () => ({
      numberOfChannels: 2,
      sampleRate: 1000,
      duration,
      getChannelData: () => new Float32Array(duration * 1000),
    }),
  });
}

const QUE_NO_LEE: () => Decodificador = () => ({
  decodeAudioData: () => Promise.reject(new Error('no es audio')),
});

function pintar(
  crearDecodificador = decodificador(),
  analizar = vi.fn(async (): Promise<CapturedChord[]> => [...OIDO_EN_DO.acordes]),
) {
  const onLista = vi.fn<(cancion: CancionAnalizada | null) => void>();
  const vista = render(
    <SubirUnAudio onLista={onLista} crearDecodificador={crearDecodificador} analizar={analizar} />,
  );
  const campo = vista.container.querySelector<HTMLInputElement>('input[type="file"]')!;
  return { onLista, analizar, campo };
}

function audio(nombre = 'mi-cancion.wav', bytes = 64): File {
  return new File([new Uint8Array(bytes)], nombre, { type: 'audio/wav' });
}

beforeEach(() => {
  localStorage.clear();
  useSessionStore.getState().actions.reset();
  useSessionStore.getState().actions.setTempo(120, 4);
  useSessionStore.getState().actions.pinKey({ tonic: pitchClassFromName('C'), mode: 'major' });
});

describe('antes de elegir', () => {
  it('dice los topes y que no se sube, y el botón abre el campo', async () => {
    const { campo } = pintar();
    const boton = screen.getByRole('button', { name: 'Elegir un audio' });
    expect(boton).toHaveAccessibleDescription(/hasta 5 minutos y 50 MB.*no se sube a ningún sitio/);
    expect(campo).toHaveAttribute('accept', 'audio/*');

    const abrir = vi.spyOn(campo, 'click');
    await userEvent.click(boton);
    expect(abrir).toHaveBeenCalled();
  });
});

describe('al elegir un fichero', () => {
  it('lo lee en un canal, lo analiza con la tonalidad y enseña la revisión', async () => {
    const { campo, analizar, onLista } = pintar();
    await userEvent.upload(campo, audio());

    expect(analizar).toHaveBeenCalledWith(
      { samples: expect.any(Float32Array), sampleRate: 1000 },
      { key: { tonic: pitchClassFromName('C'), mode: 'major' } },
    );
    expect(
      await screen.findByRole('list', { name: /Los acordes de «mi-cancion\.wav»/ }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Elegir otro' })).toBeInTheDocument();
    // El campo se vacía: elegir el mismo otra vez vuelve a leerlo.
    expect(campo.value).toBe('');

    await userEvent.click(screen.getByRole('button', { name: 'Usar estos acordes' }));
    expect(onLista).toHaveBeenLastCalledWith(expect.objectContaining({ nombre: 'mi-cancion.wav' }));
  });

  it('una canción entera se lee con el ajuste para mezclas', async () => {
    const { campo, analizar } = pintar();
    const opciones = within(screen.getByRole('group', { name: 'Qué suena en el audio' }));
    expect(opciones.getByRole('button', { name: 'Una guitarra sola' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    await userEvent.click(opciones.getByRole('button', { name: 'Una canción entera' }));
    await userEvent.upload(campo, audio());

    expect(analizar).toHaveBeenCalledWith(expect.anything(), {
      key: { tonic: pitchClassFromName('C'), mode: 'major' },
      ...PARA_UNA_MEZCLA,
    });
    // Y la revisión dice cómo se leyó, aunque el mando se mueva después.
    expect(
      await screen.findByText(new RegExp(LO_QUE_SE_PUEDE_ESPERAR_DE_UNA_CANCION)),
    ).toBeVisible();
    await userEvent.click(opciones.getByRole('button', { name: 'Una guitarra sola' }));
    expect(screen.getByText(new RegExp(LO_QUE_SE_PUEDE_ESPERAR_DE_UNA_CANCION))).toBeVisible();
  });

  it('un formato que no se lee lo dice, y propone otro', async () => {
    const { campo } = pintar(QUE_NO_LEE);
    await userEvent.upload(campo, audio('notas.txt'));
    expect(await screen.findByText(/No sé leer ese fichero/)).toBeInTheDocument();
  });

  it('más de cinco minutos lo dice', async () => {
    const { campo, analizar } = pintar(decodificador(301));
    await userEvent.upload(campo, audio());
    expect(await screen.findByText(/dura más de 5 minutos/)).toBeInTheDocument();
    expect(analizar).not.toHaveBeenCalled();
  });

  it('más de 50 MB, sin leerlo', async () => {
    const { campo } = pintar();
    const grande = audio();
    Object.defineProperty(grande, 'size', { value: 51 * 1024 * 1024 });
    await userEvent.upload(campo, grande);
    expect(await screen.findByText(/pasa de 50 MB/)).toBeInTheDocument();
  });

  it('vacío, también', async () => {
    const { campo } = pintar();
    await userEvent.upload(campo, audio('nada.wav', 0));
    expect(await screen.findByText(/está vacío/)).toBeInTheDocument();
  });

  it('sin acordes oídos, lo dice con su nombre', async () => {
    const { campo } = pintar(
      decodificador(),
      vi.fn(async () => []),
    );
    await userEvent.upload(campo, audio('silencio.wav'));
    expect(
      await screen.findByText('No he oído ningún acorde en «silencio.wav».'),
    ).toBeInTheDocument();
  });

  it('si el análisis falla, lo dice y se puede elegir otra vez', async () => {
    const { campo } = pintar(
      decodificador(),
      vi.fn(async () => {
        throw new Error('el análisis falló en el worker');
      }),
    );
    await userEvent.upload(campo, audio('larga.wav'));
    expect(await screen.findByText(NO_SE_LEYO)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Elegir un audio' })).toBeInTheDocument();
  });

  it('otro fichero retira la canción revisada', async () => {
    const { campo, onLista } = pintar();
    await userEvent.upload(campo, audio());
    await userEvent.click(await screen.findByRole('button', { name: 'Usar estos acordes' }));
    await userEvent.upload(campo, audio('otra.wav'));
    expect(onLista).toHaveBeenCalledWith(null);
    expect(await screen.findByRole('list', { name: /«otra\.wav»/ })).toBeInTheDocument();
  });
});
