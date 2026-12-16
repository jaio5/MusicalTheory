// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ANONYMOUS, type Account } from '@core/billing';
import { MAX_FICHERO } from '@core/tutorial';
import { AccountProvider } from '@state/account';

/**
 * La pantalla con sus tres piezas de dentro cambiadas por dobles: lo que se fija
 * aquí es el camino entre las tres vistas y lo que se le pide al servidor. Cada
 * pieza tiene sus pruebas en `features/tocar/`.
 */

const traerTutoriales = vi.fn();
const traerTutorial = vi.fn();
const crearTutorial = vi.fn();
const retocarTutorial = vi.fn();
const borrarTutorial = vi.fn();
const quedarseConUnaPista = vi.fn();

vi.mock('@state/tutoriales', () => ({
  traerTutoriales: () => traerTutoriales(),
  traerTutorial: (...a: unknown[]) => traerTutorial(...a),
  crearTutorial: (...a: unknown[]) => crearTutorial(...a),
  retocarTutorial: (...a: unknown[]) => retocarTutorial(...a),
  borrarTutorial: (...a: unknown[]) => borrarTutorial(...a),
}));
vi.mock('@media/hoja-importada', () => ({
  quedarseConUnaPista: (...a: unknown[]) => quedarseConUnaPista(...a),
}));

const MONTADA = {
  titulo: 'La montada',
  video: 'aqz-KE-bpKQ',
  fichero: new Uint8Array([1, 2, 3]),
  pista: 2,
};

const PROPIO = new File([new Uint8Array([9])], 'ensayo.mp3', { type: 'audio/mpeg' });

vi.mock('@features/tocar', () => ({
  ElegirPropio: (props: { rotulo: string; alElegir: (propio: File | null) => void }) => (
    <div>
      <p>{props.rotulo}</p>
      <button type="button" onClick={() => props.alElegir(PROPIO)}>
        Elegir el mío
      </button>
      <button type="button" onClick={() => props.alElegir(null)}>
        Elegir uno que no vale
      </button>
    </div>
  ),
  ListaDeCanciones: (props: {
    canciones: readonly { id: string; titulo: string }[];
    alAbrir: (c: unknown) => void;
    alBorrar: (c: unknown) => void;
  }) => (
    <ul>
      {props.canciones.map((cancion) => (
        <li key={cancion.id}>
          <button type="button" onClick={() => props.alAbrir(cancion)}>
            Abrir {cancion.titulo}
          </button>
          <button type="button" onClick={() => props.alBorrar(cancion)}>
            Borrar {cancion.titulo}
          </button>
        </li>
      ))}
    </ul>
  ),
  MontarCancion: (props: { alMontar: (c: unknown) => void; alCancelar: () => void }) => (
    <div>
      <button type="button" onClick={() => props.alMontar(MONTADA)}>
        Montada
      </button>
      <button
        type="button"
        onClick={() => props.alMontar({ ...MONTADA, video: '', propio: PROPIO })}
      >
        Montada con lo mío
      </button>
      <button type="button" onClick={props.alCancelar}>
        Cancelar
      </button>
    </div>
  ),
  Reproductor: (props: {
    titulo: string;
    propio?: Blob;
    pista: number;
    sincronia: { inicioMs: number; ritmo: number };
    alAjustar: (s: unknown) => void;
    acciones: React.ReactNode;
  }) => (
    <div>
      <p>
        Suena {props.titulo}, pista {props.pista}, desde {props.sincronia.inicioMs}
        {props.propio === undefined ? '' : ', con un fichero del equipo'}
      </p>
      <button type="button" onClick={() => props.alAjustar({ inicioMs: 5000, ritmo: 1 })}>
        Ajustar
      </button>
      <button
        type="button"
        onClick={() =>
          props.alAjustar({
            inicioMs: 0,
            ritmo: 1,
            puntos: [{ compas: 9, tabMs: 16_000, videoMs: 21_000 }],
          })
        }
      >
        Clavar un punto
      </button>
      <button type="button" onClick={() => props.alAjustar({ inicioMs: 0, ritmo: 1, puntos: [] })}>
        Quitar el punto
      </button>
      {props.acciones}
    </div>
  ),
}));

const { TocarScreen } = await import('./TocarScreen');

const CON_PLAN: Account = { ...ANONYMOUS, email: 'a@b.c', plan: 'basico' };
const SIN_PLAN: Account = { ...ANONYMOUS, email: 'a@b.c' };
const GUARDADA = {
  id: 'g1',
  titulo: 'La guardada',
  video: 'aqz-KE-bpKQ',
  inicioMs: 1200,
  ritmo: 1,
  updatedAt: 3,
};

async function pintar(account: Account = CON_PLAN) {
  render(
    <AccountProvider account={account} accounts>
      <TocarScreen />
    </AccountProvider>,
  );
  await act(async () => {});
}

async function pulsar(nombre: string | RegExp) {
  fireEvent.click(screen.getByRole('button', { name: nombre }));
  await act(async () => {});
}

beforeEach(() => {
  for (const m of [
    traerTutoriales,
    traerTutorial,
    crearTutorial,
    retocarTutorial,
    borrarTutorial,
    quedarseConUnaPista,
  ]) {
    m.mockReset();
  }
  traerTutoriales.mockResolvedValue({ ok: true, valor: [GUARDADA] });
  quedarseConUnaPista.mockResolvedValue(new Uint8Array([65, 66, 67]));
});
afterEach(cleanup);

describe('la lista', () => {
  it('con cuenta y plan, trae las guardadas', async () => {
    await pintar();

    expect(screen.getByRole('heading', { name: 'Tocar canciones' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Abrir La guardada' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Montar una canción' })).toBeInTheDocument();
  });

  it('sin ninguna, explica qué es y dice que se guardan', async () => {
    traerTutoriales.mockResolvedValue({ ok: true, valor: [] });
    await pintar();

    expect(screen.getByText(/Las que montes se guardan en tu cuenta/)).toBeInTheDocument();
  });

  it.each([
    ['sin cuenta', ANONYMOUS],
    ['sin un plan que guarde', SIN_PLAN],
  ])('%s no pide nada al servidor, y dice que se puede tocar sin guardar', async (_, account) => {
    await pintar(account);

    expect(traerTutoriales).not.toHaveBeenCalled();
    expect(screen.getByText(/Sin cuenta puedes montarla y tocarla/)).toBeInTheDocument();
  });

  it('si no se pueden leer, lo dice', async () => {
    traerTutoriales.mockResolvedValue({ ok: false, code: null, message: 'No hay conexión.' });
    await pintar();

    expect(screen.getByText('No hay conexión.')).toBeInTheDocument();
  });

  it('si la pantalla se va antes de que lleguen, no escribe en nada', async () => {
    let llegar: (v: unknown) => void = () => {};
    traerTutoriales.mockReturnValue(new Promise((vale) => (llegar = vale)));
    await pintar();

    cleanup();
    llegar({ ok: true, valor: [GUARDADA] });

    await expect(act(async () => {})).resolves.toBeUndefined();
  });

  it('borrar la quita de la lista', async () => {
    borrarTutorial.mockResolvedValue({ ok: true, valor: true });
    await pintar();

    await pulsar('Borrar La guardada');

    expect(borrarTutorial).toHaveBeenCalledWith('g1');
    expect(screen.queryByRole('button', { name: 'Abrir La guardada' })).not.toBeInTheDocument();
  });

  it('si no se pudo borrar, se queda y lo dice', async () => {
    borrarTutorial.mockResolvedValue({ ok: false, code: null, message: 'No se pudo borrar.' });
    await pintar();

    await pulsar('Borrar La guardada');

    expect(screen.getByText('No se pudo borrar.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Abrir La guardada' })).toBeInTheDocument();
  });
});

describe('abrir una guardada', () => {
  it('trae su tablatura y la pone a sonar, sin nada que guardar', async () => {
    traerTutorial.mockResolvedValue({ ok: true, valor: { ...GUARDADA, fichero: 'QUJD' } });
    await pintar();

    await pulsar('Abrir La guardada');

    expect(traerTutorial).toHaveBeenCalledWith('g1');
    expect(screen.getByText('Suena La guardada, pista 0, desde 1200')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Guardar' })).not.toBeInTheDocument();
  });

  it('una guardada sin vídeo pide antes el fichero con el que se toca', async () => {
    traerTutorial.mockResolvedValue({
      ok: true,
      valor: { ...GUARDADA, video: '', fichero: 'QUJD' },
    });
    await pintar();

    await pulsar('Abrir La guardada');

    expect(screen.getByText('El vídeo o el sonido de esta canción')).toBeInTheDocument();
    expect(screen.queryByText(/Suena La guardada/)).not.toBeInTheDocument();

    await pulsar('Elegir uno que no vale');
    expect(screen.queryByText(/Suena La guardada/)).not.toBeInTheDocument();

    await pulsar('Elegir el mío');
    expect(
      screen.getByText('Suena La guardada, pista 0, desde 1200, con un fichero del equipo'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Guardar' })).not.toBeInTheDocument();
  });

  it('de la que pide su fichero se vuelve a las canciones sin elegirlo', async () => {
    traerTutorial.mockResolvedValue({
      ok: true,
      valor: { ...GUARDADA, video: '', fichero: 'QUJD' },
    });
    await pintar();
    await pulsar('Abrir La guardada');

    await pulsar('Canciones');

    expect(screen.getByRole('button', { name: 'Abrir La guardada' })).toBeInTheDocument();
    expect(screen.queryByText('El vídeo o el sonido de esta canción')).not.toBeInTheDocument();
  });

  it('si no llega, lo dice y sigue en la lista', async () => {
    traerTutorial.mockResolvedValue({ ok: false, code: 'no-existe', message: 'Ya no está.' });
    await pintar();

    await pulsar('Abrir La guardada');

    expect(screen.getByText('Ya no está.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Abrir La guardada' })).toBeInTheDocument();
  });

  it('si la tablatura guardada no es base64, lo dice', async () => {
    traerTutorial.mockResolvedValue({ ok: true, valor: { ...GUARDADA, fichero: '¡no!' } });
    await pintar();

    await pulsar('Abrir La guardada');

    expect(screen.getByText('La tablatura guardada no se deja leer.')).toBeInTheDocument();
  });

  it('retocar la coincidencia la guarda sin volver a subir la tablatura', async () => {
    traerTutorial.mockResolvedValue({ ok: true, valor: { ...GUARDADA, fichero: 'QUJD' } });
    retocarTutorial.mockResolvedValue({ ok: true, valor: { ...GUARDADA, inicioMs: 5000 } });
    await pintar();
    await pulsar('Abrir La guardada');

    await pulsar('Ajustar');
    expect(screen.getByText('Suena La guardada, pista 0, desde 5000')).toBeInTheDocument();
    await pulsar('Guardar');

    expect(retocarTutorial).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'g1', inicioMs: 5000, titulo: 'La guardada' }),
    );
    expect(quedarseConUnaPista).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: 'Guardar' })).not.toBeInTheDocument();
  });

  it('«Canciones» vuelve a la lista', async () => {
    traerTutorial.mockResolvedValue({ ok: true, valor: { ...GUARDADA, fichero: 'QUJD' } });
    await pintar();
    await pulsar('Abrir La guardada');

    await pulsar('Canciones');

    expect(screen.getByRole('heading', { name: 'Tocar canciones' })).toBeInTheDocument();
  });
});

describe('montar una', () => {
  async function montada(account?: Account) {
    await pintar(account);
    await pulsar('Montar una canción');
    expect(screen.getByRole('heading', { name: 'Canción nueva' })).toBeInTheDocument();
    await pulsar('Montada');
  }

  it('cancelar vuelve a la lista', async () => {
    await pintar();
    await pulsar('Montar una canción');

    await pulsar('Cancelar');

    expect(screen.getByRole('heading', { name: 'Tocar canciones' })).toBeInTheDocument();
  });

  it('recién montada suena sin ajustar, con su pista, y ofrece guardarla', async () => {
    await montada();

    expect(screen.getByText('Suena La montada, pista 2, desde 0')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Guardar' })).toBeInTheDocument();
  });

  it('con un fichero del equipo suena igual, y se guarda sin él: el sonido no sube', async () => {
    crearTutorial.mockResolvedValue({
      ok: true,
      valor: { ...GUARDADA, id: 'n1', titulo: 'La montada', video: '' },
    });
    await pintar();
    await pulsar('Montar una canción');
    await pulsar('Montada con lo mío');
    expect(
      screen.getByText(/Suena La montada, pista 2, desde 0, con un fichero del equipo/),
    ).toBeInTheDocument();

    await pulsar('Guardar');

    expect(crearTutorial).toHaveBeenCalledWith({
      titulo: 'La montada',
      video: '',
      inicioMs: 0,
      ritmo: 1,
      fichero: 'QUJD',
    });
    // Guardada, sigue sonando con el fichero que ya estaba elegido.
    expect(screen.getByText(/con un fichero del equipo/)).toBeInTheDocument();
  });

  it('guardar sube solo la pista que se toca, y luego ya está en la lista', async () => {
    crearTutorial.mockResolvedValue({
      ok: true,
      valor: { ...GUARDADA, id: 'n1', titulo: 'La montada' },
    });
    await montada();

    await pulsar('Guardar');

    expect(quedarseConUnaPista).toHaveBeenCalledWith(MONTADA.fichero, 2);
    expect(crearTutorial).toHaveBeenCalledWith({
      titulo: 'La montada',
      video: 'aqz-KE-bpKQ',
      inicioMs: 0,
      ritmo: 1,
      fichero: 'QUJD',
    });
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Guardar' })).not.toBeInTheDocument(),
    );

    await pulsar('Canciones');
    expect(screen.getByRole('button', { name: 'Abrir La montada' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Abrir La guardada' })).toBeInTheDocument();
  });

  it('ya guardada, un retoque escribe encima en vez de crear otra', async () => {
    crearTutorial.mockResolvedValue({
      ok: true,
      valor: { ...GUARDADA, id: 'n1', titulo: 'La montada' },
    });
    retocarTutorial.mockResolvedValue({
      ok: true,
      valor: { ...GUARDADA, id: 'n1', titulo: 'La montada' },
    });
    await montada();
    await pulsar('Guardar');

    await pulsar('Ajustar');
    await pulsar('Guardar');

    expect(crearTutorial).toHaveBeenCalledTimes(1);
    expect(retocarTutorial).toHaveBeenCalledWith(expect.objectContaining({ id: 'n1' }));
  });

  it('los puntos de coincidencia se guardan con ella, y sin ninguno no viajan', async () => {
    const guardada = { ok: true, valor: { ...GUARDADA, id: 'n1', titulo: 'La montada' } };
    crearTutorial.mockResolvedValue(guardada);
    retocarTutorial.mockResolvedValue(guardada);
    await montada();

    await pulsar('Clavar un punto');
    await pulsar('Guardar');

    expect(crearTutorial).toHaveBeenCalledWith(
      expect.objectContaining({ puntos: [{ compas: 9, tabMs: 16_000, videoMs: 21_000 }] }),
    );

    await pulsar('Quitar el punto');
    await pulsar('Guardar');

    expect(retocarTutorial.mock.calls[0]?.[0]).not.toHaveProperty('puntos');
  });

  it('si el servidor dice que no —sin cuenta—, enseña su frase y se puede seguir tocando', async () => {
    crearTutorial.mockResolvedValue({
      ok: false,
      code: 'sin-cuenta',
      message: 'Entra con tu cuenta.',
    });
    await montada(ANONYMOUS);

    await pulsar('Guardar');

    expect(screen.getByText('Entra con tu cuenta.')).toBeInTheDocument();
    expect(screen.getByText('Suena La montada, pista 2, desde 0')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Guardar' })).toBeInTheDocument();
  });

  it('una pista que pesa de más no se sube, y lo dice', async () => {
    quedarseConUnaPista.mockResolvedValue(new Uint8Array(MAX_FICHERO));
    await montada();

    await pulsar('Guardar');

    expect(screen.getByText(/pesa demasiado para guardarla/)).toBeInTheDocument();
    expect(crearTutorial).not.toHaveBeenCalled();
  });

  it('si no se puede preparar la tablatura, lo dice', async () => {
    quedarseConUnaPista.mockRejectedValue(new Error('no'));
    await montada();

    await pulsar('Guardar');

    expect(screen.getByText(/No hemos podido preparar la tablatura/)).toBeInTheDocument();
  });

  it('si se vuelve a la lista mientras se guarda, al acabar aparece guardada', async () => {
    let acabar: (v: unknown) => void = () => {};
    crearTutorial.mockReturnValue(new Promise((vale) => (acabar = vale)));
    await montada();
    await pulsar('Guardar');

    await pulsar('Canciones');
    acabar({ ok: true, valor: { ...GUARDADA, id: 'n1', titulo: 'La montada' } });
    await act(async () => {});

    expect(screen.getByRole('button', { name: 'Abrir La montada' })).toBeInTheDocument();
  });

  it('volver a la lista quita el aviso que hubiera', async () => {
    crearTutorial.mockResolvedValue({ ok: false, code: null, message: 'No se pudo.' });
    await montada();
    await pulsar('Guardar');

    await pulsar('Canciones');

    expect(screen.queryByText('No se pudo.')).not.toBeInTheDocument();
  });
});
