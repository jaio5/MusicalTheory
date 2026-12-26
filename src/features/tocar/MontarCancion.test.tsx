// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mirarElFichero = vi.fn();
vi.mock('@media/hoja-importada', () => ({
  mirarElFichero: (...a: unknown[]) => mirarElFichero(...a),
}));

const sacarLaHoja = vi.fn();
const escribirLaHoja = vi.fn();
vi.mock('./hoja-de-un-audio', () => ({
  sacarLaHoja: (...a: unknown[]) => sacarLaHoja(...a),
  escribirLaHoja: (...a: unknown[]) => escribirLaHoja(...a),
}));

const { MontarCancion } = await import('./MontarCancion');

const alMontar = vi.fn();
const alCancelar = vi.fn();
const DOS_PISTAS = {
  titulo: 'La de prueba',
  artista: 'Nadie',
  pistas: [
    { indice: 0, nombre: 'Guitarra' },
    { indice: 1, nombre: '  ' },
  ],
};

const SACADA = {
  ok: true,
  fichero: new Uint8Array([7, 7]),
  titulo: 'ensayo',
  acordes: 4,
  bpm: 96,
  pulsosPorCompas: 4,
  anacrusa: 0,
  empiezaEnMs: 1300,
  oido: { acordes: [], acabaEnMs: 8000 },
};
const ROTULO_DEL_AUDIO = /Saca los acordes de un vídeo o un sonido tuyo/;

async function oir(elegido: File | undefined) {
  fireEvent.change(screen.getByLabelText(ROTULO_DEL_AUDIO), {
    target: { files: elegido === undefined ? [] : [elegido] },
  });
  await waitFor(() => expect(screen.queryByText(/Leyendo los acordes/)).not.toBeInTheDocument());
}

function fichero(nombre = 'cancion.gp5', bytes: number[] = [1, 2, 3]): File {
  const uno = new File([new Uint8Array(bytes)], nombre);
  // jsdom no trae `arrayBuffer` en sus ficheros.
  uno.arrayBuffer = () => Promise.resolve(new Uint8Array(bytes).buffer);
  return uno;
}

async function elegir(elegido: File | undefined) {
  fireEvent.change(screen.getByLabelText('1. La tablatura'), {
    target: { files: elegido === undefined ? [] : [elegido] },
  });
  await waitFor(() => expect(screen.queryByText('Leyendo el fichero…')).not.toBeInTheDocument());
}

beforeEach(() => {
  mirarElFichero.mockReset();
  mirarElFichero.mockResolvedValue(DOS_PISTAS);
  sacarLaHoja.mockReset();
  sacarLaHoja.mockResolvedValue(SACADA);
  escribirLaHoja.mockReset();
  alMontar.mockReset();
  alCancelar.mockReset();
  render(<MontarCancion alMontar={alMontar} alCancelar={alCancelar} />);
});
afterEach(cleanup);

describe('montar una canción', () => {
  it('al principio solo pide la tablatura', () => {
    expect(screen.queryByLabelText('Título')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Abrirla' })).toBeDisabled();
  });

  it('el fichero rellena el título y enseña las pistas', async () => {
    await elegir(fichero());

    expect(screen.getByLabelText('Título')).toHaveValue('La de prueba · Nadie');
    expect(screen.getByRole('radio', { name: 'Guitarra' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Pista 2' })).not.toBeChecked();
  });

  it('sin título dentro, vale el nombre del fichero', async () => {
    mirarElFichero.mockResolvedValue({ titulo: ' ', artista: '', pistas: [DOS_PISTAS.pistas[0]] });

    await elegir(fichero('mi-cancion.gp5'));

    expect(screen.getByLabelText('Título')).toHaveValue('mi-cancion');
    expect(screen.queryByRole('radio')).not.toBeInTheDocument();
  });

  it('con todo puesto, la abre con la pista elegida y el vídeo sacado del enlace', async () => {
    await elegir(fichero());
    fireEvent.click(screen.getByRole('radio', { name: 'Pista 2' }));
    fireEvent.change(screen.getByLabelText('Título'), { target: { value: '  La mía  ' } });
    fireEvent.change(screen.getByLabelText(/El vídeo de YouTube/), {
      target: { value: 'https://youtu.be/aqz-KE-bpKQ' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Abrirla' }));

    expect(alMontar).toHaveBeenCalledWith({
      titulo: 'La mía',
      video: 'aqz-KE-bpKQ',
      fichero: new Uint8Array([1, 2, 3]),
      pista: 1,
    });
  });

  it('con un vídeo o un sonido tuyo se abre sin enlace, y el fichero viaja tal cual', async () => {
    await elegir(fichero());
    const propio = new File([new Uint8Array([9])], 'ensayo.mp3', { type: 'audio/mpeg' });

    fireEvent.change(screen.getByLabelText('O un vídeo o un sonido tuyo'), {
      target: { files: [propio] },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Abrirla' }));

    expect(alMontar).toHaveBeenCalledWith({
      titulo: 'La de prueba · Nadie',
      video: '',
      propio,
      fichero: new Uint8Array([1, 2, 3]),
      pista: 0,
    });
  });

  it('con un fichero tuyo elegido, el enlace no cuenta ni estorba', async () => {
    await elegir(fichero());
    fireEvent.change(screen.getByLabelText(/El vídeo de YouTube/), {
      target: { value: 'https://vimeo.com/1' },
    });
    const propio = new File([new Uint8Array([9])], 'ensayo.mp4', { type: 'video/mp4' });

    fireEvent.change(screen.getByLabelText('O un vídeo o un sonido tuyo'), {
      target: { files: [propio] },
    });

    expect(screen.queryByText('Eso no parece un enlace de YouTube.')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Abrirla' })).toBeEnabled();
  });

  it('uno tuyo que pesa demasiado lo dice y no deja seguir', async () => {
    await elegir(fichero());
    const enorme = new File([], 'pelicula.mp4', { type: 'video/mp4' });
    Object.defineProperty(enorme, 'size', { value: 600 * 1024 * 1024 });

    fireEvent.change(screen.getByLabelText('O un vídeo o un sonido tuyo'), {
      target: { files: [enorme] },
    });

    expect(screen.getByText('Ese fichero pesa demasiado para tocar con él.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Abrirla' })).toBeDisabled();
  });

  it('quitar el tuyo vuelve a pedir el enlace', async () => {
    await elegir(fichero());
    const propio = new File([new Uint8Array([9])], 'ensayo.mp3', { type: 'audio/mpeg' });
    const campo = screen.getByLabelText('O un vídeo o un sonido tuyo');
    fireEvent.change(campo, { target: { files: [propio] } });

    fireEvent.change(campo, { target: { files: [] } });

    expect(screen.getByRole('button', { name: 'Abrirla' })).toBeDisabled();
  });

  it('un enlace que no es de YouTube lo dice y no deja seguir', async () => {
    await elegir(fichero());
    fireEvent.change(screen.getByLabelText(/El vídeo de YouTube/), {
      target: { value: 'https://vimeo.com/1' },
    });

    expect(screen.getByText('Eso no parece un enlace de YouTube.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Abrirla' })).toBeDisabled();
  });

  it('sin título no deja seguir, ni enviando el formulario a mano', async () => {
    await elegir(fichero());
    fireEvent.change(screen.getByLabelText(/El vídeo de YouTube/), {
      target: { value: 'aqz-KE-bpKQ' },
    });
    fireEvent.change(screen.getByLabelText('Título'), { target: { value: '   ' } });

    fireEvent.submit(screen.getByRole('button', { name: 'Abrirla' }).closest('form')!);

    expect(alMontar).not.toHaveBeenCalled();
  });

  it('un fichero que no se deja leer lo dice', async () => {
    mirarElFichero.mockRejectedValue(new Error('no'));

    await elegir(fichero('foto.gp'));

    expect(screen.getByText(/no se deja leer como tablatura/)).toBeInTheDocument();
    expect(screen.queryByLabelText('Título')).not.toBeInTheDocument();
  });

  it('uno enorme ni se lee', async () => {
    const enorme = fichero('video.gp');
    Object.defineProperty(enorme, 'size', { value: 50 * 1024 * 1024 });

    await elegir(enorme);

    expect(screen.getByText(/pesa demasiado para ser una tablatura/)).toBeInTheDocument();
    expect(mirarElFichero).not.toHaveBeenCalled();
  });

  it('cancelar el cuadro de elegir no cambia nada', async () => {
    await elegir(fichero());
    await elegir(undefined);

    expect(screen.getByLabelText('Título')).toHaveValue('La de prueba · Nadie');
  });

  it('«Cancelar» avisa a quien lo montó', () => {
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));

    expect(alCancelar).toHaveBeenCalled();
  });

  it('elegir otra tablatura suelta el vídeo tuyo que había', async () => {
    await elegir(fichero());
    const propio = new File([new Uint8Array([9])], 'ensayo.mp3', { type: 'audio/mpeg' });
    fireEvent.change(screen.getByLabelText('O un vídeo o un sonido tuyo'), {
      target: { files: [propio] },
    });

    await elegir(fichero('otra.gp5'));

    expect(screen.getByRole('button', { name: 'Abrirla' })).toBeDisabled();
  });
});

describe('sacar los acordes de un vídeo o un sonido tuyo', () => {
  const ensayo = new File([new Uint8Array([9])], 'ensayo.mp3', { type: 'audio/mpeg' });

  it('lo oye como una guitarra sola, dice lo que ha escrito y se toca con ese mismo fichero', async () => {
    await oir(ensayo);

    expect(sacarLaHoja).toHaveBeenCalledWith(ensayo, 'guitarra');
    expect(screen.getByText(/He escrito 4 acordes a 96 pulsos por minuto/)).toHaveTextContent(
      'Se toca con «ensayo.mp3».',
    );
    expect(screen.getByLabelText('Título')).toHaveValue('ensayo');
    // Lo que suena ya está elegido: no se pide ni enlace ni otro fichero.
    expect(screen.queryByLabelText(/El vídeo de YouTube/)).not.toBeInTheDocument();
    expect(screen.queryByLabelText('O un vídeo o un sonido tuyo')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Abrirla' }));

    expect(alMontar).toHaveBeenCalledWith({
      titulo: 'ensayo',
      video: '',
      propio: ensayo,
      fichero: new Uint8Array([7, 7]),
      pista: 0,
      // La tablatura arranca donde entra el primer acorde (adr/0246).
      inicioMs: 1300,
    });
  });

  it('dicho que es una canción entera, se oye como tal', async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Una canción entera' }));

    await oir(ensayo);

    expect(sacarLaHoja).toHaveBeenCalledWith(ensayo, 'cancion');
  });

  it('con un acorde solo lo dice en singular', async () => {
    sacarLaHoja.mockResolvedValue({ ...SACADA, acordes: 1 });

    await oir(ensayo);

    expect(screen.getByText(/He escrito 1 acorde a 96/)).toBeInTheDocument();
  });

  it('mientras lo oye lo dice y no deja elegir otro', async () => {
    let acabar: (hoja: typeof SACADA) => void = () => {};
    sacarLaHoja.mockReturnValue(new Promise((vale) => (acabar = vale)));

    fireEvent.change(screen.getByLabelText(ROTULO_DEL_AUDIO), { target: { files: [ensayo] } });

    expect(await screen.findByText(/Leyendo los acordes/)).toBeInTheDocument();
    expect(screen.getByLabelText(ROTULO_DEL_AUDIO)).toBeDisabled();

    acabar(SACADA);
    await waitFor(() => expect(screen.getByLabelText(ROTULO_DEL_AUDIO)).toBeEnabled());
  });

  it('«La mitad» vuelve a escribir la misma hoja a medio tempo, sin oír otra vez', async () => {
    sacarLaHoja.mockResolvedValue({ ...SACADA, bpm: 120 });
    escribirLaHoja.mockResolvedValue({
      ...SACADA,
      fichero: new Uint8Array([3]),
      acordes: 3,
      bpm: 60,
    });
    await oir(ensayo);

    fireEvent.click(screen.getByRole('button', { name: 'La mitad' }));

    expect(await screen.findByText(/He escrito 3 acordes a 60 pulsos/)).toBeInTheDocument();
    expect(escribirLaHoja).toHaveBeenCalledWith(SACADA.oido, 'ensayo', 60, undefined, 'leida', 4);
    expect(sacarLaHoja).toHaveBeenCalledTimes(1);
    // A 60, la mitad ya se sale de lo que se escribe.
    expect(screen.getByRole('button', { name: 'La mitad' })).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: 'Abrirla' }));
    expect(alMontar).toHaveBeenCalledWith(
      expect.objectContaining({ fichero: new Uint8Array([3]), propio: ensayo }),
    );
  });

  it('«El doble» lo dobla, y no se ofrece si se sale de lo que se escribe', async () => {
    escribirLaHoja.mockResolvedValue({ ...SACADA, bpm: 192 });
    await oir(ensayo);

    fireEvent.click(screen.getByRole('button', { name: 'El doble' }));

    expect(await screen.findByText(/a 192 pulsos/)).toBeInTheDocument();
    expect(escribirLaHoja).toHaveBeenCalledWith(SACADA.oido, 'ensayo', 192, undefined, 'leida', 4);
    expect(screen.getByRole('button', { name: 'El doble' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'La mitad' })).toBeEnabled();
  });

  it('sin anacrusa dice que el compás empieza en el primer acorde, y no ofrece moverlo', async () => {
    await oir(ensayo);

    expect(screen.getByText(/El primer compás empieza donde entra el primer acorde/)).toBeVisible();
    expect(
      screen.queryByRole('button', { name: 'Empezar el compás en el primer acorde' }),
    ).not.toBeInTheDocument();
  });

  it('con anacrusa lo dice, y se puede volver a la barra en el primer acorde, que se queda al cambiar de tempo', async () => {
    sacarLaHoja.mockResolvedValue({ ...SACADA, anacrusa: 2 });
    escribirLaHoja.mockResolvedValue({ ...SACADA, fichero: new Uint8Array([5]) });
    await oir(ensayo);

    expect(screen.getByText(/abre con un compás corto de 2 pulsos/)).toBeVisible();

    fireEvent.click(screen.getByRole('button', { name: 'Empezar el compás en el primer acorde' }));

    expect(await screen.findByText(/El primer compás empieza donde entra/)).toBeVisible();
    expect(escribirLaHoja).toHaveBeenCalledWith(
      SACADA.oido,
      'ensayo',
      96,
      undefined,
      'primer-acorde',
      4,
    );

    fireEvent.click(screen.getByRole('button', { name: 'El doble' }));
    await waitFor(() =>
      expect(escribirLaHoja).toHaveBeenLastCalledWith(
        SACADA.oido,
        'ensayo',
        192,
        undefined,
        'primer-acorde',
        4,
      ),
    );
  });

  it('«Escribirla a tres» la vuelve a escribir a tres por cuatro, lo dice y se queda al cambiar de tempo', async () => {
    escribirLaHoja.mockResolvedValue({ ...SACADA, pulsosPorCompas: 3 });
    await oir(ensayo);
    expect(screen.queryByText(/a tres por cuatro/)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Escribirla a tres' }));

    expect(await screen.findByText(/a 96 pulsos por minuto, a tres por cuatro\./)).toBeVisible();
    expect(escribirLaHoja).toHaveBeenLastCalledWith(
      SACADA.oido,
      'ensayo',
      96,
      undefined,
      'leida',
      3,
    );
    expect(sacarLaHoja).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'El doble' }));
    await waitFor(() =>
      expect(escribirLaHoja).toHaveBeenLastCalledWith(
        SACADA.oido,
        'ensayo',
        192,
        undefined,
        'leida',
        3,
      ),
    );

    escribirLaHoja.mockResolvedValue(SACADA);
    fireEvent.click(screen.getByRole('button', { name: 'Escribirla a cuatro' }));
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Escribirla a tres' })).toBeVisible(),
    );
    expect(escribirLaHoja).toHaveBeenLastCalledWith(
      SACADA.oido,
      'ensayo',
      96,
      undefined,
      'leida',
      4,
    );
  });

  it('a tres ofrece también el tempo en tresillo, y a cuatro no', async () => {
    await oir(ensayo);
    expect(screen.queryByRole('button', { name: 'Dos tercios' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Una vez y media' })).not.toBeInTheDocument();

    escribirLaHoja.mockResolvedValue({ ...SACADA, pulsosPorCompas: 3 });
    fireEvent.click(screen.getByRole('button', { name: 'Escribirla a tres' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Dos tercios' }));
    await waitFor(() =>
      expect(escribirLaHoja).toHaveBeenLastCalledWith(
        SACADA.oido,
        'ensayo',
        64,
        undefined,
        'leida',
        3,
      ),
    );

    fireEvent.click(screen.getByRole('button', { name: 'Una vez y media' }));
    await waitFor(() =>
      expect(escribirLaHoja).toHaveBeenLastCalledWith(
        SACADA.oido,
        'ensayo',
        144,
        undefined,
        'leida',
        3,
      ),
    );
  });

  it('«Escribirla a seis por ocho» la escribe con dos pulsos, lo dice y ofrece los otros dos compases (adr/0306)', async () => {
    await oir(ensayo);
    escribirLaHoja.mockResolvedValue({ ...SACADA, pulsosPorCompas: 2 });

    fireEvent.click(screen.getByRole('button', { name: 'Escribirla a seis por ocho' }));

    expect(
      await screen.findByText(/a seis por ocho, con el pulso en la negra con puntillo\./),
    ).toBeVisible();
    expect(escribirLaHoja).toHaveBeenLastCalledWith(
      SACADA.oido,
      'ensayo',
      96,
      undefined,
      'leida',
      2,
    );
    expect(screen.getByRole('button', { name: 'Escribirla a cuatro' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Escribirla a tres' })).toBeVisible();
    expect(
      screen.queryByRole('button', { name: 'Escribirla a seis por ocho' }),
    ).not.toBeInTheDocument();
    // El tempo leído puede ser el de la negra: también aquí se ofrece el tresillo.
    expect(screen.getByRole('button', { name: 'Dos tercios' })).toBeVisible();
  });

  it('el tresillo no se ofrece si se sale de lo que se escribe', async () => {
    sacarLaHoja.mockResolvedValue({ ...SACADA, bpm: 60, pulsosPorCompas: 3 });
    await oir(ensayo);
    expect(screen.getByRole('button', { name: 'Dos tercios' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Una vez y media' })).toBeEnabled();

    escribirLaHoja.mockResolvedValue({ ...SACADA, bpm: 180, pulsosPorCompas: 3 });
    fireEvent.click(screen.getByRole('button', { name: 'El doble' }));
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Una vez y media' })).toBeDisabled(),
    );
    expect(screen.getByRole('button', { name: 'Dos tercios' })).toBeEnabled();
  });

  it('un compás corto de un pulso se dice en singular', async () => {
    sacarLaHoja.mockResolvedValue({ ...SACADA, anacrusa: 1 });
    await oir(ensayo);

    expect(screen.getByText(/compás corto de 1 pulso\./)).toBeVisible();
  });

  it('si no se deja leer dice por qué y no monta nada', async () => {
    sacarLaHoja.mockResolvedValue({ ok: false, porQue: 'No he oído ningún acorde.' });

    await oir(ensayo);

    expect(screen.getByText('No he oído ningún acorde.')).toBeInTheDocument();
    expect(screen.queryByLabelText('Título')).not.toBeInTheDocument();
  });

  it('elegir después una tablatura vuelve a pedir con qué se toca', async () => {
    await oir(ensayo);

    await elegir(fichero());

    expect(screen.queryByText(/He escrito/)).not.toBeInTheDocument();
    expect(screen.getByLabelText(/El vídeo de YouTube/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Abrirla' })).toBeDisabled();
  });

  it('cancelar el cuadro de elegir no cambia nada', async () => {
    await oir(ensayo);
    await oir(undefined);

    expect(screen.getByLabelText('Título')).toHaveValue('ensayo');
  });
});
