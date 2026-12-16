// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ElegirPropio } from './ElegirPropio';

afterEach(cleanup);

function pintar() {
  const alElegir = vi.fn();
  render(<ElegirPropio rotulo="El tuyo" alElegir={alElegir} />);
  return { alElegir, campo: screen.getByLabelText('El tuyo') };
}

describe('elegir un vídeo o un sonido del equipo', () => {
  it('dice que no sube y que al guardar la canción va sin él', () => {
    pintar();

    expect(screen.getByText(/no sube a ningún sitio/)).toBeInTheDocument();
    expect(screen.getByText(/al abrirla te lo vuelve a pedir/)).toBeInTheDocument();
  });

  it('entrega el fichero elegido tal cual', () => {
    const { alElegir, campo } = pintar();
    const propio = new File([new Uint8Array([9])], 'ensayo.mp3', { type: 'audio/mpeg' });

    fireEvent.change(campo, { target: { files: [propio] } });

    expect(alElegir).toHaveBeenCalledWith(propio);
  });

  it('uno que pesa demasiado lo dice y no lo entrega', () => {
    const { alElegir, campo } = pintar();
    const enorme = new File([], 'pelicula.mp4', { type: 'video/mp4' });
    Object.defineProperty(enorme, 'size', { value: 600 * 1024 * 1024 });

    fireEvent.change(campo, { target: { files: [enorme] } });

    expect(screen.getByText('Ese fichero pesa demasiado para tocar con él.')).toBeInTheDocument();
    expect(alElegir).toHaveBeenCalledWith(null);
  });

  it('quitarlo entrega nada y borra el aviso', () => {
    const { alElegir, campo } = pintar();
    const enorme = new File([], 'pelicula.mp4', { type: 'video/mp4' });
    Object.defineProperty(enorme, 'size', { value: 600 * 1024 * 1024 });
    fireEvent.change(campo, { target: { files: [enorme] } });

    fireEvent.change(campo, { target: { files: [] } });

    expect(alElegir).toHaveBeenLastCalledWith(null);
    expect(screen.queryByText(/pesa demasiado/)).not.toBeInTheDocument();
  });
});
